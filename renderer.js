'use strict';

const api = window.sonomaDLP;
const queueView = window.SonomaQueueView;

const VIDEO_QUALITIES = [
  { value: '2160', label: '2160p (4K)' },
  { value: '1440', label: '1440p' },
  { value: '1080', label: '1080p' },
  { value: '720', label: '720p' },
  { value: '480', label: '480p' },
];

const AUDIO_FORMATS = [
  { value: 'mp3', label: '.mp3' },
  { value: 'wav', label: '.wav' },
  { value: 'm4a', label: '.m4a' },
];

const AUDIO_BITRATES = {
  mp3: ['320', '192', '128'],
  m4a: ['256', '192', '128'],
  wav: [],
};

const ICONS = {
  pin: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9.8 2.4 13.6 6.2"/><path d="M6.2 8.8 3 14l5.2-3.2"/><path d="M8.4 3.8 12.2 7.6 9.6 10.2 5.8 6.4z"/></svg>',
  gear: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="2.2"/><path d="M8 1.8v1.6M8 12.6v1.6M1.8 8h1.6M12.6 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1"/></svg>',
  link: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6.6 9.4 9.4 6.6"/><path d="M7.2 4.8 8.6 3.4a2.4 2.4 0 0 1 3.4 3.4L10.6 8.2"/><path d="M8.8 11.2 7.4 12.6a2.4 2.4 0 1 1-3.4-3.4L5.4 7.8"/></svg>',
  search: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="7" cy="7" r="3.6"/><path d="M10 10.2 13.4 13.6"/></svg>',
  folder: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2.2 4.4h4l1.2 1.4h6.4v6.8H2.2z"/><path d="M2.2 6.2h11.6"/></svg>',
  download: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2.4v7.2"/><path d="M5.2 7.2 8 10l2.8-2.8"/><path d="M3 12.8h10"/></svg>',
  film: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="2.2" y="3.2" width="11.6" height="9.6" rx="1.4"/><path d="M5.2 3.2v9.6M10.8 3.2v9.6M2.2 6.2h3M2.2 9.8h3M10.8 6.2h3M10.8 9.8h3"/></svg>',
  music: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6.2 12.2a1.8 1.8 0 1 1-1.8-1.8"/><path d="M12.4 10.6a1.8 1.8 0 1 1-1.8-1.8"/><path d="M6.2 10.4V4.2l6.2-1.4v7.8"/></svg>',
  reveal: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2.4 6.2h4.2L8 4.6h5.6v7.8H2.4z"/><path d="M2.4 7.6h11.2"/></svg>',
  import: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11.8h10"/><path d="M8 3.2v6.4"/><path d="M5.4 7.2 8 9.8l2.6-2.6"/><path d="M3 13.4h10"/></svg>',
  grip: '<svg viewBox="0 0 16 16" fill="currentColor"><circle cx="5.2" cy="4.2" r="1"/><circle cx="10.8" cy="4.2" r="1"/><circle cx="5.2" cy="8" r="1"/><circle cx="10.8" cy="8" r="1"/><circle cx="5.2" cy="11.8" r="1"/><circle cx="10.8" cy="11.8" r="1"/></svg>',
  stop: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="8" height="8" rx="1.2"/></svg>',
  playlist: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4.2h10M3 8h10M3 11.8h6"/><path d="M11.2 10.4v3.2l2.2-1.6z"/></svg>',
  refresh: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12.8 8A4.8 4.8 0 1 1 11 4.4"/><path d="M12.8 2.8v2.8H10"/></svg>',
  copy: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="5.4" y="5.4" width="7.2" height="7.2" rx="1.2"/><path d="M3.4 10.2V3.8A1.2 1.2 0 0 1 4.6 2.6h6.4"/></svg>',
  close: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>',
  queue: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4.5h10M3 8h10M3 11.5h7"/></svg>',
};

const state = {
  preset: '1080p',
  tab: 'download',
  inputMode: 'link',
  snapshot: null,
  preview: null,
  searchResults: [],
  itemFormats: {},
  logsOpen: false,
  searchToken: 0,
  drafts: { download: '', search: '' },
  updateBannerDismissed: false,
};

