'use strict';

const { app, BrowserWindow, ipcMain, dialog, clipboard, shell, nativeImage, Menu } = require('electron');
const fs = require('fs');
const path = require('path');
const {
  PLUGIN_ID,
  PLUGIN_NAME,
  STATE_FILE_NAME,
  LEGACY_STATE_FILE_NAME,
  DEFAULT_GITHUB_REPO,
} = require('./lib/constants');
const { JsonStore } = require('./lib/store');
const { ResolveBridge } = require('./lib/resolve-bridge');
const { DownloadEngine, defaultDownloadDir, resolveDownloadDir, resolveGithubRepo } = require('./lib/engine');
const { WINDOW_BOUNDS } = require('./lib/window');
const { aboutPanelOptions, aboutIconPath } = require('./lib/about');

app.setName(PLUGIN_NAME);

let mainWindow = null;
let store = null;
let resolveBridge = null;
let engine = null;

const FALLBACK_DRAG_ICON = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

function send(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

function pluginIconPath() {
  const png = aboutIconPath(__dirname);
  if (fs.existsSync(png)) return png;
  const svg = path.join(__dirname, 'assets', 'icon.svg');
  return fs.existsSync(svg) ? svg : '';
}

function pluginIconImage() {
  const iconPath = pluginIconPath();
  if (!iconPath) return null;
  const image = nativeImage.createFromPath(iconPath);
  return image.isEmpty() ? null : image;
}

function applyAppIcon() {
  const image = pluginIconImage();
  if (!image) return;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setIcon(image);
  }
  if (process.platform === 'darwin' && app.dock && typeof app.dock.setIcon === 'function') {
    try {
      app.dock.setIcon(image);
    } catch {
      // Resolve-hosted Electron may not expose a dock icon.
    }
  }
}

function showAbout() {
  send('plugin:event', { type: 'about', payload: engine ? engine.about() : aboutPanelOptions(__dirname) });
}

function buildApplicationMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac ? [{
      label: PLUGIN_NAME,
      submenu: [
        { label: `About ${PLUGIN_NAME}`, click: () => showAbout() },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide', label: `Hide ${PLUGIN_NAME}` },
        { role: 'hideOthers', label: 'Hide Others' },
        { role: 'unhide', label: 'Show All' },
        { type: 'separator' },
        { role: 'quit', label: `Quit ${PLUGIN_NAME}` },
      ],
    }] : []),
    {
      label: 'File',
      submenu: [
        { label: `About ${PLUGIN_NAME}`, click: () => showAbout() },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'toggleDevTools' },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function dragIcon() {
  const fileIcon = path.join(__dirname, 'assets', 'drag-icon.png');
  if (fs.existsSync(fileIcon)) {
    const image = nativeImage.createFromPath(fileIcon);
    if (!image.isEmpty()) return image;
  }
  const appIcon = pluginIconImage();
  if (appIcon) return appIcon.resize({ width: 32, height: 32 });
  return nativeImage.createFromDataURL(FALLBACK_DRAG_ICON);
}

function applyAlwaysOnTop(enabled) {
  if (!mainWindow || mainWindow.isDestroyed()) return Boolean(enabled);
  mainWindow.setAlwaysOnTop(Boolean(enabled), 'floating');
  return mainWindow.isAlwaysOnTop();
}

function createWindow() {
  const alwaysOnTop = Boolean(store && store.getSettings().alwaysOnTop);
  const icon = pluginIconPath();
  mainWindow = new BrowserWindow({
    width: WINDOW_BOUNDS.width,
    height: WINDOW_BOUNDS.height,
    minWidth: WINDOW_BOUNDS.minWidth,
    minHeight: WINDOW_BOUNDS.minHeight,
    useContentSize: true,
    backgroundColor: '#141416',
    title: PLUGIN_NAME,
    icon: icon || undefined,
    autoHideMenuBar: process.platform !== 'darwin',
    alwaysOnTop,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (alwaysOnTop) applyAlwaysOnTop(true);
  applyAppIcon();
  mainWindow.setTitle(PLUGIN_NAME);
  mainWindow.loadFile(path.join(__dirname, 'index.html'));
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function resolveStatePath(userData) {
  const nextPath = path.join(userData, STATE_FILE_NAME);
  const legacyPath = path.join(userData, LEGACY_STATE_FILE_NAME);
  if (!fs.existsSync(nextPath) && fs.existsSync(legacyPath)) {
    fs.copyFileSync(legacyPath, nextPath);
  }
  return nextPath;
}

function initStore() {
  const userData = app.getPath('userData');
  fs.mkdirSync(userData, { recursive: true });
  fs.mkdirSync(path.join(userData, 'bin'), { recursive: true });
  store = new JsonStore(resolveStatePath(userData));

  const settings = store.getSettings();
  const downloadDir = resolveDownloadDir(settings.downloadDir);
  const githubRepo = resolveGithubRepo(settings.githubRepo, DEFAULT_GITHUB_REPO);
  if (settings.downloadDir !== downloadDir || settings.githubRepo !== githubRepo) {
    store.updateSettings({ downloadDir, githubRepo });
  }
  return userData;
}

function createEngine(userData) {
  resolveBridge = new ResolveBridge({ pluginDir: __dirname, pluginId: PLUGIN_ID });
  engine = new DownloadEngine({
    pluginDir: __dirname,
    userDataDir: userData,
    store,
    resolveBridge,
    onEvent: (event) => send('plugin:event', event),
  });
  return engine;
}

async function boot() {
  const resolveStatus = await resolveBridge.connect();

  if (resolveStatus.connected) {
    engine.log('Connected to DaVinci Resolve.');
  } else {
    engine.log(resolveStatus.lastError || 'Running in standalone preview mode.', 'warn');
  }

  const binaries = engine.binaries();
  if (!binaries.ytDlp.found) engine.log('yt-dlp was not found. Open Settings to update or point to the binary.', 'warn');
  if (!binaries.ffmpeg.found) engine.log('ffmpeg was not found. Use a packaged SonomaDLP release or set its path in Settings.', 'warn');

  engine.startPolling();
  send('plugin:event', { type: 'ready', payload: engine.snapshot() });
  engine.maybeAutoCheckUpdates().catch((error) => {
    engine.log(`Automatic update check failed: ${error.message}`, 'warn');
  });
}

function requireEngine() {
  if (!engine) throw new Error('SonomaDLP is still starting.');
  return engine;
}

function registerIpc() {
  ipcMain.handle('plugin:snapshot', () => requireEngine().snapshot());
  ipcMain.handle('plugin:fetch', async (_event, url) => requireEngine().fetchMetadata(String(url || '').trim()));
  ipcMain.handle('plugin:search', async (_event, query) => requireEngine().search(String(query || '').trim()));
  ipcMain.handle('plugin:enqueue', async (_event, payload) => requireEngine().enqueueFromUrl(payload.url, payload));
  ipcMain.handle('plugin:cancel', (_event, id) => requireEngine().cancel(id));
  ipcMain.handle('plugin:retry', (_event, id) => requireEngine().queue.retry(id));
  ipcMain.handle('plugin:clearFinished', () => {
    requireEngine().queue.clearFinished();
    return requireEngine().queue.snapshot();
  });
  ipcMain.handle('plugin:updateSettings', (_event, patch) => {
    const next = requireEngine().updateSettings(patch || {});
    if (Object.prototype.hasOwnProperty.call(patch || {}, 'alwaysOnTop')) {
      applyAlwaysOnTop(next.alwaysOnTop);
    }
    return next;
  });
  ipcMain.handle('plugin:checkBinaries', () => requireEngine().binaries());
  ipcMain.handle('plugin:addPlaylist', (_event, url) => requireEngine().addPlaylist(url));
  ipcMain.handle('plugin:removePlaylist', (_event, id) => requireEngine().removePlaylist(id));
  ipcMain.handle('plugin:pollPlaylists', async () => {
    await requireEngine().pollPlaylists();
    return requireEngine().store.getPlaylists();
  });
  ipcMain.handle('plugin:browseDirectory', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Choose download folder',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (result.canceled || !result.filePaths[0]) return requireEngine().settings().downloadDir;
    return requireEngine().updateSettings({ downloadDir: result.filePaths[0] }).downloadDir;
  });
  ipcMain.handle('plugin:browseBinary', async (_event, kind) => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: kind === 'ffmpeg' ? 'Choose ffmpeg' : 'Choose yt-dlp',
      properties: ['openFile'],
    });
    if (result.canceled || !result.filePaths[0]) return '';
    return result.filePaths[0];
  });
  ipcMain.handle('plugin:chooseLogo', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Choose logo image',
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['png', 'svg', 'jpg', 'jpeg'] }],
    });
    if (result.canceled || !result.filePaths[0]) return requireEngine().logo();
    return requireEngine().setCustomLogo(result.filePaths[0]);
  });
  ipcMain.handle('plugin:resetLogo', () => requireEngine().resetCustomLogo());
  ipcMain.handle('plugin:setAlwaysOnTop', (_event, enabled) => {
    const next = requireEngine().updateSettings({ alwaysOnTop: Boolean(enabled) });
    applyAlwaysOnTop(next.alwaysOnTop);
    return next;
  });
  ipcMain.handle('plugin:importFile', async (_event, filePath) => requireEngine().importCompletedFile(filePath));
  ipcMain.handle('plugin:about', () => requireEngine().about());
  ipcMain.handle('plugin:copyLogs', () => {
    const current = requireEngine();
    const text = (current.logs.length ? current.logs : store.state.logs)
      .map((entry) => `[${entry.ts}] ${entry.level.toUpperCase()} ${entry.message}`)
      .join('\n');
    clipboard.writeText(text);
    return text;
  });
  ipcMain.handle('plugin:openPath', async (_event, targetPath) => {
    if (!targetPath) return false;
    await shell.openPath(targetPath);
    return true;
  });
  ipcMain.handle('plugin:revealPath', (_event, targetPath) => {
    if (!targetPath) return false;
    shell.showItemInFolder(targetPath);
    return true;
  });
  ipcMain.on('plugin:startDrag', (event, filePath) => {
    const target = requireEngine().completedJobFile(filePath);
    if (!target) return;
    event.sender.startDrag({
      file: target,
      icon: dragIcon(),
    });
  });
  ipcMain.handle('plugin:checkUpdates', async () => requireEngine().checkForUpdates());
  ipcMain.handle('plugin:downloadUpdate', async () => requireEngine().downloadUpdate());
  ipcMain.handle('plugin:applyUpdate', async () => {
    const result = requireEngine().applyDownloadedUpdate();
    if (result && result.openPath) {
      await shell.openPath(result.openPath);
    }
    return result;
  });
  ipcMain.handle('plugin:openExternal', async (_event, url) => {
    const target = String(url || '').trim();
    if (!/^https?:\/\//i.test(target)) return false;
    await shell.openExternal(target);
    return true;
  });
  ipcMain.handle('plugin:updateYtDlp', async () => requireEngine().updateYtDlpBinary());
}

app.whenReady().then(async () => {
  const options = aboutPanelOptions(__dirname);
  if (typeof app.setAboutPanelOptions === 'function') {
    app.setAboutPanelOptions(options);
  }
  applyAppIcon();
  buildApplicationMenu();
  const userData = initStore();
  createEngine(userData);
  registerIpc();
  createWindow();
  await boot();
});

app.on('window-all-closed', () => {
  if (engine) engine.stopPolling();
  if (resolveBridge) resolveBridge.cleanup();
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

app.on('before-quit', () => {
  if (engine) engine.stopPolling();
  if (resolveBridge) resolveBridge.cleanup();
});
