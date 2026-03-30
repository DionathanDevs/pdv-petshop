import { useState, useEffect, useReducer, useCallback } from 'react';
import type { CashSessionData, ProductData } from './types/global';
import { calcSubtotal, sumAll, format } from './lib/moneyLib';
import type { NumPadMode } from './components/NumPad';

import ProductSearch from './components/ProductSearch';
import Cart from './components/Cart';
import NumPad from './components/NumPad';
import CashFlowPanel from './components/CashFlowPanel';
import OpenSessionModal from './components/OpenSessionModal';
import CloseRegisterModal from './components/CloseRegisterModal';
import ProductRegistrationModal from './components/ProductRegistrationModal';

// ─── Tipos do Carrinho ───────────────────────────────────────────────────────

export interface CartItem {
    productId: number;
    name: string;
    unit: 'UNIT' | 'KG';
    quantity: string;
    unitPrice: string;
    discountPct: string;
    subtotal: string;
}

type CartAction =
    | { type: 'ADD_ITEM'; product: ProductData }
    | { type: 'UPDATE_QTY'; productId: number; quantity: string }
    | { type: 'UPDATE_PRICE'; productId: number; unitPrice: string }
    | { type: 'UPDATE_DISCOUNT'; productId: number; discountPct: string }
    | { type: 'REMOVE_ITEM'; productId: number }
    | { type: 'CLEAR' };

function recalc(item: CartItem): CartItem {
    return { ...item, subtotal: calcSubtotal(item.unitPrice, item.quantity, item.discountPct) };
}

function cartReducer(state: CartItem[], action: CartAction): CartItem[] {
    switch (action.type) {
        case 'ADD_ITEM': {
            const existing = state.find((i) => i.productId === action.product.id);
            if (existing) {
                if (existing.unit === 'KG') return state; // KG: usuário digita qty no numpad
                const updated = { ...existing, quantity: String(Number(existing.quantity) + 1) };
                return state.map((i) => (i.productId === updated.productId ? recalc(updated) : i));
            }
            const newItem: CartItem = {
                productId: action.product.id,
                name: action.product.name,
                unit: action.product.unit as 'UNIT' | 'KG',
                quantity: action.product.unit === 'KG' ? '0.000' : '1',
                unitPrice: action.product.price,
                discountPct: '0',
                subtotal: '0.00',
            };
            return [...state, recalc(newItem)];
        }
        case 'UPDATE_QTY':
            return state.map((i) => i.productId === action.productId ? recalc({ ...i, quantity: action.quantity }) : i);
        case 'UPDATE_PRICE':
            return state.map((i) => i.productId === action.productId ? recalc({ ...i, unitPrice: action.unitPrice }) : i);
        case 'UPDATE_DISCOUNT':
            return state.map((i) => i.productId === action.productId ? recalc({ ...i, discountPct: action.discountPct }) : i);
        case 'REMOVE_ITEM':
            return state.filter((i) => i.productId !== action.productId);
        case 'CLEAR':
            return [];
        default:
            return state;
    }
}

// ─── App ─────────────────────────────────────────────────────────────────────

