'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { DEFAULT_SETTINGS, DEFAULT_GITHUB_REPO, PLUGIN_NAME } = require('./constants');
const { loadPluginConfig } = require('./config');
const { resolveMediaBinaries, augmentPathEnv, ffmpegLocationArg } = require('./binaries');
const { downloadFile } = require('./download');
const { checkPluginUpdate, downloadPluginUpdate, applyPluginUpdate } = require('./plugin-updater');
const { updateYtDlp } = require('./ytdlp-updater');
const {
  buildFormatPlan,
  buildYtDlpArgs,
  buildMetadataArgs,
  buildPlaylistDumpArgs,
  formatLabel,
  resolveItemFormat,
} = require('./formats');
const { buildSearchArgs, parseSearchResults, normalizeSearchQuery } = require('./search');
const { describeLogo, copyLogoToUserData, clearUserLogoFiles } = require('./logo');
const { describeAbout } = require('./about');
const { parseYtDlpLine, applyProgressEvent, createLineBuffer } = require('./progress');
const { DownloadQueue } = require('./queue');
const {
  parsePlaylistDump,
  playlistEntryUrl,
  diffPlaylistEntries,
  createWatchedPlaylist,
} = require('./playlists');
const { spawnCaptured, killProcessTree, collectPartialFiles, cleanupFiles } = require('./process');
const {
  parseMetadataJson,
  summarizeMetadata,
  hasUsableMetadata,
  ensureResolveSafeFile,
  findNewestMediaFile,
} = require('./media');
const { TtlCache } = require('./cache');
const { PROGRESS_IPC_MS } = require('./window');
const { normalizeAppearanceSettings, defaultFormatFromSettings } = require('./appearance');
const { isPluginDirWritable } = require('./plugin-updater');

