import { contextBridge, ipcRenderer } from 'electron';

// IPC Bridge — única ponte de comunicação entre o React (renderer) e o Electron (main)
// contextIsolation: true garante que o código React não acesse Node.js diretamente
// Todos os canais registrados aqui devem ter um ipcMain.handle correspondente em main.ts

contextBridge.exposeInMainWorld('api', {

    // ── Produtos ────────────────────────────────────────────────────────────
    product: {
        search: (query: string) =>
            ipcRenderer.invoke('product:search', query),
        getByBarcode: (barcode: string) =>
            ipcRenderer.invoke('product:getByBarcode', barcode),
        create: (data: {
            barcode: string | null;
            name: string;
            unit: 'UNIT' | 'KG';
            price: string;
            stock: string;
        }) => ipcRenderer.invoke('product:create', data),
        update: (id: number, data: { name?: string; price?: string; stock?: string }) =>
            ipcRenderer.invoke('product:update', id, data),
        eanLookup: (barcode: string) =>
            ipcRenderer.invoke('product:ean-lookup', barcode),
    },

    // ── Sessão de Caixa ─────────────────────────────────────────────────────
    session: {
        current: () =>
            ipcRenderer.invoke('session:current'),
        open: (openingBalance: string) =>
            ipcRenderer.invoke('session:open', openingBalance),
        close: (sessionId: number) =>
            ipcRenderer.invoke('session:close', sessionId),
    },

    // ── Vendas ───────────────────────────────────────────────────────────────
    sale: {
        create: (data: {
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
        }) => ipcRenderer.invoke('sale:create', data),
        listBySession: (sessionId: number) =>
            ipcRenderer.invoke('sale:listBySession', sessionId),
    },

    // ── Fluxo de Caixa ───────────────────────────────────────────────────────
    cashflow: {
        add: (data: {
            sessionId: number;
            type: 'IN' | 'OUT';
            amount: string;
            description: string;
        }) => ipcRenderer.invoke('cashflow:add', data),
        list: (sessionId: number) =>
            ipcRenderer.invoke('cashflow:list', sessionId),
    },

});
