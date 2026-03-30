// Tipos globais para a API exposta pelo preload.ts via contextBridge
// Permite que o TypeScript conheça window.api no processo renderer (React)

export interface ProductData {
    id: number;
    barcode: string | null;
    name: string;
    unit: 'UNIT' | 'KG';
    price: string;
    stock: string;
    createdAt: string;
    updatedAt: string;
}

export interface CashSessionData {
    id: number;
    openingBalance: string;
    openedAt: string;
    closedAt: string | null;
    status: 'OPEN' | 'CLOSED';
}

export interface SaleItemInput {
    productId: number;
    name: string;
    quantity: string;
    unitPrice: string;
    discount: string;
    subtotal: string;
}

export interface SaleInput {
    sessionId: number;
    total: string;
    discount: string;
    paymentMethod: 'CASH' | 'PIX' | 'CARD' | 'MIXED';
    items: SaleItemInput[];
}

export interface SaleData {
    id: number;
    sessionId: number;
    total: string;
    discount: string;
    paymentMethod: string;
    createdAt: string;
    items: SaleItemInput[];
}

export interface CashFlowData {
    id: number;
    sessionId: number;
    type: 'IN' | 'OUT';
    amount: string;
    description: string;
    createdAt: string;
}

declare global {
    interface Window {
        api: {
            product: {
                search: (query: string) => Promise<ProductData[]>;
                getByBarcode: (barcode: string) => Promise<ProductData | null>;
                create: (data: Omit<ProductData, 'id' | 'createdAt' | 'updatedAt'>) => Promise<ProductData>;
                update: (id: number, data: Partial<Pick<ProductData, 'name' | 'price' | 'stock'>>) => Promise<ProductData>;
                eanLookup: (barcode: string) => Promise<{ name: string } | null>;
            };
            session: {
                current: () => Promise<CashSessionData | null>;
                open: (openingBalance: string) => Promise<CashSessionData>;
                close: (sessionId: number) => Promise<CashSessionData>;
            };
            sale: {
                create: (data: SaleInput) => Promise<SaleData>;
                listBySession: (sessionId: number) => Promise<SaleData[]>;
            };
            cashflow: {
                add: (data: Omit<CashFlowData, 'id' | 'createdAt'>) => Promise<CashFlowData>;
                list: (sessionId: number) => Promise<CashFlowData[]>;
            };
        };
    }
}
