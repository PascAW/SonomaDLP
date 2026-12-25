'use strict';

const fs = require('fs');
const path = require('path');
const {
  MAC_EXTRA_BIN_DIRS,
  WIN_EXTRA_BIN_DIRS,
} = require('./constants');

function pathApi(platform) {
  return platform === 'win32' ? path.win32 : path.posix;
}

function executableNames(baseName, platform, arch = process.arch) {
  if (platform === 'win32') {
    const lower = baseName.toLowerCase();
    if (lower.endsWith('.exe')) return [baseName];
    return [`${baseName}.exe`, baseName];
  }
  const names = [baseName];
  if (platform === 'darwin') {
    if (baseName === 'yt-dlp') names.push('yt-dlp_macos');
    if (arch === 'arm64') {
      names.push(`${baseName}-arm64`, `${baseName}_arm64`);
    } else if (arch === 'x64') {
      names.push(`${baseName}-x64`, `${baseName}-amd64`, `${baseName}_x86_64`);
    }
  }
  return names;
}

function bundledDirName(platform) {
  if (platform === 'darwin') return 'mac';
  if (platform === 'win32') return 'win';
  return 'linux';
}

function splitPathEnv(envPath, platform) {
  if (!envPath) return [];
  const delimiter = platform === 'win32' ? ';' : ':';
  return String(envPath)
    .split(delimiter)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function extraBinDirs(platform, extras = {}) {
  if (platform === 'darwin') {
    return [...MAC_EXTRA_BIN_DIRS, ...(extras.darwin || [])];
  }
  if (platform === 'win32') {
    const localAppData = extras.localAppData || '';
    const winGet = localAppData
      ? [path.win32.join(localAppData, 'Microsoft', 'WinGet', 'Links')]
      : [];
    return [...WIN_EXTRA_BIN_DIRS, ...winGet, ...(extras.win32 || [])];
  }
  return ['/usr/local/bin', '/usr/bin', ...(extras.linux || [])];
}

function defaultExists(filePath) {
  try {
    return fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function unique(list) {
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (!item || seen.has(item)) continue;
    seen.add(item);
    out.push(item);
  }
  return out;
}

function addDirCandidates(candidates, dir, names, source, pathModule) {
  if (!dir) return;
  for (const exe of names) {
    candidates.push({
      path: pathModule.join(dir, exe),
      source,
    });
  }
}

function candidatePaths({
  name,
  platform,
  arch,
  configuredPath,
  pluginDir,
  userDataBinDir,
  envPath,
  extraDirs,
}) {
  const p = pathApi(platform);
  const names = executableNames(name, platform, arch);
  const candidates = [];

  if (configuredPath) {
    candidates.push({ path: configuredPath, source: 'configured' });
    const looksLikeDir = !p.extname(configuredPath) || configuredPath.endsWith(p.sep);
    if (looksLikeDir) {
      addDirCandidates(candidates, configuredPath, names, 'configured', p);
    }
  }

  addDirCandidates(candidates, userDataBinDir, names, 'userData', p);

  if (pluginDir) {
    addDirCandidates(
      candidates,
      p.join(pluginDir, 'bin', bundledDirName(platform)),
      names,
      'bundled',
      p
    );
  }

  const searchDirs = unique([
    ...splitPathEnv(envPath, platform),
    ...extraBinDirs(platform, extraDirs),
  ]);

  for (const dir of searchDirs) {
    for (const exe of names) {
      candidates.push({
        path: p.join(dir, exe),
        source: 'path',
      });
    }
  }

  return candidates;
}

function resolveBinary(options) {
  const {
    name,
    platform = process.platform,
    arch = process.arch,
    configuredPath = '',
    pluginDir = '',
    userDataBinDir = '',
    envPath = process.env.PATH || '',
    extraDirs = {},
    exists = defaultExists,
  } = options;

  const candidates = candidatePaths({
    name,
    platform,
    arch,
    configuredPath: String(configuredPath || '').trim(),
    pluginDir,
    userDataBinDir,
    envPath,
    extraDirs,
  });

  for (const candidate of candidates) {
    if (exists(candidate.path)) {
      return {
        found: true,
        name,
        path: candidate.path,
        source: candidate.source,
      };
    }
  }

  return {
    found: false,
    name,
    path: '',
    source: '',
    searched: candidates.map((item) => item.path),
  };
}

function resolveMediaBinaries(options = {}) {
  const ytDlp = resolveBinary({ ...options, name: 'yt-dlp', configuredPath: options.ytDlpPath });
  const ffmpeg = resolveBinary({ ...options, name: 'ffmpeg', configuredPath: options.ffmpegPath });
  const ffprobe = resolveBinary({
    ...options,
    name: 'ffprobe',
    configuredPath: options.ffprobePath || (ffmpeg.found ? pathApi(options.platform || process.platform).dirname(ffmpeg.path) : ''),
  });

  return {
    ytDlp,
    ffmpeg,
    ffprobe,
    ready: ytDlp.found && ffmpeg.found,
  };
}

function augmentPathEnv(env, platform = process.platform) {
  const next = { ...env };
  const delimiter = platform === 'win32' ? ';' : ':';
  const current = splitPathEnv(next.PATH || next.Path || '', platform);
  const extras = extraBinDirs(platform, {
    localAppData: next.LOCALAPPDATA || '',
  });
  next.PATH = unique([...extras, ...current]).join(delimiter);
  if (platform === 'win32') next.Path = next.PATH;
  return next;
}

function ffmpegLocationArg(ffmpegPath, platform = process.platform) {
  if (!ffmpegPath) return '';
  return pathApi(platform).dirname(ffmpegPath);
}

module.exports = {
  pathApi,
  executableNames,
  bundledDirName,
  splitPathEnv,
  extraBinDirs,
  candidatePaths,
  resolveBinary,
  resolveMediaBinaries,
  augmentPathEnv,
  ffmpegLocationArg,
  defaultExists,
};