function defaultDownloadDir() {
  const dir = path.join(os.homedir(), 'Documents', PLUGIN_NAME);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function legacyDownloadDir() {
  return path.join(os.homedir(), 'Downloads', PLUGIN_NAME);
}

function resolveDownloadDir(storedDir) {
  const next = defaultDownloadDir();
  if (!storedDir) return next;
  try {
    if (path.resolve(storedDir) === path.resolve(legacyDownloadDir())) return next;
  } catch {
    return storedDir;
  }
  return storedDir;
}

function resolveGithubRepo(storedRepo, configRepo) {
  const value = String(storedRepo || configRepo || DEFAULT_GITHUB_REPO).trim();
  if (!value || value.toUpperCase().startsWith('OWNER/')) return DEFAULT_GITHUB_REPO;
  return value;
}

class DownloadEngine {
  constructor({
    pluginDir,
    userDataDir,
    store,
    resolveBridge,
    platform = process.platform,
    env = process.env,
    onEvent,
  }) {
    this.pluginDir = pluginDir;
    this.userDataDir = userDataDir || pluginDir;
    this.userDataBinDir = path.join(this.userDataDir, 'bin');
    this.store = store;
    this.resolveBridge = resolveBridge;
    this.platform = platform;
    this.env = env;
    this.onEvent = typeof onEvent === 'function' ? onEvent : () => {};
    this.logs = [];
    this.pollTimer = null;
    this.lastUpdateCheck = null;
    this.lastDownloadedUpdate = '';
    this.config = loadPluginConfig(pluginDir);
    this.searchCache = new TtlCache(5 * 60 * 1000);
    this.metadataCache = new TtlCache(5 * 60 * 1000);
    this.searchSeq = 0;
    this.searchChild = null;
    this.progressIntervalMs = PROGRESS_IPC_MS;
    this.lastQueueEmitAt = 0;
    this.lastQueueStatusKey = '';
    this.pendingQueue = null;
    this.pendingQueueTimer = null;
    this.queue = new DownloadQueue({
      concurrency: this.settings().concurrency,
      worker: (job, controls) => this.runJob(job, controls),
      onUpdate: (jobs) => this.emitQueue(jobs),
    });
  }

  settings() {
    const stored = this.store.getSettings();
    return normalizeAppearanceSettings({
      ...DEFAULT_SETTINGS,
      ...stored,
      downloadDir: resolveDownloadDir(stored.downloadDir),
      githubRepo: resolveGithubRepo(stored.githubRepo, this.config.githubRepo),
    });
  }

  binaries() {
    const settings = this.settings();
    return resolveMediaBinaries({
      platform: this.platform,
      pluginDir: this.pluginDir,
      userDataBinDir: this.userDataBinDir,
      envPath: this.env.PATH || this.env.Path || '',
      extraDirs: { localAppData: this.env.LOCALAPPDATA || '' },
      ytDlpPath: settings.ytDlpPath,
      ffmpegPath: settings.ffmpegPath,
    });
  }

  emit(type, payload) {
    this.onEvent({ type, payload });
  }

  queueStatusKey(jobs) {
    return (jobs || []).map((job) => `${job.id}:${job.status}`).join('|');
  }

  emitQueue(jobs, { immediate = false } = {}) {
    const statusKey = this.queueStatusKey(jobs);
    const statusChanged = statusKey !== this.lastQueueStatusKey;
    const now = Date.now();
    const due = now - this.lastQueueEmitAt >= this.progressIntervalMs;
    if (!immediate && !statusChanged && !due) {
      this.pendingQueue = jobs;
      if (!this.pendingQueueTimer) {
        const wait = Math.max(0, this.progressIntervalMs - (now - this.lastQueueEmitAt));
        this.pendingQueueTimer = setTimeout(() => {
          this.pendingQueueTimer = null;
          if (this.pendingQueue) this.emitQueue(this.pendingQueue, { immediate: true });
        }, wait);
      }
      return;
    }

    this.lastQueueEmitAt = now;
    this.lastQueueStatusKey = statusKey;
    this.pendingQueue = null;
    if (this.pendingQueueTimer) {
      clearTimeout(this.pendingQueueTimer);
      this.pendingQueueTimer = null;
    }
    this.emit('queue', jobs);
  }

  log(message, level = 'info') {
    const entry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ts: new Date().toISOString(),
      level,
      message: String(message),
    };
    this.logs.push(entry);
    if (this.logs.length > 300) this.logs = this.logs.slice(-300);
    this.store.appendLog(entry);
    this.emit('log', entry);
    return entry;
  }

  snapshot() {
    return {
      settings: this.settings(),
      binaries: this.binaries(),
      resolve: this.resolveBridge.status(),
      queue: this.queue.snapshot(),
      playlists: this.store.getPlaylists(),
      logs: this.logs.length ? this.logs : this.store.state.logs,
      config: this.config,
      update: this.lastUpdateCheck,
      downloadedUpdate: this.lastDownloadedUpdate,
      logo: this.logo(),
      about: this.about(),
    };
  }

  logo() {
    return describeLogo({
      pluginDir: this.pluginDir,
      customLogoPath: this.settings().customLogoPath,
    });
  }

  about() {
    return describeAbout({
      pluginDir: this.pluginDir,
      version: this.config.version,
      customLogoPath: this.settings().customLogoPath,
    });
  }

  ensureDownloadDir(dirPath) {
    fs.mkdirSync(dirPath, { recursive: true });
    return dirPath;
  }

  runtimeEnv() {
    return augmentPathEnv(this.env, this.platform);
  }

  async fetchMetadata(url) {
    const cleanUrl = String(url || '').trim();
    const cached = this.metadataCache.get(cleanUrl);
    if (cached) {
      this.log(`Metadata cache hit for “${cached.title}”`);
      return cached;
    }

    const binaries = this.binaries();
    if (!binaries.ytDlp.found) {
      throw new Error('yt-dlp was not found. Set its path in Settings or install it on PATH.');
    }
    this.log(`Fetching metadata for ${cleanUrl}`);
    const { done } = spawnCaptured(
      binaries.ytDlp.path,
      buildMetadataArgs(cleanUrl),
      { env: this.runtimeEnv(), platform: this.platform, detached: false }
    );
    const result = await done;
    if (result.code !== 0) {
      throw new Error((result.stderr || result.stdout || 'Metadata fetch failed').trim());
    }
    const summary = summarizeMetadata(parseMetadataJson(result.stdout));
    this.metadataCache.set(cleanUrl, summary);
    this.log(`Fetched “${summary.title}”`);
    return summary;
  }

  cancelSearch() {
    this.searchSeq += 1;
    if (this.searchChild) {
      killProcessTree(this.searchChild, this.platform);
      this.searchChild = null;
    }
  }

  async search(query) {
    const clean = normalizeSearchQuery(query);
    if (!clean) throw new Error('A search query is required.');
    const cacheKey = clean.toLowerCase();
    const cached = this.searchCache.get(cacheKey);
    if (cached) {
      this.log(`Search cache hit for “${clean}”`);
      return cached;
    }

    const binaries = this.binaries();
    if (!binaries.ytDlp.found) {
      throw new Error('yt-dlp was not found. Set its path in Settings or install it on PATH.');
    }

    const seq = ++this.searchSeq;
    if (this.searchChild) {
      killProcessTree(this.searchChild, this.platform);
      this.searchChild = null;
    }

    this.log(`Searching YouTube for “${clean}”`);
    const spawned = spawnCaptured(
      binaries.ytDlp.path,
      buildSearchArgs(clean, 10),
      { env: this.runtimeEnv(), platform: this.platform, detached: false }
    );
    this.searchChild = spawned.child;
    const result = await spawned.done;
    if (this.searchChild === spawned.child) this.searchChild = null;
    if (seq !== this.searchSeq) {
      const error = new Error('Search canceled');
      error.canceled = true;
      throw error;
    }
    if (result.code !== 0) {
      throw new Error((result.stderr || result.stdout || 'YouTube search failed').trim());
    }
    const results = parseSearchResults(result.stdout);
    this.searchCache.set(cacheKey, results);
    this.log(`Found ${results.length} result(s) for “${clean}”`);
    return results;
  }

  async enqueueFromUrl(url, payload = {}) {
    const settings = this.settings();
    const defaults = defaultFormatFromSettings(settings);
    const hasChoice = Boolean(payload.preset || payload.mediaType || payload.quality || payload.audioFormat);
    const resolved = resolveItemFormat({
      preset: payload.preset || (hasChoice ? undefined : defaults.preset),
      custom: payload.custom || {
        customResolution: settings.customResolution,
        customMode: settings.customMode,
        customFormatString: settings.customFormatString,
      },
      mediaType: payload.mediaType || (hasChoice ? undefined : defaults.mediaType),
      quality: payload.quality || (hasChoice ? undefined : defaults.quality),
      audioFormat: payload.audioFormat || (hasChoice ? undefined : defaults.audioFormat),
      audioBitrate: payload.audioBitrate || (hasChoice ? undefined : defaults.audioBitrate),
    });
    const chosenPreset = resolved.preset || payload.preset || defaults.preset || '1080p';
    const planCustom = resolved.custom;
    const provided = payload.metadata;
    const cached = this.metadataCache.get(url);
    let info = null;
    if (hasUsableMetadata(provided)) {
      info = provided;
      this.metadataCache.set(url, provided);
      this.log(`Using known metadata for “${provided.title}”, skipping preflight.`);
    } else if (hasUsableMetadata(cached)) {
      info = cached;
      this.log(`Using cached metadata for “${cached.title}”, skipping preflight.`);
    } else {
      info = await this.fetchMetadata(url).catch((error) => {
        this.log(`Metadata unavailable, queueing anyway: ${error.message}`, 'warn');
        return {
          id: '',
          title: url,
          uploader: '',
          duration: '',
          thumbnail: '',
        };
      });
    }

    return this.queue.enqueue({
      url,
      title: info.title,
      uploader: info.uploader,
      duration: info.duration,
      thumbnail: info.thumbnail,
      videoId: info.id,
      preset: chosenPreset,
      custom: planCustom,
      formatLabel: formatLabel(chosenPreset, planCustom),
      source: payload.source || 'manual',
      playlistId: payload.playlistId || '',
    });
  }

  async runJob(job, controls) {
    const settings = this.settings();
    const binaries = this.binaries();
    if (!binaries.ytDlp.found) throw new Error('yt-dlp was not found.');
    if (!binaries.ffmpeg.found) {
      this.log('ffmpeg was not found. Merging and audio extraction may fail.', 'warn');
    }

    const downloadDir = this.ensureDownloadDir(settings.downloadDir);
    const plan = buildFormatPlan(job.preset, job.custom);
    const args = buildYtDlpArgs({
      url: job.url,
      outputDir: downloadDir,
      plan,
      ffmpegLocation: ffmpegLocationArg(binaries.ffmpeg.path, this.platform),
      concurrentFragments: settings.concurrentFragments,
    });

    this.log(`Starting ${plan.label} download: ${job.title}`);
    controls.update({ stage: 'downloading' });

    let progressState = {
      percent: 0,
      speed: '',
      eta: '',
      stage: 'downloading',
      filePath: '',
      partialPaths: [],
    };

    const handleLine = (line) => {
      const event = parseYtDlpLine(line);
      if (!event) return;
      if (event.type === 'log' && event.raw) {
        if (!/^\[download\]\s+\d/.test(event.raw)) this.log(event.raw);
        return;
      }
      progressState = applyProgressEvent(progressState, event);
      controls.update({
        percent: progressState.percent,
        speed: progressState.speed,
        eta: progressState.eta,
        stage: progressState.stage,
        filePath: progressState.filePath,
        partialPaths: progressState.partialPaths,
      });
    };

    const stdoutBuf = createLineBuffer(handleLine);
    const stderrBuf = createLineBuffer(handleLine);

    const spawned = spawnCaptured(binaries.ytDlp.path, args, {
      env: this.runtimeEnv(),
      platform: this.platform,
      onStdout: (chunk) => stdoutBuf.push(chunk),
      onStderr: (chunk) => stderrBuf.push(chunk),
    });

    controls.setAbort(() => {
      killProcessTree(spawned.child, this.platform);
    });

    const result = await spawned.done;
    stdoutBuf.flush();
    stderrBuf.flush();

    if (controls.isCanceled()) {
      if (settings.cleanupPartialOnCancel) {
        const removed = cleanupFiles(collectPartialFiles(downloadDir, progressState.partialPaths));
        if (removed.length) this.log(`Removed ${removed.length} partial file(s) after cancel.`);
      }
      const error = new Error('canceled');
      error.canceled = true;
      throw error;
    }

    if (result.code !== 0) {
      throw new Error((result.stderr || result.stdout || `yt-dlp exited with code ${result.code}`).trim().split('\n').slice(-4).join(' '));
    }

    let filePath = progressState.filePath;
    if (!filePath || !fs.existsSync(filePath)) {
      filePath = findNewestMediaFile(downloadDir, job.videoId);
    }
    if (!filePath || !fs.existsSync(filePath)) {
      throw new Error('Download finished but the output file could not be found.');
    }

    controls.update({ stage: 'processing', percent: 100, filePath });
    filePath = await ensureResolveSafeFile({
      filePath,
      plan,
      ffmpegPath: binaries.ffmpeg.path,
      ffprobePath: binaries.ffprobe.found ? binaries.ffprobe.path : '',
      env: this.runtimeEnv(),
      onLog: (message) => this.log(message),
    });

    if (job.videoId) this.store.markDownloaded(job.videoId);

    if (settings.autoImport) {
      try {
        const imported = await this.resolveBridge.importMedia(filePath, {
          appendToTimeline: settings.appendToTimeline,
        });
        if (imported.skipped) this.log(imported.reason);
        else if (imported.appended) this.log(`Imported and appended to the timeline: ${path.basename(filePath)}`);
        else this.log(`Imported into the Media Pool: ${path.basename(filePath)}`);
        if (imported.reason && imported.imported) this.log(imported.reason, 'warn');
      } catch (error) {
        this.log(`Resolve import failed: ${error.message}`, 'error');
      }
    }

    this.log(`Finished: ${job.title}`);
    return { filePath };
  }

  cancel(id) {
    const job = this.queue.cancel(id);
    if (job) this.log(`Canceled: ${job.title}`);
    return job;
  }

  addPlaylist(url) {
    const playlist = createWatchedPlaylist({ url });
    this.store.addPlaylist(playlist);
    this.log(`Watching playlist: ${url}`);
    this.pollPlaylists().catch((error) => this.log(error.message, 'error'));
    return this.store.getPlaylists();
  }

  removePlaylist(id) {
    const playlists = this.store.removePlaylist(id);
    this.log('Removed a watched playlist.');
    return playlists;
  }

  async pollPlaylists() {
    const binaries = this.binaries();
    if (!binaries.ytDlp.found) {
      this.log('Skipping playlist poll because yt-dlp is missing.', 'warn');
      return;
    }

    const settings = this.settings();
    const playlists = this.store.getPlaylists();
    for (const playlist of playlists) {
      try {
        this.log(`Polling playlist: ${playlist.title || playlist.url}`);
        const { done } = spawnCaptured(
          binaries.ytDlp.path,
          buildPlaylistDumpArgs(playlist.url),
          { env: this.runtimeEnv(), platform: this.platform, detached: false }
        );
        const result = await done;
        if (result.code !== 0) {
          throw new Error((result.stderr || 'Playlist poll failed').trim());
        }
        const entries = parsePlaylistDump(result.stdout);
        const seedOnly = !playlist.seeded && !settings.downloadExistingOnWatch;
        const diff = diffPlaylistEntries({
          entries,
          seenIds: playlist.seenIds || [],
          downloadedIds: this.store.getDownloadedIds(),
          seedOnly,
        });

        const title = entries[0] && entries[0].playlistTitle
          ? entries[0].playlistTitle
          : playlist.title;

        this.store.updatePlaylist(playlist.id, {
          title,
          seeded: true,
          seenIds: diff.seenIds,
          lastPolledAt: new Date().toISOString(),
          lastError: '',
        });

        if (seedOnly) {
          this.log(`Watching ${entries.length} existing item(s) on “${title}”. New additions will download automatically.`);
          continue;
        }

        for (const entry of diff.newEntries) {
          const url = playlistEntryUrl(entry, playlist.url);
          this.log(`Auto-queueing new playlist item: ${entry.title}`);
          const defaults = defaultFormatFromSettings(settings);
          await this.enqueueFromUrl(url, {
            mediaType: defaults.mediaType,
            quality: defaults.quality,
            audioFormat: defaults.audioFormat,
            audioBitrate: defaults.audioBitrate,
            metadata: {
              id: entry.id,
              title: entry.title,
              uploader: entry.uploader,
              duration: entry.duration,
              thumbnail: entry.thumbnail,
            },
            source: 'playlist',
            playlistId: playlist.id,
          });
        }
      } catch (error) {
        this.store.updatePlaylist(playlist.id, {
          lastPolledAt: new Date().toISOString(),
          lastError: error.message,
        });
        this.log(`Playlist poll failed: ${error.message}`, 'error');
      }
    }

    this.emit('playlists', this.store.getPlaylists());
  }

  startPolling() {
    this.stopPolling();
    const minutes = Math.max(1, Number(this.settings().pollIntervalMinutes) || 5);
    this.pollTimer = setInterval(() => {
      this.pollPlaylists().catch((error) => this.log(error.message, 'error'));
    }, minutes * 60 * 1000);
    setTimeout(() => {
      this.pollPlaylists().catch((error) => this.log(error.message, 'error'));
    }, 1500);
  }

  stopPolling() {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.pendingQueueTimer) {
      clearTimeout(this.pendingQueueTimer);
      this.pendingQueueTimer = null;
    }
    this.cancelSearch();
  }

  updateSettings(patch) {
    const incoming = patch && typeof patch === 'object' ? { ...patch } : {};
    const normalized = normalizeAppearanceSettings({
      ...this.settings(),
      ...incoming,
    });
    if (Object.prototype.hasOwnProperty.call(incoming, 'concurrency')) {
      incoming.concurrency = normalized.concurrency;
    }
    if (Object.prototype.hasOwnProperty.call(incoming, 'concurrentFragments')) {
      incoming.concurrentFragments = normalized.concurrentFragments;
    }
    if (Object.prototype.hasOwnProperty.call(incoming, 'textSize')) {
      incoming.textSize = normalized.textSize;
    }
    if (Object.prototype.hasOwnProperty.call(incoming, 'imageSize')) {
      incoming.imageSize = normalized.imageSize;
    }
    if (Object.prototype.hasOwnProperty.call(incoming, 'lastPreset')) {
      incoming.lastPreset = normalized.lastPreset;
    }
    if (Object.prototype.hasOwnProperty.call(incoming, 'defaultMediaType')) {
      incoming.defaultMediaType = normalized.defaultMediaType;
    }
    if (Object.prototype.hasOwnProperty.call(incoming, 'defaultVideoQuality')) {
      incoming.defaultVideoQuality = normalized.defaultVideoQuality;
    }
    if (Object.prototype.hasOwnProperty.call(incoming, 'defaultAudioFormat')) {
      incoming.defaultAudioFormat = normalized.defaultAudioFormat;
    }
    if (Object.prototype.hasOwnProperty.call(incoming, 'defaultAudioBitrate')) {
      incoming.defaultAudioBitrate = normalized.defaultAudioBitrate;
    }
    if (Object.prototype.hasOwnProperty.call(incoming, 'autoCheckUpdates')) {
      incoming.autoCheckUpdates = Boolean(incoming.autoCheckUpdates);
    }
    const next = this.store.updateSettings(incoming);
    if (Object.prototype.hasOwnProperty.call(incoming, 'concurrency')) {
      this.queue.setConcurrency(this.settings().concurrency);
    }
    if (incoming.pollIntervalMinutes) this.startPolling();
    this.emit('settings', this.settings());
    this.emit('binaries', this.binaries());
    this.emit('logo', this.logo());
    this.emit('about-meta', this.about());
    return this.settings();
  }

  setCustomLogo(sourcePath) {
    const dest = copyLogoToUserData(sourcePath, this.userDataDir);
    this.updateSettings({ customLogoPath: dest });
    this.log('Custom logo updated.');
    return this.logo();
  }

  resetCustomLogo() {
    clearUserLogoFiles(this.userDataDir);
    this.updateSettings({ customLogoPath: '' });
    this.log('Custom logo reset.');
    return this.logo();
  }

  completedJobFile(filePath) {
    const target = String(filePath || '').trim();
    if (!target || !fs.existsSync(target)) return '';
    const job = this.queue.snapshot().find((item) => item.status === 'done' && item.filePath === target);
    return job ? target : '';
  }

  async importCompletedFile(filePath) {
    const target = this.completedJobFile(filePath);
    if (!target) throw new Error('That completed download is no longer available.');
    const settings = this.settings();
    const imported = await this.resolveBridge.importMedia(target, {
      appendToTimeline: settings.appendToTimeline,
    });
    if (imported.skipped) this.log(imported.reason);
    else if (imported.appended) this.log(`Imported and appended to the timeline: ${path.basename(target)}`);
    else this.log(`Imported into the Media Pool: ${path.basename(target)}`);
    if (imported.reason && imported.imported) this.log(imported.reason, 'warn');
    return imported;
  }

  async checkForUpdates() {
    const settings = this.settings();
    this.lastUpdateCheck = await checkPluginUpdate({
      repoSlug: settings.githubRepo,
      currentVersion: this.config.version,
      platform: this.platform,
      pluginDirWritable: isPluginDirWritable(this.pluginDir),
    });
    this.log(this.lastUpdateCheck.message);
    this.emit('update', this.lastUpdateCheck);
    return this.lastUpdateCheck;
  }

  async maybeAutoCheckUpdates() {
    if (this.settings().autoCheckUpdates === false) return null;
    try {
      return await this.checkForUpdates();
    } catch (error) {
      this.log(`Automatic update check failed: ${error.message}`, 'warn');
      return null;
    }
  }

  async downloadUpdate() {
    if (!this.lastUpdateCheck || !this.lastUpdateCheck.updateAvailable) {
      await this.checkForUpdates();
    }
    if (!this.lastUpdateCheck || !this.lastUpdateCheck.asset) {
      throw new Error('No downloadable update asset is available for this platform.');
    }
    this.log(`Downloading ${this.lastUpdateCheck.asset.name}…`);
    this.lastDownloadedUpdate = await downloadPluginUpdate({
      asset: this.lastUpdateCheck.asset,
      userDataDir: this.userDataDir,
      onProgress: (progress) => this.emit('update-progress', progress),
    });
    this.log(`Downloaded update to ${this.lastDownloadedUpdate}`);
    return {
      path: this.lastDownloadedUpdate,
      update: this.lastUpdateCheck,
    };
  }

  applyDownloadedUpdate() {
    const result = applyPluginUpdate({
      archivePath: this.lastDownloadedUpdate,
      pluginDir: this.pluginDir,
      userDataDir: this.userDataDir,
      platform: this.platform,
    });
    this.log(result.message);
    return result;
  }

  async updateYtDlpBinary() {
    const binaries = this.binaries();
    this.log('Updating yt-dlp…');
    const result = await updateYtDlp({
      currentPath: binaries.ytDlp.found ? binaries.ytDlp.path : '',
      pluginDir: this.pluginDir,
      userDataBinDir: this.userDataBinDir,
      platform: this.platform,
      runSelfUpdate: async (binaryPath) => {
        const spawned = spawnCaptured(binaryPath, ['-U'], {
          env: this.runtimeEnv(),
          platform: this.platform,
          detached: false,
        });
        const done = await spawned.done;
        const output = `${done.stdout || ''}\n${done.stderr || ''}`.trim();
        if (done.code !== 0) throw new Error(output || `yt-dlp -U exited with code ${done.code}`);
        return { output };
      },
      downloadBinary: (url, dest, onProgress) => downloadFile(url, dest, {
        onProgress: onProgress || ((progress) => this.emit('update-progress', progress)),
      }),
      onProgress: (progress) => this.emit('update-progress', progress),
    });
    this.log(result.output || 'yt-dlp update finished.');
    this.emit('binaries', this.binaries());
    return {
      ...result,
      binaries: this.binaries(),
    };
  }
}

module.exports = {
  DownloadEngine,
  defaultDownloadDir,
  legacyDownloadDir,
  resolveDownloadDir,
  resolveGithubRepo,
};
