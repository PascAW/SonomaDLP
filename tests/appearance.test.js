'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeTextSize,
  normalizeImageSize,
  clampConcurrency,
  normalizeConcurrentFragments,
  normalizeLastPreset,
  normalizeDefaultMediaType,
  defaultFormatFromSettings,
  normalizeAppearanceSettings,
} = require('../lib/appearance');

describe('appearance and concurrency normalization', () => {
  it('accepts the Settings text and image size choices', () => {
    assert.equal(normalizeTextSize('compact'), 'compact');
    assert.equal(normalizeTextSize('LARGE'), 'large');
    assert.equal(normalizeTextSize('huge'), 'default');
    assert.equal(normalizeImageSize('hidden'), 'hidden');
    assert.equal(normalizeImageSize('small'), 'small');
    assert.equal(normalizeImageSize('xl'), 'medium');
  });

  it('clamps concurrent downloads to 1-4 and fragment counts to the allowed set', () => {
    assert.equal(clampConcurrency(undefined), 2);
    assert.equal(clampConcurrency(0), 1);
    assert.equal(clampConcurrency(9), 4);
    assert.equal(clampConcurrency(3), 3);
    assert.equal(normalizeConcurrentFragments(8), 8);
    assert.equal(normalizeConcurrentFragments(3), 4);
  });

  it('remembers only the supported last preset values', () => {
    assert.equal(normalizeLastPreset('mp3'), 'mp3');
    assert.equal(normalizeLastPreset('CUSTOM'), 'custom');
    assert.equal(normalizeLastPreset('2160p'), '1080p');
  });

  it('defaults new downloads to video and accepts an audio default', () => {
    assert.equal(normalizeDefaultMediaType(undefined), 'video');
    assert.equal(normalizeDefaultMediaType('AUDIO'), 'audio');
    assert.equal(normalizeDefaultMediaType('gif'), 'video');
    assert.deepEqual(defaultFormatFromSettings({}), {
      mediaType: 'video',
      quality: '1080',
      audioFormat: 'mp3',
      audioBitrate: '320',
      preset: '1080p',
    });
    assert.equal(defaultFormatFromSettings({ defaultMediaType: 'audio', defaultAudioFormat: 'm4a' }).preset, 'm4a');
    const normalized = normalizeAppearanceSettings({ defaultMediaType: 'audio', autoCheckUpdates: false });
    assert.equal(normalized.defaultMediaType, 'audio');
    assert.equal(normalized.autoCheckUpdates, false);
    assert.equal(normalizeAppearanceSettings({}).autoCheckUpdates, true);
  });
});