const els = {
  modeLabel: document.getElementById('modeLabel'),
  appLogo: document.getElementById('appLogo'),
  appMark: document.getElementById('appMark'),
  pinBtn: document.getElementById('pinBtn'),
  updateBanner: document.getElementById('updateBanner'),
  updateBannerTitle: document.getElementById('updateBannerTitle'),
  updateNotesBtn: document.getElementById('updateNotesBtn'),
  bannerUpdateBtn: document.getElementById('bannerUpdateBtn'),
  dismissUpdateBtn: document.getElementById('dismissUpdateBtn'),
  bannerUpdateProgressWrap: document.getElementById('bannerUpdateProgressWrap'),
  bannerUpdateProgressBar: document.getElementById('bannerUpdateProgressBar'),
  tabStrip: document.getElementById('tabStrip'),
  queueBadge: document.getElementById('queueBadge'),
  playlistBadge: document.getElementById('playlistBadge'),
  activeTray: document.getElementById('activeTray'),
  trayList: document.getElementById('trayList'),
  trayQueueBtn: document.getElementById('trayQueueBtn'),
  composerPane: document.getElementById('composerPane'),
  urlInput: document.getElementById('urlInput'),
  fetchBtn: document.getElementById('fetchBtn'),
  browseBtn: document.getElementById('browseBtn'),
  downloadDirLabel: document.getElementById('downloadDirLabel'),
  presetRow: document.getElementById('presetRow'),
  customBox: document.getElementById('customBox'),
  customResolution: document.getElementById('customResolution'),
  customMode: document.getElementById('customMode'),
  customFormatString: document.getElementById('customFormatString'),
  previewCard: document.getElementById('previewCard'),
  previewThumb: document.getElementById('previewThumb'),
  previewTitle: document.getElementById('previewTitle'),
  previewSub: document.getElementById('previewSub'),
  previewFormat: document.getElementById('previewFormat'),
  previewProgress: document.getElementById('previewProgress'),
  previewProgressTrack: document.getElementById('previewProgressTrack'),
  previewProgressBar: document.getElementById('previewProgressBar'),
  previewProgressLabel: document.getElementById('previewProgressLabel'),
  previewDragHint: document.getElementById('previewDragHint'),
  previewActions: document.getElementById('previewActions'),
  downloadBtn: document.getElementById('downloadBtn'),
  binaryBanner: document.getElementById('binaryBanner'),
  searchSection: document.getElementById('searchSection'),
  searchList: document.getElementById('searchList'),
  queueSection: document.getElementById('queueSection'),
  queueList: document.getElementById('queueList'),
  playlistSection: document.getElementById('playlistSection'),
  playlistHeading: document.getElementById('playlistHeading'),
  playlistInput: document.getElementById('playlistInput'),
  addPlaylistBtn: document.getElementById('addPlaylistBtn'),
  playlistList: document.getElementById('playlistList'),
  statusToggle: document.getElementById('statusToggle'),
  statusCount: document.getElementById('statusCount'),
  statusLine: document.getElementById('statusLine'),
  statusLog: document.getElementById('statusLog'),
  copyBtn: document.getElementById('copyBtn'),
  settingsBtn: document.getElementById('settingsBtn'),
  settingsPanel: document.getElementById('settingsPanel'),
  closeSettingsBtn: document.getElementById('closeSettingsBtn'),
  settingsLogoPreview: document.getElementById('settingsLogoPreview'),
  settingsLogoMark: document.getElementById('settingsLogoMark'),
  logoStatus: document.getElementById('logoStatus'),
  chooseLogoBtn: document.getElementById('chooseLogoBtn'),
  resetLogoBtn: document.getElementById('resetLogoBtn'),
  settingsDownloadDir: document.getElementById('settingsDownloadDir'),
  settingsMediaType: document.getElementById('settingsMediaType'),
  settingsAutoCheckUpdates: document.getElementById('settingsAutoCheckUpdates'),
  settingsBrowseBtn: document.getElementById('settingsBrowseBtn'),
  settingsYtDlp: document.getElementById('settingsYtDlp'),
  settingsFfmpeg: document.getElementById('settingsFfmpeg'),
  browseYtDlpBtn: document.getElementById('browseYtDlpBtn'),
  browseFfmpegBtn: document.getElementById('browseFfmpegBtn'),
  binaryStatus: document.getElementById('binaryStatus'),
  checkBinariesBtn: document.getElementById('checkBinariesBtn'),
  updateYtDlpBtn: document.getElementById('updateYtDlpBtn'),
  ytDlpUpdateStatus: document.getElementById('ytDlpUpdateStatus'),
  currentVersionLabel: document.getElementById('currentVersionLabel'),
  settingsGithubRepo: document.getElementById('settingsGithubRepo'),
  checkUpdatesBtn: document.getElementById('checkUpdatesBtn'),
  pluginUpdateStatus: document.getElementById('pluginUpdateStatus'),
  releaseNotes: document.getElementById('releaseNotes'),
  updateProgressWrap: document.getElementById('updateProgressWrap'),
  updateProgressBar: document.getElementById('updateProgressBar'),
  downloadUpdateBtn: document.getElementById('downloadUpdateBtn'),
  revealUpdateBtn: document.getElementById('revealUpdateBtn'),
  applyUpdateBtn: document.getElementById('applyUpdateBtn'),
  settingsConcurrency: document.getElementById('settingsConcurrency'),
  settingsFragments: document.getElementById('settingsFragments'),
  settingsTextSize: document.getElementById('settingsTextSize'),
  settingsImageSize: document.getElementById('settingsImageSize'),
  settingsPoll: document.getElementById('settingsPoll'),
  settingsAutoImport: document.getElementById('settingsAutoImport'),
  settingsAppend: document.getElementById('settingsAppend'),
  settingsCleanup: document.getElementById('settingsCleanup'),
  settingsExisting: document.getElementById('settingsExisting'),
  saveSettingsBtn: document.getElementById('saveSettingsBtn'),
  aboutBtn: document.getElementById('aboutBtn'),
  aboutPanel: document.getElementById('aboutPanel'),
  aboutIcon: document.getElementById('aboutIcon'),
  aboutWordmark: document.getElementById('aboutWordmark'),
  aboutName: document.getElementById('aboutName'),
  aboutVersion: document.getElementById('aboutVersion'),
  aboutDescription: document.getElementById('aboutDescription'),
  closeAboutBtn: document.getElementById('closeAboutBtn'),
  clearFinishedBtn: document.getElementById('clearFinishedBtn'),
};

function icon(name) {
  return `<span class="ico" aria-hidden="true">${ICONS[name] || ''}</span>`;
}

function labeled(iconName, text) {
  return `${icon(iconName)}<span class="label">${escapeHtml(text)}</span>`;
}

function decorateStaticChrome() {
  els.settingsBtn.innerHTML = icon('gear');
  els.closeSettingsBtn.innerHTML = icon('close');
  els.browseBtn.innerHTML = labeled('folder', 'Browse');
  els.copyBtn.innerHTML = labeled('copy', 'Copy');
  els.updateYtDlpBtn.innerHTML = labeled('refresh', 'Update yt-dlp');
  els.checkUpdatesBtn.innerHTML = labeled('refresh', 'Check for Updates');
  if (els.dismissUpdateBtn) els.dismissUpdateBtn.innerHTML = icon('close');
  els.playlistHeading.innerHTML = `${icon('playlist')}<span>Watched playlists</span> <span class="info" title="Anything added to a playlist you watch downloads on its own, in the background.">!</span>`;
  const downloadTab = els.tabStrip.querySelector('[data-tab="download"]');
  const searchTab = els.tabStrip.querySelector('[data-tab="search"]');
  const queueTab = els.tabStrip.querySelector('[data-tab="queue"]');
  const playlistTab = els.tabStrip.querySelector('[data-tab="playlists"]');
  if (downloadTab) downloadTab.innerHTML = labeled('link', 'Download');
  if (searchTab) searchTab.innerHTML = labeled('search', 'Search');
  if (queueTab) queueTab.innerHTML = `${labeled('queue', 'Queue')} <span class="tab-badge" id="queueBadge">0</span>`;
  if (playlistTab) playlistTab.innerHTML = `${labeled('playlist', 'Playlists')} <span class="tab-badge hidden" id="playlistBadge">0</span>`;
  els.queueBadge = document.getElementById('queueBadge');
  els.playlistBadge = document.getElementById('playlistBadge');
}

function currentSettings() {
  return (state.snapshot && state.snapshot.settings) || {};
}

function defaultItemFormat() {
  const settings = currentSettings();
  const mediaType = settings.defaultMediaType === 'audio' ? 'audio' : 'video';
  const quality = settings.defaultVideoQuality || '1080';
  const audioFormat = AUDIO_BITRATES[settings.defaultAudioFormat] ? settings.defaultAudioFormat : 'mp3';
  const audioBitrate = audioFormat === 'wav'
    ? ''
    : (settings.defaultAudioBitrate || (AUDIO_BITRATES[audioFormat][0] || '320'));
  if (mediaType === 'audio') {
    return { mediaType: 'audio', quality, audioFormat, audioBitrate };
  }
  if (state.preset === 'custom') {
    const mode = els.customMode.value;
    if (mode === 'mp3' || mode === 'wav' || mode === 'm4a') {
      return {
        mediaType: 'audio',
        quality,
        audioFormat: mode,
        audioBitrate: mode === 'wav' ? '' : (AUDIO_BITRATES[mode][0] || ''),
      };
    }
    return {
      mediaType: 'video',
      quality: els.customResolution.value || quality,
      audioFormat,
      audioBitrate,
    };
  }
  return { mediaType: 'video', quality, audioFormat, audioBitrate };
}

function presetFromSettings(settings = currentSettings()) {
  if (settings.defaultMediaType === 'audio') {
    return settings.defaultAudioFormat || 'mp3';
  }
  if (settings.defaultVideoQuality && settings.defaultVideoQuality !== '1080') return 'custom';
  return '1080p';
}

