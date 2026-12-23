const { app, BrowserWindow, ipcMain, globalShortcut, desktopCapturer, screen, Menu, shell, nativeImage, protocol } = require('electron');
const { spawn } = require('node:child_process');
const { createInterface } = require('node:readline');
const { writeFile, unlink } = require('node:fs/promises');
const { randomUUID } = require('node:crypto');
const path = require('node:path');
const { autoUpdater } = require('electron-updater');
const { importWishes } = require('./wishes.cjs');
const { fetchBanners } = require('./banners.cjs');
const { createWiki } = require('./wiki.cjs');

// Hasta la 2.1 la app se llamaba Teyvat Companion: se sigue usando su carpeta para no perder los datos
app.setPath('userData', path.join(app.getPath('appData'), 'Teyvat Companion'));
if (!app.requestSingleInstanceLock()) app.quit();
// Las imágenes de la wiki se piden como wiki://img/NOMBRE.png y salen de la copia guardada
protocol.registerSchemesAsPrivileged([{ scheme: 'wiki', privileges: { standard: true, secure: true } }]);

const INDEX = path.join(__dirname, '..', 'dist', 'index.html');
const script = (n) => path.join(__dirname, n).replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep);
const powershell = (file, ...args) =>
  spawn(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script(file), ...args], { windowsHide: true });

let win, overlay, overlayTimer;

// ---------- Lector de texto de Windows ----------
let ocr, queue = [];
function startOcr() {
  const p = (ocr = powershell('ocr.ps1'));
  createInterface({ input: p.stdout }).on('line', (l) => {
    const job = queue.shift();
    try { job?.(JSON.parse(l)); } catch { job?.({ error: 'El lector devolvió una respuesta inválida.' }); }
  });
  const gone = () => {
    if (ocr !== p) return;
    ocr = null;
    queue.splice(0).forEach((job) => job({ error: 'El lector de texto de Windows no pudo iniciarse.' }));
  };
  p.on('error', gone).on('exit', gone);
  p.stdin.on('error', () => {});
}
let lastPng = null;
// Segunda lectura de la última imagen con el texto claro aislado del fondo, para cuando la primera queda a medias
async function readAgain(scale) {
  if (!lastPng) return { lines: [] };
  const full = nativeImage.createFromBuffer(lastPng), img = scale === 1 ? full : full.resize({ width: Math.round(full.getSize().width * scale), quality: 'best' });
  const { width, height } = img.getSize(), px = img.toBitmap();
  for (let i = 0; i < px.length; i += 4) {
    const v = 255 - Math.max(0, Math.min(255, (Math.min(px[i], px[i + 1], px[i + 2]) - 150) * 2.83));
    px[i] = px[i + 1] = px[i + 2] = v; px[i + 3] = 255;
  }
  return readImage(nativeImage.createFromBitmap(px, { width, height }).toPNG(), false);
}
async function readImage(png, keep = true) {
  if (keep) lastPng = png;
  const file = path.join(app.getPath('temp'), `teyvat-${randomUUID()}.png`);
  await writeFile(file, png);
  try {
    return await new Promise((resolve) => {
      if (!ocr) startOcr();
      queue.push(resolve);
      ocr.stdin.write(file + '\n');
      setTimeout(() => { if (queue.includes(resolve)) { ocr?.kill(); } }, 20000);
    });
  } finally { unlink(file).catch(() => {}); }
}

