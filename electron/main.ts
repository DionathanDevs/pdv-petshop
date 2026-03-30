import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'node:path';
import { getPrisma, disconnectPrisma } from './db';

// ─── Single Instance Lock (RNF02) ─────────────────────────────────────────
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
    app.quit();
} else {
    let mainWindow: BrowserWindow | null = null;

    // ─── IPC Handlers: Produtos ─────────────────────────────────────────────

    ipcMain.handle('product:search', async (_e, query: string) => {
        const db = getPrisma();
        return db.product.findMany({
            where: {
                OR: [
                    { name: { contains: query } },
                    { barcode: { equals: query } },
                ],
            },
            orderBy: { name: 'asc' },
            take: 20,
        });
    });

    ipcMain.handle('product:getByBarcode', async (_e, barcode: string) => {
        const db = getPrisma();
        return db.product.findUnique({ where: { barcode } });
    });

    ipcMain.handle('product:create', async (_e, data: {
        barcode: string | null;
        name: string;
        unit: 'UNIT' | 'KG';
        price: string;
        stock: string;
    }) => {
        const db = getPrisma();
        return db.product.create({ data });
    });

    ipcMain.handle('product:update', async (_e, id: number, data: {
        name?: string;
        price?: string;
        stock?: string;
    }) => {
        const db = getPrisma();
        return db.product.update({ where: { id }, data });
    });

    ipcMain.handle('product:ean-lookup', async (_e, barcode: string) => {
        // UC01 / RF02 — Consulta API pública Open Food Facts
        // TC01: Em caso de falha ou offline, retorna null → Frontend habilita campos manuais
        try {
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 5000); // 5s timeout
            const res = await fetch(
                `https://world.openfoodfacts.org/api/v0/product/${barcode}.json`,
                { signal: controller.signal }
            );
            clearTimeout(timeout);
            const json = await res.json() as { status: number; product?: { product_name?: string } };
            if (json.status === 1 && json.product?.product_name) {
                return { name: json.product.product_name };
            }
            return null;
        } catch {
            return null; // TC01: retorna null imediatamente em caso de falha
        }
    });

    // ─── IPC Handlers: Sessão de Caixa ──────────────────────────────────────

    ipcMain.handle('session:current', async () => {
        const db = getPrisma();
        return db.cashSession.findFirst({ where: { status: 'OPEN' }, orderBy: { openedAt: 'desc' } });
    });

    ipcMain.handle('session:open', async (_e, openingBalance: string) => {
        const db = getPrisma();
        // Garantir que só existe uma sessão aberta por vez
        const existing = await db.cashSession.findFirst({ where: { status: 'OPEN' } });
        if (existing) return existing;
        return db.cashSession.create({ data: { openingBalance, status: 'OPEN' } });
    });

    ipcMain.handle('session:close', async (_e, sessionId: number) => {
        const db = getPrisma();
        return db.cashSession.update({
            where: { id: sessionId },
            data: { status: 'CLOSED', closedAt: new Date() },
        });
    });

    // ─── IPC Handlers: Vendas ────────────────────────────────────────────────

    ipcMain.handle('sale:create', async (_e, data: {
        sessionId: number;
        total: string;
        discount: string;
        paymentMethod: string;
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
                        subtotal: item.subtotal,
                    })),
                },
            },
            include: { items: true },
        });
    });

    ipcMain.handle('sale:listBySession', async (_e, sessionId: number) => {
        const db = getPrisma();
        return db.sale.findMany({
            where: { sessionId },
            include: { items: true },
            orderBy: { createdAt: 'desc' },
        });
    });

    // ─── IPC Handlers: Fluxo de Caixa ───────────────────────────────────────

    ipcMain.handle('cashflow:add', async (_e, data: {
        sessionId: number;
        type: 'IN' | 'OUT';
        amount: string;
        description: string;
    }) => {
        const db = getPrisma();
        return db.cashFlow.create({ data });
    });

    ipcMain.handle('cashflow:list', async (_e, sessionId: number) => {
        const db = getPrisma();
        return db.cashFlow.findMany({
            where: { sessionId },
            orderBy: { createdAt: 'asc' },
        });
    });

    // ─── Janela Principal ───────────────────────────────────────────────────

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

        mainWindow.on('closed', () => {
            mainWindow = null;
        });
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
        await disconnectPrisma(); // Fechar conexão com o banco graciosamente
        if (process.platform !== 'darwin') app.quit();
    });
}
