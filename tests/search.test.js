'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  looksLikeMediaUrl,
  buildSearchTarget,
  buildSearchArgs,
  parseSearchResults,
  formatDuration,
  resolveInputAction,
} = require('../lib/search');

describe('YouTube search query building and parsing', () => {
  it('builds a ytsearch target and flat-playlist dump args', () => {
    assert.equal(buildSearchTarget('sonoma coast', 10), 'ytsearch10:sonoma coast');
    assert.deepEqual(buildSearchArgs('davinci resolve tips'), [
      '--flat-playlist',
      '--dump-json',
      '--no-warnings',
      '--skip-download',
      '--no-check-formats',
      '--ignore-no-formats-error',
      'ytsearch10:davinci resolve tips',
    ]);
    assert.equal(buildSearchArgs('davinci resolve tips').includes('-f'), false);
  });

  it('parses search dump JSON into title, channel, duration, and thumbnail', () => {
    const stdout = [
      JSON.stringify({
        id: 'abc123',
        title: 'Clip One',
        channel: 'Sonoma Channel',
        duration: 125,
        thumbnail: 'https://i.ytimg.com/vi/abc123/hqdefault.jpg',
      }),
      'not json',
      JSON.stringify({
        id: 'xyz789',
        title: 'Clip Two',
        uploader: 'Other Channel',
        duration_string: '3:01',
        webpage_url: 'https://www.youtube.com/watch?v=xyz789',
      }),
    ].join('\n');

    const results = parseSearchResults(stdout);
    assert.equal(results.length, 2);
    assert.equal(results[0].title, 'Clip One');
    assert.equal(results[0].uploader, 'Sonoma Channel');
    assert.equal(results[0].duration, '2:05');
    assert.equal(results[0].url, 'https://www.youtube.com/watch?v=abc123');
    assert.equal(results[1].duration, '3:01');
    assert.equal(formatDuration(3661), '1:01:01');
  });

  it('treats links as fetch targets and plain text as search queries', () => {
    assert.equal(looksLikeMediaUrl('https://youtu.be/abc123'), true);
    assert.equal(looksLikeMediaUrl('sonoma coast sunset'), false);
    assert.deepEqual(resolveInputAction('https://www.youtube.com/watch?v=abc', 'link'), {
      action: 'fetch',
      value: 'https://www.youtube.com/watch?v=abc',
    });
    assert.deepEqual(resolveInputAction('coast drive', 'link'), {
      action: 'search',
      value: 'coast drive',
    });
    assert.deepEqual(resolveInputAction('coast drive', 'search'), {
      action: 'search',
      value: 'coast drive',
    });
  });
});
