'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { defaultDownloadDir, resolveDownloadDir, resolveGithubRepo, legacyDownloadDir } = require('../lib/engine');
const { DEFAULT_SETTINGS, PLUGIN_VERSION, DEFAULT_GITHUB_REPO } = require('../lib/constants');

const root = path.join(__dirname, '..');

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

describe('SonomaDLP 1.0.0 release defaults and packaging', () => {
  it('defaults downloads to Documents/SonomaDLP and creates the folder', () => {
    const dir = defaultDownloadDir();
    assert.equal(dir, path.join(os.homedir(), 'Documents', 'SonomaDLP'));
    assert.equal(fs.existsSync(dir), true);
    assert.equal(fs.statSync(dir).isDirectory(), true);
    assert.match(read('lib/engine.js'), /Documents/);
    assert.match(read('main.js'), /defaultDownloadDir/);
    assert.equal(resolveDownloadDir(''), dir);
    assert.equal(resolveDownloadDir(legacyDownloadDir()), dir);
    assert.equal(resolveDownloadDir('/tmp/custom-sonoma'), '/tmp/custom-sonoma');
    assert.equal(resolveGithubRepo('OWNER/SonomaDLP'), 'PascAW/SonomaDLP');
    assert.equal(resolveGithubRepo('PascAW/SonomaDLP'), 'PascAW/SonomaDLP');
  });

  it('exposes the default Video/Audio setting and GitHub Releases updater', () => {
    assert.equal(DEFAULT_SETTINGS.defaultMediaType, 'video');
    assert.equal(DEFAULT_SETTINGS.autoCheckUpdates, true);
    assert.equal(DEFAULT_GITHUB_REPO, 'PascAW/SonomaDLP');
    assert.equal(PLUGIN_VERSION, '1.0.0');
    const html = read('index.html');
    const renderer = read('renderer.js');
    assert.match(html, /Default download type/);
    assert.match(html, /data-media-type="video"/);
    assert.match(html, /data-media-type="audio"/);
    assert.match(html, /Check for Updates/);
    assert.match(renderer, /defaultMediaType/);
    assert.match(renderer, /defaultItemFormat/);
    assert.match(read('main.js'), /maybeAutoCheckUpdates/);
    assert.match(read('lib/updates.js'), /releases\/latest/);
  });

  it('ships macOS pkg, Windows msi, and GitHub Actions release packaging', () => {
    assert.equal(fs.existsSync(path.join(root, 'scripts', 'build-pkg-mac.sh')), true);
    assert.equal(fs.existsSync(path.join(root, 'installer', 'macos', 'distribution.xml')), true);
    assert.equal(fs.existsSync(path.join(root, 'installer', 'macos', 'scripts', 'postinstall')), true);
    assert.equal(fs.existsSync(path.join(root, 'installer', 'windows', 'SonomaDLP.wxs')), true);
    assert.equal(fs.existsSync(path.join(root, 'scripts', 'build-msi-win.ps1')), true);
    assert.equal(fs.existsSync(path.join(root, '.github', 'workflows', 'release.yml')), true);
    assert.equal(fs.existsSync(path.join(root, 'LICENSE')), true);

    const pkg = read('scripts/build-pkg-mac.sh');
    const postinstall = read('installer/macos/scripts/postinstall');
    const wxs = read('installer/windows/SonomaDLP.wxs');
    const workflow = read('.github/workflows/release.yml');
    const packageJson = JSON.parse(read('package.json'));

    assert.match(pkg, /pkgbuild/);
    assert.match(pkg, /productbuild/);
    assert.match(pkg, /SonomaDLP-\$\{VERSION\}-macOS\.pkg/);
    assert.match(postinstall, /WorkflowIntegration\.node/);
    assert.match(postinstall, /chmod \+x/);
    assert.match(wxs, /CommonAppDataFolder/);
    assert.match(wxs, /Workflow Integration Plugins/);
    assert.match(wxs, /com\.sonomadlp\.resolve/);
    assert.match(workflow, /macos-latest/);
    assert.match(workflow, /windows-latest/);
    assert.match(workflow, /SonomaDLP-\*-macOS\.pkg/);
    assert.match(workflow, /SonomaDLP-\*-Windows\.msi/);
    assert.equal(packageJson.scripts['package:pkg'], 'bash scripts/build-pkg-mac.sh');
    assert.match(packageJson.scripts['package:msi'], /build-msi-win\.ps1/);
    assert.match(read('README.md'), /git tag v1\.0\.0 && git push --tags/);
    assert.match(read('LICENSE'), /MIT License/);
  });
});