// ---------- Captura ----------
let gameRect = null; // ventana del juego en píxeles reales, o null si no está en primer plano
let lastGameRect = null;
async function grab() {
  const rect = lastGameRect && screen.screenToDipRect(null, lastGameRect);
  const display = rect ? screen.getDisplayMatching(rect) : screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const { width, height } = display.size, k = display.scaleFactor;
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: Math.round(width * k), height: Math.round(height * k) } });
  let img = (sources.find((s) => s.display_id === String(display.id)) ?? sources[0])?.thumbnail;
  if (!img || img.isEmpty()) return { error: 'No se pudo capturar la pantalla.' };
  if (rect) {
    const s = img.getSize(), b = display.bounds, r = s.width / b.width;
    const x = Math.max(0, Math.round((rect.x - b.x) * r)), y = Math.max(0, Math.round((rect.y - b.y) * r));
    const w = Math.min(s.width - x, Math.round(rect.width * r)), h = Math.min(s.height - y, Math.round(rect.height * r));
    if (w > 200 && h > 200) img = img.crop({ x, y, width: w, height: h });
  }
  // Ampliar al doble mejora mucho la lectura de letra pequeña
  const { width: iw } = img.getSize();
  const ocrWidth = iw < 2600 ? iw * 2 : iw;
  const res = await readImage((ocrWidth > iw ? img.resize({ width: ocrWidth, quality: 'best' }) : img).toPNG());
  return { ...res, ocrWidth, image: img.resize({ width: Math.min(960, img.getSize().width) }).toDataURL() };
}
let busy = false;
async function capture() {
  if (busy) return { error: 'Ya hay una captura en curso.' };
  busy = true;
  try { return await grab(); } catch (e) { return { error: e.message }; } finally { busy = false; }
}

// ---------- Tecla global: solo se reserva mientras el juego está delante, para no robarla al resto de programas ----------
let hotkey = null;
function applyHotkey() {
  globalShortcut.unregisterAll();
  if (!hotkey || !gameRect) return true;
  return globalShortcut.register(hotkey, async () => {
    const res = await capture();
    if (!win.isDestroyed()) win.webContents.send('capture', res);
  });
}
function watchGame() {
  const p = powershell('focus.ps1', '-ParentId', String(process.pid));
  p.on('error', () => {});
  createInterface({ input: p.stdout }).on('line', (l) => {
    const n = l.split(',').map(Number);
    gameRect = n.length === 4 && n.every(Number.isFinite) ? { x: n[0], y: n[1], width: n[2], height: n[3] } : null;
    if (gameRect) lastGameRect = gameRect;
    const ok = applyHotkey();
    if (!win.isDestroyed()) win.webContents.send('game', { active: !!gameRect, ok });
  });
}

