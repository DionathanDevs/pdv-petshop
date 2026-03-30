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
      where: { OR: [{ name: { contains: query } }, { barcode: { equals: query } }] },
      orderBy: { name: "asc" },
      take: 20
    });
  });
  electron.ipcMain.handle("product:getByBarcode", async (_e, barcode) => {
    return getPrisma().product.findUnique({ where: { barcode } });
  });
  electron.ipcMain.handle("product:create", async (_e, data) => {
    return getPrisma().product.create({ data });
  });
  electron.ipcMain.handle("product:update", async (_e, id, data) => {
    return getPrisma().product.update({ where: { id }, data });
  });
  electron.ipcMain.handle("product:ean-lookup", async (_e, barcode) => {
    var _a, _b, _c, _d;
    const get = async (url, headers) => {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 6e3);
      try {
        const r = await fetch(url, { signal: ctrl.signal, headers });
        clearTimeout(t);
        return r;
      } catch (e) {
        clearTimeout(t);
        throw e;
      }
    };
    const cosmosToken = process.env.COSMOS_TOKEN;
    const cosmosUserAgent = process.env.COSMOS_USER_AGENT;
    if (cosmosToken && cosmosUserAgent) {
      try {
        const res = await get(
          `https://api.cosmos.bluesoft.com.br/gtins/${barcode}.json`,
          {
            "X-Cosmos-Token": cosmosToken,
            "User-Agent": cosmosUserAgent,
            "Content-Type": "application/json; charset=utf-8"
          }
        );
        if (res.status === 200) {
          const json = await res.json();
          if (json.description) {
            const name = ((_a = json.brand) == null ? void 0 : _a.name) ? `${json.description} — ${json.brand.name}` : json.description;
            return {
              name,
              suggestedPrice: json.avg_price ? json.avg_price.toFixed(2) : void 0
            };
          }
        }
      } catch {
      }
    }
    try {
      const res = await get(`https://api.upcitemdb.com/prod/trial/lookup?upc=${barcode}`);
      const json = await res.json();
      if (json.code === "OK" && ((_c = (_b = json.items) == null ? void 0 : _b[0]) == null ? void 0 : _c.title)) {
        return { name: json.items[0].title };
      }
    } catch {
    }
    try {
      const res = await get(`https://world.openfoodfacts.org/api/v0/product/${barcode}.json`);
      const json = await res.json();
      if (json.status === 1 && ((_d = json.product) == null ? void 0 : _d.product_name)) {
        return { name: json.product.product_name };
      }
    } catch {
    }
    return null;
  });
  electron.ipcMain.handle("session:current", async () => {
    return getPrisma().cashSession.findFirst({
      where: { status: "OPEN" },
      orderBy: { openedAt: "desc" }
    });
  });
  electron.ipcMain.handle("session:open", async (_e, openingBalance) => {
    const db = getPrisma();
    const existing = await db.cashSession.findFirst({ where: { status: "OPEN" } });
    if (existing)
      return existing;
    return db.cashSession.create({ data: { openingBalance, status: "OPEN" } });
  });
  electron.ipcMain.handle("session:close", async (_e, sessionId) => {
    return getPrisma().cashSession.update({
      where: { id: sessionId },
      data: { status: "CLOSED", closedAt: /* @__PURE__ */ new Date() }
    });
  });
  electron.ipcMain.handle("sale:create", async (_e, data) => {
    const db = getPrisma();
    const sale = await db.sale.create({
      data: {
        sessionId: data.sessionId,
        total: data.total,
        discount: data.discount,
        paymentMethod: data.paymentMethod,
        amountPaid: data.amountPaid,
        change: data.change,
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
    await db.cashFlow.create({
      data: {
        sessionId: data.sessionId,
        type: "IN",
        amount: data.total,
        description: `Venda #${sale.id} – ${data.paymentMethod}`
      }
    });
    return sale;
  });
  electron.ipcMain.handle("sale:listBySession", async (_e, sessionId) => {
    return getPrisma().sale.findMany({
      where: { sessionId },
      include: { items: true },
      orderBy: { createdAt: "desc" }
    });
  });
  electron.ipcMain.handle("cashflow:add", async (_e, data) => {
    return getPrisma().cashFlow.create({ data });
  });
  electron.ipcMain.handle("cashflow:list", async (_e, sessionId) => {
    return getPrisma().cashFlow.findMany({
      where: { sessionId },
      orderBy: { createdAt: "asc" }
    });
  });
  electron.ipcMain.handle("report:dailySessions", async (_e, dateStr) => {
    const db = getPrisma();
    const start = /* @__PURE__ */ new Date(dateStr + "T00:00:00.000Z");
    const end = /* @__PURE__ */ new Date(dateStr + "T23:59:59.999Z");
    return db.cashSession.findMany({
      where: { openedAt: { gte: start, lte: end } },
      include: {
        sales: { include: { items: true }, orderBy: { createdAt: "asc" } },
        cashFlows: { orderBy: { createdAt: "asc" } }
      },
      orderBy: { openedAt: "desc" }
    });
  });
  electron.ipcMain.handle("report:monthlySummary", async (_e, yearMonth) => {
    const db = getPrisma();
    const [year, month] = yearMonth.split("-").map(Number);
    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 0, 23, 59, 59);
    const flows = await db.cashFlow.findMany({
      where: {
        createdAt: { gte: start, lte: end }
      },
      orderBy: { createdAt: "asc" }
    });
    const byDay = {};
    for (const f of flows) {
      const day = f.createdAt.toISOString().slice(0, 10);
      if (!byDay[day])
        byDay[day] = { in: [], out: [] };
      if (f.type === "IN")
        byDay[day].in.push(f.amount);
      else
        byDay[day].out.push(f.amount);
    }
    return byDay;
  });
  electron.ipcMain.handle("report:sessionDetail", async (_e, sessionId) => {
    const db = getPrisma();
    return db.cashSession.findUnique({
      where: { id: sessionId },
      include: {
        sales: { include: { items: true }, orderBy: { createdAt: "asc" } },
        cashFlows: { orderBy: { createdAt: "asc" } }
      }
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
