'use strict';

const fs = require('fs');
const path = require('path');
const {
  PLUGIN_ID,
  PLUGIN_NAME,
  PLUGIN_VERSION,
  DEFAULT_GITHUB_REPO,
} = require('./constants');

function readPackageJson(pluginDir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(pluginDir, 'package.json'), 'utf8'));
  } catch {
    return {};
  }
}

function loadPluginConfig(pluginDir) {
  const pkg = readPackageJson(pluginDir);
  const extra = pkg.sonomadlp && typeof pkg.sonomadlp === 'object' ? pkg.sonomadlp : {};
  return {
    id: PLUGIN_ID,
    name: PLUGIN_NAME,
    version: String(pkg.version || PLUGIN_VERSION),
    githubRepo: String(extra.githubRepo || DEFAULT_GITHUB_REPO).trim() || DEFAULT_GITHUB_REPO,
    packageName: pkg.name || 'sonomadlp',
  };
}

function normalizeRepoSlug(value) {
  const text = String(value || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '');
  const match = text.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  return match ? `${match[1]}/${match[2]}` : '';
}

function isPlaceholderRepo(slug) {
  const normalized = normalizeRepoSlug(slug);
  return !normalized || normalized.toUpperCase().startsWith('OWNER/');
}

module.exports = {
  readPackageJson,
  loadPluginConfig,
  normalizeRepoSlug,
  isPlaceholderRepo,
};
