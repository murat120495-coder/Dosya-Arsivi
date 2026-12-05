"use strict";
// The only bridge between the page and the computer: one call channel, the path of a dropped file,
// the save-before-closing handshake, and the text and icon size chosen in the appearance settings.
const {contextBridge, ipcRenderer, webUtils, webFrame} = require("electron");
contextBridge.exposeInMainWorld("arsivNative", {
  call: (ch, ...a) => ipcRenderer.invoke("arsiv", ch, ...a),
  pathOf: f => { try { return webUtils.getPathForFile(f) || ""; } catch (e) { return ""; } },
  onFlush: fn => { ipcRenderer.on("arsiv:flush", () => fn()); },
  flushed: () => ipcRenderer.send("arsiv:flushed"),
  zoom: f => { const z = Number(f); if (z >= .5 && z <= 2) webFrame.setZoomFactor(z); },
  program: true
});