// ---------- UID (datos públicos de Enka.Network) ----------
const uidCache = new Map();
const UID_ERRORS = {
  400: 'Ese UID no es válido.', 404: 'No existe ningún jugador con ese UID, o su perfil no está disponible.',
  424: 'El juego está en mantenimiento. Inténtalo más tarde.', 429: 'Demasiadas consultas. Espera unos minutos.', 504: 'Los servidores del juego no respondieron. Inténtalo más tarde.'
};
async function fetchUid(uid) {
  if (!/^\d{9,10}$/.test(uid)) return { error: 'El UID debe tener 9 o 10 números.' };
  const hit = uidCache.get(uid);
  if (hit && hit.until > Date.now()) return { data: hit.data };
  try {
    const r = await fetch(`https://enka.network/api/uid/${uid}/`, { headers: { 'User-Agent': 'TeyvatCompanion/1.0' }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) return { error: UID_ERRORS[r.status] ?? `Enka.Network respondió con un error (${r.status}).` };
    const data = await r.json();
    uidCache.set(uid, { data, until: Date.now() + (data.ttl ?? 60) * 1000 });
    return { data };
  } catch { return { error: 'No se pudo conectar con Enka.Network. Revisa tu internet.' }; }
}

// ---------- Actualizaciones (publicadas en GitHub) ----------
autoUpdater.autoDownload = false; // solo se descarga si el usuario lo pide
autoUpdater.autoInstallOnAppQuit = false;
autoUpdater.allowPrerelease = false; // las betas se publican como versión normal: todos siguen el mismo camino
autoUpdater.on('error', () => {}); // el fallo ya se devuelve en cada petición
autoUpdater.on('download-progress', (p) => win?.isDestroyed() || win.webContents.send('update-progress', Math.round(p.percent)));
async function checkUpdate() {
  const current = app.getVersion();
  if (!app.isPackaged) return { current };
  try {
    const r = await autoUpdater.checkForUpdates();
    return { current, next: r?.isUpdateAvailable ? r.updateInfo.version : null };
  } catch { return { current, error: 'No se pudo comprobar si hay versiones nuevas. Revisa tu internet.' }; }
}
async function installUpdate() {
  try {
    await autoUpdater.downloadUpdate();
    setImmediate(() => autoUpdater.quitAndInstall(true, true)); // instala sin preguntas y vuelve a abrir la app
    return {};
  } catch { return { error: 'No se pudo descargar la actualización. Inténtalo otra vez.' }; }
}

// ---------- Ventanas ----------
function lockDown(w) {
  // Los enlaces a fuentes se abren en el navegador del usuario, nunca dentro de la app
  w.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; });
  w.webContents.on('will-navigate', (e) => e.preventDefault());
}
function createWindows() {
  const webPreferences = { preload: path.join(__dirname, 'preload.cjs'), backgroundThrottling: false };
  win = new BrowserWindow({ width: 1360, height: 860, minWidth: 900, minHeight: 600, backgroundColor: '#090d16', title: 'TF Genshin Checker', webPreferences });
  win.loadFile(INDEX);
  overlay = new BrowserWindow({
    width: 360, height: 260, show: false, frame: false, transparent: true, resizable: false, focusable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false, webPreferences
  });
  overlay.setAlwaysOnTop(true, 'screen-saver');
  overlay.setIgnoreMouseEvents(true);
  overlay.loadFile(INDEX, { hash: 'overlay' });
  [win, overlay].forEach(lockDown);
  win.on('closed', () => app.quit());
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  const wiki = createWiki(path.join(app.getPath('userData'), 'wiki'));
  protocol.handle('wiki', async (req) => {
    const image = await wiki.image(new URL(req.url).pathname.slice(1).replace(/\.png$/, ''));
    return new Response(image, { status: image ? 200 : 404, headers: { 'Content-Type': 'image/png' } });
  });
  ipcMain.handle('wiki', (_e, kind, id) => wiki.page(kind, id));
  createWindows();
  startOcr();
  watchGame();
  ipcMain.handle('uid', (_e, uid) => fetchUid(String(uid)));
  ipcMain.handle('read-image', (_e, bytes) => readImage(Buffer.from(bytes)).catch((e) => ({ error: e.message })));
  ipcMain.handle('read-again', (_e, half) => readAgain(half ? 0.5 : 1).catch((e) => ({ error: e.message })));
  ipcMain.handle('wishes-import', (e, since) => importWishes({ since, onProgress: (p) => e.sender.isDestroyed() || e.sender.send('wishes-progress', p) }));
  ipcMain.handle('banners', () => fetchBanners());
  ipcMain.handle('update-check', checkUpdate);
  ipcMain.handle('update-install', installUpdate);
  ipcMain.handle('capture', async () => {
    // Al pulsar el botón, la propia app taparía el juego: se oculta un instante.
    win.minimize();
    await new Promise((r) => setTimeout(r, 500));
    const res = await capture();
    win.restore();
    return res;
  });
  ipcMain.handle('hotkey', (_e, key, enabled) => {
    // Comprueba que Windows acepta la tecla antes de guardarla
    try {
      globalShortcut.unregisterAll();
      if (!globalShortcut.register(key, () => {})) { applyHotkey(); return false; }
    } catch { applyHotkey(); return false; }
    hotkey = enabled ? key : null;
    applyHotkey();
    return true;
  });
  ipcMain.on('overlay', (_e, result) => {
    if (!gameRect) return; // el aviso flotante solo tiene sentido encima del juego
    const { workArea } = screen.getDisplayMatching(screen.screenToDipRect(null, gameRect));
    overlay.setPosition(workArea.x + 24, workArea.y + 24);
    overlay.webContents.send('overlay', result);
    overlay.showInactive();
    clearTimeout(overlayTimer);
    overlayTimer = setTimeout(() => overlay.isDestroyed() || overlay.hide(), 8000);
  });
});
app.on('second-instance', () => { if (win?.isMinimized()) win.restore(); win?.focus(); });
app.on('will-quit', () => { globalShortcut.unregisterAll(); ocr?.kill(); });
