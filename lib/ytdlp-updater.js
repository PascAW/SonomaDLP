'use strict';

const fs = require('fs');
const path = require('path');
const { YTDLP_RELEASE_ASSETS } = require('./constants');
const { pathApi } = require('./binaries');

function ytDlpAssetName(platform) {
  return YTDLP_RELEASE_ASSETS[platform] || YTDLP_RELEASE_ASSETS.linux;
}

function ytDlpDownloadUrl(platform) {
  return `https://github.com/yt-dlp/yt-dlp/releases/latest/download/${ytDlpAssetName(platform)}`;
}

function userDataBinaryName(platform) {
  return platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp';
}

function canWritePath(targetPath, access = fs.accessSync) {
  if (!targetPath) return false;
  const exists = fs.existsSync(targetPath);
  try {
    access(targetPath, fs.constants.W_OK);
    return true;
  } catch {
    if (exists) return false;
    try {
      access(path.dirname(targetPath), fs.constants.W_OK);
      return true;
    } catch {
      return false;
    }
  }
}

function planYtDlpUpdate({
  currentPath = '',
  pluginDir = '',
  userDataBinDir,
  platform = process.platform,
  canWrite = canWritePath,
} = {}) {
  const p = pathApi(platform);
  const bundledDir = pluginDir ? p.join(pluginDir, 'bin', platform === 'win32' ? 'win' : platform === 'darwin' ? 'mac' : 'linux') : '';
  const currentWritable = currentPath ? canWrite(currentPath) : false;
  const bundledWritable = bundledDir ? canWrite(bundledDir) : false;
  const normalize = (value) => (platform === 'win32' ? String(value).toLowerCase() : String(value));
  const usingBundled = Boolean(
    currentPath && bundledDir && normalize(currentPath).startsWith(normalize(bundledDir))
  );

  if (currentPath && currentWritable && (!usingBundled || bundledWritable)) {
    return {
      method: 'self-update',
      targetPath: currentPath,
      reason: 'The current yt-dlp binary is writable, so SonomaDLP will run yt-dlp -U.',
    };
  }

  return {
    method: 'download',
    targetPath: p.join(userDataBinDir, userDataBinaryName(platform)),
    url: ytDlpDownloadUrl(platform),
    reason: 'The plugin install directory is read-only, so the latest official yt-dlp will be saved in the user data folder.',
  };
}

async function updateYtDlp({
  currentPath,
  pluginDir,
  userDataBinDir,
  platform = process.platform,
  canWrite = canWritePath,
  runSelfUpdate,
  downloadBinary,
  chmod,
  onProgress,
} = {}) {
  if (!userDataBinDir) throw new Error('A writable user data bin folder is required.');
  fs.mkdirSync(userDataBinDir, { recursive: true });

  const plan = planYtDlpUpdate({
    currentPath,
    pluginDir,
    userDataBinDir,
    platform,
    canWrite,
  });

  if (plan.method === 'self-update') {
    try {
      const result = await runSelfUpdate(plan.targetPath);
      return {
        ...plan,
        ok: true,
        output: result && result.output ? result.output : 'yt-dlp updated.',
      };
    } catch (error) {
      plan.method = 'download';
      plan.targetPath = pathApi(platform).join(userDataBinDir, userDataBinaryName(platform));
      plan.url = ytDlpDownloadUrl(platform);
      plan.fallbackFrom = error && error.message ? error.message : String(error);
    }
  }

  await downloadBinary(plan.url || ytDlpDownloadUrl(platform), plan.targetPath, onProgress);
  if (platform !== 'win32' && typeof chmod === 'function') {
    chmod(plan.targetPath);
  } else if (platform !== 'win32') {
    fs.chmodSync(plan.targetPath, 0o755);
  }

  return {
    ...plan,
    method: 'download',
    ok: true,
    output: `Saved the latest yt-dlp to ${plan.targetPath}`,
  };
}

module.exports = {
  ytDlpAssetName,
  ytDlpDownloadUrl,
  userDataBinaryName,
  canWritePath,
  planYtDlpUpdate,
  updateYtDlp,
};
