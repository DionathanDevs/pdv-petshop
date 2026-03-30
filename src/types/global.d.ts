// Tipos globais para window.api — sincronizados com electron/preload.ts

export interface ProductData {
    id: number;
    barcode: string | null;
    name: string;
    unit: 'UNIT' | 'KG';
    price: string;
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
    amountPaid: string;
    change: string;
    items: SaleItemInput[];
}

export interface SaleData {
    id: number;
    sessionId: number;
    total: string;
    discount: string;
    paymentMethod: string;
    amountPaid: string;
    change: string;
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

export interface SessionDetailData extends CashSessionData {
    sales: SaleData[];
    cashFlows: CashFlowData[];
}

// Resultado do report:monthlySummary — mapa dia -> arrays de strings
export type MonthlySummaryData = Record<string, { in: string[]; out: string[] }>;

declare global {
    interface Window {
        api: {
            product: {
                search: (query: string) => Promise<ProductData[]>;
                getByBarcode: (barcode: string) => Promise<ProductData | null>;
                create: (data: { barcode: string | null; name: string; unit: 'UNIT' | 'KG'; price: string }) => Promise<ProductData>;
                update: (id: number, data: { name?: string; price?: string }) => Promise<ProductData>;
                eanLookup: (barcode: string) => Promise<{ name: string; suggestedPrice?: string } | null>;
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
            report: {
                dailySessions: (dateStr: string) => Promise<SessionDetailData[]>;
                monthlySummary: (yearMonth: string) => Promise<MonthlySummaryData>;
                sessionDetail: (sessionId: number) => Promise<SessionDetailData | null>;
            };
        };
    }
}