function itemFormat(id) {
  if (!state.itemFormats[id]) state.itemFormats[id] = defaultItemFormat();
  return state.itemFormats[id];
}

function customPayload() {
  return {
    customResolution: els.customResolution.value,
    customMode: els.customMode.value,
    customFormatString: els.customFormatString.value.trim(),
  };
}

function enqueuePayload(url, metadata, format) {
  const choice = format || defaultItemFormat();
  if (state.preset === 'custom' && els.customFormatString.value.trim() && choice.mediaType === 'video') {
    return {
      url,
      preset: 'custom',
      custom: customPayload(),
      metadata,
    };
  }
  return {
    url,
    metadata,
    mediaType: choice.mediaType,
    quality: choice.quality,
    audioFormat: choice.audioFormat,
    audioBitrate: choice.audioBitrate,
  };
}

function setBusy(button, busy, label) {
  button.disabled = busy;
  if (!label) return;
  const iconName = button.id === 'fetchBtn'
    ? (state.tab === 'search' ? 'search' : 'download')
    : button.id === 'checkUpdatesBtn' || button.id === 'updateYtDlpBtn'
      ? 'refresh'
      : '';
  button.innerHTML = iconName ? labeled(iconName, label) : escapeHtml(label);
}

function looksLikeMediaUrl(value) {
  const text = String(value || '').trim();
  if (!text) return false;
  if (/^https?:\/\//i.test(text)) return true;
  return /^(?:www\.)?(?:youtube\.com|youtu\.be|m\.youtube\.com|music\.youtube\.com|tiktok\.com|vm\.tiktok\.com|vimeo\.com)\b/i.test(text);
}

function currentJobs() {
  return (state.snapshot && state.snapshot.queue) || [];
}

function jobFor(match) {
  return queueView.latestJobFor(currentJobs(), match);
}

function renderMode(snapshot) {
  const resolve = snapshot.resolve || {};
  els.modeLabel.textContent = resolve.connected
    ? 'Connected to DaVinci Resolve'
    : 'Standalone preview mode';
  els.modeLabel.classList.toggle('connected', Boolean(resolve.connected));
}

function applyAppearance(settings) {
  document.documentElement.dataset.textSize = settings && settings.textSize ? settings.textSize : 'default';
  document.documentElement.dataset.imageSize = settings && settings.imageSize ? settings.imageSize : 'medium';
}

function applyPreset(preset) {
  const allowed = ['1080p', 'mp3', 'wav', 'm4a', 'custom'];
  const next = allowed.includes(preset) ? preset : '1080p';
  state.preset = next;
  [...els.presetRow.querySelectorAll('.pill')].forEach((pill) => {
    pill.classList.toggle('active', pill.dataset.preset === state.preset);
  });
  els.customBox.classList.toggle('hidden', state.preset !== 'custom');
}

function renderLogo(logo) {
  const src = logo && logo.dataUrl ? logo.dataUrl : '';
  const targets = [
    [els.appLogo, els.appMark],
    [els.settingsLogoPreview, els.settingsLogoMark],
  ];
  for (const [image, mark] of targets) {
    if (src) {
      image.src = src;
      image.classList.remove('hidden');
      mark.classList.add('hidden');
    } else {
      image.removeAttribute('src');
      image.classList.add('hidden');
      mark.classList.remove('hidden');
    }
  }
  if (!logo || logo.source === 'placeholder') {
    els.logoStatus.textContent = 'Using the neutral placeholder. Drop assets/icon.svg or assets/logo.svg into the plugin folder, or choose an image.';
  } else if (logo.source === 'bundled') {
    els.logoStatus.textContent = 'Using the SonomaDLP logo. Choose an image to override it.';
  } else {
    els.logoStatus.textContent = 'Using your custom logo.';
  }
}

function renderAbout(about) {
  const info = about || {};
  const custom = info.customLogoDataUrl || '';
  const wordmarkSrc = custom ? '' : (info.wordmarkDataUrl || '');
  const iconSrc = custom || (!wordmarkSrc ? (info.iconDataUrl || '') : '');
  if (iconSrc) {
    els.aboutIcon.src = iconSrc;
    els.aboutIcon.classList.remove('hidden');
  } else {
    els.aboutIcon.removeAttribute('src');
    els.aboutIcon.classList.add('hidden');
  }
  if (wordmarkSrc) {
    els.aboutWordmark.src = wordmarkSrc;
    els.aboutWordmark.classList.remove('hidden');
    els.aboutName.classList.add('hidden');
  } else {
    els.aboutWordmark.classList.add('hidden');
    els.aboutWordmark.removeAttribute('src');
    els.aboutName.classList.remove('hidden');
  }
  els.aboutName.textContent = info.name || 'SonomaDLP';
  els.aboutVersion.textContent = `Version ${info.version || '1.0.0'}`;
  els.aboutDescription.textContent = info.description || '';
}

function openAbout(about) {
  renderAbout(about || (state.snapshot && state.snapshot.about));
  els.aboutPanel.classList.remove('hidden');
}

function renderPin(settings) {
  const enabled = Boolean(settings && settings.alwaysOnTop);
  els.pinBtn.classList.toggle('active', enabled);
  els.pinBtn.classList.toggle('pinned', enabled);
  els.pinBtn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
  els.pinBtn.title = enabled ? 'Always on top' : 'Keep on top';
  els.pinBtn.innerHTML = labeled('pin', enabled ? 'Pinned' : 'Pin');
}

function renderBinaries(binaries) {
  const missing = [];
  if (!binaries.ytDlp.found) missing.push('yt-dlp');
  if (!binaries.ffmpeg.found) missing.push('ffmpeg');
  if (missing.length) {
    els.binaryBanner.classList.remove('hidden');
    els.binaryBanner.textContent = `${missing.join(' and ')} ${missing.length > 1 ? 'are' : 'is'} missing. Open Settings to update yt-dlp or point to the binaries.`;
  } else {
    els.binaryBanner.classList.add('hidden');
  }

  els.binaryStatus.textContent = [
    binaries.ytDlp.found
      ? `yt-dlp: ${binaries.ytDlp.path} (${binaries.ytDlp.source})`
      : 'yt-dlp: not found. Install it or set a path above.',
    binaries.ffmpeg.found
      ? `ffmpeg: ${binaries.ffmpeg.path} (${binaries.ffmpeg.source})`
      : 'ffmpeg: not found. Install it or set a path above.',
    binaries.ready ? 'Ready to download.' : 'Install the missing tools, then check again.',
  ].join('\n');
}

function renderSettings(settings) {
  els.downloadDirLabel.textContent = `Saving to ${settings.downloadDir}`;
  els.settingsDownloadDir.value = settings.downloadDir || '';
  els.settingsYtDlp.value = settings.ytDlpPath || '';
  els.settingsFfmpeg.value = settings.ffmpegPath || '';
  els.settingsConcurrency.value = settings.concurrency || 2;
  els.settingsFragments.value = String(settings.concurrentFragments || 4);
  els.settingsTextSize.value = settings.textSize || 'default';
  els.settingsImageSize.value = settings.imageSize || 'medium';
  els.settingsPoll.value = settings.pollIntervalMinutes || 5;
  els.settingsAutoImport.checked = Boolean(settings.autoImport);
  els.settingsAppend.checked = Boolean(settings.appendToTimeline);
  els.settingsCleanup.checked = Boolean(settings.cleanupPartialOnCancel);
  els.settingsExisting.checked = Boolean(settings.downloadExistingOnWatch);
  els.customResolution.value = settings.customResolution || '1080';
  els.customMode.value = settings.customMode || 'video';
  els.customFormatString.value = settings.customFormatString || '';
  els.settingsGithubRepo.value = settings.githubRepo || 'PascAW/SonomaDLP';
  if (els.settingsAutoCheckUpdates) {
    els.settingsAutoCheckUpdates.checked = settings.autoCheckUpdates !== false;
  }
  renderMediaTypeControl(settings.defaultMediaType || 'video');
  applyAppearance(settings);
  applyPreset(presetFromSettings(settings));
  if (settings.defaultVideoQuality) els.customResolution.value = settings.defaultVideoQuality;
  renderPin(settings);
}

function renderMediaTypeControl(mediaType) {
  if (!els.settingsMediaType) return;
  const next = mediaType === 'audio' ? 'audio' : 'video';
  [...els.settingsMediaType.querySelectorAll('[data-media-type]')].forEach((button) => {
    const active = button.dataset.mediaType === next;
    button.classList.toggle('active', active);
    button.setAttribute('aria-checked', active ? 'true' : 'false');
  });
}

function renderUpdateBanner(snapshot) {
  const update = snapshot && snapshot.update;
  const available = Boolean(update && update.updateAvailable && !state.updateBannerDismissed);
  els.updateBanner.classList.toggle('hidden', !available);
  if (!available) return;
  els.updateBannerTitle.textContent = `SonomaDLP ${update.latestVersion} is available.`;
  els.updateNotesBtn.classList.toggle('hidden', !update.htmlUrl);
}

function renderUpdateState(snapshot) {
  const config = snapshot.config || {};
  els.currentVersionLabel.textContent = `Current version ${config.version || '1.0.0'}`;
  renderUpdateBanner(snapshot);
  const update = snapshot.update;
  if (!update) {
    els.pluginUpdateStatus.textContent = 'Check GitHub Releases for a newer SonomaDLP build.';
    return;
  }
  els.pluginUpdateStatus.textContent = update.message || '';
  if (update.notes) {
    els.releaseNotes.textContent = update.notes;
    els.releaseNotes.classList.remove('hidden');
  } else {
    els.releaseNotes.classList.add('hidden');
  }
  els.downloadUpdateBtn.classList.toggle('hidden', !update.updateAvailable || !update.asset);
  const downloaded = snapshot.downloadedUpdate;
  els.revealUpdateBtn.classList.toggle('hidden', !downloaded);
  els.applyUpdateBtn.classList.toggle('hidden', !downloaded);
  if (downloaded && update.installMode === 'installer') {
    els.applyUpdateBtn.textContent = 'Open installer';
  } else {
    els.applyUpdateBtn.textContent = 'Apply update';
  }
}

function setUpdateProgress(progress) {
  els.updateProgressWrap.classList.remove('hidden');
  els.bannerUpdateProgressWrap.classList.remove('hidden');
  const percent = Math.max(0, Math.min(100, progress && progress.percent ? progress.percent : 0));
  els.updateProgressBar.style.width = `${percent}%`;
  els.bannerUpdateProgressBar.style.width = `${percent}%`;
}

function optionList(options, selected) {
  return options.map((option) => {
    const value = typeof option === 'string' ? option : option.value;
    const label = typeof option === 'string' ? option : option.label;
    return `<option value="${escapeAttr(value)}"${value === selected ? ' selected' : ''}>${escapeHtml(label)}</option>`;
  }).join('');
}

function formatPickerHtml(id, format) {
  const choice = format || defaultItemFormat();
  const bitrates = AUDIO_BITRATES[choice.audioFormat] || [];
  return `
    <div class="item-format" data-format-id="${escapeAttr(id)}">
      <span class="format-kind">${icon(choice.mediaType === 'audio' ? 'music' : 'film')}</span>
      <select data-format-field="mediaType">
        <option value="video"${choice.mediaType === 'video' ? ' selected' : ''}>Video</option>
        <option value="audio"${choice.mediaType === 'audio' ? ' selected' : ''}>Audio</option>
      </select>
      ${choice.mediaType === 'audio'
        ? `<select data-format-field="audioFormat">${optionList(AUDIO_FORMATS, choice.audioFormat)}</select>
           ${bitrates.length ? `<select data-format-field="audioBitrate">${optionList(bitrates.map((value) => ({ value, label: `${value} kbps` })), choice.audioBitrate)}</select>` : ''}`
        : `<select data-format-field="quality">${optionList(VIDEO_QUALITIES, choice.quality)}</select>`}
    </div>
  `;
}

function progressBarHtml(percent, done) {
  const width = Math.max(0, Math.min(100, Number(percent) || 0));
  return `<div class="progress${done ? ' done' : ''}"><span data-percent="${width}"></span></div>`;
}

function paintProgress(root = document) {
  root.querySelectorAll('.progress > span[data-percent]').forEach((bar) => {
    bar.style.width = `${bar.dataset.percent}%`;
  });
}

function dragHintHtml() {
  return `<div class="drag-hint">${icon('grip')}<span>Drag to timeline</span></div>`;
}

function jobFoot(job) {
  if (!job) return '';
  return queueView.progressLabel(job);
}

function doneActionsHtml(job) {
  return `
    <button class="btn small" data-reveal="${escapeAttr(job.filePath)}">${labeled('reveal', 'Reveal')}</button>
    <button class="btn small success" data-import="${escapeAttr(job.filePath)}">${labeled('import', 'Import')}</button>
  `;
}

function cardActionsHtml(job, downloadAttr) {
  const phase = queueView.cardPhase(job);
  if (phase === 'active') {
    return `<button class="btn small cancel" data-cancel="${escapeAttr(job.id)}">${labeled('stop', 'Cancel')}</button>`;
  }
  if (phase === 'done' && job.filePath) {
    return doneActionsHtml(job);
  }
  if (phase === 'retry') {
    return `<button class="btn small" data-retry="${escapeAttr(job.id)}">${labeled('refresh', 'Retry')}</button>`;
  }
  return `<button class="btn primary small" ${downloadAttr}>${labeled('download', 'Download')}</button>`;
}

function inlineProgressHtml(job) {
  const phase = queueView.cardPhase(job);
  if (phase !== 'active' && phase !== 'done') return '';
  const percent = Math.max(0, Math.min(100, job.percent || (phase === 'done' ? 100 : 0)));
  return `
    <div class="inline-progress">
      ${progressBarHtml(percent, phase === 'done')}
      <div class="job-foot">${escapeHtml(jobFoot(job))}</div>
    </div>
  `;
}

function renderTray(jobs) {
  const items = queueView.trayJobs(jobs, 3);
  const hideTray = state.tab === 'queue' || !items.length;
  els.activeTray.classList.toggle('hidden', hideTray);
  if (!items.length) {
    els.trayList.innerHTML = '';
    return;
  }
  els.trayList.innerHTML = items.map((job) => {
    const canDrag = job.status === 'done' && job.filePath;
    const percent = Math.max(0, Math.min(100, job.percent || (job.status === 'done' ? 100 : 0)));
    return `
      <article class="tray-item${canDrag ? ' draggable' : ''}" ${canDrag ? `draggable="true" data-drag-file="${escapeAttr(job.filePath)}"` : ''}>
        <div class="tray-meta">
          <div class="job-title">${escapeHtml(job.title)}</div>
          ${progressBarHtml(percent, job.status === 'done')}
          <div class="job-foot">${escapeHtml(jobFoot(job))}</div>
          ${canDrag ? dragHintHtml() : ''}
        </div>
        <div class="card-actions">
          ${job.status === 'running' || job.status === 'queued'
            ? `<button class="btn small cancel" data-cancel="${escapeAttr(job.id)}">${labeled('stop', 'Cancel')}</button>`
            : canDrag ? doneActionsHtml(job) : ''}
        </div>
      </article>
    `;
  }).join('');
  paintProgress(els.trayList);
}

function renderBadges(jobs, playlists) {
  els.queueBadge.textContent = String(queueView.queueBadgeCount(jobs));
  const watched = (playlists || []).length;
  els.playlistBadge.textContent = String(watched);
  els.playlistBadge.classList.toggle('hidden', watched === 0);
}

function renderSearchResults(results) {
  state.searchResults = results || [];
  if (!state.searchResults.length) {
    els.searchList.innerHTML = '<div class="empty">Search YouTube to see matching videos.</div>';
    return;
  }
  els.searchList.innerHTML = state.searchResults.map((item) => {
    const job = jobFor({ videoId: item.id, url: item.url });
    const phase = queueView.cardPhase(job);
    const canDrag = phase === 'done' && job.filePath;
    const thumb = item.thumbnail
      ? `<img class="job-thumb" src="${escapeAttr(item.thumbnail)}" alt="" />`
      : '<div class="job-thumb"></div>';
    const sub = [item.uploader, item.duration].filter(Boolean).join(' · ');
    return `
      <article class="search-item${canDrag ? ' draggable' : ''}" ${canDrag ? `draggable="true" data-drag-file="${escapeAttr(job.filePath)}"` : ''}>
        ${thumb}
        <div class="search-body">
          <div class="job-title">${escapeHtml(item.title)}</div>
          <div class="job-sub">${escapeHtml(sub)}</div>
          ${formatPickerHtml(item.id, itemFormat(item.id))}
          ${inlineProgressHtml(job)}
          ${canDrag ? dragHintHtml() : ''}
        </div>
        <div class="card-actions">
          ${cardActionsHtml(job, `data-download-result="${escapeAttr(item.id)}"`)}
        </div>
      </article>
    `;
  }).join('');
  paintProgress(els.searchList);
}

function renderPreviewJob() {
  if (!state.preview) return;
  const job = jobFor({
    videoId: state.preview.metadata && state.preview.metadata.id,
    url: state.preview.url,
  });
  const phase = queueView.cardPhase(job);
  const canDrag = phase === 'done' && job && job.filePath;
  els.previewCard.classList.toggle('draggable', Boolean(canDrag));
  if (canDrag) {
    els.previewCard.setAttribute('draggable', 'true');
    els.previewCard.dataset.dragFile = job.filePath;
  } else {
    els.previewCard.removeAttribute('draggable');
    delete els.previewCard.dataset.dragFile;
  }
  if (phase === 'active' || phase === 'done') {
    els.previewProgress.classList.remove('hidden');
    els.previewProgressTrack.classList.toggle('done', phase === 'done');
    els.previewProgressBar.style.width = `${Math.max(0, Math.min(100, job.percent || (phase === 'done' ? 100 : 0)))}%`;
    els.previewProgressLabel.textContent = jobFoot(job);
  } else {
    els.previewProgress.classList.add('hidden');
    els.previewProgressTrack.classList.remove('done');
  }
  if (canDrag) {
    els.previewDragHint.classList.remove('hidden');
    els.previewDragHint.innerHTML = `${icon('grip')}<span>Drag to timeline</span>`;
  } else {
    els.previewDragHint.classList.add('hidden');
    els.previewDragHint.innerHTML = '';
  }
  els.previewActions.innerHTML = cardActionsHtml(job, 'id="downloadBtn"');
  const downloadBtn = document.getElementById('downloadBtn');
  if (downloadBtn) els.downloadBtn = downloadBtn;
}

function renderQueue(jobs) {
  renderTray(jobs);
  renderBadges(jobs, state.snapshot && state.snapshot.playlists);
  if (state.searchResults.length) renderSearchResults(state.searchResults);
  renderPreviewJob();
  if (!jobs.length) {
    els.queueList.innerHTML = '<div class="empty">No downloads yet. Fetch a link to get started.</div>';
    return;
  }

  els.queueList.innerHTML = jobs.map((job) => {
    const thumb = job.thumbnail
      ? `<img class="job-thumb" src="${escapeAttr(job.thumbnail)}" alt="" />`
      : '<div class="job-thumb"></div>';
    const canDrag = job.status === 'done' && job.filePath;
    let action = '';
    if (job.status === 'running' || job.status === 'queued') {
      action = `<button class="btn small cancel" data-cancel="${escapeAttr(job.id)}">${labeled('stop', 'Cancel')}</button>`;
    } else if (job.status === 'failed' || job.status === 'canceled') {
      action = `<button class="btn small" data-retry="${escapeAttr(job.id)}">${labeled('refresh', 'Retry')}</button>`;
    } else if (canDrag) {
      action = doneActionsHtml(job);
    }
    const sub = [job.uploader, job.duration, job.formatLabel].filter(Boolean).join(' · ');
    return `
      <article class="job${canDrag ? ' draggable' : ''}${job.status === 'done' ? ' done' : ''}" ${canDrag ? `draggable="true" data-drag-file="${escapeAttr(job.filePath)}"` : ''}>
        <div class="job-top">
          ${thumb}
          <div class="job-body">
            <div class="job-title">${escapeHtml(job.title)}</div>
            <div class="job-sub">${escapeHtml(sub)}</div>
          </div>
          <div class="job-actions">
            <div class="badge-status ${escapeAttr(job.status)}">${escapeHtml(job.status)}</div>
            ${action}
          </div>
        </div>
        ${progressBarHtml(job.percent || (job.status === 'done' ? 100 : 0), job.status === 'done')}
        <div class="job-foot ${job.status === 'failed' ? 'error-text' : ''}">${escapeHtml(jobFoot(job))}</div>
        ${canDrag ? dragHintHtml() : ''}
      </article>
    `;
  }).join('');
  paintProgress(els.queueList);
}

function renderPlaylists(playlists) {
  renderBadges(currentJobs(), playlists);
  if (!playlists.length) {
    els.playlistList.innerHTML = '<div class="empty">No playlists watched yet.</div>';
    return;
  }
  els.playlistList.innerHTML = playlists.map((playlist) => `
    <div class="playlist-item">
      <div class="playlist-meta">
        <div class="playlist-title">${escapeHtml(playlist.title || playlist.url)}</div>
        <div class="job-sub">${escapeHtml(playlist.lastError || playlist.url)}</div>
      </div>
      <button class="btn small" data-remove-playlist="${escapeAttr(playlist.id)}">Remove</button>
    </div>
  `).join('');
}

function renderLogs(logs) {
  els.statusCount.textContent = String(logs.length);
  const latest = logs.length ? logs[logs.length - 1].message : 'Ready';
  els.statusLine.textContent = latest;
  els.statusLog.textContent = logs
    .map((entry) => `[${entry.ts}] ${entry.message}`)
    .join('\n');
  els.statusLog.classList.toggle('hidden', !state.logsOpen);
}

function renderPreviewFormat() {
  if (!state.preview) {
    els.previewFormat.innerHTML = '';
    return;
  }
  els.previewFormat.innerHTML = formatPickerHtml('preview', itemFormat('preview'));
}

function renderAll(snapshot) {
  state.snapshot = snapshot;
  renderMode(snapshot);
  renderSettings(snapshot.settings);
  renderLogo(snapshot.logo);
  renderAbout(snapshot.about);
  renderBinaries(snapshot.binaries);
  renderQueue(snapshot.queue || []);
  renderPlaylists(snapshot.playlists || []);
  renderLogs(snapshot.logs || []);
  renderUpdateState(snapshot);
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/'/g, '&#39;');
}

function setTab(tab) {
  const next = ['download', 'search', 'queue', 'playlists'].includes(tab) ? tab : 'download';
  if (state.tab === 'download' || state.tab === 'search') {
    state.drafts[state.tab] = els.urlInput.value;
  }
  state.tab = next;
  state.inputMode = next === 'search' ? 'search' : 'link';
  document.body.dataset.tab = next;
  [...els.tabStrip.querySelectorAll('[data-tab]')].forEach((button) => {
    button.classList.toggle('active', button.dataset.tab === next);
  });
  const showComposer = next === 'download' || next === 'search';
  els.composerPane.classList.toggle('hidden', !showComposer);
  els.searchSection.classList.toggle('hidden', next !== 'search');
  els.queueSection.classList.toggle('hidden', next !== 'queue');
  els.playlistSection.classList.toggle('hidden', next !== 'playlists');
  if (next === 'search') {
    els.urlInput.placeholder = 'Search YouTube...';
    els.urlInput.title = 'Search YouTube...';
    els.urlInput.value = state.drafts.search || '';
    els.fetchBtn.innerHTML = labeled('search', 'Search');
    els.previewCard.classList.add('hidden');
  } else if (next === 'download') {
    els.urlInput.placeholder = 'Paste a YouTube or TikTok link...';
    els.urlInput.title = 'Paste a YouTube or TikTok link...';
    els.urlInput.value = state.drafts.download || '';
    els.fetchBtn.innerHTML = labeled('download', 'Fetch');
    if (state.preview) els.previewCard.classList.remove('hidden');
  }
  renderTray(currentJobs());
}

async function refresh() {
  renderAll(await api.snapshot());
}

async function fetchPreview() {
  const url = els.urlInput.value.trim();
  if (!url) return;
  setBusy(els.fetchBtn, true, '…');
  try {
    const metadata = await api.fetch(url);
    state.preview = { url, metadata };
    state.itemFormats.preview = defaultItemFormat();
    els.previewCard.classList.remove('hidden');
    els.previewTitle.textContent = metadata.title;
    els.previewSub.textContent = [metadata.uploader, metadata.duration, metadata.extractor].filter(Boolean).join(' · ');
    renderPreviewFormat();
    if (metadata.thumbnail) {
      els.previewThumb.src = metadata.thumbnail;
      els.previewThumb.classList.remove('hidden');
    } else {
      els.previewThumb.removeAttribute('src');
    }
    renderPreviewJob();
  } catch (error) {
    state.preview = null;
    els.previewCard.classList.add('hidden');
    alert(error.message || String(error));
  } finally {
    setBusy(els.fetchBtn, false, state.tab === 'search' ? 'Search' : 'Fetch');
    await refresh();
  }
}

async function runSearch() {
  const query = els.urlInput.value.trim();
  if (!query) return;
  const token = ++state.searchToken;
  setBusy(els.fetchBtn, true, '…');
  try {
    const results = await api.search(query);
    if (token !== state.searchToken) return;
    renderSearchResults(results);
  } catch (error) {
    if (token !== state.searchToken) return;
    if (error && /canceled/i.test(error.message || '')) return;
    renderSearchResults([]);
    alert(error.message || String(error));
  } finally {
    if (token === state.searchToken) {
      setBusy(els.fetchBtn, false, state.tab === 'search' ? 'Search' : 'Fetch');
      await refresh();
    }
  }
}

let searchDebounce = null;
function submitInput() {
  const value = els.urlInput.value.trim();
  if (!value) return;
  if (state.tab === 'search' || !looksLikeMediaUrl(value)) {
    if (state.tab !== 'search') setTab('search');
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => {
      runSearch();
    }, 180);
    return;
  }
  fetchPreview();
}

