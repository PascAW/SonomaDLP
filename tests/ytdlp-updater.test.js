'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  ytDlpAssetName,
  ytDlpDownloadUrl,
  planYtDlpUpdate,
  updateYtDlp,
} = require('../lib/ytdlp-updater');

describe('yt-dlp updater logic', () => {
  it('chooses official standalone assets for macOS and Windows', () => {
    assert.equal(ytDlpAssetName('darwin'), 'yt-dlp_macos');
    assert.equal(ytDlpAssetName('win32'), 'yt-dlp.exe');
    assert.match(ytDlpDownloadUrl('darwin'), /yt-dlp_macos$/);
    assert.match(ytDlpDownloadUrl('win32'), /yt-dlp\.exe$/);
  });

  it('uses yt-dlp -U when the current binary is writable', () => {
    const plan = planYtDlpUpdate({
      currentPath: '/Users/me/Library/Application Support/SonomaDLP/bin/yt-dlp',
      pluginDir: '/Library/Application Support/Blackmagic Design/DaVinci Resolve/Workflow Integration Plugins/com.sonomadlp.resolve',
      userDataBinDir: '/Users/me/Library/Application Support/SonomaDLP/bin',
      platform: 'darwin',
      canWrite: (target) => target.includes('/Users/me/'),
    });
    assert.equal(plan.method, 'self-update');
  });

  it('downloads into userData/bin when the plugin install directory is read-only', () => {
    const plan = planYtDlpUpdate({
      currentPath: '/Library/Application Support/Blackmagic Design/DaVinci Resolve/Workflow Integration Plugins/com.sonomadlp.resolve/bin/mac/yt-dlp',
      pluginDir: '/Library/Application Support/Blackmagic Design/DaVinci Resolve/Workflow Integration Plugins/com.sonomadlp.resolve',
      userDataBinDir: '/Users/me/Library/Application Support/SonomaDLP/bin',
      platform: 'darwin',
      canWrite: (target) => String(target).includes('/Users/me/'),
    });
    assert.equal(plan.method, 'download');
    assert.equal(plan.targetPath, '/Users/me/Library/Application Support/SonomaDLP/bin/yt-dlp');
  });

  it('falls back to a userData download if self-update fails', async () => {
    const writes = [];
    const result = await updateYtDlp({
      currentPath: '/tmp/writable/yt-dlp',
      pluginDir: '/tmp/writable',
      userDataBinDir: '/tmp/sonomadlp-user-bin-test',
      platform: 'linux',
      canWrite: () => true,
      runSelfUpdate: async () => {
        throw new Error('self-update blocked');
      },
      downloadBinary: async (url, dest) => {
        writes.push({ url, dest });
      },
      chmod: () => {},
    });
    assert.equal(result.method, 'download');
    assert.equal(writes.length, 1);
    assert.match(writes[0].url, /yt-dlp_linux$/);
  });
});
