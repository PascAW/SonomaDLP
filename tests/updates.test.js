'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  compareVersions,
  isNewerVersion,
  selectReleaseAsset,
  latestReleaseUrl,
  chooseUpdateAsset,
  summarizeRelease,
  checkForPluginUpdate,
} = require('../lib/updates');
const { applyPluginUpdate, isSystemInstallPath } = require('../lib/plugin-updater');
const fs = require('fs');
const os = require('os');
const path = require('path');

describe('GitHub Release updates', () => {
  it('compares plugin versions with or without a v prefix', () => {
    assert.equal(compareVersions('1.1.0', '1.0.0'), 1);
    assert.equal(compareVersions('v1.2.0', '1.2.0'), 0);
    assert.equal(compareVersions('1.0.9', '1.1.0'), -1);
    assert.equal(isNewerVersion('1.2.0', '1.1.0'), true);
    assert.equal(isNewerVersion('1.1.0', '1.1.0'), false);
    assert.equal(isNewerVersion('1.0.1', '1.0.0'), true);
  });

  it('selects macOS and Windows release assets', () => {
    const assets = [
      { name: 'SonomaDLP-mac.zip', browser_download_url: 'https://example.com/mac.zip' },
      { name: 'SonomaDLP-win.zip', browser_download_url: 'https://example.com/win.zip' },
      { name: 'source.zip', browser_download_url: 'https://example.com/source.zip' },
    ];
    assert.equal(selectReleaseAsset(assets, 'darwin').name, 'SonomaDLP-mac.zip');
    assert.equal(selectReleaseAsset(assets, 'win32').name, 'SonomaDLP-win.zip');
  });

  it('prefers zip archives for writable installs and pkg/msi when admin rights are needed', () => {
    const assets = [
      { name: 'SonomaDLP-1.1.0-macOS.zip', browser_download_url: 'https://example.com/mac.zip' },
      { name: 'SonomaDLP-1.1.0-macOS.pkg', browser_download_url: 'https://example.com/mac.pkg' },
      { name: 'SonomaDLP-1.1.0-Windows.zip', browser_download_url: 'https://example.com/win.zip' },
      { name: 'SonomaDLP-1.1.0-Windows.msi', browser_download_url: 'https://example.com/win.msi' },
    ];
    const writableMac = summarizeRelease({
      tag_name: 'v1.1.0',
      assets,
    }, { currentVersion: '1.0.0', platform: 'darwin', pluginDirWritable: true });
    assert.equal(writableMac.asset.name, 'SonomaDLP-1.1.0-macOS.zip');
    assert.equal(writableMac.installMode, 'zip');

    const lockedMac = summarizeRelease({
      tag_name: 'v1.1.0',
      assets,
    }, { currentVersion: '1.0.0', platform: 'darwin', pluginDirWritable: false });
    assert.equal(lockedMac.asset.name, 'SonomaDLP-1.1.0-macOS.pkg');
    assert.equal(lockedMac.installMode, 'installer');

    const lockedWin = summarizeRelease({
      tag_name: 'v1.1.0',
      assets,
    }, { currentVersion: '1.0.0', platform: 'win32', pluginDirWritable: false });
    assert.equal(lockedWin.asset.name, 'SonomaDLP-1.1.0-Windows.msi');
    assert.equal(
      chooseUpdateAsset({
        zipAsset: { name: 'mac.zip', kind: 'zip' },
        installerAsset: { name: 'mac.pkg', kind: 'pkg' },
        pluginDirWritable: false,
      }).name,
      'mac.pkg'
    );
  });

  it('builds the latest-release API URL from the public GitHub repo', () => {
    assert.equal(
      latestReleaseUrl('PascAW/SonomaDLP'),
      'https://api.github.com/repos/PascAW/SonomaDLP/releases/latest'
    );
  });

  it('summarizes a newer release and skips placeholder repos', async () => {
    const summary = summarizeRelease({
      tag_name: 'v1.2.0',
      name: 'SonomaDLP 1.2.0',
      body: 'Bundled binaries',
      html_url: 'https://github.com/PascAW/SonomaDLP/releases/tag/v1.2.0',
      assets: [{ name: 'SonomaDLP-mac.zip', browser_download_url: 'https://example.com/mac.zip', size: 10 }],
    }, { currentVersion: '1.1.0', platform: 'darwin' });
    assert.equal(summary.updateAvailable, true);
    assert.equal(summary.latestVersion, '1.2.0');
    assert.equal(summary.asset.name, 'SonomaDLP-mac.zip');
    assert.equal(summary.htmlUrl, 'https://github.com/PascAW/SonomaDLP/releases/tag/v1.2.0');

    const placeholder = await checkForPluginUpdate({
      repoSlug: 'OWNER/SonomaDLP',
      currentVersion: '1.1.0',
      platform: 'darwin',
      fetchJson: async () => {
        throw new Error('should not fetch');
      },
    });
    assert.equal(placeholder.configured, false);
    assert.match(placeholder.message, /PascAW\/SonomaDLP/);

    const live = await checkForPluginUpdate({
      repoSlug: 'PascAW/SonomaDLP',
      currentVersion: '1.0.0',
      platform: 'darwin',
      pluginDirWritable: true,
      fetchJson: async (url) => {
        assert.equal(url, 'https://api.github.com/repos/PascAW/SonomaDLP/releases/latest');
        return {
          tag_name: 'v1.0.1',
          html_url: 'https://github.com/PascAW/SonomaDLP/releases/tag/v1.0.1',
          assets: [{ name: 'SonomaDLP-1.0.1-macOS.zip', browser_download_url: 'https://example.com/mac.zip' }],
        };
      },
    });
    assert.equal(live.configured, true);
    assert.equal(live.updateAvailable, true);
    assert.equal(live.latestVersion, '1.0.1');

    const missing = await checkForPluginUpdate({
      repoSlug: 'PascAW/SonomaDLP',
      currentVersion: '1.0.0',
      platform: 'darwin',
      fetchJson: async () => {
        throw new Error('Request failed (404) for https://api.github.com/repos/PascAW/SonomaDLP/releases/latest');
      },
    });
    assert.equal(missing.configured, true);
    assert.equal(missing.updateAvailable, false);
    assert.match(missing.message, /No GitHub Release is published yet/);
  });

  it('opens pkg and msi installers instead of extracting them in place', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sonomadlp-update-'));
    const pkgPath = path.join(tmp, 'SonomaDLP-1.0.1-macOS.pkg');
    fs.writeFileSync(pkgPath, 'pkg');
    const result = applyPluginUpdate({
      archivePath: pkgPath,
      pluginDir: tmp,
      userDataDir: tmp,
      platform: 'darwin',
    });
    assert.equal(result.applied, false);
    assert.equal(result.openedInstaller, true);
    assert.equal(result.openPath, pkgPath);
    assert.match(result.message, /installer/i);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('detects system plugin install folders that need an installer', () => {
    assert.equal(
      isSystemInstallPath('/Library/Application Support/Blackmagic Design/DaVinci Resolve/Workflow Integration Plugins/com.sonomadlp.resolve', 'darwin'),
      true
    );
    assert.equal(
      isSystemInstallPath('C:\\ProgramData\\Blackmagic Design\\DaVinci Resolve\\Support\\Workflow Integration Plugins\\com.sonomadlp.resolve', 'win32'),
      true
    );
    assert.equal(isSystemInstallPath('/tmp/com.sonomadlp.resolve', 'darwin'), false);
  });
});