async function enqueueCurrent() {
  const url = (state.preview && state.preview.url) || els.urlInput.value.trim();
  if (!url) return;
  try {
    await api.enqueue(enqueuePayload(
      url,
      state.preview ? state.preview.metadata : undefined,
      itemFormat('preview')
    ));
  } catch (error) {
    alert(error.message || String(error));
  }
  await refresh();
}

async function enqueueSearchResult(id) {
  const item = state.searchResults.find((entry) => entry.id === id);
  if (!item) return;
  try {
    await api.enqueue(enqueuePayload(item.url, {
      id: item.id,
      title: item.title,
      uploader: item.uploader,
      duration: item.duration,
      thumbnail: item.thumbnail,
      url: item.url,
    }, itemFormat(item.id)));
  } catch (error) {
    alert(error.message || String(error));
  }
  await refresh();
}

function updateFormatFromControl(select) {
  const wrap = select.closest('[data-format-id]');
  if (!wrap) return;
  const id = wrap.dataset.formatId;
  const format = { ...itemFormat(id) };
  format[select.dataset.formatField] = select.value;
  if (select.dataset.formatField === 'audioFormat') {
    const bitrates = AUDIO_BITRATES[select.value] || [];
    format.audioBitrate = bitrates[0] || '';
  }
  if (select.dataset.formatField === 'mediaType' && select.value === 'audio' && !format.audioFormat) {
    format.audioFormat = 'mp3';
    format.audioBitrate = '320';
  }
  state.itemFormats[id] = format;
  if (id === 'preview') renderPreviewFormat();
  else renderSearchResults(state.searchResults);
}

