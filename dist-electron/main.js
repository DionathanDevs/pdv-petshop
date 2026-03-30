"use strict";
const require$$0 = require("fs");
const require$$1 = require("path");
const require$$2 = require("os");
const require$$3 = require("crypto");
const electron = require("electron");
const path$1 = require("node:path");
const client = require("@prisma/client");
var main = { exports: {} };
const version$1 = "17.3.1";
const require$$4 = {
  version: version$1
};
const fs = require$$0;
const path = require$$1;
const os = require$$2;
const crypto = require$$3;
const packageJson = require$$4;
const version = packageJson.version;
const TIPS = [
  "🔐 encrypt with Dotenvx: https://dotenvx.com",
  "🔐 prevent committing .env to code: https://dotenvx.com/precommit",
  "🔐 prevent building .env in docker: https://dotenvx.com/prebuild",
  "🤖 agentic secret storage: https://dotenvx.com/as2",
  "⚡️ secrets for agents: https://dotenvx.com/as2",
  "🛡️ auth for agents: https://vestauth.com",
  "🛠️  run anywhere with `dotenvx run -- yourcommand`",
  "⚙️  specify custom .env file path with { path: '/custom/path/.env' }",
  "⚙️  enable debug logging with { debug: true }",
  "⚙️  override existing env vars with { override: true }",
  "⚙️  suppress all logs with { quiet: true }",
  "⚙️  write to custom object with { processEnv: myObject }",
  "⚙️  load multiple .env files with { path: ['.env.local', '.env'] }"
];
function _getRandomTip() {
  return TIPS[Math.floor(Math.random() * TIPS.length)];
}
function parseBoolean(value) {
  if (typeof value === "string") {
    return !["false", "0", "no", "off", ""].includes(value.toLowerCase());
  }
  return Boolean(value);
}
function supportsAnsi() {
  return process.stdout.isTTY;
}
function dim(text) {
  return supportsAnsi() ? `\x1B[2m${text}\x1B[0m` : text;
}
const LINE = /(?:^|^)\s*(?:export\s+)?([\w.-]+)(?:\s*=\s*?|:\s+?)(\s*'(?:\\'|[^'])*'|\s*"(?:\\"|[^"])*"|\s*`(?:\\`|[^`])*`|[^#\r\n]+)?\s*(?:#.*)?(?:$|$)/mg;
function parse(src) {
  const obj = {};
  let lines = src.toString();
  lines = lines.replace(/\r\n?/mg, "\n");
  let match;
  while ((match = LINE.exec(lines)) != null) {
    const key = match[1];
    let value = match[2] || "";
    value = value.trim();
    const maybeQuote = value[0];
    value = value.replace(/^(['"`])([\s\S]*)\1$/mg, "$2");
    if (maybeQuote === '"') {
      value = value.replace(/\\n/g, "\n");
      value = value.replace(/\\r/g, "\r");
    }
    obj[key] = value;
  }
  return obj;
}
function _parseVault(options2) {
  options2 = options2 || {};
  const vaultPath = _vaultPath(options2);
  options2.path = vaultPath;
  const result = DotenvModule.configDotenv(options2);
  if (!result.parsed) {
    const err = new Error(`MISSING_DATA: Cannot parse ${vaultPath} for an unknown reason`);
    err.code = "MISSING_DATA";
    throw err;
  }
  const keys = _dotenvKey(options2).split(",");
  const length = keys.length;
  let decrypted;
  for (let i = 0; i < length; i++) {
    try {
      const key = keys[i].trim();
      const attrs = _instructions(result, key);
      decrypted = DotenvModule.decrypt(attrs.ciphertext, attrs.key);
      break;
    } catch (error) {
      if (i + 1 >= length) {
        throw error;
      }
    }
  }
  return DotenvModule.parse(decrypted);
}
function _warn(message) {
  console.error(`[dotenv@${version}][WARN] ${message}`);
}
function _debug(message) {
  console.log(`[dotenv@${version}][DEBUG] ${message}`);
}
function _log(message) {
  console.log(`[dotenv@${version}] ${message}`);
}
function _dotenvKey(options2) {
  if (options2 && options2.DOTENV_KEY && options2.DOTENV_KEY.length > 0) {
    return options2.DOTENV_KEY;
  }
  if (process.env.DOTENV_KEY && process.env.DOTENV_KEY.length > 0) {
    return process.env.DOTENV_KEY;
  }
  return "";
}
function _instructions(result, dotenvKey) {
  let uri;
  try {
    uri = new URL(dotenvKey);
  } catch (error) {
    if (error.code === "ERR_INVALID_URL") {
      const err = new Error("INVALID_DOTENV_KEY: Wrong format. Must be in valid uri format like dotenv://:key_1234@dotenvx.com/vault/.env.vault?environment=development");
      err.code = "INVALID_DOTENV_KEY";
      throw err;
    }
    throw error;
  }
  const key = uri.password;
  if (!key) {
    const err = new Error("INVALID_DOTENV_KEY: Missing key part");
    err.code = "INVALID_DOTENV_KEY";
    throw err;
  }
  const environment = uri.searchParams.get("environment");
  if (!environment) {
    const err = new Error("INVALID_DOTENV_KEY: Missing environment part");
    err.code = "INVALID_DOTENV_KEY";
    throw err;
  }
  const environmentKey = `DOTENV_VAULT_${environment.toUpperCase()}`;
  const ciphertext = result.parsed[environmentKey];
  if (!ciphertext) {
    const err = new Error(`NOT_FOUND_DOTENV_ENVIRONMENT: Cannot locate environment ${environmentKey} in your .env.vault file.`);
    err.code = "NOT_FOUND_DOTENV_ENVIRONMENT";
    throw err;
  }
  return { ciphertext, key };
}
function _vaultPath(options2) {
  let possibleVaultPath = null;
  if (options2 && options2.path && options2.path.length > 0) {
    if (Array.isArray(options2.path)) {
      for (const filepath of options2.path) {
        if (fs.existsSync(filepath)) {
          possibleVaultPath = filepath.endsWith(".vault") ? filepath : `${filepath}.vault`;
        }
      }
    } else {
      possibleVaultPath = options2.path.endsWith(".vault") ? options2.path : `${options2.path}.vault`;
    }
  } else {
    possibleVaultPath = path.resolve(process.cwd(), ".env.vault");
  }
  if (fs.existsSync(possibleVaultPath)) {
    return possibleVaultPath;
  }
  return null;
}
function _resolveHome(envPath) {
  return envPath[0] === "~" ? path.join(os.homedir(), envPath.slice(1)) : envPath;
}
function _configVault(options2) {
  const debug = parseBoolean(process.env.DOTENV_CONFIG_DEBUG || options2 && options2.debug);
  const quiet = parseBoolean(process.env.DOTENV_CONFIG_QUIET || options2 && options2.quiet);
  if (debug || !quiet) {
    _log("Loading env from encrypted .env.vault");
  }
  const parsed = DotenvModule._parseVault(options2);
  let processEnv = process.env;
  if (options2 && options2.processEnv != null) {
    processEnv = options2.processEnv;
  }
  DotenvModule.populate(processEnv, parsed, options2);
  return { parsed };
}
function configDotenv(options2) {
  const dotenvPath = path.resolve(process.cwd(), ".env");
  let encoding = "utf8";
  let processEnv = process.env;
  if (options2 && options2.processEnv != null) {
    processEnv = options2.processEnv;
  }
  let debug = parseBoolean(processEnv.DOTENV_CONFIG_DEBUG || options2 && options2.debug);
  let quiet = parseBoolean(processEnv.DOTENV_CONFIG_QUIET || options2 && options2.quiet);
  if (options2 && options2.encoding) {
    encoding = options2.encoding;
  } else {
    if (debug) {
      _debug("No encoding is specified. UTF-8 is used by default");
    }
  }
  let optionPaths = [dotenvPath];
  if (options2 && options2.path) {
    if (!Array.isArray(options2.path)) {
      optionPaths = [_resolveHome(options2.path)];
    } else {
      optionPaths = [];
      for (const filepath of options2.path) {
        optionPaths.push(_resolveHome(filepath));
      }
    }
  }
  let lastError;
  const parsedAll = {};
  for (const path2 of optionPaths) {
    try {
      const parsed = DotenvModule.parse(fs.readFileSync(path2, { encoding }));
      DotenvModule.populate(parsedAll, parsed, options2);
    } catch (e) {
      if (debug) {
        _debug(`Failed to load ${path2} ${e.message}`);
      }
      lastError = e;
    }
  }
  const populated = DotenvModule.populate(processEnv, parsedAll, options2);
  debug = parseBoolean(processEnv.DOTENV_CONFIG_DEBUG || debug);
  quiet = parseBoolean(processEnv.DOTENV_CONFIG_QUIET || quiet);
  if (debug || !quiet) {
    const keysCount = Object.keys(populated).length;
    const shortPaths = [];
    for (const filePath of optionPaths) {
      try {
        const relative = path.relative(process.cwd(), filePath);
        shortPaths.push(relative);
      } catch (e) {
        if (debug) {
          _debug(`Failed to load ${filePath} ${e.message}`);
        }
        lastError = e;
      }
    }
    _log(`injecting env (${keysCount}) from ${shortPaths.join(",")} ${dim(`-- tip: ${_getRandomTip()}`)}`);
  }
  if (lastError) {
    return { parsed: parsedAll, error: lastError };
  } else {
    return { parsed: parsedAll };
  }
}
function config(options2) {
  if (_dotenvKey(options2).length === 0) {
    return DotenvModule.configDotenv(options2);
  }
  const vaultPath = _vaultPath(options2);
  if (!vaultPath) {
    _warn(`You set DOTENV_KEY but you are missing a .env.vault file at ${vaultPath}. Did you forget to build it?`);
    return DotenvModule.configDotenv(options2);
  }
  return DotenvModule._configVault(options2);
}
function decrypt(encrypted, keyStr) {
  const key = Buffer.from(keyStr.slice(-64), "hex");
  let ciphertext = Buffer.from(encrypted, "base64");
  const nonce = ciphertext.subarray(0, 12);
  const authTag = ciphertext.subarray(-16);
  ciphertext = ciphertext.subarray(12, -16);
  try {
    const aesgcm = crypto.createDecipheriv("aes-256-gcm", key, nonce);
    aesgcm.setAuthTag(authTag);
    return `${aesgcm.update(ciphertext)}${aesgcm.final()}`;
  } catch (error) {
    const isRange = error instanceof RangeError;
    const invalidKeyLength = error.message === "Invalid key length";
    const decryptionFailed = error.message === "Unsupported state or unable to authenticate data";
    if (isRange || invalidKeyLength) {
      const err = new Error("INVALID_DOTENV_KEY: It must be 64 characters long (or more)");
      err.code = "INVALID_DOTENV_KEY";
      throw err;
    } else if (decryptionFailed) {
      const err = new Error("DECRYPTION_FAILED: Please check your DOTENV_KEY");
      err.code = "DECRYPTION_FAILED";
      throw err;
    } else {
      throw error;
    }
  }
}
function populate(processEnv, parsed, options2 = {}) {
  const debug = Boolean(options2 && options2.debug);
  const override = Boolean(options2 && options2.override);
  const populated = {};
  if (typeof parsed !== "object") {
    const err = new Error("OBJECT_REQUIRED: Please check the processEnv argument being passed to populate");
    err.code = "OBJECT_REQUIRED";
    throw err;
  }
  for (const key of Object.keys(parsed)) {
    if (Object.prototype.hasOwnProperty.call(processEnv, key)) {
      if (override === true) {
        processEnv[key] = parsed[key];
        populated[key] = parsed[key];
      }
      if (debug) {
        if (override === true) {
          _debug(`"${key}" is already defined and WAS overwritten`);
        } else {
          _debug(`"${key}" is already defined and was NOT overwritten`);
        }
      }
    } else {
      processEnv[key] = parsed[key];
      populated[key] = parsed[key];
    }
  }
  return populated;
}
const DotenvModule = {
  configDotenv,
  _configVault,
  _parseVault,
  config,
  decrypt,
  parse,
  populate
};
main.exports.configDotenv = DotenvModule.configDotenv;
main.exports._configVault = DotenvModule._configVault;
main.exports._parseVault = DotenvModule._parseVault;
main.exports.config = DotenvModule.config;
main.exports.decrypt = DotenvModule.decrypt;
main.exports.parse = DotenvModule.parse;
main.exports.populate = DotenvModule.populate;
main.exports = DotenvModule;
var mainExports = main.exports;
const options = {};
if (process.env.DOTENV_CONFIG_ENCODING != null) {
  options.encoding = process.env.DOTENV_CONFIG_ENCODING;
}
if (process.env.DOTENV_CONFIG_PATH != null) {
  options.path = process.env.DOTENV_CONFIG_PATH;
}
if (process.env.DOTENV_CONFIG_QUIET != null) {
  options.quiet = process.env.DOTENV_CONFIG_QUIET;
}
if (process.env.DOTENV_CONFIG_DEBUG != null) {
  options.debug = process.env.DOTENV_CONFIG_DEBUG;
}
if (process.env.DOTENV_CONFIG_OVERRIDE != null) {
  options.override = process.env.DOTENV_CONFIG_OVERRIDE;
}
if (process.env.DOTENV_CONFIG_DOTENV_KEY != null) {
  options.DOTENV_KEY = process.env.DOTENV_CONFIG_DOTENV_KEY;
}
var envOptions = options;
const re = /^dotenv_config_(encoding|path|quiet|debug|override|DOTENV_KEY)=(.+)$/;
var cliOptions = function optionMatcher(args) {
  const options2 = args.reduce(function(acc, cur) {
    const matches = cur.match(re);
    if (matches) {
      acc[matches[1]] = matches[2];
    }
    return acc;
  }, {});
  if (!("quiet" in options2)) {
    options2.quiet = "true";
  }
  return options2;
};
(function() {
  mainExports.config(
    Object.assign(
      {},
      envOptions,
      cliOptions(process.argv)
    )
  );
})();
let prisma;
function getDbPath() {
  if (process.env.NODE_ENV === "development") {
    return path$1.join(process.cwd(), "prisma", "caixa.db");
  }
  return path$1.join(electron.app.getPath("userData"), "caixa.db");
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
        preload: path$1.join(__dirname, "preload.js")
      }
    });
    if (process.env.VITE_DEV_SERVER_URL) {
      mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
    } else {
      mainWindow.loadFile(path$1.join(__dirname, "../dist/index.html"));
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
