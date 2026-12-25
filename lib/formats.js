'use strict';

const {
  PRESETS,
  VIDEO_QUALITIES,
  AUDIO_FORMATS,
  AUDIO_BITRATES,
} = require('./constants');
const { normalizeConcurrentFragments } = require('./appearance');

const RESOLVE_SAFE_1080_FORMAT = [
  'bv*[vcodec^=avc1][height<=1080]+ba[acodec^=mp4a]',
  'bv*[vcodec^=avc][height<=1080]+ba[acodec^=mp4a]',
  'b[ext=mp4][vcodec^=avc][height<=1080]',
  'bv*[height<=1080]+ba',
  'b[height<=1080]',
  'b',
].join('/');

function videoFormatForHeight(height) {
  const h = Number(height) || 1080;
  return [
    `bv*[vcodec^=avc1][height<=${h}]+ba[acodec^=mp4a]`,
    `bv*[vcodec^=avc][height<=${h}]+ba[acodec^=mp4a]`,
    `b[ext=mp4][vcodec^=avc][height<=${h}]`,
    `bv*[height<=${h}]+ba`,
    `b[height<=${h}]`,
    'b',
  ].join('/');
}

function normalizePreset(preset) {
  const value = String(preset || PRESETS.P1080).trim().toLowerCase();
  if (value === '2160p' || value === '2160' || value === '4k') return PRESETS.P2160;
  if (value === '1440p' || value === '1440') return PRESETS.P1440;
  if (value === '1080p' || value === '1080') return PRESETS.P1080;
  if (value === '720p' || value === '720') return PRESETS.P720;
  if (value === '480p' || value === '480') return PRESETS.P480;
  if (value === '.mp3' || value === 'mp3') return PRESETS.MP3;
  if (value === '.wav' || value === 'wav') return PRESETS.WAV;
  if (value === '.m4a' || value === 'm4a') return PRESETS.M4A;
  if (value === 'custom') return PRESETS.CUSTOM;
  return PRESETS.P1080;
}

function normalizeVideoQuality(value) {
  const text = String(value || '1080').trim().toLowerCase().replace(/p$/, '');
  if (text === 'best') return 'best';
  if (VIDEO_QUALITIES.includes(text)) return text;
  return '1080';
}

function normalizeAudioFormat(value) {
  const text = String(value || 'mp3').trim().toLowerCase().replace(/^\./, '');
  return AUDIO_FORMATS.includes(text) ? text : 'mp3';
}

function normalizeAudioBitrate(format, value) {
  const audioFormat = normalizeAudioFormat(format);
  const allowed = AUDIO_BITRATES[audioFormat] || [];
  const text = String(value || '').trim().replace(/k$/i, '');
  if (!allowed.length) return '';
  if (allowed.includes(text)) return text;
  return allowed[0];
}

function videoQualityLabel(quality) {
  if (quality === 'best') return 'Best';
  if (quality === '2160') return '2160p (4K)';
  return `${quality}p`;
}

function audioQualityValue(format, bitrate) {
  const audioFormat = normalizeAudioFormat(format);
  if (audioFormat === 'wav') return '0';
  const normalized = normalizeAudioBitrate(audioFormat, bitrate);
  return normalized ? `${normalized}K` : '0';
}

function hasExplicitItemChoice(input = {}) {
  return Boolean(input.mediaType || input.quality || input.audioFormat || input.audioBitrate);
}

function resolveItemFormat(input = {}) {
  const custom = input.custom && typeof input.custom === 'object' ? { ...input.custom } : {};
  if (!hasExplicitItemChoice(input) && !hasExplicitItemChoice(custom)) {
    return {
      preset: normalizePreset(input.preset),
      custom,
    };
  }

  const mediaType = String(input.mediaType || custom.mediaType || '').trim().toLowerCase();
  const quality = input.quality || custom.quality || custom.customResolution;
  const presetAudio = AUDIO_FORMATS.includes(normalizePreset(input.preset))
    ? normalizePreset(input.preset)
    : '';
  const audioFormat = input.audioFormat || custom.audioFormat || presetAudio;
  const audioBitrate = input.audioBitrate || custom.audioBitrate;

  if (mediaType === 'audio' || (!mediaType && audioFormat)) {
    const format = normalizeAudioFormat(audioFormat || input.preset || 'mp3');
    return {
      preset: format,
      custom: {
        ...custom,
        mediaType: 'audio',
        audioFormat: format,
        audioBitrate: normalizeAudioBitrate(format, audioBitrate),
        customMode: format,
      },
    };
  }

  const normalizedQuality = normalizeVideoQuality(quality || '1080');
  if (normalizedQuality === '1080') {
    return {
      preset: PRESETS.P1080,
      custom: {
        ...custom,
        mediaType: 'video',
        quality: '1080',
        customResolution: '1080',
        customMode: 'video',
      },
    };
  }

  return {
    preset: normalizedQuality === 'best' ? PRESETS.CUSTOM : `${normalizedQuality}p`,
    custom: {
      ...custom,
      mediaType: 'video',
      quality: normalizedQuality,
      customResolution: normalizedQuality,
      customMode: 'video',
    },
  };
}