async function persistAppearance() {
  const settings = await api.updateSettings({
    textSize: els.settingsTextSize.value,
    imageSize: els.settingsImageSize.value,
    concurrentFragments: Number(els.settingsFragments.value) || 4,
    concurrency: Number(els.settingsConcurrency.value) || 2,
  });
  if (state.snapshot) state.snapshot.settings = settings;
  applyAppearance(settings);
}

async function handleJobAction(event) {
  const cancelBtn = event.target.closest('[data-cancel]');
  const retryBtn = event.target.closest('[data-retry]');
  const revealBtn = event.target.closest('[data-reveal]');
  const importBtn = event.target.closest('[data-import]');
  const downloadBtn = event.target.closest('[data-download-result], #downloadBtn');
  if (downloadBtn && downloadBtn.id === 'downloadBtn') {
    await enqueueCurrent();
    return true;
  }
  if (downloadBtn && downloadBtn.dataset.downloadResult) {
    await enqueueSearchResult(downloadBtn.dataset.downloadResult);
    return true;
  }
  const cancelId = cancelBtn && cancelBtn.dataset.cancel;
  const retryId = retryBtn && retryBtn.dataset.retry;
  const revealPath = revealBtn && revealBtn.dataset.reveal;
  const importPath = importBtn && importBtn.dataset.import;
  if (cancelId) await api.cancel(cancelId);
  if (retryId) await api.retry(retryId);
  if (revealPath) await api.revealPath(revealPath);
  if (importPath) {
    try {
      await api.importFile(importPath);
    } catch (error) {
      alert(error.message || String(error));
    }
  }
  if (cancelId || retryId || revealPath || importPath) {
    await refresh();
    return true;
  }
  return false;
}

