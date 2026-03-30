"use strict";
const electron = require("electron");
const path = require("node:path");
const client = require("@prisma/client");
let prisma;
function getDbPath() {
  if (process.env.NODE_ENV === "development") {
    return path.join(process.cwd(), "prisma", "caixa.db");
  }
  return path.join(electron.app.getPath("userData"), "caixa.db");
}
function getPrisma() {
  if (!prisma) {
    prisma = new client.PrismaClient({
      datasources: {
        db: {
          url: `file:${getDbPath()}`
        }
      }
    });
  }
  return prisma;
}
async function disconnectPrisma() {
  if (prisma) {
    await prisma.$disconnect();
  }
}
const gotTheLock = electron.app.requestSingleInstanceLock();
if (!gotTheLock) {
  electron.app.quit();
} else {
  let mainWindow = null;
  electron.ipcMain.handle("product:search", async (_e, query) => {
    const db = getPrisma();
    return db.product.findMany({
      where: {
        OR: [
          { name: { contains: query } },
          { barcode: { equals: query } }
        ]
      },
      orderBy: { name: "asc" },
      take: 20
    });
  });
  electron.ipcMain.handle("product:getByBarcode", async (_e, barcode) => {
    const db = getPrisma();
    return db.product.findUnique({ where: { barcode } });
  });
  electron.ipcMain.handle("product:create", async (_e, data) => {
    const db = getPrisma();
    return db.product.create({ data });
  });
  electron.ipcMain.handle("product:update", async (_e, id, data) => {
    const db = getPrisma();
    return db.product.update({ where: { id }, data });
  });
  electron.ipcMain.handle("product:ean-lookup", async (_e, barcode) => {
    var _a;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5e3);
      const res = await fetch(
        `https://world.openfoodfacts.org/api/v0/product/${barcode}.json`,
        { signal: controller.signal }
      );
      clearTimeout(timeout);
      const json = await res.json();
      if (json.status === 1 && ((_a = json.product) == null ? void 0 : _a.product_name)) {
        return { name: json.product.product_name };
      }
      return null;
    } catch {
      return null;
    }
  });
  electron.ipcMain.handle("session:current", async () => {
    const db = getPrisma();
    return db.cashSession.findFirst({ where: { status: "OPEN" }, orderBy: { openedAt: "desc" } });
  });
  electron.ipcMain.handle("session:open", async (_e, openingBalance) => {
    const db = getPrisma();
    const existing = await db.cashSession.findFirst({ where: { status: "OPEN" } });
    if (existing)
      return existing;
    return db.cashSession.create({ data: { openingBalance, status: "OPEN" } });
  });
  electron.ipcMain.handle("session:close", async (_e, sessionId) => {
    const db = getPrisma();
    return db.cashSession.update({
      where: { id: sessionId },
      data: { status: "CLOSED", closedAt: /* @__PURE__ */ new Date() }
    });
  });
  electron.ipcMain.handle("sale:create", async (_e, data) => {
    const db = getPrisma();
    return db.sale.create({
      data: {
        sessionId: data.sessionId,
        total: data.total,
        discount: data.discount,
        paymentMethod: data.paymentMethod,
        items: {
          create: data.items.map((item) => ({
            productId: item.productId,
            name: item.name,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            discount: item.discount,
            subtotal: item.subtotal
          }))
        }
      },
      include: { items: true }
    });
  });
  electron.ipcMain.handle("sale:listBySession", async (_e, sessionId) => {
    const db = getPrisma();
    return db.sale.findMany({
      where: { sessionId },
      include: { items: true },
      orderBy: { createdAt: "desc" }
    });
  });
  electron.ipcMain.handle("cashflow:add", async (_e, data) => {
    const db = getPrisma();
    return db.cashFlow.create({ data });
  });
  electron.ipcMain.handle("cashflow:list", async (_e, sessionId) => {
    const db = getPrisma();
    return db.cashFlow.findMany({
      where: { sessionId },
      orderBy: { createdAt: "asc" }
    });
  });
  const createWindow = () => {
    mainWindow = new electron.BrowserWindow({
      width: 1280,
      height: 800,
      minWidth: 1024,
      minHeight: 768,
      autoHideMenuBar: true,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: path.join(__dirname, "preload.js")
      }
    });
    if (process.env.VITE_DEV_SERVER_URL) {
      mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
    } else {
      mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
    }
    mainWindow.on("closed", () => {
      mainWindow = null;
    });
  };
  electron.app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized())
        mainWindow.restore();
      mainWindow.focus();
    }
  });
  electron.app.whenReady().then(() => {
    createWindow();
    electron.app.on("activate", () => {
      if (electron.BrowserWindow.getAllWindows().length === 0)
        createWindow();
    });
  });
  electron.app.on("window-all-closed", async () => {
    await disconnectPrisma();
    if (process.platform !== "darwin")
      electron.app.quit();
  });
}
//# sourceMappingURL=main.js.map
