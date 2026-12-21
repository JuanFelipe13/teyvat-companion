const { app, BrowserWindow, ipcMain, globalShortcut, desktopCapturer, screen, Menu, shell } = require('electron');
const { spawn } = require('node:child_process');
const { createInterface } = require('node:readline');
const { readFile, writeFile, unlink } = require('node:fs/promises');
const { randomUUID } = require('node:crypto');
const path = require('node:path');
const { autoUpdater } = require('electron-updater');

if (!app.requestSingleInstanceLock()) app.quit();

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
async function readImage(png) {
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

// ---------- Simulador gcsim (se ejecuta en este PC) ----------
const teamCache = new Map();
async function fetchTeam(db) {
  if (!/^[\w-]{6,60}$/.test(db)) return { error: 'Equipo no válido.' };
  if (teamCache.has(db)) return teamCache.get(db);
  try {
    const r = await fetch(`https://db.kqm.gg/api/share/db/${db}`, { headers: { 'User-Agent': 'TeyvatCompanion/1.0' }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) return { error: `La base de KQM respondió con un error (${r.status}).` };
    const j = await r.json(), team = { config: j.config_file, names: j.character_details.map((c) => c.name), std: j.character_details.map((c) => ({ weapon: c.weapon.name, sets: c.sets ?? {} })) };
    teamCache.set(db, team);
    return team;
  } catch { return { error: 'No se pudo conectar con la base de KQM. Revisa tu internet.' }; }
}
async function simulate(config) {
  const base = path.join(app.getPath('temp'), `teyvat-${randomUUID()}`), exe = app.isPackaged ? path.join(process.resourcesPath, 'gcsim', 'gcsim.exe') : path.join(__dirname, '..', 'gcsim', 'gcsim.exe');
  try {
    await writeFile(`${base}.txt`, String(config));
    const log = await new Promise((ok, fail) => {
      const p = spawn(exe, ['-nb', '-c', `${base}.txt`, '-out', `${base}.json`], { windowsHide: true, timeout: 30000 });
      let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
      p.on('error', fail); p.on('close', () => ok(out));
    });
    const weapon = log.match(/invalid weapon (\w+)/)?.[1];
    if (weapon) return { error: 'gcsim todavía no incluye una de tus armas.' };
    const j = JSON.parse(await readFile(`${base}.json`, 'utf8')), s = j.statistics;
    return { dps: Math.round(s.dps.mean), split: s.character_dps.map((c) => Math.round(c.mean)), gear: j.character_details.map((c) => ({ weapon: c.weapon.name, cons: c.cons ?? 0 })) };
  } catch { return { error: 'La simulación no terminó.' }; } finally {
    for (const e of ['txt', 'json']) await unlink(`${base}.${e}`).catch(() => {});
  }
}

// ---------- Actualizaciones (publicadas en GitHub) ----------
autoUpdater.autoDownload = false; // solo se descarga si el usuario lo pide
autoUpdater.autoInstallOnAppQuit = false;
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
  win = new BrowserWindow({ width: 1360, height: 860, minWidth: 900, minHeight: 600, backgroundColor: '#090d16', title: 'Teyvat Companion', webPreferences });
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
  createWindows();
  startOcr();
  watchGame();
  ipcMain.handle('uid', (_e, uid) => fetchUid(String(uid)));
  ipcMain.handle('read-image', (_e, bytes) => readImage(Buffer.from(bytes)).catch((e) => ({ error: e.message })));
  ipcMain.handle('update-check', checkUpdate);
  ipcMain.handle('update-install', installUpdate);
  ipcMain.handle('team', (_e, db) => fetchTeam(String(db)));
  ipcMain.handle('simulate', (_e, config) => simulate(config));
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