function bindDrag(root) {
  root.addEventListener('dragstart', (event) => {
    const card = event.target.closest('[data-drag-file]');
    if (!card) return;
    event.preventDefault();
    api.startDrag(card.dataset.dragFile);
  });
}

els.tabStrip.addEventListener('click', (event) => {
  const button = event.target.closest('[data-tab]');
  if (!button) return;
  setTab(button.dataset.tab);
});

els.presetRow.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-preset]');
  if (!button) return;
  applyPreset(button.dataset.preset);
  state.itemFormats.preview = defaultItemFormat();
  renderPreviewFormat();
  const settings = await api.updateSettings({ lastPreset: state.preset });
  if (state.snapshot) state.snapshot.settings = settings;
});

els.fetchBtn.addEventListener('click', submitInput);
els.urlInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') submitInput();
});

els.browseBtn.addEventListener('click', async () => {
  await api.browseDirectory();
  await refresh();
});

els.previewFormat.addEventListener('change', (event) => {
  if (event.target.matches('select')) updateFormatFromControl(event.target);
});

els.searchList.addEventListener('change', (event) => {
  if (event.target.matches('select')) updateFormatFromControl(event.target);
});

els.searchList.addEventListener('click', (event) => {
  handleJobAction(event);
});
els.previewCard.addEventListener('click', (event) => {
  handleJobAction(event);
});
els.queueList.addEventListener('click', (event) => {
  handleJobAction(event);
});
els.trayList.addEventListener('click', (event) => {
  handleJobAction(event);
});

