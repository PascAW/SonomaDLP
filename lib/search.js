'use strict';

const { parsePlaylistDump, playlistEntryUrl } = require('./playlists');

const URL_HOST_RE = /^(?:www\.)?(?:youtube\.com|youtu\.be|m\.youtube\.com|music\.youtube\.com|tiktok\.com|vm\.tiktok\.com|vimeo\.com)\b/i;

function looksLikeMediaUrl(value) {
  const text = String(value || '').trim();
  if (!text) return false;
  if (/^https?:\/\//i.test(text)) return true;
  return URL_HOST_RE.test(text);
}

function normalizeSearchQuery(query) {
  return String(query || '').trim().replace(/\s+/g, ' ');
}

function buildSearchTarget(query, limit = 10) {
  const clean = normalizeSearchQuery(query);
  if (!clean) throw new Error('A search query is required.');
  const count = Math.max(1, Math.min(25, Number(limit) || 10));
  return `ytsearch${count}:${clean}`;
}

function buildSearchArgs(query, limit = 10) {
  return [
    '--flat-playlist',
    '--dump-json',
    '--no-warnings',
    '--skip-download',
    '--no-check-formats',
    '--ignore-no-formats-error',
    buildSearchTarget(query, limit),
  ];
}

function formatDuration(value) {
  if (value == null || value === '') return '';
  if (typeof value === 'string' && /:/.test(value)) return value;
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds < 0) return String(value);
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

function parseSearchResults(stdout) {
  return parsePlaylistDump(stdout).map((entry) => ({
    id: entry.id,
    title: entry.title,
    url: playlistEntryUrl(entry),
    uploader: entry.uploader,
    duration: formatDuration(entry.duration),
    thumbnail: entry.thumbnail,
  }));
}

function resolveInputAction(value, mode = 'link') {
  const text = String(value || '').trim();
  if (!text) return { action: 'none', value: '' };
  if (mode === 'search') return { action: 'search', value: text };
  if (looksLikeMediaUrl(text)) return { action: 'fetch', value: text };
  return { action: 'search', value: text };
}

module.exports = {
  looksLikeMediaUrl,
  normalizeSearchQuery,
  buildSearchTarget,
  buildSearchArgs,
  formatDuration,
  parseSearchResults,
  resolveInputAction,
};
