'use strict';

function normalizeVideoId(entry) {
  if (!entry) return '';
  return String(entry.id || entry.video_id || entry.url || '').trim();
}

function parsePlaylistDump(stdout) {
  const entries = [];
  const lines = String(stdout || '').split(/\r?\n/);
  for (const line of lines) {
    const text = line.trim();
    if (!text) continue;
    try {
      const item = JSON.parse(text);
      const id = normalizeVideoId(item);
      if (!id) continue;
      entries.push({
        id,
        title: item.title || item.fulltitle || id,
        url: item.url || item.webpage_url || item.original_url || '',
        uploader: item.uploader || item.channel || item.playlist_uploader || '',
        duration: item.duration || item.duration_string || '',
        thumbnail: item.thumbnail || (Array.isArray(item.thumbnails) && item.thumbnails[0] && item.thumbnails[0].url) || '',
        playlistId: item.playlist_id || '',
        playlistTitle: item.playlist_title || item.playlist || '',
      });
    } catch {
      // Skip non-JSON log lines that yt-dlp may emit.
    }
  }
  return entries;
}

function playlistEntryUrl(entry, fallbackPlaylistUrl = '') {
  if (entry.url && /^https?:\/\//i.test(entry.url)) return entry.url;
  if (entry.id && /^https?:\/\//i.test(entry.id)) return entry.id;
  if (entry.id) return `https://www.youtube.com/watch?v=${encodeURIComponent(entry.id)}`;
  return fallbackPlaylistUrl;
}

function diffPlaylistEntries({
  entries,
  seenIds = [],
  downloadedIds = [],
  seedOnly = false,
} = {}) {
  const seen = new Set((seenIds || []).map(String));
  const downloaded = new Set((downloadedIds || []).map(String));
  const incoming = [];
  const nextSeen = new Set(seen);

  for (const entry of entries || []) {
    const id = normalizeVideoId(entry);
    if (!id) continue;
    const isNew = !seen.has(id) && !downloaded.has(id);
    nextSeen.add(id);
    if (!seedOnly && isNew) incoming.push(entry);
  }

  return {
    newEntries: incoming,
    seenIds: Array.from(nextSeen),
    seeded: Boolean(seedOnly),
  };
}

function createWatchedPlaylist({ url, title = '', id } = {}) {
  const cleanUrl = String(url || '').trim();
  if (!cleanUrl) throw new Error('A playlist URL is required.');
  return {
    id: id || `pl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    url: cleanUrl,
    title: title || cleanUrl,
    addedAt: new Date().toISOString(),
    lastPolledAt: '',
    lastError: '',
    seeded: false,
    seenIds: [],
  };
}

module.exports = {
  normalizeVideoId,
  parsePlaylistDump,
  playlistEntryUrl,
  diffPlaylistEntries,
  createWatchedPlaylist,
};
