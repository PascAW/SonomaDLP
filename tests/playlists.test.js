'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  parsePlaylistDump,
  diffPlaylistEntries,
  playlistEntryUrl,
} = require('../lib/playlists');

describe('watched-playlist diffing', () => {
  it('parses flat-playlist dump JSON lines', () => {
    const stdout = [
      JSON.stringify({ id: 'aaa', title: 'One', url: 'https://youtu.be/aaa', playlist_title: 'Watch Later' }),
      'not json',
      JSON.stringify({ id: 'bbb', title: 'Two', webpage_url: 'https://youtu.be/bbb' }),
    ].join('\n');
    const entries = parsePlaylistDump(stdout);
    assert.equal(entries.length, 2);
    assert.equal(entries[0].playlistTitle, 'Watch Later');
    assert.equal(entries[1].id, 'bbb');
  });

  it('seeds existing IDs on the first poll without queueing them', () => {
    const entries = [{ id: 'a' }, { id: 'b' }];
    const diff = diffPlaylistEntries({
      entries,
      seenIds: [],
      downloadedIds: [],
      seedOnly: true,
    });
    assert.deepEqual(diff.newEntries, []);
    assert.deepEqual(diff.seenIds.sort(), ['a', 'b']);
    assert.equal(diff.seeded, true);
  });

  it('returns only unseen, not-yet-downloaded entries', () => {
    const diff = diffPlaylistEntries({
      entries: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
      seenIds: ['a'],
      downloadedIds: ['b'],
      seedOnly: false,
    });
    assert.deepEqual(diff.newEntries.map((entry) => entry.id), ['c']);
    assert.ok(diff.seenIds.includes('c'));
  });

  it('builds a watch URL from a bare video id', () => {
    assert.equal(
      playlistEntryUrl({ id: 'abc123' }),
      'https://www.youtube.com/watch?v=abc123'
    );
    assert.equal(
      playlistEntryUrl({ id: 'abc123', url: 'https://example.com/v/abc123' }),
      'https://example.com/v/abc123'
    );
  });
});