function formatLabel(preset, custom = {}) {
  const requested = normalizePreset(preset);
  if (requested === PRESETS.CUSTOM) {
    if (custom.customFormatString) return 'Custom';
    if (AUDIO_FORMATS.includes(custom.customMode)) {
      return formatLabel(custom.customMode, custom);
    }
    const height = custom.quality || custom.customResolution || '1080';
    if (height === 'best') return 'Custom · Best';
    return `Custom · ${height}p`;
  }

  const resolved = resolveItemFormat({
    preset,
    custom,
    mediaType: custom.mediaType,
    quality: custom.quality,
    audioFormat: custom.audioFormat,
    audioBitrate: custom.audioBitrate,
  });
  const normalized = resolved.preset;
  const options = resolved.custom;

  if (normalized === PRESETS.MP3 || normalized === PRESETS.WAV || normalized === PRESETS.M4A) {
    const bitrate = options.audioBitrate;
    if (normalized === PRESETS.WAV) return '.wav';
    return bitrate ? `.${normalized} · ${bitrate} kbps` : `.${normalized}`;
  }

  if (normalized === PRESETS.CUSTOM) {
    if (options.customFormatString) return 'Custom';
    if (AUDIO_FORMATS.includes(options.customMode)) {
      return formatLabel(options.customMode, options);
    }
    const height = options.quality || options.customResolution || '1080';
    if (height === 'best') return 'Custom · Best';
    return `Custom · ${height}p`;
  }

  if (normalized === PRESETS.P2160) return '2160p (4K)';
  if (normalized === PRESETS.P1440) return '1440p';
  if (normalized === PRESETS.P720) return '720p';
  if (normalized === PRESETS.P480) return '480p';
  return '1080p';
}

function audioPlan(format, custom = {}) {
  const audioFormat = normalizeAudioFormat(format);
  const audioBitrate = normalizeAudioBitrate(audioFormat, custom.audioBitrate);
  return {
    preset: audioFormat,
    kind: 'audio',
    audioFormat,
    audioBitrate,
    audioQuality: audioQualityValue(audioFormat, audioBitrate),
    mergeOutputFormat: '',
    formatSelector: 'ba/b',
    resolveSafe: true,
    label: formatLabel(audioFormat, { ...custom, audioBitrate }),
  };
}

function videoPlan(preset, height, custom = {}) {
  const quality = height == null ? 'best' : normalizeVideoQuality(height);
  const selectorHeight = quality === 'best' ? 4320 : quality;
  return {
    preset,
    kind: 'video',
    audioFormat: '',
    audioBitrate: '',
    audioQuality: '',
    mergeOutputFormat: 'mp4',
    formatSelector: quality === '1080' && preset === PRESETS.P1080
      ? RESOLVE_SAFE_1080_FORMAT
      : videoFormatForHeight(selectorHeight),
    resolveSafe: true,
    label: formatLabel(preset, { ...custom, quality, customResolution: quality }),
  };
}

function buildFormatPlan(preset, custom = {}) {
  const resolved = resolveItemFormat({
    preset,
    custom,
    mediaType: custom.mediaType,
    quality: custom.quality,
    audioFormat: custom.audioFormat,
    audioBitrate: custom.audioBitrate,
  });
  const normalized = resolved.preset;
  const options = resolved.custom;

  if (normalized === PRESETS.MP3 || normalized === PRESETS.WAV || normalized === PRESETS.M4A) {
    return audioPlan(normalized, options);
  }

  if (normalized === PRESETS.CUSTOM) {
    const mode = options.customMode || 'video';
    if (AUDIO_FORMATS.includes(mode)) {
      return audioPlan(mode, options);
    }
    if (options.customFormatString && String(options.customFormatString).trim()) {
      return {
        preset: PRESETS.CUSTOM,
        kind: 'video',
        audioFormat: '',
        audioBitrate: '',
        audioQuality: '',
        mergeOutputFormat: 'mp4',
        formatSelector: String(options.customFormatString).trim(),
        resolveSafe: false,
        label: formatLabel(PRESETS.CUSTOM, options),
      };
    }
    const height = options.quality || options.customResolution || '1080';
    return videoPlan(PRESETS.CUSTOM, height === 'best' ? null : height, options);
  }

  const heightByPreset = {
    [PRESETS.P2160]: '2160',
    [PRESETS.P1440]: '1440',
    [PRESETS.P1080]: '1080',
    [PRESETS.P720]: '720',
    [PRESETS.P480]: '480',
  };
  return videoPlan(normalized, heightByPreset[normalized] || '1080', options);
}

