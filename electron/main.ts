import 'dotenv/config';
import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'node:path';
import { getPrisma, disconnectPrisma } from './db';
import { verifyToken, verifyPassword, generateToken, seedUsers } from './auth';

// Disable hardware acceleration to resolve GPU-related fullscreen crashes on Linux
app.disableHardwareAcceleration();

const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
    app.quit();
} else {
    let mainWindow: BrowserWindow | null = null;

    // ─── Authentication & RBAC Helper ──────────────────────────────────────────
    function handleSecured(
        channel: string,
        requiredRole: 'OPERADOR' | 'GESTOR' | 'ANY',
        handler: (event: Electron.IpcMainInvokeEvent, user: { id: number; username: string; role: 'OPERADOR' | 'GESTOR' }, ...args: any[]) => Promise<any>
    ) {
        ipcMain.handle(channel, async (event, token: string, ...args: any[]) => {
            const user = verifyToken(token);
            if (!user) {
                return { error: 'UNAUTHORIZED' };
            }
            if (requiredRole !== 'ANY' && user.role !== 'GESTOR' && user.role !== requiredRole) {
                return { error: 'FORBIDDEN' };
            }
            try {
                return await handler(event, user, ...args);
            } catch (err: any) {
                console.error(`Error in ${channel}:`, err);
                return { error: err.message || 'INTERNAL_ERROR' };
            }
        });
    }

    ipcMain.handle('auth:login', async (_e, username, password) => {
        const db = getPrisma();
        const user = await db.user.findUnique({ where: { username } });
        if (!user || !verifyPassword(password, user.password)) {
            return { error: 'INVALID_CREDENTIALS' };
        }
        const token = generateToken({ id: user.id, username: user.username, role: user.role });
        return { token, user: { username: user.username, role: user.role } };
    });

    ipcMain.handle('auth:validate', async (_e, token: string) => {
        const user = verifyToken(token);
        if (!user) return null;
        return { username: user.username, role: user.role };
    });

    ipcMain.handle('auth:verify-gestor', async (_e, token: string, data: { username: string; password: string }) => {
        const user = verifyToken(token);
        if (!user) return false;
        const db = getPrisma();
        const gestor = await db.user.findUnique({ where: { username: data.username } });
        if (!gestor || gestor.role !== 'GESTOR' || !verifyPassword(data.password, gestor.password)) {
            return false;
        }
        return true;
    });

    // ─── Produtos ──────────────────────────────────────────────────────────────

    handleSecured('product:search', 'ANY', async (_e, _user, query: string) => {
        const db = getPrisma();
        return db.product.findMany({
            where: { OR: [{ name: { contains: query } }, { barcode: { equals: query } }] },
            orderBy: { name: 'asc' },
            take: 20,
        });
    });

    handleSecured('product:getByBarcode', 'ANY', async (_e, _user, barcode: string) => {
        return getPrisma().product.findUnique({ where: { barcode } });
    });

    handleSecured('product:create', 'GESTOR', async (_e, _user, data: {
        barcode: string | null;
        name: string;
        unit: 'UNIT' | 'KG';
        price: string;
    }) => {
        return getPrisma().product.create({ data });
    });

    handleSecured('product:update', 'GESTOR', async (_e, _user, id: number, data: {
        name?: string;
        price?: string;
    }) => {
        return getPrisma().product.update({ where: { id }, data });
    });

    handleSecured('product:ean-lookup', 'ANY', async (_e, _user, barcode: string) => {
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

    handleSecured('session:current', 'ANY', async (_e, user) => {
        const db = getPrisma();
        if (user.role === 'OPERADOR') {
            return db.cashSession.findFirst({
                where: { status: 'OPEN', operatorUsername: user.username },
                orderBy: { openedAt: 'desc' },
            });
        }
        return db.cashSession.findFirst({
            where: { status: 'OPEN' },
            orderBy: { openedAt: 'desc' },
        });
    });

    handleSecured('session:open', 'ANY', async (_e, user, openingBalance: string) => {
        const db = getPrisma();
        const existing = await db.cashSession.findFirst({
            where: {
                status: 'OPEN',
                ...(user.role === 'OPERADOR' ? { operatorUsername: user.username } : {})
            }
        });
        if (existing) return existing;
        return db.cashSession.create({
            data: {
                openingBalance,
                status: 'OPEN',
                operatorUsername: user.username
            }
        });
    });

    handleSecured('session:close', 'ANY', async (_e, user, sessionId: number) => {
        const db = getPrisma();
        const session = await db.cashSession.findUnique({ where: { id: sessionId } });
        if (!session) return { error: 'SESSION_NOT_FOUND' };
        if (user.role === 'OPERADOR' && session.operatorUsername !== user.username) {
            return { error: 'FORBIDDEN' };
        }
        return db.cashSession.update({
            where: { id: sessionId },
            data: { status: 'CLOSED', closedAt: new Date() },
        });
    });

    // ─── Vendas ────────────────────────────────────────────────────────────────

    handleSecured('sale:create', 'ANY', async (_e, user, data: {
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
        const session = await db.cashSession.findUnique({ where: { id: data.sessionId } });
        if (!session) return { error: 'SESSION_NOT_FOUND' };
        if (user.role === 'OPERADOR' && session.operatorUsername !== user.username) {
            return { error: 'FORBIDDEN' };
        }

        const { Decimal } = await import('decimal.js');

        // ── Transação atômica: Venda + Baixa de Estoque ────────────────────────
        const sale = await db.$transaction(async (tx) => {
            const created = await tx.sale.create({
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

            // Baixa em tempo real — Milissegundo em que a venda é confirmada
            for (const item of data.items) {
                const product = await tx.product.findUnique({ where: { id: item.productId } });
                if (!product) continue;
                const newQty = new Decimal(product.stockQty || '0').minus(new Decimal(item.quantity));
                await tx.product.update({
                    where: { id: item.productId },
                    data: { stockQty: newQty.toFixed(3) },
                });
            }

            // Fluxo de caixa automático
            await tx.cashFlow.create({
                data: {
                    sessionId: data.sessionId,
                    type: 'IN',
                    amount: data.total,
                    description: `Venda #${created.id} – ${data.paymentMethod}`,
                },
            });

            return created;
        });

        return sale;
    });

    handleSecured('sale:listBySession', 'ANY', async (_e, user, sessionId: number) => {
        const db = getPrisma();
        const session = await db.cashSession.findUnique({ where: { id: sessionId } });
        if (!session) return [];
        if (user.role === 'OPERADOR' && session.operatorUsername !== user.username) {
            return [];
        }
        return db.sale.findMany({
            where: { sessionId },
            include: { items: true },
            orderBy: { createdAt: 'desc' },
        });
    });

    // ─── Fluxo de Caixa ────────────────────────────────────────────────────────

    handleSecured('cashflow:add', 'ANY', async (_e, user, data: {
        sessionId: number;
        type: 'IN' | 'OUT';
        amount: string;
        description: string;
    }) => {
        const db = getPrisma();
        const session = await db.cashSession.findUnique({ where: { id: data.sessionId } });
        if (!session) return { error: 'SESSION_NOT_FOUND' };
        if (user.role === 'OPERADOR' && session.operatorUsername !== user.username) {
            return { error: 'FORBIDDEN' };
        }
        return db.cashFlow.create({ data });
    });

    handleSecured('cashflow:list', 'ANY', async (_e, user, sessionId: number) => {
        const db = getPrisma();
        const session = await db.cashSession.findUnique({ where: { id: sessionId } });
        if (!session) return [];
        if (user.role === 'OPERADOR' && session.operatorUsername !== user.username) {
            return [];
        }
        return db.cashFlow.findMany({
            where: { sessionId },
            orderBy: { createdAt: 'asc' },
        });
    });

    // ─── Estoque ───────────────────────────────────────────────────────────────

    handleSecured('stock:list', 'ANY', async () => {
        return getPrisma().product.findMany({
            orderBy: { name: 'asc' },
            select: {
                id: true, name: true, barcode: true, unit: true, price: true,
                stockQty: true, minStock: true, leadTimeDays: true, minOrderQty: true,
            },
        });
    });

    handleSecured('stock:update-settings', 'GESTOR', async (_e, _user, data: {
        productId: number;
        minStock: string;
        leadTimeDays: number;
        minOrderQty: string;
    }) => {
        return getPrisma().product.update({
            where: { id: data.productId },
            data: {
                minStock: data.minStock,
                leadTimeDays: data.leadTimeDays,
                minOrderQty: data.minOrderQty,
            },
        });
    });

    handleSecured('stock:adjust', 'ANY', async (_e, user, data: {
        productId: number;
        newQty: string;
        reason: string;
        operator?: string;
    }) => {
        const db = getPrisma();
        const { Decimal } = await import('decimal.js');

        if (!data.reason?.trim()) {
            return { error: 'REASON_REQUIRED' };
        }

        const product = await db.product.findUnique({ where: { id: data.productId } });
        if (!product) return { error: 'PRODUCT_NOT_FOUND' };

        const qtyBefore = product.stockQty;
        const qtyAfter = new Decimal(data.newQty || '0').toFixed(3);
        const delta = new Decimal(qtyAfter).minus(new Decimal(qtyBefore)).toFixed(3);

        const [updatedProduct, adjustment] = await db.$transaction([
            db.product.update({
                where: { id: data.productId },
                data: { stockQty: qtyAfter },
            }),
            db.stockAdjustment.create({
                data: {
                    productId: data.productId,
                    qtyBefore,
                    qtyAfter,
                    delta,
                    reason: data.reason.trim(),
                    operator: user.username, // Usa o usuário autenticado!
                },
            }),
        ]);

        return { product: updatedProduct, adjustment };
    });

    handleSecured('stock:history', 'ANY', async (_e, _user, productId: number) => {
        return getPrisma().stockAdjustment.findMany({
            where: { productId },
            orderBy: { createdAt: 'desc' },
            take: 50,
        });
    });

    handleSecured('stock:suggestions', 'GESTOR', async () => {
        const db = getPrisma();
        const { Decimal } = await import('decimal.js');

        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const products = await db.product.findMany();

        const recentItems = await db.saleItem.findMany({
            where: { sale: { createdAt: { gte: thirtyDaysAgo } } },
            select: { productId: true, quantity: true },
        });

        const suggestions = products.map((p) => {
            const soldItems = recentItems.filter((i) => i.productId === p.id);
            const totalSold = soldItems.reduce(
                (acc, i) => acc.plus(new Decimal(i.quantity || '0')),
                new Decimal(0)
            );
            const giroDaily = totalSold.dividedBy(30);
            const leadTime = p.leadTimeDays || 7;
            const minOrderQty = new Decimal(p.minOrderQty || '1');

            const rawNeed = giroDaily.times(leadTime);
            const lotesNeeded = rawNeed.dividedBy(minOrderQty).ceil();
            const suggestedQty = lotesNeeded.times(minOrderQty);

            const currentStock = new Decimal(p.stockQty || '0');
            const minStock = new Decimal(p.minStock || '0');
            const needsReorder = currentStock.lte(minStock) && giroDaily.gt(0);

            return {
                productId: p.id,
                productName: p.name,
                unit: p.unit,
                stockQty: p.stockQty,
                minStock: p.minStock,
                giroDaily: giroDaily.toFixed(3),
                leadTimeDays: leadTime,
                minOrderQty: p.minOrderQty,
                suggestedQty: suggestedQty.toFixed(3),
                needsReorder,
            };
        });

        return suggestions.filter((s) => s.needsReorder);
    });

    // ─── Relatórios e Auditoria ────────────────────────────────────────────────

    handleSecured('report:dailySessions', 'GESTOR', async (_e, _user, dateStr: string) => {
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

    handleSecured('report:monthlySummary', 'GESTOR', async (_e, _user, yearMonth: string) => {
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

        const byDay: Record<string, { in: string[]; out: string[] }> = {};
        for (const f of flows) {
            const day = f.createdAt.toISOString().slice(0, 10);
            if (!byDay[day]) byDay[day] = { in: [], out: [] };
            if (f.type === 'IN') byDay[day].in.push(f.amount);
            else byDay[day].out.push(f.amount);
        }

        return byDay;
    });

    handleSecured('report:sessionDetail', 'GESTOR', async (_e, _user, sessionId: number) => {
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

    app.whenReady().then(async () => {
        await seedUsers(); // Garante usuários iniciais no Postgres!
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
