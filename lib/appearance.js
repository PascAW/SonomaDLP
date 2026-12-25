'use strict';

const TEXT_SIZES = Object.freeze(['compact', 'default', 'large']);
const IMAGE_SIZES = Object.freeze(['small', 'medium', 'large', 'hidden']);
const CONCURRENT_FRAGMENT_CHOICES = Object.freeze([1, 2, 4, 8]);
const LAST_PRESETS = Object.freeze(['1080p', 'mp3', 'wav', 'm4a', 'custom']);
const MEDIA_TYPES = Object.freeze(['video', 'audio']);
const VIDEO_QUALITIES = Object.freeze(['2160', '1440', '1080', '720', '480', 'best']);
const AUDIO_FORMATS = Object.freeze(['mp3', 'wav', 'm4a']);
const AUDIO_BITRATES = Object.freeze({
  mp3: ['320', '192', '128'],
  m4a: ['256', '192', '128'],
  wav: [],
});

function normalizeTextSize(value) {
  const text = String(value || '').trim().toLowerCase();
  return TEXT_SIZES.includes(text) ? text : 'default';
}

function normalizeImageSize(value) {
  const text = String(value || '').trim().toLowerCase();
  return IMAGE_SIZES.includes(text) ? text : 'medium';
}

function clampConcurrency(value) {
  const number = Math.round(Number(value));
  if (!Number.isFinite(number)) return 2;
  return Math.min(4, Math.max(1, number));
}

function normalizeConcurrentFragments(value) {
  const number = Number(value);
  return CONCURRENT_FRAGMENT_CHOICES.includes(number) ? number : 4;
}

function normalizeLastPreset(value) {
  const preset = String(value || '').trim().toLowerCase();
  return LAST_PRESETS.includes(preset) ? preset : '1080p';
}

function normalizeDefaultMediaType(value) {
  const mediaType = String(value || '').trim().toLowerCase();
  return MEDIA_TYPES.includes(mediaType) ? mediaType : 'video';
}

function normalizeDefaultVideoQuality(value) {
  const quality = String(value || '1080').trim().toLowerCase().replace(/p$/, '');
  return VIDEO_QUALITIES.includes(quality) ? quality : '1080';
}

function normalizeDefaultAudioFormat(value) {
  const format = String(value || 'mp3').trim().toLowerCase().replace(/^\./, '');
  return AUDIO_FORMATS.includes(format) ? format : 'mp3';
}

function normalizeDefaultAudioBitrate(format, value) {
  const audioFormat = normalizeDefaultAudioFormat(format);
  const allowed = AUDIO_BITRATES[audioFormat] || [];
  const text = String(value || '').trim().replace(/k$/i, '');
  if (!allowed.length) return '';
  if (allowed.includes(text)) return text;
  return allowed[0] || '320';
}

function defaultFormatFromSettings(settings = {}) {
  const mediaType = normalizeDefaultMediaType(settings.defaultMediaType);
  const quality = normalizeDefaultVideoQuality(settings.defaultVideoQuality);
  const audioFormat = normalizeDefaultAudioFormat(settings.defaultAudioFormat);
  const audioBitrate = normalizeDefaultAudioBitrate(audioFormat, settings.defaultAudioBitrate);
  if (mediaType === 'audio') {
    return {
      mediaType: 'audio',
      quality,
      audioFormat,
      audioBitrate,
      preset: audioFormat,
    };
  }
  return {
    mediaType: 'video',
    quality,
    audioFormat,
    audioBitrate,
    preset: quality === '1080' ? '1080p' : (quality === 'best' ? 'custom' : `${quality}p`),
  };
}

function normalizeAppearanceSettings(settings = {}) {
  const defaultMediaType = normalizeDefaultMediaType(settings.defaultMediaType);
  const defaultAudioFormat = normalizeDefaultAudioFormat(settings.defaultAudioFormat);
  return {
    ...settings,
    concurrency: clampConcurrency(settings.concurrency),
    concurrentFragments: normalizeConcurrentFragments(settings.concurrentFragments),
    textSize: normalizeTextSize(settings.textSize),
    imageSize: normalizeImageSize(settings.imageSize),
    lastPreset: normalizeLastPreset(settings.lastPreset),
    defaultMediaType,
    defaultVideoQuality: normalizeDefaultVideoQuality(settings.defaultVideoQuality),
    defaultAudioFormat,
    defaultAudioBitrate: normalizeDefaultAudioBitrate(defaultAudioFormat, settings.defaultAudioBitrate),
    autoCheckUpdates: settings.autoCheckUpdates !== false,
  };
}

module.exports = {
  TEXT_SIZES,
  IMAGE_SIZES,
  CONCURRENT_FRAGMENT_CHOICES,
  LAST_PRESETS,
  MEDIA_TYPES,
  normalizeTextSize,
  normalizeImageSize,
  clampConcurrency,
  normalizeConcurrentFragments,
  normalizeLastPreset,
  normalizeDefaultMediaType,
  normalizeDefaultVideoQuality,
  normalizeDefaultAudioFormat,
  normalizeDefaultAudioBitrate,
  defaultFormatFromSettings,
  normalizeAppearanceSettings,
};
