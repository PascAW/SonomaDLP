'use strict';

const { normalizeRepoSlug, isPlaceholderRepo } = require('./config');
const { DEFAULT_GITHUB_REPO } = require('./constants');

function normalizeVersion(value) {
  return String(value || '')
    .trim()
    .replace(/^v/i, '')
    .split(/[^0-9A-Za-z.-]/)[0];
}

function versionParts(value) {
  return normalizeVersion(value)
    .split(/[.-]/)
    .filter(Boolean)
    .map((part) => (/^\d+$/.test(part) ? Number(part) : part));
}

function compareVersions(left, right) {
  const a = versionParts(left);
  const b = versionParts(right);
  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i += 1) {
    const av = a[i] == null ? 0 : a[i];
    const bv = b[i] == null ? 0 : b[i];
    if (av === bv) continue;
    if (typeof av === 'number' && typeof bv === 'number') return av > bv ? 1 : -1;
    return String(av) > String(bv) ? 1 : -1;
  }
  return 0;
}

function isNewerVersion(latest, current) {
  return compareVersions(latest, current) > 0;
}

function platformTokens(platform) {
  if (platform === 'darwin') return ['mac', 'macos', 'darwin', 'osx', 'apple'];
  if (platform === 'win32') return ['win', 'windows', 'win32', 'win64'];
  return ['linux'];
}

function assetKind(name) {
  const lower = String(name || '').toLowerCase();
  if (lower.endsWith('.zip')) return 'zip';
  if (lower.endsWith('.pkg')) return 'pkg';
  if (lower.endsWith('.msi')) return 'msi';
  if (lower.endsWith('.dmg')) return 'dmg';
  if (lower.endsWith('.exe')) return 'exe';
  return 'other';
}

function assetScore(asset, platform, options = {}) {
  const name = String(asset && asset.name || '').toLowerCase();
  if (!name) return -1;
  if (/(source|src|checksum|sha256|sha512|\.sig$)/i.test(name)) return -1;

  const tokens = platformTokens(platform);
  const matchesPlatform = tokens.some((token) => name.includes(token));
  const otherPlatform = platform === 'darwin'
    ? ['win', 'windows', 'linux'].some((token) => name.includes(token))
    : platform === 'win32'
      ? ['mac', 'macos', 'darwin', 'linux'].some((token) => name.includes(token))
      : ['mac', 'win', 'windows'].some((token) => name.includes(token));

  if (otherPlatform && !matchesPlatform) return -1;

  const kind = assetKind(name);
  const preferInstaller = Boolean(options.preferInstaller);
  const wantedKind = options.kind || '';

  if (wantedKind === 'zip' && kind !== 'zip') return -1;
  if (wantedKind === 'installer') {
    if (platform === 'darwin' && kind !== 'pkg' && kind !== 'dmg') return -1;
    if (platform === 'win32' && kind !== 'msi' && kind !== 'exe') return -1;
    if (platform !== 'darwin' && platform !== 'win32') return -1;
  }

  let score = matchesPlatform ? 50 : 0;
  if (kind === 'zip') score += preferInstaller ? 16 : 30;
  if (platform === 'darwin' && kind === 'pkg') score += preferInstaller ? 40 : 18;
  if (platform === 'darwin' && kind === 'dmg') score += preferInstaller ? 22 : 12;
  if (platform === 'win32' && kind === 'msi') score += preferInstaller ? 40 : 18;
  if (platform === 'win32' && kind === 'exe') score += preferInstaller ? 22 : 12;
  if (name.includes('sonomadlp')) score += 10;
  if (name.includes('resolve')) score += 4;
  return score;
}

function selectReleaseAsset(assets, platform, options = {}) {
  const list = Array.isArray(assets) ? assets : [];
  let best = null;
  let bestScore = 0;
  for (const asset of list) {
    const score = assetScore(asset, platform, options);
    if (score > bestScore) {
      best = asset;
      bestScore = score;
    }
  }
  return best;
}

function publicAsset(asset) {
  if (!asset) return null;
  return {
    name: asset.name,
    size: asset.size || 0,
    url: asset.browser_download_url || asset.url,
    kind: assetKind(asset.name),
  };
}

function latestReleaseUrl(repoSlug) {
  const slug = normalizeRepoSlug(repoSlug);
  if (!slug) throw new Error('Set a GitHub repository in Settings, using the form owner/SonomaDLP.');
  return `https://api.github.com/repos/${slug}/releases/latest`;
}

function chooseUpdateAsset({
  zipAsset,
  installerAsset,
  pluginDirWritable,
}) {
  if (!pluginDirWritable && installerAsset) return installerAsset;
  return zipAsset || installerAsset || null;
}

function summarizeRelease(release, { currentVersion, platform, pluginDirWritable = true }) {
  const latestVersion = normalizeVersion(release.tag_name || release.name || '');
  const assets = release.assets || [];
  const zipAsset = publicAsset(selectReleaseAsset(assets, platform, { kind: 'zip' }));
  const installerAsset = publicAsset(selectReleaseAsset(assets, platform, { kind: 'installer' }));
  const fallbackAsset = publicAsset(selectReleaseAsset(assets, platform, { preferInstaller: !pluginDirWritable }));
  const asset = chooseUpdateAsset({
    zipAsset,
    installerAsset,
    pluginDirWritable,
  }) || fallbackAsset;

  return {
    currentVersion: normalizeVersion(currentVersion),
    latestVersion,
    updateAvailable: isNewerVersion(latestVersion, currentVersion),
    name: release.name || release.tag_name || latestVersion,
    notes: release.body || '',
    htmlUrl: release.html_url || '',
    publishedAt: release.published_at || '',
    zipAsset,
    installerAsset,
    pluginDirWritable: Boolean(pluginDirWritable),
    installMode: asset && (asset.kind === 'pkg' || asset.kind === 'msi' || asset.kind === 'dmg' || asset.kind === 'exe')
      ? 'installer'
      : 'zip',
    asset,
  };
}

async function checkForPluginUpdate({
  repoSlug,
  currentVersion,
  platform,
  pluginDirWritable = true,
  fetchJson,
}) {
  if (isPlaceholderRepo(repoSlug)) {
    return {
      configured: false,
      updateAvailable: false,
      currentVersion: normalizeVersion(currentVersion),
      message: `Set your GitHub repository in Settings (${DEFAULT_GITHUB_REPO}) to check for plugin updates.`,
    };
  }

  try {
    const release = await fetchJson(latestReleaseUrl(repoSlug));
    const summary = summarizeRelease(release, { currentVersion, platform, pluginDirWritable });
    return {
      configured: true,
      ...summary,
      message: summary.updateAvailable
        ? `SonomaDLP ${summary.latestVersion} is available.`
        : `SonomaDLP ${summary.currentVersion} is up to date.`,
    };
  } catch (error) {
    if (/\b404\b/.test(String(error && error.message))) {
      return {
        configured: true,
        updateAvailable: false,
        currentVersion: normalizeVersion(currentVersion),
        message: 'No GitHub Release is published yet.',
      };
    }
    throw error;
  }
}

module.exports = {
  normalizeVersion,
  compareVersions,
  isNewerVersion,
  assetKind,
  selectReleaseAsset,
  latestReleaseUrl,
  chooseUpdateAsset,
  summarizeRelease,
  checkForPluginUpdate,
};
