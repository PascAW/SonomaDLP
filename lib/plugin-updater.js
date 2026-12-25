'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { checkForPluginUpdate } = require('./updates');
const { downloadFile, fetchJson } = require('./download');
const { canWritePath } = require('./ytdlp-updater');

function updatesDir(userDataDir) {
  return path.join(userDataDir, 'updates');
}

function isPluginDirWritable(pluginDir) {
  return canWritePath(pluginDir);
}

function isSystemInstallPath(pluginDir, platform = process.platform) {
  const normalized = String(pluginDir || '').replace(/\\/g, '/').toLowerCase();
  if (platform === 'darwin') {
    return normalized.includes('/library/application support/blackmagic design/');
  }
  if (platform === 'win32') {
    return normalized.includes('/programdata/blackmagic design/')
      || normalized.includes(':/programdata/blackmagic design/');
  }
  return false;
}

function extractZip(zipPath, destDir, platform = process.platform) {
  fs.mkdirSync(destDir, { recursive: true });
  if (platform === 'win32') {
    const result = spawnSync('powershell.exe', [
      '-NoProfile',
      '-Command',
      `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${destDir.replace(/'/g, "''")}' -Force`,
    ], { encoding: 'utf8' });
    if (result.status !== 0) {
      throw new Error((result.stderr || result.stdout || 'Failed to extract update archive.').trim());
    }
    return destDir;
  }

  const result = spawnSync('unzip', ['-o', zipPath, '-d', destDir], { encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error((result.stderr || result.stdout || 'Failed to extract update archive.').trim());
  }
  return destDir;
}

function findExtractedRoot(extractDir) {
  const entries = fs.readdirSync(extractDir, { withFileTypes: true })
    .filter((entry) => entry.name !== '__MACOSX');
  if (entries.length === 1 && entries[0].isDirectory()) {
    return path.join(extractDir, entries[0].name);
  }
  return extractDir;
}

function copyPluginFiles(sourceDir, pluginDir) {
  const skip = new Set(['node_modules', '.git']);
  for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
    if (skip.has(entry.name)) continue;
    const from = path.join(sourceDir, entry.name);
    const to = path.join(pluginDir, entry.name);
    fs.cpSync(from, to, { recursive: true, force: true });
  }
}

async function downloadPluginUpdate({
  asset,
  userDataDir,
  onProgress,
}) {
  if (!asset || !asset.url) throw new Error('No platform update asset was found on the latest GitHub release.');
  const dest = path.join(updatesDir(userDataDir), asset.name);
  await downloadFile(asset.url, dest, { onProgress });
  return dest;
}

function applyPluginUpdate({
  archivePath,
  pluginDir,
  userDataDir,
  platform = process.platform,
}) {
  if (!archivePath || !fs.existsSync(archivePath)) {
    throw new Error('Download the update before applying it.');
  }

  const installer = /\.(pkg|msi|dmg|exe)$/i.test(archivePath);
  if (installer) {
    return {
      applied: false,
      openedInstaller: true,
      openPath: archivePath,
      pluginDir,
      message: platform === 'win32'
        ? 'The Windows installer is ready. Approve the prompt, then restart DaVinci Resolve to load the new SonomaDLP version.'
        : 'The macOS installer is ready. Approve the prompt, then restart DaVinci Resolve to load the new SonomaDLP version.',
    };
  }

  if (!isPluginDirWritable(pluginDir)) {
    return {
      applied: false,
      openedInstaller: true,
      openPath: archivePath,
      pluginDir,
      message: 'The plugin folder needs administrator access. Open the downloaded installer, then restart DaVinci Resolve.',
    };
  }
  if (!/\.zip$/i.test(archivePath)) {
    throw new Error('Open the downloaded update and install it manually. Automatic apply supports zip archives.');
  }

  const extractDir = path.join(updatesDir(userDataDir), 'extracted');
  fs.rmSync(extractDir, { recursive: true, force: true });
  extractZip(archivePath, extractDir, platform);
  const root = findExtractedRoot(extractDir);
  if (!fs.existsSync(path.join(root, 'manifest.xml')) && !fs.existsSync(path.join(root, 'main.js'))) {
    throw new Error('The downloaded archive does not look like a SonomaDLP plugin package.');
  }
  copyPluginFiles(root, pluginDir);
  return {
    applied: true,
    openedInstaller: false,
    pluginDir,
    message: 'Update applied. Restart DaVinci Resolve to load the new SonomaDLP version.',
  };
}

async function checkPluginUpdate(options) {
  return checkForPluginUpdate({
    ...options,
    fetchJson: options.fetchJson || fetchJson,
  });
}

module.exports = {
  updatesDir,
  isPluginDirWritable,
  isSystemInstallPath,
  extractZip,
  findExtractedRoot,
  downloadPluginUpdate,
  applyPluginUpdate,
  checkPluginUpdate,
};
