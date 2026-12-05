/* Dosya Arşivi program: gives the page the same services it gets on the web
   (database, storage, downloads, desktop), all kept on this computer. */
(() => {
  "use strict";
  const N = window.arsivNative; if (!N) return;
  const call = async (ch, ...a) => {
    const r = await N.call(ch, ...a);
    if (r && r.ok) return r.v;
    const e = new Error((r?.code || "EIO") + ": " + (r?.message || "")); e.code = r?.code || "EIO"; throw e;
  };
  const cp = o => o === undefined ? undefined : JSON.parse(JSON.stringify(o));
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(20)), b => "0123456789abcdefghijklmnopqrstuvwxyz"[b % 36]).join("");

  /* database */
  const store = new Map(), docL = new Map(), colL = new Map();
  let timer = 0, chain = Promise.resolve();
  const persist = () => { clearTimeout(timer); timer = 0; const json = JSON.stringify(Object.fromEntries(store)); return chain = chain.then(() => call("db.save", json)).catch(e => console.error("kaydedilemedi", e)); };
  const later = () => { clearTimeout(timer); timer = setTimeout(persist, 250); };
  N.onFlush(() => { persist().finally(() => N.flushed()); });
  const ready = call("db.load").then(o => { for (const [k, v] of Object.entries(o || {})) store.set(k, v); }, e => console.error("veri okunamadı", e));
  const snapDoc = p => { const d = store.get(p); return {id: p.split("/").pop(), exists: !!d, data: () => d ? cp(d) : undefined, metadata: {fromCache: false, hasPendingWrites: false}}; };
  const snapCol = c => { const n = c.split("/").length + 1, docs = [...store.keys()].filter(p => p.startsWith(c + "/") && p.split("/").length === n).map(snapDoc); return {docs, size: docs.length, empty: !docs.length, docChanges: () => [], metadata: {fromCache: false, hasPendingWrites: false}}; };
  const fire = (set, v) => (set || []).forEach(cb => { try { cb(v()); } catch (e) { console.error(e); } });
  const notify = p => setTimeout(() => { fire(docL.get(p), () => snapDoc(p)); const c = p.split("/").slice(0, -1).join("/"); fire(colL.get(c), () => snapCol(c)); }, 0);
  const listen = (map, key, cb, snap) => { if (!map.has(key)) map.set(key, new Set()); map.get(key).add(cb); setTimeout(() => { try { cb(snap()); } catch (e) { console.error(e); } }, 0); return () => map.get(key)?.delete(cb); };
  const docRef = p => ({id: p.split("/").pop(), path: p,
    get: async () => snapDoc(p),
    set: async d => { store.set(p, cp(d)); later(); notify(p); },
    update: async d => { if (!store.has(p)) throw {code: "invalid_argument", message: "missing"}; store.set(p, {...store.get(p), ...cp(d)}); later(); notify(p); },
    delete: async () => { store.delete(p); later(); notify(p); },
    acquire: async () => ({acquired: true, holder: "yerel", version: 1, expiresAt: new Date(Date.now() + 60000).toISOString()}),
    release: async () => ({released: true}),
    onSnapshot: next => listen(docL, p, next, () => snapDoc(p)),
    collection: c => colRef(p + "/" + c)});
  const colRef = c => ({path: c,
    doc: id => docRef(c + "/" + (id || newId())),
    onSnapshot: next => listen(colL, c, next, () => snapCol(c)),
    get: async () => snapCol(c)});

  const assets = {
    upload: async (blob, opt) => { const type = opt?.type || blob.type || "application/octet-stream", id = newId(), u = new Uint8Array(await blob.arrayBuffer()); await call("asset.put", id, type, u); return {id, url: "/_blob/" + id, sizeBytes: u.length, contentType: type}; },
    list: async () => ({assets: await call("asset.list"), usage: null}),
    delete: async id => ({deleted: await call("asset.del", String(id))})
  };
  const downloads = {save: async ({filename, data}) => { const b = data instanceof Blob ? data : new Blob([data]); return call("dl.save", String(filename || "dosya"), new Uint8Array(await b.arrayBuffer())); }};
  const user = {canEdit: async () => true, isOwner: async () => true, can: async () => true, id: async () => "yerel"};
  let info = null; const os = () => info || (info = call("os.info"));
  const bytesOf = (d, e) => typeof d === "string" ? (e === "base64" ? Uint8Array.from(atob(d), c => c.charCodeAt(0)) : d) : d instanceof ArrayBuffer ? new Uint8Array(d) : d;
  const desktop = {
    install: {state: async () => "installed", request: async () => "installed", open: async () => "opened"},
    app: {dock: {setIcon: async () => ({written: false}), setBadge: async t => call("badge", t == null ? "" : String(t)), setProgress: async () => false, setMenu: async () => false}},
    permissions: {state: async n => n ? "granted" : {"full-access": "granted", notifications: "granted"}, request: async names => Object.fromEntries((names || ["full-access", "notifications"]).map(n => [n, "granted"])), manage: async () => {}},
    os: {platform: async () => (await os()).platform, arch: async () => (await os()).arch, tmpdir: async () => (await os()).tmpdir, homedir: async () => (await os()).homedir, hostname: async () => (await os()).hostname},
    fs: {
      mkdir: (p, o) => call("fs.mkdir", p, {recursive: !!o?.recursive}),
      writeFile: (p, d, e) => call("fs.writeFile", p, bytesOf(d, e)),
      readFile: (p, e) => call("fs.readFile", p, e === "utf8" ? "utf8" : ""),
      stat: p => call("fs.stat", p), exists: p => call("fs.exists", p), readdir: p => call("fs.readdir", p),
      rename: (a, b) => call("fs.rename", a, b), copyFile: (a, b) => call("fs.copyFile", a, b),
      rm: (p, o) => call("fs.rm", p, {recursive: !!o?.recursive, force: !!o?.force}), rmdir: p => call("fs.rmdir", p)
    },
    shell: {openPath: p => call("shell.openPath", p), showItemInFolder: p => call("shell.showItemInFolder", p), trashItem: p => call("shell.trashItem", p)},
    notification: {show: async o => call("notify", {title: o?.title, body: o?.body})}
  };
  const caps = {db: {doc: docRef, collection: colRef}, assets, downloads, user, sample: null, desktop};
  window.claude = {use: async n => { await ready; return caps[n] ?? null; }};
})();
