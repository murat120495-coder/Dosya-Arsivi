"use strict";
// Dosya Arşivi — the Windows program. The interface is the same page as the web version;
// this process gives it a database file, the computer's disk, downloads and notifications.
const {app, BrowserWindow, ipcMain, protocol, shell, dialog, Notification, nativeImage, Menu} = require("electron");
const path = require("path"), fs = require("fs"), fsp = fs.promises, os = require("os");

if (process.env.ARSIV_DATA) app.setPath("userData", process.env.ARSIV_DATA);
app.setAppUserModelId("tr.dosyaarsivi.program");
protocol.registerSchemesAsPrivileged([{scheme: "app", privileges: {standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true}}]);
if (!app.requestSingleInstanceLock()) app.quit();

const UI = path.join(__dirname, "ui");
const ICON = path.join(__dirname, "build", "icon.png");
const DOT = path.join(__dirname, "build", "rozet.png");
const userDir = (...p) => path.join(app.getPath("userData"), ...p);
const fwd = p => String(p).replace(/\\/g, "/");
const err = (code, message) => Object.assign(new Error(code + ": " + message), {code});
// the folder that holds password-protected files is hidden in Explorer, so it is not mistaken for clutter and deleted
const hidden = new Set();
function hideLocked(p) {
  if (process.platform !== "win32") return;
  const m = /^(.*[\\/]\.kilitli)(?:[\\/]|$)/.exec(p); if (!m || hidden.has(m[1])) return;
  hidden.add(m[1]); require("child_process").execFile("attrib", ["+h", m[1]], {windowsHide: true}, () => {});
}

/* ---------- database: one JSON file, written safely, with daily copies ---------- */
const DB = () => userDir("veri.json");
let wq = Promise.resolve();
async function dbLoad() {
  const tries = [DB()];
  try { tries.push(...(await fsp.readdir(userDir("yedek"))).filter(n => /^veri-.*\.json$/.test(n)).sort().reverse().map(n => userDir("yedek", n))); } catch (e) {}
  for (const f of tries) {
    try { const o = JSON.parse(await fsp.readFile(f, "utf8")); if (o && typeof o === "object") return o.docs && typeof o.docs === "object" ? o.docs : {}; }
    catch (e) { if (e.code !== "ENOENT") console.error("veri okunamadı:", f, e.message); }
  }
  return {};
}
const retry = async (fn, n = 5) => { for (let i = 0; ; i++) { try { return await fn(); } catch (e) { if (i >= n || !["EPERM", "EBUSY", "EACCES"].includes(e.code)) throw e; await new Promise(r => setTimeout(r, 120 * (i + 1))); } } };
function dbSave(json) {
  wq = wq.then(async () => {
    const f = DB(), tmp = f + ".tmp";
    await fsp.mkdir(path.dirname(f), {recursive: true});
    await fsp.writeFile(tmp, `{"surum":1,"kayit":${Date.now()},"docs":${json}}`, "utf8");
    await dailyCopy(f);
    await retry(() => fsp.rename(tmp, f));
  }).catch(e => console.error("veri yazılamadı:", e));
  return wq;
}
async function dailyCopy(f) {
  const dir = userDir("yedek"), b = path.join(dir, `veri-${new Date().toISOString().slice(0, 10)}.json`);
  try { await fsp.access(b); return; } catch (e) {}
  try { await fsp.access(f); } catch (e) { return; }
  await fsp.mkdir(dir, {recursive: true});
  await fsp.copyFile(f, b).catch(() => {});
  const old = (await fsp.readdir(dir)).filter(n => /^veri-\d{4}-\d\d-\d\d\.json$/.test(n)).sort().slice(0, -14);
  for (const n of old) fsp.rm(path.join(dir, n), {force: true}).catch(() => {});
}

/* ---------- small stored pictures (used only when a file is kept in the database instead of on disk) ---------- */
const asset = id => userDir("varliklar", String(id).replace(/[^\w-]/g, ""));

/* ---------- paths from the page: "~/..." is the home folder; both slash kinds work ---------- */
const P = p => { p = String(p ?? ""); if (p === "~" || /^~[\\/]/.test(p)) p = path.join(os.homedir(), p.slice(1)); return path.resolve(p); };
async function moveAny(a, b, overwrite) {
  if (!overwrite && await fsp.access(b).then(() => true, () => false)) throw err("EEXIST", b);
  await fsp.mkdir(path.dirname(b), {recursive: true});
  try { await retry(() => fsp.rename(a, b), 3); }
  catch (e) {
    if (e.code !== "EXDEV") throw e;
    await fsp.cp(a, b, {recursive: true, force: !!overwrite, errorOnExist: !overwrite, preserveTimestamps: true});
    await fsp.rm(a, {recursive: true, force: true});
  }
}

