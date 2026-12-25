'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { resolveBinary, resolveMediaBinaries, augmentPathEnv } = require('../lib/binaries');

function existsFrom(paths) {
  const set = new Set(paths);
  return (filePath) => set.has(filePath);
}

describe('binary path resolution', () => {
  it('prefers a user-configured path on macOS', () => {
    const result = resolveBinary({
      name: 'yt-dlp',
      platform: 'darwin',
      configuredPath: '/custom/yt-dlp',
      pluginDir: '/plugin',
      envPath: '/usr/bin',
      exists: existsFrom(['/custom/yt-dlp', '/plugin/bin/mac/yt-dlp', '/usr/bin/yt-dlp']),
    });
    assert.equal(result.found, true);
    assert.equal(result.source, 'configured');
    assert.equal(result.path, '/custom/yt-dlp');
  });

  it('prefers userData/bin over bundled bin/mac, then PATH', () => {
    const userData = resolveBinary({
      name: 'yt-dlp',
      platform: 'darwin',
      pluginDir: '/plugin',
      userDataBinDir: '/user/bin',
      envPath: '/usr/bin',
      exists: existsFrom(['/user/bin/yt-dlp', '/plugin/bin/mac/yt-dlp', '/usr/bin/yt-dlp']),
    });
    assert.equal(userData.source, 'userData');
    assert.equal(userData.path, '/user/bin/yt-dlp');

    const bundled = resolveBinary({
      name: 'yt-dlp',
      platform: 'darwin',
      pluginDir: '/plugin',
      userDataBinDir: '/user/bin',
      envPath: '/usr/bin',
      exists: existsFrom(['/plugin/bin/mac/yt-dlp', '/usr/bin/yt-dlp']),
    });
    assert.equal(bundled.source, 'bundled');
    assert.equal(bundled.path, '/plugin/bin/mac/yt-dlp');
  });

  it('falls back to bundled mac binaries, then Homebrew PATH extras', () => {
    const bundled = resolveBinary({
      name: 'ffmpeg',
      platform: 'darwin',
      pluginDir: '/plugin',
      envPath: '/usr/bin',
      exists: existsFrom(['/plugin/bin/mac/ffmpeg', '/opt/homebrew/bin/ffmpeg']),
    });
    assert.equal(bundled.source, 'bundled');
    assert.equal(bundled.path, '/plugin/bin/mac/ffmpeg');

    const homebrew = resolveBinary({
      name: 'ffmpeg',
      platform: 'darwin',
      pluginDir: '/plugin',
      envPath: '/usr/bin',
      exists: existsFrom(['/opt/homebrew/bin/ffmpeg']),
    });
    assert.equal(homebrew.found, true);
    assert.equal(homebrew.source, 'path');
    assert.equal(homebrew.path, '/opt/homebrew/bin/ffmpeg');
  });

  it('resolves Windows .exe names from configured, bundled, and PATH locations', () => {
    const configured = resolveBinary({
      name: 'yt-dlp',
      platform: 'win32',
      configuredPath: 'D:\\Tools',
      pluginDir: 'C:\\Plugin',
      envPath: 'C:\\Windows\\System32',
      exists: existsFrom(['D:\\Tools\\yt-dlp.exe']),
    });
    assert.equal(configured.path, 'D:\\Tools\\yt-dlp.exe');

    const userData = resolveBinary({
      name: 'ffmpeg',
      platform: 'win32',
      pluginDir: 'C:\\Plugin',
      userDataBinDir: 'C:\\Users\\me\\AppData\\Roaming\\SonomaDLP\\bin',
      envPath: 'C:\\Windows\\System32',
      exists: existsFrom([
        'C:\\Users\\me\\AppData\\Roaming\\SonomaDLP\\bin\\ffmpeg.exe',
        'C:\\Plugin\\bin\\win\\ffmpeg.exe',
      ]),
    });
    assert.equal(userData.source, 'userData');

    const bundled = resolveBinary({
      name: 'ffmpeg',
      platform: 'win32',
      pluginDir: 'C:\\Plugin',
      envPath: 'C:\\Windows\\System32',
      exists: existsFrom(['C:\\Plugin\\bin\\win\\ffmpeg.exe']),
    });
    assert.equal(bundled.source, 'bundled');

    const fromPath = resolveBinary({
      name: 'yt-dlp',
      platform: 'win32',
      pluginDir: 'C:\\Plugin',
      envPath: 'C:\\Windows\\System32;C:\\Users\\me\\AppData\\Local\\Microsoft\\WinGet\\Links',
      exists: existsFrom(['C:\\Users\\me\\AppData\\Local\\Microsoft\\WinGet\\Links\\yt-dlp.exe']),
    });
    assert.equal(fromPath.found, true);
    assert.equal(fromPath.source, 'path');
  });

  it('reports missing binaries and augments macOS GUI PATH', () => {
    const missing = resolveMediaBinaries({
      platform: 'darwin',
      pluginDir: '/plugin',
      envPath: '/usr/bin',
      exists: () => false,
    });
    assert.equal(missing.ready, false);
    assert.equal(missing.ytDlp.found, false);

    const env = augmentPathEnv({ PATH: '/usr/bin' }, 'darwin');
    assert.match(env.PATH, /\/opt\/homebrew\/bin/);
    assert.match(env.PATH, /\/usr\/local\/bin/);
  });

  it('resolves ffprobe next to ffmpeg instead of treating the bin directory as the executable', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sonomadlp-ffprobe-'));
    try {
      fs.writeFileSync(path.join(dir, 'ffmpeg'), '');
      fs.writeFileSync(path.join(dir, 'ffprobe'), '');
      fs.writeFileSync(path.join(dir, 'yt-dlp'), '');
      const bins = resolveMediaBinaries({
        platform: 'linux',
        pluginDir: dir,
        ffmpegPath: path.join(dir, 'ffmpeg'),
        envPath: '',
      });
      assert.equal(bins.ffmpeg.path, path.join(dir, 'ffmpeg'));
      assert.equal(bins.ffprobe.found, true);
      assert.equal(bins.ffprobe.path, path.join(dir, 'ffprobe'));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
