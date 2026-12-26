const { app, BrowserWindow, shell, ipcMain, screen, globalShortcut } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { autoUpdater } = require('electron-updater');

let updateState = { status: 'checking', message: 'Looking for updates…', version: '', percent: 0 };
let crosshairWindow = null;
let mainWindow = null;
let crosshairState = { enabled: true, preset: 'classic', color: '#27e7e2', size: 22, thickness: 2, gap: 5, opacity: 100, outline: true, dot: false, displayId: null };
const hasUpdateFeed = () => app.isPackaged && fs.existsSync(path.join(process.resourcesPath, 'app-update.yml'));
function sendUpdateState(next) {
  updateState = { ...updateState, ...next };
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send('updater:state', updateState);
}
function initializeUpdater() {
  if (!hasUpdateFeed()) {
    sendUpdateState({ status: 'unconfigured', message: 'Automatic updates are ready, but a GitHub release feed has not been connected.' });
    return;
  }
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('checking-for-update', () => sendUpdateState({ status: 'checking', message: 'Checking for an update…' }));
  autoUpdater.on('update-available', info => sendUpdateState({ status: 'downloading', version: info.version, message: `Update ${info.version} found. Downloading in the background…` }));
  autoUpdater.on('update-not-available', info => sendUpdateState({ status: 'current', version: info.version, message: 'Fieldbook is up to date.' }));
  autoUpdater.on('download-progress', progress => sendUpdateState({ status: 'downloading', percent: Math.round(progress.percent), message: `Downloading update… ${Math.round(progress.percent)}%` }));
  autoUpdater.on('update-downloaded', info => sendUpdateState({ status: 'downloaded', version: info.version, percent: 100, message: `Update ${info.version} is ready. Restart Fieldbook to install it.` }));
  autoUpdater.on('error', error => sendUpdateState({ status: 'error', message: `Update check failed: ${error.message}` }));
  setTimeout(() => autoUpdater.checkForUpdates().catch(error => sendUpdateState({ status: 'error', message: `Update check failed: ${error.message}` })), 6000);
}

ipcMain.handle('updater:get-state', () => updateState);
ipcMain.handle('updater:check', async () => {
  if (!hasUpdateFeed()) return updateState;
  try { await autoUpdater.checkForUpdates(); }
  catch (error) { sendUpdateState({ status: 'error', message: `Update check failed: ${error.message}` }); }
  return updateState;
});
ipcMain.handle('updater:install', () => {
  if (updateState.status === 'downloaded') autoUpdater.quitAndInstall(false, true);
});

function sendCrosshairState() {
  if (crosshairWindow && !crosshairWindow.isDestroyed()) crosshairWindow.webContents.send('crosshair:state', crosshairState);
  for (const win of BrowserWindow.getAllWindows()) if (win !== crosshairWindow) win.webContents.send('crosshair:state', crosshairState);
}
function setCrosshairEnabled(enabled) {
  crosshairState.enabled = Boolean(enabled);
  if (crosshairWindow && !crosshairWindow.isDestroyed()) crosshairState.enabled ? crosshairWindow.showInactive() : crosshairWindow.hide();
  sendCrosshairState();
}
function overlayBounds(display) {
  const width = 128, height = 128;
  return { x: Math.round(display.bounds.x + (display.bounds.width - width) / 2), y: Math.round(display.bounds.y + (display.bounds.height - height) / 2), width, height };
}
function createCrosshairWindow() {
  const display = crosshairState.displayId ? screen.getAllDisplays().find(d => d.id === crosshairState.displayId) : screen.getPrimaryDisplay();
  const area = display || screen.getPrimaryDisplay();
  crosshairWindow = new BrowserWindow({
    ...overlayBounds(area),
    transparent: true, frame: false, show: false, focusable: false, skipTaskbar: true,
    hasShadow: false, resizable: false, movable: false, fullscreen: false,
    backgroundColor: '#00000000', alwaysOnTop: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, 'preload.cjs') }
  });
  crosshairWindow.setAlwaysOnTop(true, 'screen-saver');
  crosshairWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  crosshairWindow.setIgnoreMouseEvents(true, { forward: true });
  crosshairWindow.loadFile(path.join(__dirname, 'crosshair.html'));
  crosshairWindow.webContents.once('did-finish-load', () => { sendCrosshairState(); if (crosshairState.enabled) crosshairWindow.showInactive(); });
  crosshairWindow.on('closed', () => { crosshairWindow = null; });
}
ipcMain.handle('crosshair:get-state', () => crosshairState);
ipcMain.handle('crosshair:get-displays', () => screen.getAllDisplays().map((d, i) => ({ id: d.id, label: `Display ${i + 1} · ${d.size.width}×${d.size.height}`, primary: d.id === screen.getPrimaryDisplay().id })));
ipcMain.handle('crosshair:set-state', (_event, next) => {
  if (!next || typeof next !== 'object') return crosshairState;
  crosshairState = { ...crosshairState, ...next, enabled: Boolean(next.enabled) };
  if (!crosshairWindow) createCrosshairWindow();
  else {
    const display = crosshairState.displayId ? screen.getAllDisplays().find(d => d.id === crosshairState.displayId) : screen.getPrimaryDisplay();
    if (display) crosshairWindow.setBounds(overlayBounds(display));
    crosshairState.enabled ? crosshairWindow.showInactive() : crosshairWindow.hide();
  }
  sendCrosshairState();
  return crosshairState;
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 920,
    minHeight: 640,
    backgroundColor: '#101510',
    title: 'ARK Fieldbook',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, 'preload.cjs')
    }
  });
  mainWindow = win;
  win.on('closed', () => {
    mainWindow = null;
    if (crosshairWindow && !crosshairWindow.isDestroyed()) crosshairWindow.close();
  });
  win.loadFile(path.join(__dirname, 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => {
    let host = '';
    try { host = new URL(url).hostname; } catch {}
    const allowed = ['ark.wiki.gg', 'segmentnext.com', 'gamertagzero.com', 'gamesfuze.com'];
    if (url.startsWith('https://') && allowed.some(domain => host === domain || host.endsWith(`.${domain}`))) shell.openExternal(url);
    return { action: 'deny' };
  });
}

app.whenReady().then(() => {
  createWindow();
  createCrosshairWindow();
  globalShortcut.register('CommandOrControl+Alt+X', () => setCrosshairEnabled(!crosshairState.enabled));
  initializeUpdater();
  app.on('activate', () => { if (!mainWindow) { createWindow(); createCrosshairWindow(); } });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('will-quit', () => globalShortcut.unregisterAll());
