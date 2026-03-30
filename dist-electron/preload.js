"use strict";
const electron = require("electron");
electron.contextBridge.exposeInMainWorld("api", {
  // ── Produtos ────────────────────────────────────────────────────────────
  product: {
    search: (query) => electron.ipcRenderer.invoke("product:search", query),
    getByBarcode: (barcode) => electron.ipcRenderer.invoke("product:getByBarcode", barcode),
    create: (data) => electron.ipcRenderer.invoke("product:create", data),
    update: (id, data) => electron.ipcRenderer.invoke("product:update", id, data),
    eanLookup: (barcode) => electron.ipcRenderer.invoke("product:ean-lookup", barcode)
  },
  // ── Sessão de Caixa ─────────────────────────────────────────────────────
  session: {
    current: () => electron.ipcRenderer.invoke("session:current"),
    open: (openingBalance) => electron.ipcRenderer.invoke("session:open", openingBalance),
    close: (sessionId) => electron.ipcRenderer.invoke("session:close", sessionId)
  },
  // ── Vendas ───────────────────────────────────────────────────────────────
  sale: {
    create: (data) => electron.ipcRenderer.invoke("sale:create", data),
    listBySession: (sessionId) => electron.ipcRenderer.invoke("sale:listBySession", sessionId)
  },
  // ── Fluxo de Caixa ───────────────────────────────────────────────────────
  cashflow: {
    add: (data) => electron.ipcRenderer.invoke("cashflow:add", data),
    list: (sessionId) => electron.ipcRenderer.invoke("cashflow:list", sessionId)
  }
});
//# sourceMappingURL=preload.js.map