/* ---------- Windows taskbar dot for files whose date is near ---------- */
let win = null;
function setBadge(t) {
  if (!win || win.isDestroyed()) return;
  if (process.platform === "win32") win.setOverlayIcon(t ? nativeImage.createFromPath(DOT) : null, t ? `${t} dosyanın süresi yaklaşıyor` : "");
  else if (process.platform === "darwin") app.dock?.setBadge(t ? String(t) : "");
  else app.setBadgeCount(+t || 0);
}

const H = {
  "db.load": () => dbLoad(),
  "db.save": json => dbSave(String(json)).then(() => true),
  "asset.put": async (id, type, bytes) => { await fsp.mkdir(userDir("varliklar"), {recursive: true}); await fsp.writeFile(asset(id), Buffer.from(bytes)); await fsp.writeFile(asset(id) + ".tur", String(type || "application/octet-stream")); return true; },
  "asset.list": async () => { try { const L = (await fsp.readdir(userDir("varliklar"))).filter(n => !n.endsWith(".tur")); return Promise.all(L.map(async id => ({id, url: "/_blob/" + id, contentType: await fsp.readFile(asset(id) + ".tur", "utf8").catch(() => ""), sizeBytes: (await fsp.stat(asset(id))).size}))); } catch (e) { return []; } },
  "asset.del": async id => { await fsp.rm(asset(id), {force: true}); await fsp.rm(asset(id) + ".tur", {force: true}); return true; },
  "dl.save": async (name, bytes) => {
    const clean = String(name || "dosya").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-").trim() || "dosya";
    let to = process.env.ARSIV_SAVE_DIR ? path.join(process.env.ARSIV_SAVE_DIR, clean) : "";
    if (!to) {
      const r = await dialog.showSaveDialog(win, {title: "Kaydet", defaultPath: path.join(app.getPath("downloads"), clean), buttonLabel: "Kaydet"});
      if (r.canceled || !r.filePath) throw err("declined", "vazgeçildi");
      to = r.filePath;
    }
    await fsp.writeFile(to, Buffer.from(bytes));
    return {status: "saved", path: to};
  },
  "fs.mkdir": async (p, o) => { await fsp.mkdir(P(p), {recursive: !!o?.recursive}); hideLocked(P(p)); },
  "fs.writeFile": async (p, data) => { await fsp.writeFile(P(p), typeof data === "string" ? data : Buffer.from(data)); },
  "fs.readFile": async (p, enc) => {
    const f = P(p), st = await fsp.stat(f);
    if (st.isDirectory()) throw err("EISDIR", f);
    if (st.size > 512 * 1048576) throw err("EFBIG", f);
    const b = await fsp.readFile(f);
    return enc === "utf8" ? b.toString("utf8") : new Uint8Array(b.buffer, b.byteOffset, b.byteLength);
  },
  "fs.stat": async p => { const st = await fsp.stat(P(p)); return {size: st.size, isFile: st.isFile(), isDirectory: st.isDirectory(), mtimeMs: st.mtimeMs}; },
  "fs.exists": async p => fsp.access(P(p)).then(() => true, () => false),
  "fs.readdir": async p => (await fsp.readdir(P(p), {withFileTypes: true})).map(d => ({name: d.name, isFile: d.isFile(), isDirectory: d.isDirectory(), isSymbolicLink: d.isSymbolicLink()})),
  "fs.rename": (a, b) => moveAny(P(a), P(b), true),
  "fs.move": (a, b) => moveAny(P(a), P(b), false),
  "fs.copyFile": async (a, b) => { await fsp.copyFile(P(a), P(b)); },
  "fs.rm": async (p, o) => { await fsp.rm(P(p), {recursive: !!o?.recursive, force: !!o?.force}); },
  "fs.rmdir": async p => { await fsp.rmdir(P(p)); },
  "shell.openPath": async p => { const r = await shell.openPath(P(p)); if (r) throw err("EOPEN", r); },
  "shell.showItemInFolder": async p => { shell.showItemInFolder(P(p)); },
  "shell.trashItem": async p => { await shell.trashItem(P(p)); },
  "os.info": async () => ({platform: process.platform, arch: process.arch, homedir: fwd(os.homedir()), tmpdir: fwd(os.tmpdir()), hostname: os.hostname()}),
  "notify": async o => { if (Notification.isSupported()) new Notification({title: String(o?.title || "Dosya Arşivi"), body: String(o?.body || ""), icon: nativeImage.createFromPath(ICON)}).show(); return true; },
  "badge": async t => { setBadge(t); return true; },
  "app.version": async () => app.getVersion()
};
ipcMain.handle("arsiv", async (e, ch, ...a) => {
  if (!String(e.senderFrame?.url || "").startsWith("app://arsiv/")) return {ok: false, code: "EACCES", message: "izin yok"};
  const h = Object.prototype.hasOwnProperty.call(H, ch) ? H[ch] : null;
  if (!h) return {ok: false, code: "ENOSYS", message: String(ch)};
  try { return {ok: true, v: await h(...a)}; }
  catch (x) { return {ok: false, code: String(x?.code || "EIO"), message: String(x?.message || x)}; }
});

