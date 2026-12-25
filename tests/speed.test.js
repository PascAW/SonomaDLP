'use strict';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { TtlCache } = require('../lib/cache');
const { hasUsableMetadata } = require('../lib/media');
const { DEFAULT_SETTINGS } = require('../lib/constants');
const { DownloadEngine } = require('../lib/engine');
const { WINDOW_BOUNDS, PROGRESS_IPC_MS } = require('../lib/window');
const { buildYtDlpArgs, buildFormatPlan } = require('../lib/formats');

function stubStore(overrides = {}) {
  let settings = { ...DEFAULT_SETTINGS, downloadDir: '/tmp/sonomadlp-speed', ...overrides };
  return {
    state: { logs: [] },
    getSettings: () => ({ ...settings }),
    updateSettings: (patch) => {
      settings = { ...settings, ...patch };
      return { ...settings };
    },
    appendLog: () => {},
    getPlaylists: () => [],
    getDownloadedIds: () => [],
    markDownloaded: () => {},
  };
}

describe('download and search speed helpers', () => {
  let tmp;

  before(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sonomadlp-speed-'));
  });

  after(() => {
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('keeps search and metadata results in a short-lived memory cache', () => {
    let now = 1_000;
    const cache = new TtlCache(5 * 60 * 1000, () => now);
    cache.set('sonoma', [{ title: 'Clip' }]);
    assert.deepEqual(cache.get('sonoma'), [{ title: 'Clip' }]);
    now += 4 * 60 * 1000;
    assert.deepEqual(cache.get('sonoma'), [{ title: 'Clip' }]);
    now += 2 * 60 * 1000;
    assert.equal(cache.get('sonoma'), undefined);
  });

  it('treats search and fetched metadata as enough to skip a second preflight', () => {
    assert.equal(hasUsableMetadata({ title: 'Clip', id: 'abc' }), true);
    assert.equal(hasUsableMetadata({ title: 'Clip', url: 'https://youtu.be/abc' }), true);
    assert.equal(hasUsableMetadata({}), false);
    assert.equal(hasUsableMetadata(null), false);
  });

  it('skips a redundant metadata fetch when enqueueing from search results', async () => {
    const engine = new DownloadEngine({
      pluginDir: tmp,
      userDataDir: tmp,
      store: stubStore(),
      resolveBridge: { status: () => ({ connected: false }) },
    });
    engine.queue.paused = true;
    let fetches = 0;
    engine.fetchMetadata = async () => {
      fetches += 1;
      return { id: 'late', title: 'Should not fetch', uploader: '', duration: '', thumbnail: '' };
    };

    const job = await engine.enqueueFromUrl('https://www.youtube.com/watch?v=abc123', {
      metadata: {
        id: 'abc123',
        title: 'Search Hit',
        uploader: 'Channel',
        duration: '1:24',
        thumbnail: 'https://example.com/thumb.jpg',
      },
    });

    assert.equal(fetches, 0);
    assert.equal(job.title, 'Search Hit');
    assert.equal(engine.settings().concurrency, 2);
  });

  it('returns cached search results without starting another yt-dlp process', async () => {
    const engine = new DownloadEngine({
      pluginDir: tmp,
      userDataDir: tmp,
      store: stubStore(),
      resolveBridge: { status: () => ({ connected: false }) },
    });
    engine.searchCache.set('sonoma coast', [{ id: '1', title: 'Cached' }]);
    const results = await engine.search('Sonoma Coast');
    assert.equal(results[0].title, 'Cached');
  });

  it('defaults concurrent fragments to 4 and keeps compact window bounds', () => {
    const args = buildYtDlpArgs({
      url: 'https://example.com/watch?v=1',
      outputDir: '/tmp/out',
      plan: buildFormatPlan('1080p'),
    });
    assert.equal(args[args.indexOf('--concurrent-fragments') + 1], '4');
    assert.equal(WINDOW_BOUNDS.minWidth, 280);
    assert.equal(WINDOW_BOUNDS.minHeight, 340);
    assert.equal(PROGRESS_IPC_MS, 100);
  });

  it('throttles high-frequency queue progress events', async () => {
    const events = [];
    const engine = new DownloadEngine({
      pluginDir: tmp,
      userDataDir: tmp,
      store: stubStore(),
      resolveBridge: { status: () => ({ connected: false }) },
      onEvent: (event) => events.push(event),
    });
    const jobs = [{ id: 'job1', status: 'running', percent: 10 }];
    engine.emitQueue(jobs, { immediate: true });
    engine.emitQueue([{ id: 'job1', status: 'running', percent: 20 }]);
    engine.emitQueue([{ id: 'job1', status: 'running', percent: 30 }]);
    assert.equal(events.filter((event) => event.type === 'queue').length, 1);
    await new Promise((resolve) => setTimeout(resolve, 130));
    assert.ok(events.filter((event) => event.type === 'queue').length >= 2);
    engine.stopPolling();
  });
});
