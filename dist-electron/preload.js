"use strict";
const electron = require("electron");
electron.contextBridge.exposeInMainWorld("api", {
  product: {
    search: (query) => electron.ipcRenderer.invoke("product:search", query),
    getByBarcode: (barcode) => electron.ipcRenderer.invoke("product:getByBarcode", barcode),
    create: (data) => electron.ipcRenderer.invoke("product:create", data),
    update: (id, data) => electron.ipcRenderer.invoke("product:update", id, data),
    eanLookup: (barcode) => electron.ipcRenderer.invoke("product:ean-lookup", barcode)
  },
  session: {
    current: () => electron.ipcRenderer.invoke("session:current"),
    open: (openingBalance) => electron.ipcRenderer.invoke("session:open", openingBalance),
    close: (sessionId) => electron.ipcRenderer.invoke("session:close", sessionId)
  },
  sale: {
    create: (data) => electron.ipcRenderer.invoke("sale:create", data),
    listBySession: (sessionId) => electron.ipcRenderer.invoke("sale:listBySession", sessionId)
  },
  cashflow: {
    add: (data) => electron.ipcRenderer.invoke("cashflow:add", data),
    list: (sessionId) => electron.ipcRenderer.invoke("cashflow:list", sessionId)
  },
  report: {
    dailySessions: (dateStr) => electron.ipcRenderer.invoke("report:dailySessions", dateStr),
    monthlySummary: (yearMonth) => electron.ipcRenderer.invoke("report:monthlySummary", yearMonth),
    sessionDetail: (sessionId) => electron.ipcRenderer.invoke("report:sessionDetail", sessionId)
  }
});
//# sourceMappingURL=preload.js.map