/* ---------- the page and its files ---------- */
const MIME = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".ico": "image/x-icon", ".map": "application/json"};
const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; worker-src 'self' blob:; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'";
function serve() {
  protocol.handle("app", async req => {
    const u = new URL(req.url);
    if (u.host !== "arsiv") return new Response("", {status: 404});
    let p = decodeURIComponent(u.pathname);
    if (p.startsWith("/_blob/")) {
      const id = p.slice(7);
      try { const [b, t] = await Promise.all([fsp.readFile(asset(id)), fsp.readFile(asset(id) + ".tur", "utf8").catch(() => "application/octet-stream")]); return new Response(b, {headers: {"content-type": t}}); }
      catch (e) { return new Response("", {status: 404}); }
    }
    if (p === "/") p = "/index.html";
    const f = path.normalize(path.join(UI, p));
    if (!f.startsWith(UI + path.sep)) return new Response("", {status: 403});
    try {
      const b = await fsp.readFile(f), ext = path.extname(f).toLowerCase(), h = {"content-type": MIME[ext] || "application/octet-stream"};
      if (ext === ".html") h["content-security-policy"] = CSP;
      return new Response(b, {headers: h});
    } catch (e) { return new Response("", {status: 404}); }
  });
}

/* ---------- the window ---------- */
const STATE = () => userDir("pencere.json");
function readState() { try { return JSON.parse(fs.readFileSync(STATE(), "utf8")) || {}; } catch (e) { return {}; } }
function keepState() { if (!win || win.isDestroyed()) return; try { fs.mkdirSync(path.dirname(STATE()), {recursive: true}); fs.writeFileSync(STATE(), JSON.stringify({...win.getNormalBounds(), max: win.isMaximized()})); } catch (e) {} }
function open() {
  const st = readState();
  win = new BrowserWindow({
    width: st.width || 1320, height: st.height || 860, x: st.x, y: st.y, minWidth: 760, minHeight: 560,
    title: "Dosya Arşivi", icon: ICON, backgroundColor: "#fff8fb", show: false, autoHideMenuBar: true,
    webPreferences: {preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, devTools: !app.isPackaged || !!process.env.ARSIV_DEV}
  });
  if (st.max) win.maximize();
  win.once("ready-to-show", () => win.show());
  win.webContents.on("will-navigate", e => e.preventDefault());
  win.webContents.setWindowOpenHandler(({url}) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return {action: "deny"}; });
  win.webContents.on("context-menu", (e, p) => {
    if (!p.isEditable && !p.selectionText) return;
    Menu.buildFromTemplate(p.isEditable ? [{role: "cut", label: "Kes"}, {role: "copy", label: "Kopyala"}, {role: "paste", label: "Yapıştır"}, {type: "separator"}, {role: "selectAll", label: "Tümünü seç"}] : [{role: "copy", label: "Kopyala"}]).popup({window: win});
  });
  let flushed = false;
  win.on("close", e => {
    keepState();
    if (flushed) return;
    e.preventDefault();
    const done = () => { if (flushed) return; flushed = true; wq.finally(() => { if (!win.isDestroyed()) win.close(); }); };
    ipcMain.once("arsiv:flushed", done);
    win.webContents.send("arsiv:flush");
    setTimeout(done, 2500);
  });
  win.on("closed", () => { win = null; });
  win.loadURL("app://arsiv/index.html");
}

// Windows shows notifications only for programs whose Start-menu shortcut carries the program's id.
function startMenuLink() {
  if (process.platform !== "win32" || !app.isPackaged) return;
  const lnk = path.join(app.getPath("appData"), "Microsoft", "Windows", "Start Menu", "Programs", "Dosya Arşivi.lnk");
  const o = {target: process.execPath, appUserModelId: "tr.dosyaarsivi.program", icon: process.execPath, iconIndex: 0, description: "Dosya Arşivi"};
  try { shell.writeShortcutLink(lnk, fs.existsSync(lnk) ? "update" : "create", o); } catch (e) {}
}

app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => { Menu.setApplicationMenu(null); serve(); open(); startMenuLink(); });
app.on("window-all-closed", () => app.quit());
// readable copies of password-protected files, opened in other programs, do not outlive the program
app.on("will-quit", () => { try { fs.rmSync(path.join(os.tmpdir(), "DosyaArsivi", "kilitli"), {recursive: true, force: true}); } catch (e) {} });
