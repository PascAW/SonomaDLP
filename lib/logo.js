'use strict';

const fs = require('fs');
const path = require('path');

const BUNDLED_ICON_NAMES = Object.freeze(['icon.svg', 'icon.png']);
const BUNDLED_WORDMARK_NAMES = Object.freeze(['logo.svg', 'logo.png', 'logo.jpg', 'logo.jpeg']);
const BUNDLED_LOGO_NAMES = Object.freeze([
  'icon.svg',
  'icon.png',
  'logo.png',
  'logo.svg',
  'logo.jpg',
  'logo.jpeg',
]);
const ALLOWED_LOGO_EXTS = Object.freeze(['.png', '.svg', '.jpg', '.jpeg']);

const MIME_BY_EXT = Object.freeze({
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
});

function isAllowedLogoPath(filePath) {
  const ext = path.extname(String(filePath || '')).toLowerCase();
  return ALLOWED_LOGO_EXTS.includes(ext);
}

function existingFile(filePath) {
  if (!filePath) return '';
  try {
    return fs.statSync(filePath).isFile() ? filePath : '';
  } catch {
    return '';
  }
}

function resolveLogo({
  pluginDir = '',
  customLogoPath = '',
} = {}) {
  const custom = existingFile(customLogoPath);
  if (custom && isAllowedLogoPath(custom)) {
    return { path: custom, source: 'custom' };
  }

  const assetsDir = pluginDir ? path.join(pluginDir, 'assets') : '';
  if (assetsDir) {
    for (const name of BUNDLED_LOGO_NAMES) {
      const candidate = existingFile(path.join(assetsDir, name));
      if (candidate) return { path: candidate, source: 'bundled' };
    }
  }

  return { path: '', source: 'placeholder' };
}

function resolveNamedAsset(pluginDir, names) {
  const assetsDir = pluginDir ? path.join(pluginDir, 'assets') : '';
  if (!assetsDir) return '';
  for (const name of names) {
    const candidate = existingFile(path.join(assetsDir, name));
    if (candidate) return candidate;
  }
  return '';
}

function resolveIcon(pluginDir) {
  return resolveNamedAsset(pluginDir, BUNDLED_ICON_NAMES);
}

function resolveWordmark({
  pluginDir = '',
  customLogoPath = '',
} = {}) {
  const custom = existingFile(customLogoPath);
  if (custom && isAllowedLogoPath(custom)) {
    return { path: custom, source: 'custom' };
  }
  const bundled = resolveNamedAsset(pluginDir, BUNDLED_WORDMARK_NAMES);
  if (bundled) return { path: bundled, source: 'bundled' };
  return resolveLogo({ pluginDir, customLogoPath });
}

function logoMimeType(filePath) {
  return MIME_BY_EXT[path.extname(String(filePath || '')).toLowerCase()] || 'application/octet-stream';
}

function logoToDataUrl(filePath) {
  const resolved = existingFile(filePath);
  if (!resolved || !isAllowedLogoPath(resolved)) return '';
  const buffer = fs.readFileSync(resolved);
  return `data:${logoMimeType(resolved)};base64,${buffer.toString('base64')}`;
}

function clearUserLogoFiles(userDataDir) {
  if (!userDataDir || !fs.existsSync(userDataDir)) return;
  for (const ext of ALLOWED_LOGO_EXTS) {
    const candidate = path.join(userDataDir, `logo${ext}`);
    if (fs.existsSync(candidate)) fs.unlinkSync(candidate);
  }
}

function copyLogoToUserData(sourcePath, userDataDir) {
  if (!userDataDir) throw new Error('A user data folder is required to save the logo.');
  if (!isAllowedLogoPath(sourcePath)) {
    throw new Error('Choose a PNG, SVG, or JPG image.');
  }
  const source = existingFile(sourcePath);
  if (!source) throw new Error('The selected logo file could not be read.');
  fs.mkdirSync(userDataDir, { recursive: true });
  clearUserLogoFiles(userDataDir);
  const dest = path.join(userDataDir, `logo${path.extname(source).toLowerCase()}`);
  fs.copyFileSync(source, dest);
  return dest;
}

function describeLogo(options = {}) {
  const resolved = resolveLogo(options);
  const wordmark = resolveWordmark(options);
  const iconPath = resolveIcon(options.pluginDir);
  return {
    ...resolved,
    dataUrl: resolved.path ? logoToDataUrl(resolved.path) : '',
    iconPath,
    iconDataUrl: iconPath ? logoToDataUrl(iconPath) : '',
    wordmarkPath: wordmark.path,
    wordmarkSource: wordmark.source,
    wordmarkDataUrl: wordmark.path ? logoToDataUrl(wordmark.path) : '',
  };
}

module.exports = {
  BUNDLED_ICON_NAMES,
  BUNDLED_WORDMARK_NAMES,
  BUNDLED_LOGO_NAMES,
  ALLOWED_LOGO_EXTS,
  isAllowedLogoPath,
  resolveLogo,
  resolveIcon,
  resolveWordmark,
  logoMimeType,
  logoToDataUrl,
  clearUserLogoFiles,
  copyLogoToUserData,
  describeLogo,
};
