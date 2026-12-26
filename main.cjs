const { app, BrowserWindow, shell, ipcMain } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { autoUpdater } = require('electron-updater');

let updateState = { status: 'checking', message: 'Looking for updates…', version: '', percent: 0 };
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
  initializeUpdater();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
