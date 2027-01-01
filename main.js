const { app, BrowserWindow, Menu, dialog, ipcMain } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
let autoUpdater = null;
try { autoUpdater = require('electron-updater').autoUpdater; } catch (e) {}
function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 900, minHeight: 600,
    title: 'دفترك — إدارة المحل',
    icon: path.join(__dirname, 'app', 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, preload: path.join(__dirname, 'app', 'preload.js') }
  });
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  if (autoUpdater && app.isPackaged) {
    autoUpdater.autoDownload = true;
    autoUpdater.on('update-downloaded', () => {
      dialog.showMessageBox(win, {
        type: 'info', title: 'تحديث دفترك',
        message: 'نزل تحديث جديد لدفترك. اقفل البرنامج وافتحه تاني عشان يتثبت، وبياناتك زي ما هي مش هتتمسح.',
        buttons: ['تمام']
      });
    });
    autoUpdater.checkForUpdates().catch(() => {});
  }
}
app.whenReady().then(() => { Menu.setApplicationMenu(null); createWindow(); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });

const STORE_KEYS = ['daftarak-state-v1', 'daftarak_auto_backup', 'daftarak_supplier_invoices', 'daftarak_device', 'daftarak_first', 'daftarak_license'];
const JSON_STORE_KEYS = ['daftarak-state-v1', 'daftarak_auto_backup', 'daftarak_supplier_invoices', 'daftarak_license'];
const storeFile = (key) => path.join(app.getPath('userData'), key + '.json');
ipcMain.on('daftarak:store-read', (event, key) => {
  event.returnValue = null;
  if (!STORE_KEYS.includes(key)) return;
  for (const f of [storeFile(key), storeFile(key) + '.bak']) {
    try {
      const text = fs.readFileSync(f, 'utf8');
      if (JSON_STORE_KEYS.includes(key)) JSON.parse(text);
      event.returnValue = text;
      return;
    } catch (e) {}
  }
});
ipcMain.on('daftarak:store-write', (event, key, value) => {
  event.returnValue = false;
  if (!STORE_KEYS.includes(key)) return;
  try {
    const file = storeFile(key);
    const fd = fs.openSync(file + '.tmp', 'w');
    fs.writeFileSync(fd, String(value), 'utf8');
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    if (fs.existsSync(file)) fs.copyFileSync(file, file + '.bak');
    fs.renameSync(file + '.tmp', file);
    event.returnValue = true;
  } catch (e) {}
});

ipcMain.handle('daftarak:save-pdf', async (event, html, filename) => {
  const parent = BrowserWindow.fromWebContents(event.sender);
  const result = await dialog.showSaveDialog(parent, {
    title: 'تنزيل PDF',
    defaultPath: String(filename || 'daftarak.pdf').replace(/[^\w.\- ]/g, '_'),
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  });
  if (result.canceled || !result.filePath) return { ok: false, canceled: true };
  const hidden = new BrowserWindow({
    show: false,
    webPreferences: { contextIsolation: true, nodeIntegration: false }
  });
  let tmpDir = null;
  try {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'daftarak-pdf-'));
    const tmpFile = path.join(tmpDir, 'print.html');
    fs.writeFileSync(tmpFile, String(html || ''), 'utf8');
    await hidden.loadFile(tmpFile);
    const pdf = await hidden.webContents.printToPDF({
      pageSize: 'A4', printBackground: true,
      margins: { top: 0.35, bottom: 0.35, left: 0.35, right: 0.35 }
    });
    fs.writeFileSync(result.filePath, pdf);
    return { ok: true, path: result.filePath };
  } catch (e) {
    return { ok: false, error: String(e && e.message || e) };
  } finally {
    if (!hidden.isDestroyed()) hidden.destroy();
    if (tmpDir) { try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (e) {} }
  }
});

ipcMain.handle('daftarak:save-file', async (event, content, filename) => {
  const parent = BrowserWindow.fromWebContents(event.sender);
  const result = await dialog.showSaveDialog(parent, {
    title: 'حفظ نسخة احتياطية خارجية',
    defaultPath: String(filename || 'daftarak-backup.json').replace(/[^\w.\- ]/g, '_'),
    filters: [{ name: 'JSON', extensions: ['json'] }]
  });
  if (result.canceled || !result.filePath) return { ok: false, canceled: true };
  try {
    fs.writeFileSync(result.filePath, String(content || ''), 'utf8');
    return { ok: true, path: result.filePath };
  } catch (e) {
    return { ok: false, error: String(e && e.message || e) };
  }
});