function buildYtDlpArgs({
  url,
  outputDir,
  plan,
  ffmpegLocation = '',
  playlist = false,
  concurrentFragments = 4,
} = {}) {
  if (!url) throw new Error('A media URL is required.');
  if (!outputDir) throw new Error('A download directory is required.');
  if (!plan) throw new Error('A format plan is required.');

  const args = [
    '--newline',
    '--progress',
    '--no-mtime',
    '--no-warnings',
    '--retries', '3',
    '--fragment-retries', '3',
    '--concurrent-fragments', String(normalizeConcurrentFragments(concurrentFragments)),
    '--progress-delta', '0.25',
    '--progress-template',
    'download:PROGRESS|%(progress._percent_str)s|%(progress._speed_str)s|%(progress._eta_str)s|%(progress.status)s',
    '--print', 'after_move:FILEPATH:%(filepath)s',
    '--no-simulate',
    '-P', outputDir,
    '-o', '%(title).180B [%(id)s].%(ext)s',
    '-f', plan.formatSelector,
  ];

  if (!playlist) args.push('--no-playlist');
  if (ffmpegLocation) args.push('--ffmpeg-location', ffmpegLocation);

  if (plan.kind === 'audio') {
    args.push('-x', '--audio-format', plan.audioFormat, '--audio-quality', plan.audioQuality || '0');
  } else {
    if (plan.mergeOutputFormat) args.push('--merge-output-format', plan.mergeOutputFormat);
    args.push('--remux-video', plan.mergeOutputFormat || 'mp4');
  }

  args.push(url);
  return args;
}

function buildMetadataArgs(url) {
  return [
    '--dump-json',
    '--no-playlist',
    '--skip-download',
    '--no-warnings',
    url,
  ];
}

function buildPlaylistDumpArgs(url) {
  return [
    '--flat-playlist',
    '--dump-json',
    '--no-warnings',
    url,
  ];
}

function needsResolveSafeTranscode(probe, plan) {
  if (!plan || plan.kind !== 'video') return false;
  if (!probe || !Array.isArray(probe.streams)) return plan.resolveSafe;
  const video = probe.streams.find((stream) => stream.codec_type === 'video');
  const audio = probe.streams.find((stream) => stream.codec_type === 'audio');
  const videoOk = video && /^(h264|avc1|avc)$/i.test(video.codec_name || '');
  const audioOk = !audio || /^(aac|mp4a)$/i.test(audio.codec_name || '');
  const containerOk = !probe.format || /mp4|mov|m4a/i.test(probe.format.format_name || 'mp4');
  return !(videoOk && audioOk && containerOk);
}

function buildResolveSafeFfmpegArgs(inputPath, outputPath, probe) {
  const video = probe && probe.streams
    ? probe.streams.find((stream) => stream.codec_type === 'video')
    : null;
  const audio = probe && probe.streams
    ? probe.streams.find((stream) => stream.codec_type === 'audio')
    : null;
  const videoOk = video && /^(h264|avc1|avc)$/i.test(video.codec_name || '');
  const audioOk = !audio || /^(aac|mp4a)$/i.test(audio.codec_name || '');

  const args = ['-y', '-i', inputPath];
  if (videoOk) args.push('-c:v', 'copy');
  else args.push('-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p');

  if (!audio) args.push('-an');
  else if (audioOk) args.push('-c:a', 'copy');
  else args.push('-c:a', 'aac', '-b:a', '192k');

  args.push('-movflags', '+faststart', outputPath);
  return args;
}

module.exports = {
  RESOLVE_SAFE_1080_FORMAT,
  videoFormatForHeight,
  normalizePreset,
  normalizeVideoQuality,
  normalizeAudioFormat,
  normalizeAudioBitrate,
  resolveItemFormat,
  formatLabel,
  buildFormatPlan,
  buildYtDlpArgs,
  buildMetadataArgs,
  buildPlaylistDumpArgs,
  needsResolveSafeTranscode,
  buildResolveSafeFfmpegArgs,
};
