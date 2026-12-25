'use strict';

const fs = require('fs');
const path = require('path');
const { PLUGIN_NAME, PLUGIN_VERSION } = require('./constants');
const { logoToDataUrl } = require('./logo');

const ABOUT_DESCRIPTION = 'Download media with yt-dlp and ffmpeg, then import Resolve-safe files into the current Media Pool bin.';

function existingFile(filePath) {
  if (!filePath) return '';
  try {
    return fs.statSync(filePath).isFile() ? filePath : '';
  } catch {
    return '';
  }
}

function aboutIconPath(pluginDir) {
  return path.join(pluginDir || '', 'assets', 'icon.png');
}

function aboutSvgIconPath(pluginDir) {
  return path.join(pluginDir || '', 'assets', 'icon.svg');
}

function aboutWordmarkPath(pluginDir) {
  return path.join(pluginDir || '', 'assets', 'logo.svg');
}

function aboutPanelOptions(pluginDir, version = PLUGIN_VERSION) {
  const iconPath = existingFile(aboutIconPath(pluginDir));
  return {
    applicationName: PLUGIN_NAME,
    applicationVersion: String(version || PLUGIN_VERSION),
    version: String(version || PLUGIN_VERSION),
    copyright: 'Only download media you have the right to use.',
    credits: ABOUT_DESCRIPTION,
    iconPath: iconPath || undefined,
  };
}

function describeAbout({
  pluginDir = '',
  version = PLUGIN_VERSION,
  customLogoPath = '',
} = {}) {
  const iconPath = existingFile(aboutSvgIconPath(pluginDir)) || existingFile(aboutIconPath(pluginDir));
  const wordmarkPath = existingFile(aboutWordmarkPath(pluginDir));
  const custom = existingFile(customLogoPath);
  return {
    name: PLUGIN_NAME,
    version: String(version || PLUGIN_VERSION),
    description: ABOUT_DESCRIPTION,
    iconPath,
    wordmarkPath,
    iconDataUrl: iconPath ? logoToDataUrl(iconPath) : '',
    wordmarkDataUrl: wordmarkPath ? logoToDataUrl(wordmarkPath) : '',
    customLogoDataUrl: custom ? logoToDataUrl(custom) : '',
  };
}

module.exports = {
  ABOUT_DESCRIPTION,
  aboutIconPath,
  aboutSvgIconPath,
  aboutWordmarkPath,
  aboutPanelOptions,
  describeAbout,
};