export default function App() {
    const [session, setSession] = useState<CashSessionData | null>(null);
    const [loadingSession, setLoadingSession] = useState(true);
    const [cart, dispatch] = useReducer(cartReducer, []);

    // Estado do numpad integrado
    const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
    const [numpadValue, setNumpadValue] = useState('');
    const [numpadMode, setNumpadMode] = useState<NumPadMode>('qty');
    const [numpadNewEntry, setNumpadNewEntry] = useState(true);

    // Modais
    const [showOpenSession, setShowOpenSession] = useState(false);
    const [showCloseRegister, setShowCloseRegister] = useState(false);
    const [showCashFlow, setShowCashFlow] = useState(false);
    const [pendingProduct, setPendingProduct] = useState<{ barcode: string | null } | null>(null);

    // Carregar sessão ativa (sem forçar modal)
    useEffect(() => {
        window.api.session.current().then((s) => {
            setSession(s);
            setLoadingSession(false);
        });
    }, []);

    // Item selecionado no carrinho
    const selectedItem = cart.find((i) => i.productId === selectedItemId) ?? null;

    // ─── NumPad handlers ──────────────────────────────────────────────────────

    const handleDigit = useCallback((d: string) => {
        setNumpadValue((prev) => {
            if (numpadNewEntry) { setNumpadNewEntry(false); return d; }
            return prev === '0' ? d : prev + d;
        });
    }, [numpadNewEntry]);

    const handleDot = useCallback(() => {
        setNumpadValue((prev) => {
            if (numpadNewEntry) { setNumpadNewEntry(false); return '0.'; }
            return prev.includes('.') ? prev : prev + '.';
        });
    }, [numpadNewEntry]);

    const handleBackspace = useCallback(() => {
        setNumpadValue((prev) => prev.length <= 1 ? '' : prev.slice(0, -1));
    }, []);

    const handleClear = useCallback(() => {
        setNumpadValue('');
        setNumpadNewEntry(true);
    }, []);

    const handleConfirm = useCallback(() => {
        const val = numpadValue || '0';
        if (selectedItemId === null) return;

        if (numpadMode === 'qty') dispatch({ type: 'UPDATE_QTY', productId: selectedItemId, quantity: val });
        if (numpadMode === 'price') dispatch({ type: 'UPDATE_PRICE', productId: selectedItemId, unitPrice: val });
        if (numpadMode === 'disc') dispatch({ type: 'UPDATE_DISCOUNT', productId: selectedItemId, discountPct: val });

        setNumpadValue('');
        setNumpadNewEntry(true);
    }, [numpadValue, numpadMode, selectedItemId]);

    // ─── Adicionar produto ao carrinho ────────────────────────────────────────

    const handleProductFound = useCallback((product: ProductData) => {
        dispatch({ type: 'ADD_ITEM', product });
        setSelectedItemId(product.id);
        // Para itens KG, o numpad vai para modo qty automaticamente
        setNumpadMode(product.unit === 'KG' ? 'qty' : 'qty');
        setNumpadValue('');
        setNumpadNewEntry(true);
    }, []);

    const handleNewBarcode = useCallback((barcode: string) => {
        setPendingProduct({ barcode });
    }, []);

    const cartTotal = sumAll(cart.map((i) => i.subtotal));
    const itemCount = cart.reduce((a, i) => a + Number(i.quantity), 0);

    if (loadingSession) {
        return (
            <div className="flex h-full items-center justify-center bg-[var(--color-bg-primary)]">
                <p className="text-[var(--color-text-secondary)] animate-pulse text-sm">Carregando PDV...</p>
            </div>
        );
    }

    return (
        <div className="flex h-full bg-[var(--color-bg-primary)] text-[var(--color-text-primary)] overflow-hidden">

            {/* ══ Coluna Esquerda — Busca + Carrinho ══════════════════════════════ */}
            <div className="flex flex-col w-[55%] border-r border-[var(--color-border)]">

                {/* Barra de busca */}
                <div className="p-3 bg-[var(--color-bg-secondary)] border-b border-[var(--color-border)]">
                    <ProductSearch
                        onProductFound={handleProductFound}
                        onNewBarcode={handleNewBarcode}
                    />
                </div>

                {/* Lista do carrinho */}
                <div className="flex-1 overflow-hidden">
                    <Cart
                        items={cart}
                        selectedId={selectedItemId}
                        onSelect={setSelectedItemId}
                        onUpdateQty={(id, qty) => dispatch({ type: 'UPDATE_QTY', productId: id, quantity: qty })}
                        onUpdatePrice={(id, price) => dispatch({ type: 'UPDATE_PRICE', productId: id, unitPrice: price })}
                        onUpdateDiscount={(id, pct) => dispatch({ type: 'UPDATE_DISCOUNT', productId: id, discountPct: pct })}
                        onRemove={(id) => {
                            dispatch({ type: 'REMOVE_ITEM', productId: id });
                            if (selectedItemId === id) setSelectedItemId(null);
                        }}
                    />
                </div>

                {/* Rodapé — Total + Finalizar */}
                <div className="p-3 border-t border-[var(--color-border)] bg-[var(--color-bg-secondary)]">
                    <div className="flex items-center gap-3">
                        {/* Totalizador */}
                        <div className="flex-1">
                            <div className="flex items-baseline gap-2">
                                <p className="money text-4xl font-bold text-[var(--color-accent)] leading-none">
                                    {format(cartTotal)}
                                </p>
                                {itemCount > 0 && (
                                    <p className="text-xs text-[var(--color-text-muted)]">{itemCount} item(ns)</p>
                                )}
                            </div>
                        </div>

                        {/* Ações */}
                        <div className="flex gap-2 shrink-0">
                            <button
                                onClick={() => dispatch({ type: 'CLEAR' })}
                                disabled={cart.length === 0}
                                className="px-3 py-2 rounded-lg bg-[var(--color-bg-card)] border border-[var(--color-border)] text-[var(--color-text-muted)] hover:border-[var(--color-danger)] hover:text-[var(--color-danger)] disabled:opacity-40 transition-colors text-sm"
                            >
                                Limpar
                            </button>
                            <button
                                disabled={cart.length === 0 || !session || session.status !== 'OPEN'}
                                className="px-5 py-2 rounded-lg bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white font-bold text-sm disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                            >
                                Finalizar Venda
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* ══ Coluna Direita — NumPad + Controles ═════════════════════════════ */}
            <div className="flex flex-col w-[45%] bg-[var(--color-bg-secondary)]">

                {/* Header do painel direito */}
                <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--color-border)]">
                    <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${session?.status === 'OPEN' ? 'bg-[var(--color-accent)] animate-pulse' : 'bg-[var(--color-text-muted)]'}`} />
                        <span className="text-xs text-[var(--color-text-secondary)]">
                            {session?.status === 'OPEN' ? 'Caixa aberto' : 'Caixa fechado'}
                        </span>
                    </div>
                    <div className="flex gap-1.5">
                        {!session || session.status !== 'OPEN' ? (
                            <button
                                onClick={() => setShowOpenSession(true)}
                                className="px-3 py-1.5 rounded-md text-xs bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white font-semibold transition-colors"
                            >
                                Abrir Caixa
                            </button>
                        ) : (
                            <>
                                <button
                                    onClick={() => setShowCashFlow((v) => !v)}
                                    className={`px-2.5 py-1.5 rounded-md text-xs border transition-colors ${showCashFlow ? 'border-[var(--color-accent)] text-[var(--color-accent)]' : 'border-[var(--color-border)] text-[var(--color-text-muted)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]'}`}
                                >
                                    💵 Fluxo
                                </button>
                                <button
                                    onClick={() => setShowCloseRegister(true)}
                                    className="px-2.5 py-1.5 rounded-md text-xs bg-[var(--color-danger)]/20 text-[var(--color-danger)] hover:bg-[var(--color-danger)]/30 transition-colors"
                                >
                                    Fechar Caixa
                                </button>
                            </>
                        )}
                    </div>
                </div>

                {/* Corpo — NumPad ou Fluxo de Caixa */}
                <div className="flex-1 overflow-hidden">
                    {showCashFlow && session ? (
                        <CashFlowPanel sessionId={session.id} />
                    ) : (
                        <NumPad
                            value={numpadValue}
                            mode={numpadMode}
                            selectedItemName={selectedItem?.name}
                            onDigit={handleDigit}
                            onDot={handleDot}
                            onBackspace={handleBackspace}
                            onClear={handleClear}
                            onConfirm={handleConfirm}
                            onModeChange={setNumpadMode}
                        />
                    )}
                </div>

                {/* Dica de item selecionado */}
                {selectedItem && !showCashFlow && (
                    <div className="px-3 py-2 border-t border-[var(--color-border)] bg-[var(--color-bg-primary)] flex items-center justify-between">
                        <p className="text-xs text-[var(--color-text-muted)] truncate flex-1">
                            🎯 <span className="text-[var(--color-text-secondary)]">{selectedItem.name}</span>
                        </p>
                        <p className="money text-xs text-[var(--color-accent)] ml-2 shrink-0">{format(selectedItem.subtotal)}</p>
                    </div>
                )}
            </div>

            {/* ═══ Modais ══════════════════════════════════════════════════════════ */}

            {showOpenSession && (
                <OpenSessionModal
                    onOpened={(s) => { setSession(s); setShowOpenSession(false); }}
                />
            )}

            {showCloseRegister && session && (
                <CloseRegisterModal
                    session={session}
                    onClosed={(s) => { setSession(s); setShowCloseRegister(false); dispatch({ type: 'CLEAR' }); }}
                    onCancel={() => setShowCloseRegister(false)}
                />
            )}

            {pendingProduct && (
                <ProductRegistrationModal
                    barcode={pendingProduct.barcode}
                    onCreated={(p) => { handleProductFound(p); setPendingProduct(null); }}
                    onCancel={() => setPendingProduct(null)}
                />
            )}
        </div>
    );
}
