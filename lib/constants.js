'use strict';

const PLUGIN_ID = 'com.sonomadlp.resolve';
const PLUGIN_NAME = 'SonomaDLP';
const PLUGIN_VERSION = '1.0.0';
const DEFAULT_GITHUB_REPO = 'PascAW/SonomaDLP';
const STATE_FILE_NAME = 'sonomadlp-state.json';
const LEGACY_STATE_FILE_NAME = 'media-downloader-state.json';

const PRESETS = Object.freeze({
  P2160: '2160p',
  P1440: '1440p',
  P1080: '1080p',
  P720: '720p',
  P480: '480p',
  MP3: 'mp3',
  WAV: 'wav',
  M4A: 'm4a',
  CUSTOM: 'custom',
});

const VIDEO_QUALITIES = Object.freeze(['2160', '1440', '1080', '720', '480']);
const AUDIO_FORMATS = Object.freeze(['mp3', 'wav', 'm4a']);
const AUDIO_BITRATES = Object.freeze({
  mp3: ['320', '192', '128'],
  m4a: ['256', '192', '128'],
  wav: [],
});

const JOB_STATUS = Object.freeze({
  QUEUED: 'queued',
  RUNNING: 'running',
  DONE: 'done',
  FAILED: 'failed',
  CANCELED: 'canceled',
});

const DEFAULT_SETTINGS = Object.freeze({
  downloadDir: '',
  ytDlpPath: '',
  ffmpegPath: '',
  githubRepo: DEFAULT_GITHUB_REPO,
  concurrency: 2,
  concurrentFragments: 4,
  autoImport: true,
  appendToTimeline: false,
  pollIntervalMinutes: 5,
  cleanupPartialOnCancel: true,
  downloadExistingOnWatch: false,
  customResolution: '1080',
  customMode: 'video',
  customFormatString: '',
  alwaysOnTop: false,
  customLogoPath: '',
  textSize: 'default',
  imageSize: 'medium',
  lastPreset: '1080p',
  defaultMediaType: 'video',
  defaultVideoQuality: '1080',
  defaultAudioFormat: 'mp3',
  defaultAudioBitrate: '320',
  autoCheckUpdates: true,
});

const MAC_EXTRA_BIN_DIRS = Object.freeze([
  '/opt/homebrew/bin',
  '/usr/local/bin',
  '/opt/local/bin',
  '/usr/bin',
]);

const WIN_EXTRA_BIN_DIRS = Object.freeze([
  'C:\\ffmpeg\\bin',
  'C:\\Program Files\\ffmpeg\\bin',
  'C:\\Program Files\\yt-dlp',
]);

const YTDLP_RELEASE_ASSETS = Object.freeze({
  darwin: 'yt-dlp_macos',
  win32: 'yt-dlp.exe',
  linux: 'yt-dlp_linux',
});

module.exports = {
  PLUGIN_ID,
  PLUGIN_NAME,
  PLUGIN_VERSION,
  DEFAULT_GITHUB_REPO,
  STATE_FILE_NAME,
  LEGACY_STATE_FILE_NAME,
  PRESETS,
  VIDEO_QUALITIES,
  AUDIO_FORMATS,
  AUDIO_BITRATES,
  JOB_STATUS,
  DEFAULT_SETTINGS,
  MAC_EXTRA_BIN_DIRS,
  WIN_EXTRA_BIN_DIRS,
  YTDLP_RELEASE_ASSETS,
};
