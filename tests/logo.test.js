'use strict';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {
  resolveLogo,
  copyLogoToUserData,
  describeLogo,
  isAllowedLogoPath,
} = require('../lib/logo');

describe('custom logo resolution', () => {
  let tmp;

  before(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sonomadlp-logo-'));
  });

  after(() => {
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('falls back to the placeholder when no logo file is present', () => {
    const pluginDir = path.join(tmp, 'plugin-empty');
    fs.mkdirSync(path.join(pluginDir, 'assets'), { recursive: true });
    assert.deepEqual(resolveLogo({ pluginDir }), { path: '', source: 'placeholder' });
  });

  it('loads assets/logo.png or assets/logo.svg from the plugin folder', () => {
    const pluginDir = path.join(tmp, 'plugin-bundled');
    const assetsDir = path.join(pluginDir, 'assets');
    fs.mkdirSync(assetsDir, { recursive: true });
    const svgPath = path.join(assetsDir, 'logo.svg');
    fs.writeFileSync(svgPath, '<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    assert.deepEqual(resolveLogo({ pluginDir }), { path: svgPath, source: 'bundled' });

    const pngPath = path.join(assetsDir, 'logo.png');
    fs.writeFileSync(pngPath, Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    assert.deepEqual(resolveLogo({ pluginDir }), { path: pngPath, source: 'bundled' });
  });

  it('ships the SonomaDLP icon and wordmark as the default bundled logo', () => {
    const root = path.join(__dirname, '..');
    assert.equal(fs.existsSync(path.join(root, 'assets', 'icon.svg')), true);
    assert.equal(fs.existsSync(path.join(root, 'assets', 'logo.svg')), true);
    assert.equal(fs.existsSync(path.join(root, 'assets', 'icon.png')), true);
    const resolved = resolveLogo({ pluginDir: root });
    assert.equal(resolved.source, 'bundled');
    assert.equal(path.basename(resolved.path), 'icon.svg');
  });

  it('prefers a saved custom logo and copies allowed images into userData', () => {
    const pluginDir = path.join(tmp, 'plugin-custom');
    const userDataDir = path.join(tmp, 'user-data');
    fs.mkdirSync(path.join(pluginDir, 'assets'), { recursive: true });
    fs.writeFileSync(path.join(pluginDir, 'assets', 'logo.png'), 'bundled');

    const source = path.join(tmp, 'chosen.jpg');
    fs.writeFileSync(source, 'jpeg-bytes');
    assert.equal(isAllowedLogoPath(source), true);
    assert.equal(isAllowedLogoPath(path.join(tmp, 'notes.txt')), false);

    const copied = copyLogoToUserData(source, userDataDir);
    assert.equal(copied, path.join(userDataDir, 'logo.jpg'));
    assert.equal(fs.readFileSync(copied, 'utf8'), 'jpeg-bytes');

    const resolved = resolveLogo({ pluginDir, customLogoPath: copied });
    assert.equal(resolved.source, 'custom');
    assert.equal(resolved.path, copied);

    const described = describeLogo({ pluginDir, customLogoPath: copied });
    assert.match(described.dataUrl, /^data:image\/jpeg;base64,/);
  });
});
