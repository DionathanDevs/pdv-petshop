import { contextBridge, ipcRenderer } from 'electron';

let activeToken = '';

contextBridge.exposeInMainWorld('api', {

    auth: {
        login: (username: string, password: string) => ipcRenderer.invoke('auth:login', username, password),
        validate: () => ipcRenderer.invoke('auth:validate', activeToken),
        verifyGestor: (data: { username: string; password: string }) => ipcRenderer.invoke('auth:verify-gestor', activeToken, data),
        setToken: (token: string) => { activeToken = token; },
        getToken: () => activeToken,
    },

    product: {
        search: (query: string) => ipcRenderer.invoke('product:search', activeToken, query),
        getByBarcode: (barcode: string) => ipcRenderer.invoke('product:getByBarcode', activeToken, barcode),
        create: (data: { barcode: string | null; name: string; unit: 'UNIT' | 'KG'; price: string }) =>
            ipcRenderer.invoke('product:create', activeToken, data),
        update: (id: number, data: { name?: string; price?: string }) =>
            ipcRenderer.invoke('product:update', activeToken, id, data),
        eanLookup: (barcode: string) => ipcRenderer.invoke('product:ean-lookup', activeToken, barcode),
    },

    session: {
        current: () => ipcRenderer.invoke('session:current', activeToken),
        open: (openingBalance: string) => ipcRenderer.invoke('session:open', activeToken, openingBalance),
        close: (sessionId: number) => ipcRenderer.invoke('session:close', activeToken, sessionId),
    },

    sale: {
        create: (data: {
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
        }) => ipcRenderer.invoke('sale:create', activeToken, data),
        listBySession: (sessionId: number) => ipcRenderer.invoke('sale:listBySession', activeToken, sessionId),
    },

    cashflow: {
        add: (data: { sessionId: number; type: 'IN' | 'OUT'; amount: string; description: string }) =>
            ipcRenderer.invoke('cashflow:add', activeToken, data),
        list: (sessionId: number) => ipcRenderer.invoke('cashflow:list', activeToken, sessionId),
    },

    report: {
        dailySessions: (dateStr: string) => ipcRenderer.invoke('report:dailySessions', activeToken, dateStr),
        monthlySummary: (yearMonth: string) => ipcRenderer.invoke('report:monthlySummary', activeToken, yearMonth),
        sessionDetail: (sessionId: number) => ipcRenderer.invoke('report:sessionDetail', activeToken, sessionId),
    },

    stock: {
        list: () => ipcRenderer.invoke('stock:list', activeToken),
        adjust: (data: { productId: number; newQty: string; reason: string; operator?: string }) =>
            ipcRenderer.invoke('stock:adjust', activeToken, data),
        history: (productId: number) => ipcRenderer.invoke('stock:history', activeToken, productId),
        suggestions: () => ipcRenderer.invoke('stock:suggestions', activeToken),
        updateSettings: (data: { productId: number; minStock: string; leadTimeDays: number; minOrderQty: string }) =>
            ipcRenderer.invoke('stock:update-settings', activeToken, data),
    },

});
