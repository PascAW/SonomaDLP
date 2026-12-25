'use strict';

const fs = require('fs');
const path = require('path');
const { DEFAULT_SETTINGS } = require('./constants');

function emptyState() {
  return {
    settings: { ...DEFAULT_SETTINGS },
    playlists: [],
    downloadedIds: [],
    logs: [],
  };
}

function readJson(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tempPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  fs.renameSync(tempPath, filePath);
}

class JsonStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.state = emptyState();
    this.load();
  }

  load() {
    const raw = readJson(this.filePath, null);
    const base = emptyState();
    if (!raw || typeof raw !== 'object') {
      this.state = base;
      return this.state;
    }
    this.state = {
      settings: { ...base.settings, ...(raw.settings || {}) },
      playlists: Array.isArray(raw.playlists) ? raw.playlists : [],
      downloadedIds: Array.isArray(raw.downloadedIds) ? raw.downloadedIds.map(String) : [],
      logs: Array.isArray(raw.logs) ? raw.logs.slice(-200) : [],
    };
    return this.state;
  }

  save() {
    writeJsonAtomic(this.filePath, this.state);
    return this.state;
  }

  getSettings() {
    return { ...this.state.settings };
  }

  updateSettings(patch) {
    this.state.settings = { ...this.state.settings, ...patch };
    this.save();
    return this.getSettings();
  }

  getPlaylists() {
    return this.state.playlists.map((item) => ({ ...item, seenIds: [...(item.seenIds || [])] }));
  }

  setPlaylists(playlists) {
    this.state.playlists = playlists;
    this.save();
    return this.getPlaylists();
  }

  addPlaylist(playlist) {
    this.state.playlists.push(playlist);
    this.save();
    return this.getPlaylists();
  }

  removePlaylist(id) {
    this.state.playlists = this.state.playlists.filter((item) => item.id !== id);
    this.save();
    return this.getPlaylists();
  }

  updatePlaylist(id, patch) {
    this.state.playlists = this.state.playlists.map((item) => (
      item.id === id ? { ...item, ...patch } : item
    ));
    this.save();
    return this.getPlaylists();
  }

  getDownloadedIds() {
    return [...this.state.downloadedIds];
  }

  markDownloaded(videoId) {
    const id = String(videoId || '').trim();
    if (!id) return this.getDownloadedIds();
    if (!this.state.downloadedIds.includes(id)) {
      this.state.downloadedIds.push(id);
      this.save();
    }
    return this.getDownloadedIds();
  }

  appendLog(entry) {
    this.state.logs.push(entry);
    if (this.state.logs.length > 200) this.state.logs = this.state.logs.slice(-200);
    this.save();
    return this.state.logs;
  }
}

module.exports = {
  JsonStore,
  emptyState,
  writeJsonAtomic,
};
