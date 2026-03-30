import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('api', {

    product: {
        search: (query: string) => ipcRenderer.invoke('product:search', query),
        getByBarcode: (barcode: string) => ipcRenderer.invoke('product:getByBarcode', barcode),
        create: (data: { barcode: string | null; name: string; unit: 'UNIT' | 'KG'; price: string }) =>
            ipcRenderer.invoke('product:create', data),
        update: (id: number, data: { name?: string; price?: string }) =>
            ipcRenderer.invoke('product:update', id, data),
        eanLookup: (barcode: string) => ipcRenderer.invoke('product:ean-lookup', barcode),
    },

    session: {
        current: () => ipcRenderer.invoke('session:current'),
        open: (openingBalance: string) => ipcRenderer.invoke('session:open', openingBalance),
        close: (sessionId: number) => ipcRenderer.invoke('session:close', sessionId),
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
        }) => ipcRenderer.invoke('sale:create', data),
        listBySession: (sessionId: number) => ipcRenderer.invoke('sale:listBySession', sessionId),
    },

    cashflow: {
        add: (data: { sessionId: number; type: 'IN' | 'OUT'; amount: string; description: string }) =>
            ipcRenderer.invoke('cashflow:add', data),
        list: (sessionId: number) => ipcRenderer.invoke('cashflow:list', sessionId),
    },

    report: {
        dailySessions: (dateStr: string) => ipcRenderer.invoke('report:dailySessions', dateStr),
        monthlySummary: (yearMonth: string) => ipcRenderer.invoke('report:monthlySummary', yearMonth),
        sessionDetail: (sessionId: number) => ipcRenderer.invoke('report:sessionDetail', sessionId),
    },

});
