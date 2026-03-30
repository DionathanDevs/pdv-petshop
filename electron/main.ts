import 'dotenv/config';
import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'node:path';
import { getPrisma, disconnectPrisma } from './db';

const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
    app.quit();
} else {
    let mainWindow: BrowserWindow | null = null;

    // ─── Produtos ──────────────────────────────────────────────────────────────

    ipcMain.handle('product:search', async (_e, query: string) => {
        const db = getPrisma();
        return db.product.findMany({
            where: { OR: [{ name: { contains: query } }, { barcode: { equals: query } }] },
            orderBy: { name: 'asc' },
            take: 20,
        });
    });

    ipcMain.handle('product:getByBarcode', async (_e, barcode: string) => {
        return getPrisma().product.findUnique({ where: { barcode } });
    });

    ipcMain.handle('product:create', async (_e, data: {
        barcode: string | null;
        name: string;
        unit: 'UNIT' | 'KG';
        price: string;
    }) => {
        return getPrisma().product.create({ data });
    });

    ipcMain.handle('product:update', async (_e, id: number, data: {
        name?: string;
        price?: string;
    }) => {
        return getPrisma().product.update({ where: { id }, data });
    });

    ipcMain.handle('product:ean-lookup', async (_e, barcode: string) => {
        const get = async (url: string, headers?: Record<string, string>) => {
            const ctrl = new AbortController();
            const t = setTimeout(() => ctrl.abort(), 6000);
            try {
                const r = await fetch(url, { signal: ctrl.signal, headers });
                clearTimeout(t);
                return r;
            } catch (e) { clearTimeout(t); throw e; }
        };

        // 1ª: Cosmos Bluesoft — maior base de produtos brasileiros (ração, pet food, etc.)
        // Requer COSMOS_TOKEN e COSMOS_USER_AGENT no arquivo .env
        const cosmosToken = process.env.COSMOS_TOKEN;
        const cosmosUserAgent = process.env.COSMOS_USER_AGENT;
        if (cosmosToken && cosmosUserAgent) {
            try {
                const res = await get(
                    `https://api.cosmos.bluesoft.com.br/gtins/${barcode}.json`,
                    {
                        'X-Cosmos-Token': cosmosToken,
                        'User-Agent': cosmosUserAgent,
                        'Content-Type': 'application/json; charset=utf-8',
                    }
                );
                if (res.status === 200) {
                    const json = await res.json() as {
                        description?: string;
                        brand?: { name?: string };
                        avg_price?: number;
                    };
                    if (json.description) {
                        const name = json.brand?.name
                            ? `${json.description} — ${json.brand.name}`
                            : json.description;
                        return {
                            name,
                            suggestedPrice: json.avg_price ? json.avg_price.toFixed(2) : undefined,
                        };
                    }
                }
                // 404 = produto não cadastrado → segue para fallback
            } catch { /* fallback */ }
        }

        // 2ª: UPCItemDB — base geral internacional (ração importada, acessórios)
        try {
            const res = await get(`https://api.upcitemdb.com/prod/trial/lookup?upc=${barcode}`);
            const json = await res.json() as { code: string; items?: Array<{ title?: string }> };
            if (json.code === 'OK' && json.items?.[0]?.title) {
                return { name: json.items[0].title };
            }
        } catch { /* fallback */ }

        // 3ª: Open Food Facts — alimentos em geral
        try {
            const res = await get(`https://world.openfoodfacts.org/api/v0/product/${barcode}.json`);
            const json = await res.json() as { status: number; product?: { product_name?: string } };
            if (json.status === 1 && json.product?.product_name) {
                return { name: json.product.product_name };
            }
        } catch { /* sem resultado */ }

        return null; // TC01: null → campos manuais habilitados
    });


    // ─── Sessão de Caixa ───────────────────────────────────────────────────────

    ipcMain.handle('session:current', async () => {
        return getPrisma().cashSession.findFirst({
            where: { status: 'OPEN' },
            orderBy: { openedAt: 'desc' },
        });
    });

    ipcMain.handle('session:open', async (_e, openingBalance: string) => {
        const db = getPrisma();
        const existing = await db.cashSession.findFirst({ where: { status: 'OPEN' } });
        if (existing) return existing;
        return db.cashSession.create({ data: { openingBalance, status: 'OPEN' } });
    });

    ipcMain.handle('session:close', async (_e, sessionId: number) => {
        return getPrisma().cashSession.update({
            where: { id: sessionId },
            data: { status: 'CLOSED', closedAt: new Date() },
        });
    });

    // ─── Vendas ────────────────────────────────────────────────────────────────

    ipcMain.handle('sale:create', async (_e, data: {
        sessionId: number;
        total: string;
        discount: string;
        paymentMethod: string;
        amountPaid: string;
        change: string;
        items: Array<{
            productId: number;
            name: string;
            quantity: string;
            unitPrice: string;
            discount: string;
            subtotal: string;
        }>;
    }) => {
        const db = getPrisma();
        // Registrar entrada no fluxo de caixa automaticamente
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
                        subtotal: item.subtotal,
                    })),
                },
            },
            include: { items: true },
        });

        // Registrar como entrada no fluxo de caixa para auditoria
        await db.cashFlow.create({
            data: {
                sessionId: data.sessionId,
                type: 'IN',
                amount: data.total,
                description: `Venda #${sale.id} – ${data.paymentMethod}`,
            },
        });

        return sale;
    });

    ipcMain.handle('sale:listBySession', async (_e, sessionId: number) => {
        return getPrisma().sale.findMany({
            where: { sessionId },
            include: { items: true },
            orderBy: { createdAt: 'desc' },
        });
    });

    // ─── Fluxo de Caixa ────────────────────────────────────────────────────────

    ipcMain.handle('cashflow:add', async (_e, data: {
        sessionId: number;
        type: 'IN' | 'OUT';
        amount: string;
        description: string;
    }) => {
        return getPrisma().cashFlow.create({ data });
    });

    ipcMain.handle('cashflow:list', async (_e, sessionId: number) => {
        return getPrisma().cashFlow.findMany({
            where: { sessionId },
            orderBy: { createdAt: 'asc' },
        });
    });

    // ─── Relatórios e Auditoria ────────────────────────────────────────────────

    /** Retorna todas as sessões de um dia (yyyy-mm-dd) com vendas e fluxo */
    ipcMain.handle('report:dailySessions', async (_e, dateStr: string) => {
        const db = getPrisma();
        const start = new Date(dateStr + 'T00:00:00.000Z');
        const end = new Date(dateStr + 'T23:59:59.999Z');
        return db.cashSession.findMany({
            where: { openedAt: { gte: start, lte: end } },
            include: {
                sales: { include: { items: true }, orderBy: { createdAt: 'asc' } },
                cashFlows: { orderBy: { createdAt: 'asc' } },
            },
            orderBy: { openedAt: 'desc' },
        });
    });

    /** Totais sumarizados dia-a-dia de um mês (yyyy-mm) */
    ipcMain.handle('report:monthlySummary', async (_e, yearMonth: string) => {
        const db = getPrisma();
        const [year, month] = yearMonth.split('-').map(Number);
        const start = new Date(year, month - 1, 1);
        const end = new Date(year, month, 0, 23, 59, 59);

        const flows = await db.cashFlow.findMany({
            where: {
                createdAt: { gte: start, lte: end },
            },
            orderBy: { createdAt: 'asc' },
        });

        // Agrupa por dia (yyyy-mm-dd)
        const byDay: Record<string, { in: string[]; out: string[] }> = {};
        for (const f of flows) {
            const day = f.createdAt.toISOString().slice(0, 10);
            if (!byDay[day]) byDay[day] = { in: [], out: [] };
            if (f.type === 'IN') byDay[day].in.push(f.amount);
            else byDay[day].out.push(f.amount);
        }

        return byDay; // Frontend usa MoneyLib para somar os arrays
    });

    /** Detalhe completo de uma sessão para auditoria */
    ipcMain.handle('report:sessionDetail', async (_e, sessionId: number) => {
        const db = getPrisma();
        return db.cashSession.findUnique({
            where: { id: sessionId },
            include: {
                sales: { include: { items: true }, orderBy: { createdAt: 'asc' } },
                cashFlows: { orderBy: { createdAt: 'asc' } },
            },
        });
    });

    // ─── Janela Principal ──────────────────────────────────────────────────────

    const createWindow = () => {
        mainWindow = new BrowserWindow({
            width: 1280,
            height: 800,
            minWidth: 1024,
            minHeight: 768,
            autoHideMenuBar: true,
            webPreferences: {
                nodeIntegration: false,
                contextIsolation: true,
                preload: path.join(__dirname, 'preload.js'),
            },
        });

        if (process.env.VITE_DEV_SERVER_URL) {
            mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
        } else {
            mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
        }

        mainWindow.on('closed', () => { mainWindow = null; });
    };

    app.on('second-instance', () => {
        if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.focus();
        }
    });

    app.whenReady().then(() => {
        createWindow();
        app.on('activate', () => {
            if (BrowserWindow.getAllWindows().length === 0) createWindow();
        });
    });

    app.on('window-all-closed', async () => {
        await disconnectPrisma();
        if (process.platform !== 'darwin') app.quit();
    });
}
