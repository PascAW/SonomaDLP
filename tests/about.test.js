'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { aboutPanelOptions, describeAbout, ABOUT_DESCRIPTION } = require('../lib/about');
const { PLUGIN_NAME, PLUGIN_VERSION } = require('../lib/constants');
const { WINDOW_BOUNDS } = require('../lib/window');

const root = path.join(__dirname, '..');

describe('SonomaDLP About metadata and assets', () => {
  it('exposes SonomaDLP About options instead of a generic Electron panel', () => {
    const options = aboutPanelOptions(root, PLUGIN_VERSION);
    assert.equal(options.applicationName, PLUGIN_NAME);
    assert.equal(options.applicationVersion, '1.0.0');
    assert.equal(options.version, '1.0.0');
    assert.match(options.credits, /Media Pool/);
    assert.equal(options.iconPath, path.join(root, 'assets', 'icon.png'));
    assert.equal(fs.existsSync(options.iconPath), true);
  });

  it('describes the About screen with the custom SVG icon and wordmark', () => {
    const about = describeAbout({ pluginDir: root, version: PLUGIN_VERSION });
    assert.equal(about.name, 'SonomaDLP');
    assert.equal(about.version, '1.0.0');
    assert.equal(about.description, ABOUT_DESCRIPTION);
    assert.match(about.iconDataUrl, /^data:image\/svg\+xml;base64,/);
    assert.match(about.wordmarkDataUrl, /^data:image\/svg\+xml;base64,/);
    assert.equal(about.emblemPath, undefined);
    assert.equal(about.emblemDataUrl, undefined);
    assert.doesNotMatch(fs.readFileSync(path.join(root, 'renderer.js'), 'utf8'), /emblemDataUrl|aboutEmblem|sonoma-logo\.webp|sonoma-emblem/);
    assert.doesNotMatch(fs.readFileSync(path.join(root, 'index.html'), 'utf8'), /aboutEmblem|sonoma-logo\.webp|sonoma-emblem/);
    assert.match(fs.readFileSync(path.join(root, 'index.html'), 'utf8'), /Version 1\.0\.0/);
    assert.match(fs.readFileSync(path.join(root, 'renderer.js'), 'utf8'), /!wordmarkSrc \? \(info\.iconDataUrl/);
    assert.equal(fs.existsSync(path.join(root, 'assets', 'icon.svg')), true);
    assert.equal(fs.existsSync(path.join(root, 'assets', 'logo.svg')), true);
  });

  it('keeps the compact corner window bounds in the main process', () => {
    const main = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
    assert.match(main, /WINDOW_BOUNDS/);
    assert.match(main, /app\.setName\(PLUGIN_NAME\)/);
    assert.match(main, /setAboutPanelOptions/);
    assert.match(main, /Menu\.setApplicationMenu/);
    assert.match(main, /About \$\{PLUGIN_NAME\}/);
    assert.match(main, /Hide \$\{PLUGIN_NAME\}/);
    assert.match(main, /Quit \$\{PLUGIN_NAME\}/);
    assert.match(main, /mainWindow\.setTitle\(PLUGIN_NAME\)/);
    assert.match(main, /title: PLUGIN_NAME/);
    assert.equal(WINDOW_BOUNDS.minWidth, 280);
    assert.equal(WINDOW_BOUNDS.minHeight, 340);
  });
});
