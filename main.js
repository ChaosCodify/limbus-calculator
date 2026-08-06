const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

const SETTINGS_PATH = path.join(app.getPath('userData'), 'settings.json');

const DEFAULT_SETTINGS = {
  backgroundImage: null, // absolute path, or null for default theme
  overlayOpacity: 0.72,  // how dark the panel behind text is (0-1)
  accent: 'crimson'      // 'crimson' | 'gold'
};

function loadSettings() {
  try {
    const raw = fs.readFileSync(SETTINGS_PATH, 'utf-8');
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(settings) {
  fs.writeFileSync(SETTINGS_PATH, JSON.stringify(settings, null, 2), 'utf-8');
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1180,
    height: 780,
    resizable: false,
    maximizable: false,
    backgroundColor: '#0b0a0d',
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#0b0a0d',
      symbolColor: '#c41e3a',
      height: 36
    },
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  win.loadFile('index.html');
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('settings:get', () => loadSettings());

ipcMain.handle('settings:save', (_event, partialSettings) => {
  const merged = { ...loadSettings(), ...partialSettings };
  saveSettings(merged);
  return merged;
});

ipcMain.handle('settings:pick-background', async () => {
  const win = BrowserWindow.getFocusedWindow();
  const result = await dialog.showOpenDialog(win, {
    title: 'Choose a background image',
    filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }],
    properties: ['openFile']
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  return result.filePaths[0];
});
