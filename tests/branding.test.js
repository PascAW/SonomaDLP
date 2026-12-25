'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const {
  PLUGIN_ID,
  PLUGIN_NAME,
  PLUGIN_VERSION,
  DEFAULT_GITHUB_REPO,
} = require('../lib/constants');
const { loadPluginConfig, normalizeRepoSlug, isPlaceholderRepo } = require('../lib/config');

const root = path.join(__dirname, '..');

describe('SonomaDLP branding and config', () => {
  it('uses the SonomaDLP plugin identity', () => {
    assert.equal(PLUGIN_ID, 'com.sonomadlp.resolve');
    assert.equal(PLUGIN_NAME, 'SonomaDLP');
    assert.equal(DEFAULT_GITHUB_REPO, 'PascAW/SonomaDLP');
  });

  it('reads version and GitHub repo from package.json', () => {
    const config = loadPluginConfig(root);
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    assert.equal(config.name, 'SonomaDLP');
    assert.equal(config.version, pkg.version);
    assert.equal(config.githubRepo, 'PascAW/SonomaDLP');
    assert.equal(pkg.name, 'sonomadlp');
    assert.equal(PLUGIN_VERSION, pkg.version);
  });

  it('exposes SonomaDLP in the Resolve manifest and UI title', () => {
    const manifest = fs.readFileSync(path.join(root, 'manifest.xml'), 'utf8');
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    assert.match(manifest, /<Id>com\.sonomadlp\.resolve<\/Id>/);
    assert.match(manifest, /<Name>SonomaDLP<\/Name>/);
    assert.match(html, /<title>SonomaDLP<\/title>/);
    assert.match(html, /class="app-title">SonomaDLP</);
  });

  it('wraps the Resolve plugin manifest in BlackmagicDesign and points FilePath at main.js', () => {
    const manifest = fs.readFileSync(path.join(root, 'manifest.xml'), 'utf8');
    assert.match(manifest, /<BlackmagicDesign>/);
    assert.match(manifest, /<\/BlackmagicDesign>/);
    assert.match(manifest, /<Plugin>/);
    assert.match(manifest, /<\/Plugin>/);
    assert.match(manifest, /<Id>com\.sonomadlp\.resolve<\/Id>/);
    assert.match(manifest, /<Name>SonomaDLP<\/Name>/);
    assert.match(manifest, /<Version>1\.0\.0<\/Version>/);
    assert.match(manifest, /<FilePath>main\.js<\/FilePath>/);
    assert.match(
      manifest,
      /<BlackmagicDesign>\s*<Plugin>[\s\S]*<FilePath>main\.js<\/FilePath>[\s\S]*<\/Plugin>\s*<\/BlackmagicDesign>/
    );
  });

  it('normalizes GitHub repo slugs and detects the placeholder', () => {
    assert.equal(normalizeRepoSlug('https://github.com/acme/SonomaDLP.git'), 'acme/SonomaDLP');
    assert.equal(isPlaceholderRepo('OWNER/SonomaDLP'), true);
    assert.equal(isPlaceholderRepo('acme/SonomaDLP'), false);
    assert.equal(isPlaceholderRepo('PascAW/SonomaDLP'), false);
  });
});