bindDrag(els.queueList);
bindDrag(els.searchList);
bindDrag(els.previewCard);
bindDrag(els.trayList);

els.clearFinishedBtn.addEventListener('click', async () => {
  await api.clearFinished();
  await refresh();
});

els.trayQueueBtn.addEventListener('click', () => setTab('queue'));

els.addPlaylistBtn.addEventListener('click', async () => {
  const url = els.playlistInput.value.trim();
  if (!url) return;
  await api.addPlaylist(url);
  els.playlistInput.value = '';
  await refresh();
});

els.playlistInput.addEventListener('keydown', async (event) => {
  if (event.key !== 'Enter') return;
  const url = els.playlistInput.value.trim();
  if (!url) return;
  await api.addPlaylist(url);
  els.playlistInput.value = '';
  await refresh();
});

els.playlistList.addEventListener('click', async (event) => {
  const id = event.target.dataset.removePlaylist;
  if (!id) return;
  await api.removePlaylist(id);
  await refresh();
});

els.statusToggle.addEventListener('click', () => {
  state.logsOpen = !state.logsOpen;
  els.statusLog.classList.toggle('hidden', !state.logsOpen);
});

els.copyBtn.addEventListener('click', async () => {
  await api.copyLogs();
  els.copyBtn.innerHTML = labeled('copy', 'Copied');
  setTimeout(() => { els.copyBtn.innerHTML = labeled('copy', 'Copy'); }, 1200);
});

els.pinBtn.addEventListener('click', async () => {
  const enabled = !(state.snapshot && state.snapshot.settings && state.snapshot.settings.alwaysOnTop);
  const settings = await api.setAlwaysOnTop(enabled);
  if (state.snapshot) state.snapshot.settings = settings;
  renderPin(settings);
});

els.settingsBtn.addEventListener('click', () => els.settingsPanel.classList.remove('hidden'));
els.closeSettingsBtn.addEventListener('click', () => els.settingsPanel.classList.add('hidden'));
els.aboutBtn.addEventListener('click', async () => {
  openAbout(await api.about());
});
els.closeAboutBtn.addEventListener('click', () => els.aboutPanel.classList.add('hidden'));

els.settingsTextSize.addEventListener('change', persistAppearance);
els.settingsImageSize.addEventListener('change', persistAppearance);
els.settingsFragments.addEventListener('change', persistAppearance);
els.settingsConcurrency.addEventListener('change', persistAppearance);

els.chooseLogoBtn.addEventListener('click', async () => {
  const logo = await api.chooseLogo();
  if (state.snapshot) state.snapshot.logo = logo;
  renderLogo(logo);
});

els.resetLogoBtn.addEventListener('click', async () => {
  const logo = await api.resetLogo();
  if (state.snapshot) state.snapshot.logo = logo;
  renderLogo(logo);
});

els.settingsBrowseBtn.addEventListener('click', async () => {
  els.settingsDownloadDir.value = await api.browseDirectory();
});
els.browseYtDlpBtn.addEventListener('click', async () => {
  const chosen = await api.browseBinary('yt-dlp');
  if (chosen) els.settingsYtDlp.value = chosen;
});
els.browseFfmpegBtn.addEventListener('click', async () => {
  const chosen = await api.browseBinary('ffmpeg');
  if (chosen) els.settingsFfmpeg.value = chosen;
});

els.checkBinariesBtn.addEventListener('click', async () => {
  els.checkBinariesBtn.disabled = true;
  els.checkBinariesBtn.textContent = 'Checking…';
  try {
    await api.updateSettings({
      ytDlpPath: els.settingsYtDlp.value.trim(),
      ffmpegPath: els.settingsFfmpeg.value.trim(),
    });
    renderBinaries(await api.checkBinaries());
  } finally {
    els.checkBinariesBtn.disabled = false;
    els.checkBinariesBtn.textContent = 'Check binaries';
  }
});

