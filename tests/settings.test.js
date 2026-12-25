'use strict';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { JsonStore } = require('../lib/store');
const { DEFAULT_SETTINGS } = require('../lib/constants');

describe('always-on-top setting persistence', () => {
  let tmp;
  let statePath;

  before(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sonomadlp-settings-'));
    statePath = path.join(tmp, 'sonomadlp-state.json');
  });

  after(() => {
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('defaults always-on-top to off', () => {
    assert.equal(DEFAULT_SETTINGS.alwaysOnTop, false);
    const store = new JsonStore(statePath);
    assert.equal(store.getSettings().alwaysOnTop, false);
  });

  it('persists the pin preference across store reloads', () => {
    const store = new JsonStore(statePath);
    store.updateSettings({ alwaysOnTop: true, customLogoPath: '/tmp/logo.png' });

    const reloaded = new JsonStore(statePath);
    assert.equal(reloaded.getSettings().alwaysOnTop, true);
    assert.equal(reloaded.getSettings().customLogoPath, '/tmp/logo.png');

    reloaded.updateSettings({ alwaysOnTop: false });
    const again = new JsonStore(statePath);
    assert.equal(again.getSettings().alwaysOnTop, false);
  });
});

describe('text and image size settings persistence', () => {
  let tmp;
  let statePath;

  before(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sonomadlp-appearance-'));
    statePath = path.join(tmp, 'sonomadlp-state.json');
  });

  after(() => {
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('defaults concurrency to 2 and persists text and image size choices', () => {
    assert.equal(DEFAULT_SETTINGS.concurrency, 2);
    assert.equal(DEFAULT_SETTINGS.concurrentFragments, 4);
    assert.equal(DEFAULT_SETTINGS.textSize, 'default');
    assert.equal(DEFAULT_SETTINGS.imageSize, 'medium');
    assert.equal(DEFAULT_SETTINGS.lastPreset, '1080p');
    assert.equal(DEFAULT_SETTINGS.defaultMediaType, 'video');
    assert.equal(DEFAULT_SETTINGS.autoCheckUpdates, true);
    assert.equal(DEFAULT_SETTINGS.githubRepo, 'PascAW/SonomaDLP');

    const store = new JsonStore(statePath);
    assert.equal(store.getSettings().concurrency, 2);
    store.updateSettings({
      textSize: 'compact',
      imageSize: 'hidden',
      concurrentFragments: 8,
      concurrency: 3,
      lastPreset: 'm4a',
      defaultMediaType: 'audio',
      autoCheckUpdates: false,
    });

    const reloaded = new JsonStore(statePath);
    assert.equal(reloaded.getSettings().textSize, 'compact');
    assert.equal(reloaded.getSettings().imageSize, 'hidden');
    assert.equal(reloaded.getSettings().concurrentFragments, 8);
    assert.equal(reloaded.getSettings().concurrency, 3);
    assert.equal(reloaded.getSettings().lastPreset, 'm4a');
    assert.equal(reloaded.getSettings().defaultMediaType, 'audio');
    assert.equal(reloaded.getSettings().autoCheckUpdates, false);
  });
});
