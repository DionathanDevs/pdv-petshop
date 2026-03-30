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
import CheckoutModal from './components/CheckoutModal';
import QuantityModal from './components/QuantityModal';
import ReportPage from './pages/ReportPage';

// ─── Carrinho ────────────────────────────────────────────────────────────────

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
            // Não incrementa se já existir — usuário reabre o modal para editar
            if (state.find((i) => i.productId === action.product.id)) return state;
            return [...state, recalc({
                productId: action.product.id,
                name: action.product.name,
                unit: action.product.unit as 'UNIT' | 'KG',
                quantity: action.product.unit === 'KG' ? '0.000' : '1',
                unitPrice: action.product.price,
                discountPct: '0',
                subtotal: '0.00',
            })];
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

type ActivePage = 'pdv' | 'reports';

export default function App() {
    const [session, setSession] = useState<CashSessionData | null>(null);
    const [loadingSession, setLoadingSession] = useState(true);
    const [activePage, setActivePage] = useState<ActivePage>('pdv');
    const [cart, dispatch] = useReducer(cartReducer, []);

    // Modal de quantidade (editável a qualquer momento antes de finalizar)
    const [qtyItem, setQtyItem] = useState<CartItem | null>(null);

    // NumPad para PREÇO, DESC% e CALC
    const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
    const [numpadValue, setNumpadValue] = useState('');
    const [numpadMode, setNumpadMode] = useState<NumPadMode>('price');
    const [numpadNewEntry, setNumpadNewEntry] = useState(true);

    // Modais
    const [showOpenSession, setShowOpenSession] = useState(false);
    const [showCloseRegister, setShowCloseRegister] = useState(false);
    const [showCashFlow, setShowCashFlow] = useState(false);
    const [showCheckout, setShowCheckout] = useState(false);
    const [pendingProduct, setPendingProduct] = useState<{ barcode: string | null } | null>(null);

    useEffect(() => {
        window.api.session.current().then((s) => {
            setSession(s);
            setLoadingSession(false);
        });
    }, []);

    // ─── NumPad handlers (para PREÇO e DESC%) ─────────────────────────────────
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
        if (numpadMode === 'price') dispatch({ type: 'UPDATE_PRICE', productId: selectedItemId, unitPrice: val });
        if (numpadMode === 'disc') dispatch({ type: 'UPDATE_DISCOUNT', productId: selectedItemId, discountPct: val });
        setNumpadValue('');
        setNumpadNewEntry(true);
    }, [numpadValue, numpadMode, selectedItemId]);

    // ─── Fluxo de produto → carrinho → modal de quantidade ───────────────────
    const handleProductFound = useCallback((product: ProductData) => {
        dispatch({ type: 'ADD_ITEM', product });
        // Abre imediatamente o modal de quantidade após adicionar ao carrinho
        const item: CartItem = {
            productId: product.id,
            name: product.name,
            unit: product.unit as 'UNIT' | 'KG',
            quantity: product.unit === 'KG' ? '0.000' : '1',
            unitPrice: product.price,
            discountPct: '0',
            subtotal: '0.00',
        };
        setQtyItem(item);
        setSelectedItemId(product.id);
    }, []);

    const handleNewBarcode = useCallback((barcode: string) => {
        setPendingProduct({ barcode });
    }, []);

    // Clicar no item seleciona (para numpad PREÇO/DESC%) — SEM abrir modal
    const handleSelectItem = useCallback((item: CartItem) => {
        setSelectedItemId(item.productId);
    }, []);

    // Botão "Editar" verde → abre QuantityModal
    const handleEditItem = useCallback((item: CartItem) => {
        setQtyItem(item);
        setSelectedItemId(item.productId);
    }, []);

    const handleQuantityConfirmed = useCallback((qty: string) => {
        if (!qtyItem) return;
        dispatch({ type: 'UPDATE_QTY', productId: qtyItem.productId, quantity: qty });
        setQtyItem(null);
    }, [qtyItem]);

    const handleQuantityCancel = useCallback(() => {
        if (!qtyItem) return;
        // Se era item recém adicionado com qty zero, remove
        const inCart = cart.find((i) => i.productId === qtyItem.productId);
        if (inCart && parseFloat(inCart.quantity) === 0) {
            dispatch({ type: 'REMOVE_ITEM', productId: qtyItem.productId });
        }
        setQtyItem(null);
    }, [qtyItem, cart]);

    const cartTotal = sumAll(cart.map((i) => i.subtotal));
    const selectedItem = cart.find((i) => i.productId === selectedItemId) ?? null;

    const handleSaleConfirmed = useCallback(() => {
        dispatch({ type: 'CLEAR' });
        setSelectedItemId(null);
        setNumpadValue('');
        setShowCheckout(false);
    }, []);

    if (loadingSession) {
        return (
            <div className="flex h-full items-center justify-center bg-[var(--color-bg-primary)]">
                <p className="text-[var(--color-text-secondary)] animate-pulse text-sm">Iniciando PDV...</p>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full bg-[var(--color-bg-primary)] text-[var(--color-text-primary)]">

            {/* Navbar */}
            <nav className="flex items-center gap-2 px-3 py-1.5 bg-[var(--color-bg-secondary)] border-b border-[var(--color-border)] shrink-0">
                <span className="text-sm font-bold text-[var(--color-accent)] mr-2">🐾 PDV</span>
                {(['pdv', 'reports'] as ActivePage[]).map((p) => (
                    <button key={p} onClick={() => setActivePage(p)}
                        className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${activePage === p ? 'bg-[var(--color-accent)] text-white' : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'}`}
                    >
                        {p === 'pdv' ? 'Caixa' : 'Relatórios'}
                    </button>
                ))}
                <div className="ml-auto flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${session?.status === 'OPEN' ? 'bg-[var(--color-accent)] animate-pulse' : 'bg-[var(--color-text-muted)]'}`} />
                    <span className="text-xs text-[var(--color-text-muted)]">
                        {session?.status === 'OPEN' ? 'Caixa aberto' : 'Caixa fechado'}
                    </span>
                </div>
            </nav>

            {activePage === 'reports' ? <ReportPage /> : (
                <div className="flex flex-1 overflow-hidden">

                    {/* Coluna Esquerda */}
                    <div className="flex flex-col w-[55%] border-r border-[var(--color-border)]">
                        <div className="p-2.5 bg-[var(--color-bg-secondary)] border-b border-[var(--color-border)]">
                            <ProductSearch onProductFound={handleProductFound} onNewBarcode={handleNewBarcode} />
                        </div>

                        <div className="flex-1 overflow-hidden">
                            <Cart
                                items={cart}
                                selectedId={selectedItemId}
                                onSelect={handleSelectItem}
                                onEdit={handleEditItem}
                                onRemove={(id) => { dispatch({ type: 'REMOVE_ITEM', productId: id }); if (selectedItemId === id) setSelectedItemId(null); }}
                            />
                        </div>

                        <div className="p-3 border-t border-[var(--color-border)] bg-[var(--color-bg-secondary)]">
                            <div className="flex items-center gap-3">
                                <div className="flex-1">
                                    <p className="money text-4xl font-bold text-[var(--color-accent)] leading-none">{format(cartTotal)}</p>
                                    {cart.length > 0 && <p className="text-xs text-[var(--color-text-muted)] mt-0.5">{cart.length} produto(s)</p>}
                                </div>
                                <button onClick={() => dispatch({ type: 'CLEAR' })} disabled={cart.length === 0}
                                    className="px-3 py-2 rounded-lg bg-[var(--color-bg-card)] border border-[var(--color-border)] text-[var(--color-text-muted)] hover:border-[var(--color-danger)] hover:text-[var(--color-danger)] disabled:opacity-40 transition-colors text-sm">
                                    Limpar
                                </button>
                                <button
                                    disabled={cart.length === 0 || !session || session.status !== 'OPEN'}
                                    onClick={() => setShowCheckout(true)}
                                    className="px-5 py-2 rounded-lg bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white font-bold text-sm disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                                    Finalizar Venda
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Coluna Direita — NumPad PREÇO/DESC/CALC */}
                    <div className="flex flex-col w-[45%] bg-[var(--color-bg-secondary)]">
                        <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--color-border)]">
                            <button onClick={() => setShowCashFlow((v) => !v)}
                                className={`px-2.5 py-1.5 rounded-md text-xs border transition-colors ${showCashFlow ? 'border-[var(--color-accent)] text-[var(--color-accent)]' : 'border-[var(--color-border)] text-[var(--color-text-muted)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]'}`}>
                                💵 Fluxo
                            </button>
                            {!session || session.status !== 'OPEN' ? (
                                <button onClick={() => setShowOpenSession(true)}
                                    className="px-3 py-1.5 rounded-md text-xs bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white font-semibold transition-colors">
                                    Abrir Caixa
                                </button>
                            ) : (
                                <button onClick={() => setShowCloseRegister(true)}
                                    className="px-2.5 py-1.5 rounded-md text-xs bg-[var(--color-danger)]/20 text-[var(--color-danger)] hover:bg-[var(--color-danger)]/30 transition-colors">
                                    Fechar Caixa
                                </button>
                            )}
                        </div>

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

                        {selectedItem && !showCashFlow && (
                            <div className="px-3 py-2 border-t border-[var(--color-border)] bg-[var(--color-bg-primary)] flex items-center justify-between">
                                <p className="text-xs text-[var(--color-text-muted)] truncate flex-1">
                                    ✏️ <span className="text-[var(--color-text-secondary)]">{selectedItem.name}</span>
                                </p>
                                <p className="money text-xs text-[var(--color-accent)] ml-2 shrink-0">{format(selectedItem.subtotal)}</p>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Modais */}
            {qtyItem && (
                <QuantityModal
                    item={qtyItem}
                    onConfirm={handleQuantityConfirmed}
                    onCancel={handleQuantityCancel}
                />
            )}
            {showOpenSession && <OpenSessionModal onOpened={(s: import('./types/global').CashSessionData) => { setSession(s); setShowOpenSession(false); }} />}
            {showCloseRegister && session && (
                <CloseRegisterModal session={session}
                    onClosed={(s: import('./types/global').CashSessionData) => { setSession(s); setShowCloseRegister(false); dispatch({ type: 'CLEAR' }); }}
                    onCancel={() => setShowCloseRegister(false)} />
            )}
            {showCheckout && session && (
                <CheckoutModal items={cart} total={cartTotal} session={session}
                    onConfirmed={handleSaleConfirmed} onCancel={() => setShowCheckout(false)} />
            )}
            {pendingProduct && (
                <ProductRegistrationModal barcode={pendingProduct.barcode}
                    onCreated={(p: import('./types/global').ProductData) => { handleProductFound(p); setPendingProduct(null); }}
                    onCancel={() => setPendingProduct(null)} />
            )}
        </div>
    );
}
