'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const {
  latestJobFor,
  cardPhase,
  trayJobs,
  queueBadgeCount,
  progressLabel,
} = require('../lib/queue-view');
const { DEFAULT_SETTINGS, PLUGIN_VERSION } = require('../lib/constants');

const root = path.join(__dirname, '..');

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

describe('SonomaDLP 1.0 layout, fonts, and accents', () => {
  it('ships SF Pro Text Regular and Bold and declares them as the UI font', () => {
    const regular = path.join(root, 'assets', 'fonts', 'SFProText-Regular.otf');
    const bold = path.join(root, 'assets', 'fonts', 'SFProText-Bold.otf');
    assert.equal(fs.existsSync(regular), true);
    assert.equal(fs.existsSync(bold), true);
    assert.ok(fs.statSync(regular).size > 100000);
    assert.ok(fs.statSync(bold).size > 100000);

    const css = read('styles.css');
    assert.match(css, /@font-face[\s\S]*font-family:\s*"SF Pro Text"/);
    assert.match(css, /assets\/fonts\/SFProText-Regular\.otf/);
    assert.match(css, /assets\/fonts\/SFProText-Bold\.otf/);
    assert.match(css, /font-weight:\s*400/);
    assert.match(css, /font-weight:\s*600 700/);
    assert.match(css, /font-family:\s*"SF Pro Text"/);
    assert.match(read('index.html'), /font-src 'self'/);
  });

  it('uses macOS Sonoma dark surfaces and lush Sonoma green accents', () => {
    const css = read('styles.css');
    assert.match(css, /--bg:\s*#141416/);
    assert.match(css, /--panel:\s*#1c1c1e/);
    assert.match(css, /--panel-2:\s*#262629/);
    assert.match(css, /--line:\s*rgba\(255,\s*255,\s*255,\s*0\.08\)/);
    assert.match(css, /--accent:\s*#62c54a/);
    assert.match(css, /--accent-2:\s*#78cf48/);
    assert.match(css, /--green:\s*#62c54a/);
    assert.match(css, /--green-2:\s*#84cc4a/);
    assert.match(css, /--green-hi:\s*#b0d74f/);
    assert.match(css, /--green-deep:\s*#25552a/);
    assert.match(css, /--btn-primary:\s*#2f8a2c/);
    assert.match(css, /\.btn\.primary[\s\S]*var\(--btn-primary\)/);
    assert.match(css, /\.btn\.primary[\s\S]*color:\s*#ffffff/);
    assert.match(css, /\.progress > span[\s\S]*var\(--progress-gradient\)/);
    assert.match(css, /\.tab\.active[\s\S]*var\(--btn-primary\)/);
  });

  it('sets the plugin identity to 1.0.0 and keeps the Resolve manifest contract', () => {
    const manifest = read('manifest.xml');
    const pkg = JSON.parse(read('package.json'));
    assert.equal(PLUGIN_VERSION, '1.0.0');
    assert.equal(pkg.version, '1.0.0');
    assert.match(manifest, /<BlackmagicDesign>/);
    assert.match(manifest, /<Version>1\.0\.0<\/Version>/);
    assert.match(manifest, /<FilePath>main\.js<\/FilePath>/);
    assert.match(read('index.html'), /Version 1\.0\.0/);
  });

  it('keeps Download, Search, Queue, and Playlists as top-level tabs with a pinned tray', () => {
    const html = read('index.html');
    const renderer = read('renderer.js');
    assert.match(html, /data-tab="download"/);
    assert.match(html, /data-tab="search"/);
    assert.match(html, /data-tab="queue"/);
    assert.match(html, /data-tab="playlists"/);
    assert.match(html, /id="activeTray"/);
    assert.match(html, /id="previewProgress"/);
    assert.match(html, /id="statusLine"/);
    assert.match(html, /lib\/queue-view\.js/);
    assert.ok(html.indexOf('id="tabStrip"') < html.indexOf('id="activeTray"'));
    assert.ok(html.indexOf('id="activeTray"') < html.indexOf('class="workspace"'));
    assert.ok(html.indexOf('id="activeTray"') < html.indexOf('id="composerPane"'));
    assert.match(html, /id="aboutIcon"/);
    assert.match(html, /id="aboutWordmark"/);
    assert.doesNotMatch(html, /aboutEmblem|sonoma-logo\.webp|sonoma-emblem/);
    assert.equal(fs.existsSync(path.join(root, 'assets', 'icon.svg')), true);
    assert.equal(fs.existsSync(path.join(root, 'assets', 'logo.svg')), true);
    assert.match(html, /id="settingsMediaType"/);
    assert.match(html, /id="updateBanner"/);
    assert.match(html, /Automatically check for updates from GitHub Releases/);
    assert.match(read('styles.css'), /body\[data-tab="search"\] \.download-only/);
    assert.match(read('styles.css'), /@media \(max-width: 360px\)/);
    assert.match(renderer, /queueView\.queueBadgeCount/);
    assert.doesNotMatch(renderer, /state\.preview = null;\s*els\.previewCard\.classList\.add\('hidden'\);\s*renderSearchResults/);
    assert.match(renderer, /inline-progress/);
    assert.match(renderer, /Drag to timeline/);
    assert.match(renderer, /lastPreset/);
    assert.match(renderer, /event\.key === 'Enter'/);
    assert.match(renderer, /data-percent=/);
    assert.match(renderer, /paintProgress/);
    assert.doesNotMatch(renderer, /style="width:/);
    assert.match(read('index.html'), /class="workspace"/);
    assert.match(read('styles.css'), /\.workspace/);
    assert.equal(DEFAULT_SETTINGS.lastPreset, '1080p');
    assert.match(read('lib/queue-view.js'), /root\.SonomaQueueView = api/);
    assert.doesNotMatch(read('lib/queue-view.js'), /^const api = \{/m);
  });

  it('syncs inline card state from the shared queue view helpers', () => {
    const jobs = [
      { id: 'a', videoId: 'vid1', url: 'https://example.com/1', status: 'done', percent: 100, filePath: '/tmp/a.mp4' },
      { id: 'b', videoId: 'vid1', url: 'https://example.com/1', status: 'running', percent: 42, speed: '3.1MiB/s', eta: '00:08' },
      { id: 'c', videoId: 'vid2', url: 'https://example.com/2', status: 'queued', percent: 0 },
    ];

    const current = latestJobFor(jobs, { videoId: 'vid1' });
    assert.equal(current.id, 'b');
    assert.equal(cardPhase(current), 'active');
    assert.equal(cardPhase(jobs[0]), 'done');
    assert.equal(cardPhase(null), 'idle');
    assert.equal(queueBadgeCount(jobs), 2);
    assert.deepEqual(trayJobs(jobs).map((job) => job.id), ['b', 'c', 'a']);
    assert.equal(progressLabel(current), '42% · 3.1MiB/s · ETA 00:08');
    assert.equal(progressLabel(jobs[0]), 'Ready to drag');
  });
});