els.saveSettingsBtn.addEventListener('click', async () => {
  await api.updateSettings({
    downloadDir: els.settingsDownloadDir.value.trim(),
    ytDlpPath: els.settingsYtDlp.value.trim(),
    ffmpegPath: els.settingsFfmpeg.value.trim(),
    concurrency: Number(els.settingsConcurrency.value) || 2,
    concurrentFragments: Number(els.settingsFragments.value) || 4,
    textSize: els.settingsTextSize.value,
    imageSize: els.settingsImageSize.value,
    lastPreset: state.preset,
    pollIntervalMinutes: Number(els.settingsPoll.value) || 5,
    autoImport: els.settingsAutoImport.checked,
    appendToTimeline: els.settingsAppend.checked,
    cleanupPartialOnCancel: els.settingsCleanup.checked,
    downloadExistingOnWatch: els.settingsExisting.checked,
    customResolution: els.customResolution.value,
    customMode: els.customMode.value,
    customFormatString: els.customFormatString.value.trim(),
    githubRepo: els.settingsGithubRepo.value.trim() || 'PascAW/SonomaDLP',
    autoCheckUpdates: els.settingsAutoCheckUpdates.checked,
    defaultMediaType: (els.settingsMediaType.querySelector('.segment.active') || {}).dataset.mediaType || 'video',
  });
  els.settingsPanel.classList.add('hidden');
  await refresh();
});

api.onEvent(async (event) => {
  if (event.type === 'about') {
    openAbout(event.payload);
    return;
  }
  if (event.type === 'ready' && event.payload) {
    renderAll(event.payload);
    return;
  }
  if (!state.snapshot) return;
  if (event.type === 'queue') {
    state.snapshot.queue = event.payload;
    renderQueue(event.payload);
  } else if (event.type === 'log') {
    state.snapshot.logs = [...(state.snapshot.logs || []), event.payload];
    renderLogs(state.snapshot.logs);
  } else if (event.type === 'playlists') {
    state.snapshot.playlists = event.payload;
    renderPlaylists(event.payload);
  } else if (event.type === 'binaries') {
    state.snapshot.binaries = event.payload;
    renderBinaries(event.payload);
  } else if (event.type === 'settings') {
    const previousType = state.snapshot.settings && state.snapshot.settings.defaultMediaType;
    state.snapshot.settings = event.payload;
    if (previousType && previousType !== event.payload.defaultMediaType) {
      state.itemFormats = {};
      if (state.preview) renderPreviewFormat();
      if (state.searchResults.length) renderSearchResults(state.searchResults);
    }
    renderSettings(event.payload);
  } else if (event.type === 'logo') {
    state.snapshot.logo = event.payload;
    renderLogo(event.payload);
  } else if (event.type === 'about-meta') {
    state.snapshot.about = event.payload;
    renderAbout(event.payload);
  } else if (event.type === 'update') {
    state.snapshot.update = event.payload;
    renderUpdateState(state.snapshot);
  } else if (event.type === 'update-progress') {
    setUpdateProgress(event.payload);
  }
});

els.checkUpdatesBtn.addEventListener('click', async () => {
  setBusy(els.checkUpdatesBtn, true, 'Checking…');
  try {
    await api.updateSettings({ githubRepo: els.settingsGithubRepo.value.trim() || 'PascAW/SonomaDLP' });
    const update = await api.checkUpdates();
    state.snapshot.update = update;
    state.updateBannerDismissed = false;
    renderUpdateState(state.snapshot);
  } catch (error) {
    els.pluginUpdateStatus.textContent = error.message || String(error);
  } finally {
    setBusy(els.checkUpdatesBtn, false, 'Check for Updates');
  }
});

els.downloadUpdateBtn.addEventListener('click', async () => {
  setBusy(els.downloadUpdateBtn, true, 'Downloading…');
  try {
    const result = await api.downloadUpdate();
    state.snapshot.downloadedUpdate = result.path;
    renderUpdateState(state.snapshot);
  } catch (error) {
    els.pluginUpdateStatus.textContent = error.message || String(error);
  } finally {
    setBusy(els.downloadUpdateBtn, false, 'Download update');
  }
});

els.revealUpdateBtn.addEventListener('click', async () => {
  if (state.snapshot && state.snapshot.downloadedUpdate) {
    await api.revealPath(state.snapshot.downloadedUpdate);
  }
});

els.applyUpdateBtn.addEventListener('click', async () => {
  try {
    const result = await api.applyUpdate();
    els.pluginUpdateStatus.textContent = result.message;
  } catch (error) {
    els.pluginUpdateStatus.textContent = error.message || String(error);
  }
});

els.settingsMediaType.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-media-type]');
  if (!button) return;
  const mediaType = button.dataset.mediaType === 'audio' ? 'audio' : 'video';
  renderMediaTypeControl(mediaType);
  const settings = await api.updateSettings({ defaultMediaType: mediaType });
  if (state.snapshot) state.snapshot.settings = settings;
  state.itemFormats = {};
  applyPreset(presetFromSettings(settings));
  if (state.preview) {
    state.itemFormats.preview = defaultItemFormat();
    renderPreviewFormat();
  }
  if (state.searchResults.length) renderSearchResults(state.searchResults);
});

els.settingsAutoCheckUpdates.addEventListener('change', async () => {
  await api.updateSettings({ autoCheckUpdates: els.settingsAutoCheckUpdates.checked });
});

els.dismissUpdateBtn.addEventListener('click', () => {
  state.updateBannerDismissed = true;
  els.updateBanner.classList.add('hidden');
});

els.updateNotesBtn.addEventListener('click', async () => {
  const url = state.snapshot && state.snapshot.update && state.snapshot.update.htmlUrl;
  if (url) await api.openExternal(url);
});

els.bannerUpdateBtn.addEventListener('click', async () => {
  setBusy(els.bannerUpdateBtn, true, 'Updating…');
  try {
    const result = await api.downloadUpdate();
    state.snapshot.downloadedUpdate = result.path;
    const applied = await api.applyUpdate();
    els.pluginUpdateStatus.textContent = applied.message;
    els.updateBannerTitle.textContent = applied.message;
    renderUpdateState(state.snapshot);
  } catch (error) {
    els.updateBannerTitle.textContent = error.message || String(error);
  } finally {
    setBusy(els.bannerUpdateBtn, false, 'Update');
  }
});

els.updateYtDlpBtn.addEventListener('click', async () => {
  setBusy(els.updateYtDlpBtn, true, 'Updating…');
  els.ytDlpUpdateStatus.textContent = 'Updating yt-dlp…';
  try {
    const result = await api.updateYtDlp();
    els.ytDlpUpdateStatus.textContent = result.output || 'yt-dlp updated.';
    if (result.binaries) renderBinaries(result.binaries);
  } catch (error) {
    els.ytDlpUpdateStatus.textContent = error.message || String(error);
  } finally {
    setBusy(els.updateYtDlpBtn, false, 'Update yt-dlp');
  }
});

decorateStaticChrome();
setTab('download');
refresh().catch((error) => {
  els.modeLabel.textContent = error.message || 'Failed to start';
});
