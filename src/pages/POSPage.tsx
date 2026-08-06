import { useState, useEffect, useReducer, useCallback } from 'react';
import type { CashSessionData, ProductData } from '../types/global';
import { calcSubtotal, sumAll, format } from '../lib/moneyLib';
import Decimal from 'decimal.js';

import ProductSearch from '../components/ProductSearch';
import Cart from '../components/Cart';
import CashFlowPanel from '../components/CashFlowPanel';
import OpenSessionModal from '../components/OpenSessionModal';
import CloseRegisterModal from '../components/CloseRegisterModal';
import ProductRegistrationModal from '../components/ProductRegistrationModal';
import CheckoutModal from '../components/CheckoutModal';
import QuantityModal from '../components/QuantityModal';
import DiscountModal from '../components/DiscountModal';
import SupervisorAuthModal from '../components/SupervisorAuthModal';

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

type Action =
    | { type: 'ADD_ITEM'; product: ProductData; qty?: string }
    | { type: 'UPDATE_QTY'; productId: number; quantity: string }
    | { type: 'UPDATE_DISCOUNT'; productId: number; discountPct: string }
    | { type: 'REMOVE_ITEM'; productId: number; }
    | { type: 'CLEAR' };

function cartReducer(state: CartItem[], action: Action): CartItem[] {
    const calcSub = (price: string, qty: string, discount: string) =>
        calcSubtotal(price, qty, discount);

    const recalc = (item: CartItem) => {
        return { ...item, subtotal: calcSub(item.unitPrice, item.quantity, item.discountPct) };
    };

    switch (action.type) {
        case 'ADD_ITEM': {
            const existing = state.find((i) => i.productId === action.product.id);
            if (existing) {
                const newQty = new Decimal(existing.quantity).plus(action.qty || '1').toString();
                return state.map((i) =>
                    i.productId === action.product.id ? recalc({ ...i, quantity: newQty }) : i
                );
            }
            return [
                ...state,
                recalc({
                    productId: action.product.id,
                    name: action.product.name,
                    unit: action.product.unit as 'UNIT' | 'KG',
                    quantity: action.qty || '1',
                    unitPrice: action.product.price,
                    discountPct: '0',
                    subtotal: '0.00',
                }),
            ];
        }
        case 'UPDATE_QTY':
            return state.map((i) => i.productId === action.productId ? recalc({ ...i, quantity: action.quantity }) : i);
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

// ─── Componente Principal ───────────────────────────────────────────────────
interface POSPageProps {
    session: CashSessionData | null;
    setSession: (s: CashSessionData | null) => void;
    user: { username: string; role: 'GESTOR' | 'OPERADOR' };
}

export default function POSPage({ session, setSession, user }: POSPageProps) {
    const [cart, dispatch] = useReducer(cartReducer, []);

    // Itens selecionados e modais
    const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
    const [qtyItem, setQtyItem] = useState<CartItem | null>(null);
    const [discountItem, setDiscountItem] = useState<CartItem | null>(null);
    const [supervisorAuthFor, setSupervisorAuthFor] = useState<CartItem | null>(null);

    // Fluxo geral
    const [showOpenSession, setShowOpenSession] = useState(false);
    const [showCloseRegister, setShowCloseRegister] = useState(false);
    const [showCashFlow, setShowCashFlow] = useState(false);
    const [showCheckout, setShowCheckout] = useState(false);
    const [pendingProduct, setPendingProduct] = useState<{ barcode: string | null } | null>(null);
    const [stockError, setStockError] = useState<string | null>(null);

    // Atalhos Globais de Teclado no Módulo de Venda
    useEffect(() => {
        const handleGlobalKeyDown = (e: KeyboardEvent) => {
            // Ignorar se algum modal (exceto o fluxo de caixa) estiver aberto
            if (qtyItem || discountItem || showCheckout || showOpenSession || showCloseRegister || pendingProduct) return;
            
            if (e.key === 'F1') {
                e.preventDefault();
                document.getElementById('product-search-input')?.focus();
            }
            if (e.key === 'F2') {
                e.preventDefault();
                setShowCashFlow(v => !v);
            }
            if (e.key === 'F3') {
                e.preventDefault();
                if (session?.status === 'OPEN') setShowCloseRegister(true);
                else setShowOpenSession(true);
            }
            if (e.key === 'F4') {
                e.preventDefault();
                if (!selectedItemId) return;
                const item = cart.find(i => i.productId === selectedItemId);
                if (item) setQtyItem(item);
            }
            if (e.key === 'F5') {
                e.preventDefault();
                if (!selectedItemId) return;
                const item = cart.find(i => i.productId === selectedItemId);
                if (item) {
                    if (user.role === 'OPERADOR') {
                        setSupervisorAuthFor(item);
                    } else {
                        setDiscountItem(item);
                    }
                }
            }
            if (e.key === 'F12' || e.key === 'End') {
                e.preventDefault();
                if (cart.length > 0 && session?.status === 'OPEN') {
                    openCheckout();
                }
            }
            if (e.key === 'Delete') {
                if (selectedItemId !== null) {
                    dispatch({ type: 'REMOVE_ITEM', productId: selectedItemId });
                    setSelectedItemId(null);
                }
            }
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                if (cart.length === 0) return;
                
                const activeTag = document.activeElement?.tagName;
                if (activeTag === 'INPUT' && document.activeElement?.id === 'product-search-input') {
                    return;
                }

                e.preventDefault();
                const idx = cart.findIndex(i => i.productId === selectedItemId);
                if (e.key === 'ArrowUp') {
                    const nextIdx = idx > 0 ? idx - 1 : cart.length - 1;
                    setSelectedItemId(cart[nextIdx].productId);
                } else {
                    const nextIdx = idx < cart.length - 1 ? idx + 1 : 0;
                    setSelectedItemId(cart[nextIdx].productId);
                }
            }
            if (e.key === 'Escape') {
                if (cart.length > 0) {
                    dispatch({ type: 'CLEAR' });
                    setSelectedItemId(null);
                }
            }
        };

        window.addEventListener('keydown', handleGlobalKeyDown);
        return () => window.removeEventListener('keydown', handleGlobalKeyDown);
    }, [cart, selectedItemId, session, qtyItem, discountItem, showCheckout, showOpenSession, showCloseRegister, pendingProduct]);

    const handleProductFound = useCallback((product: ProductData) => {
        dispatch({ type: 'ADD_ITEM', product });
        const item: CartItem = {
            productId: product.id,
            name: product.name,
            unit: product.unit as 'UNIT' | 'KG',
            quantity: product.unit === 'KG' ? '0.000' : '1',
            unitPrice: product.price,
            discountPct: '0',
            subtotal: '0.00',
        };
        setSelectedItemId(product.id);
        setQtyItem(item);
    }, []);

    const handleNewBarcode = useCallback((barcode: string) => {
        setPendingProduct({ barcode });
    }, []);

    const handleSelectItem = useCallback((item: CartItem) => {
        setSelectedItemId(item.productId);
    }, []);

    const handleQuantityConfirmed = useCallback((qty: string) => {
        if (!qtyItem) return;
        dispatch({ type: 'UPDATE_QTY', productId: qtyItem.productId, quantity: qty });
        setQtyItem(null);
        setTimeout(() => document.getElementById('product-search-input')?.focus(), 100);
    }, [qtyItem]);

    const handleQuantityCancel = useCallback(() => {
        if (!qtyItem) return;
        const inCart = cart.find((i) => i.productId === qtyItem.productId);
        if (inCart && parseFloat(inCart.quantity) === 0) {
            dispatch({ type: 'REMOVE_ITEM', productId: qtyItem.productId });
            setSelectedItemId(null);
        }
        setQtyItem(null);
        setTimeout(() => document.getElementById('product-search-input')?.focus(), 100);
    }, [qtyItem, cart]);

    const handleDiscountConfirmed = useCallback((pct: string) => {
        if (!discountItem) return;
        dispatch({ type: 'UPDATE_DISCOUNT', productId: discountItem.productId, discountPct: pct });
        setDiscountItem(null);
        setTimeout(() => document.getElementById('product-search-input')?.focus(), 100);
    }, [discountItem]);

    const handleSaleConfirmed = useCallback(() => {
        dispatch({ type: 'CLEAR' });
        setSelectedItemId(null);
        setShowCheckout(false);
        setTimeout(() => document.getElementById('product-search-input')?.focus(), 100);
    }, []);

    const openCheckout = useCallback(async () => {
        // Verificar estoque — apenas alerta, não bloqueia a venda
        const stockList = await window.api.stock.list() as Array<{ id: number; stockQty: string; name: string }>;
        let warning: string | null = null;
        for (const item of cart) {
            const product = stockList.find(p => p.id === item.productId);
            if (product) {
                const available = new Decimal(product.stockQty || '0');
                const needed = new Decimal(item.quantity);
                if (available.lt(needed)) {
                    warning = `⚠ Estoque insuficiente: "${item.name}" (disponível: ${available.toFixed(product.stockQty.includes('.') ? 3 : 0)}, pedido: ${item.quantity})`;
                    break;
                }
            }
        }
        setStockError(warning); // mostra aviso mas sempre abre o checkout
        setShowCheckout(true);
    }, [cart]);

    const cartTotal = sumAll(cart.map((i) => i.subtotal));

    // Clear stock error when cart changes
    useEffect(() => { setStockError(null); }, [cart]);

    return (
        <div className="flex flex-1 overflow-hidden relative fade-in">
            {/* Coluna Esquerda - Venda (maior) */}
            <div className="flex flex-col flex-1 border-r border-[var(--color-border)] relative">
                {/* Estado IDLE */}
                {(!session || session.status !== 'OPEN') && (
                    <div className="absolute inset-0 z-10 bg-[var(--color-bg-primary)]/90 backdrop-blur flex flex-col items-center justify-center p-8 text-center fade-in">
                        <div className="text-6xl mb-6">🏪</div>
                        <h2 className="text-2xl font-bold text-[var(--color-text-primary)] mb-2">Caixa Fechado</h2>
                        <p className="text-[var(--color-text-muted)] mb-8">O caixa atual está fechado. Abra uma nova sessão para começar a vender.</p>
                        <button onClick={() => setShowOpenSession(true)} className="px-8 py-4 bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white rounded-xl font-bold text-lg shadow-xl shadow-[var(--color-accent)]/20 transition-all active:scale-95 flex items-center gap-3">
                            <kbd className="bg-white/20 px-2 py-1 rounded text-sm">F3</kbd>
                            Abrir Caixa
                        </button>
                    </div>
                )}

                <div className="p-3 bg-[var(--color-bg-secondary)] border-b border-[var(--color-border)]">
                    <ProductSearch onProductFound={handleProductFound} onNewBarcode={handleNewBarcode} />
                </div>

                <div className="flex-1 overflow-hidden bg-[var(--color-bg-primary)]">
                    <Cart
                        items={cart}
                        selectedId={selectedItemId}
                        onSelect={handleSelectItem}
                        onEdit={(item) => setQtyItem(item)}
                        onRemove={(id) => { dispatch({ type: 'REMOVE_ITEM', productId: id }); if (selectedItemId === id) setSelectedItemId(null); }}
                    />
                </div>

                <div className="p-4 border-t border-[var(--color-border)] bg-[var(--color-bg-secondary)] shadow-[0_-4px_20px_rgba(0,0,0,0.1)] z-10">
                    {stockError && (
                        <div className="mb-3 px-4 py-2.5 rounded-xl bg-[var(--color-danger)]/10 border border-[var(--color-danger)]/30 flex items-center gap-2">
                            <span className="text-[var(--color-danger)] text-lg">⚠</span>
                            <p className="text-xs text-[var(--color-danger)] font-medium">{stockError}</p>
                        </div>
                    )}
                    <div className="flex items-center gap-4">
                        <div className="flex-1">
                            <p className="money text-5xl font-bold text-[var(--color-accent)] leading-none">{format(cartTotal)}</p>
                            {cart.length > 0 && <p className="text-sm font-medium text-[var(--color-text-muted)] mt-1">{cart.length} produto(s) no carrinho</p>}
                        </div>
                        
                        <button
                            onClick={() => dispatch({ type: 'CLEAR' })}
                            disabled={cart.length === 0}
                            className="px-4 py-3 rounded-xl border border-[var(--color-border)] text-[var(--color-text-muted)] hover:border-[var(--color-danger)] hover:text-[var(--color-danger)] disabled:opacity-40 transition-colors flex flex-col items-center"
                        >
                            <span className="text-xs font-bold uppercase mb-1">Cancelar</span>
                            <kbd className="px-2 py-0.5 bg-[var(--color-bg-hover)] rounded text-xs">ESC</kbd>
                        </button>

                        <button
                            disabled={cart.length === 0 || !session || session.status !== 'OPEN'}
                            onClick={openCheckout}
                            className="px-8 py-3 rounded-xl bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white font-bold disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-lg shadow-[var(--color-accent)]/20 flex flex-col items-center"
                        >
                            <span className="text-sm uppercase mb-1">Finalizar Venda</span>
                            <kbd className="px-2 py-0.5 bg-white/20 rounded text-xs font-mono">F12 / END</kbd>
                        </button>
                    </div>
                </div>
            </div>

            {/* Coluna Direita - Atalhos e Menu Lateral */}
            <div className="flex flex-col w-[300px] shrink-0 bg-[var(--color-bg-secondary)] relative">
                <div className="flex-1 p-4 flex flex-col gap-6 overflow-y-auto">
                    
                    {/* Bloco de Atalhos */}
                    <div>
                        <h3 className="font-bold text-[var(--color-text-primary)] mb-3 text-xs uppercase tracking-widest flex items-center gap-2">
                            <span>⌨️</span> Atalhos do Teclado
                        </h3>
                        <div className="bg-[var(--color-bg-primary)] p-1 rounded-xl border border-[var(--color-border)] text-sm shadow-sm">
                            <div className="flex justify-between items-center px-3 py-2 border-b border-[var(--color-border)]">
                                <kbd className="bg-[var(--color-bg-hover)] text-[var(--color-text-secondary)] font-mono text-xs px-2 py-1 rounded shadow-sm border border-[var(--color-border)]">F1</kbd>
                                <span className="text-[var(--color-text-muted)] text-xs font-medium">Nova Venda</span>
                            </div>
                            <div className="flex justify-between items-center px-3 py-2 border-b border-[var(--color-border)]">
                                <kbd className="bg-[var(--color-bg-hover)] text-[var(--color-text-secondary)] font-mono text-xs px-2 py-1 rounded shadow-sm border border-[var(--color-border)]">F2</kbd>
                                <span className="text-[var(--color-text-muted)] text-xs font-medium">Fluxo de Caixa</span>
                            </div>
                            <div className="flex justify-between items-center px-3 py-2 border-b border-[var(--color-border)]">
                                <kbd className="bg-[var(--color-bg-hover)] text-[var(--color-text-secondary)] font-mono text-xs px-2 py-1 rounded shadow-sm border border-[var(--color-border)]">F3</kbd>
                                <span className="text-[var(--color-text-muted)] text-xs font-medium">{session?.status === 'OPEN' ? 'Fechar Caixa' : 'Abrir Caixa'}</span>
                            </div>
                            <div className="flex justify-between items-center px-3 py-2 border-b border-[var(--color-border)]">
                                <kbd className="bg-[var(--color-bg-hover)] text-[var(--color-text-secondary)] font-mono text-xs px-2 py-1 rounded shadow-sm border border-[var(--color-border)]">F4</kbd>
                                <span className="text-[var(--color-text-muted)] text-xs font-medium">Editar Quantidade</span>
                            </div>
                            <div className="flex justify-between items-center px-3 py-2 border-b border-[var(--color-border)]">
                                <kbd className="bg-[var(--color-bg-hover)] text-[var(--color-text-secondary)] font-mono text-xs px-2 py-1 rounded shadow-sm border border-[var(--color-border)]">F5</kbd>
                                <span className="text-[var(--color-text-muted)] text-xs font-medium">Aplicar Desconto</span>
                            </div>
                            <div className="flex justify-between items-center px-3 py-2 border-b border-[var(--color-border)]">
                                <div className="flex gap-1">
                                    <kbd className="bg-[var(--color-bg-hover)] text-[var(--color-text-secondary)] font-mono text-xs px-2 py-1 rounded shadow-sm border border-[var(--color-border)]">F12</kbd>
                                </div>
                                <span className="text-[var(--color-accent)] text-xs font-bold">Finalizar Venda</span>
                            </div>
                            <div className="flex justify-between items-center px-3 py-2 border-b border-[var(--color-border)]">
                                <kbd className="bg-[var(--color-danger)]/10 text-[var(--color-danger)] font-mono text-xs px-2 py-1 rounded shadow-sm border border-[var(--color-danger)]/20">DEL</kbd>
                                <span className="text-[var(--color-danger)] text-xs font-medium">Remover Item</span>
                            </div>
                            <div className="flex justify-between items-center px-3 py-2">
                                <div className="flex gap-1">
                                    <kbd className="bg-[var(--color-bg-hover)] text-[var(--color-text-secondary)] font-mono text-xs px-1.5 py-1 rounded shadow-sm border border-[var(--color-border)]">↑</kbd>
                                    <kbd className="bg-[var(--color-bg-hover)] text-[var(--color-text-secondary)] font-mono text-xs px-1.5 py-1 rounded shadow-sm border border-[var(--color-border)]">↓</kbd>
                                </div>
                                <span className="text-[var(--color-text-muted)] text-xs font-medium">Navegar Carrinho</span>
                            </div>
                        </div>
                    </div>
                    
                    {/* Acesso Rapido botoes */}
                    <div>
                        <h3 className="font-bold text-[var(--color-text-primary)] mb-3 text-xs uppercase tracking-widest flex items-center gap-2">
                            <span>⚙️</span> Operações
                        </h3>
                        <div className="space-y-2">
                            <button onClick={() => setShowCashFlow((v) => !v)}
                                className={`w-full px-3 py-2.5 rounded-xl border text-sm font-medium transition-colors text-left flex justify-between items-center ${showCashFlow ? 'border-[var(--color-accent)] text-[var(--color-accent)] bg-[var(--color-accent)]/10' : 'border-[var(--color-border)] text-[var(--color-text-muted)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] bg-[var(--color-bg-primary)]'}`}>
                                Fluxo de Caixa
                                <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--color-bg-hover)]">F2</kbd>
                            </button>
                            
                            {!session || session.status !== 'OPEN' ? (
                                <button onClick={() => setShowOpenSession(true)}
                                    className="w-full px-3 py-2.5 rounded-xl text-sm font-bold bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white transition-colors text-left flex justify-between items-center">
                                    Abrir Caixa
                                    <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/20">F3</kbd>
                                </button>
                            ) : (
                                <button onClick={() => setShowCloseRegister(true)}
                                    className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-danger)]/30 text-sm font-semibold bg-[var(--color-danger)]/10 text-[var(--color-danger)] hover:bg-[var(--color-danger)]/20 transition-colors text-left flex justify-between items-center">
                                    Fechar Caixa
                                    <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--color-danger)]/10 border border-[var(--color-danger)]/20">F3</kbd>
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* View sobreposta do Fluxo de Caixa */}
            {showCashFlow && session && (
                <div className="absolute top-[40px] bottom-0 right-0 w-[400px] z-20 border-l border-[var(--color-border)] shadow-2xl animate-slide-in">
                    <div className="h-full bg-[var(--color-bg-secondary)] flex flex-col">
                        <div className="flex justify-between items-center px-4 py-3 border-b border-[var(--color-border)] bg-[var(--color-bg-card)]">
                            <h3 className="font-bold text-[var(--color-text-primary)]">Fluxo de Caixa</h3>
                            <button onClick={() => setShowCashFlow(false)} className="text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] p-1">
                                ✕
                            </button>
                        </div>
                        <div className="flex-1 overflow-hidden relative">
                            <CashFlowPanel sessionId={session.id} />
                        </div>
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
            {discountItem && (
                <DiscountModal
                    item={discountItem}
                    onConfirm={handleDiscountConfirmed}
                    onCancel={() => setDiscountItem(null)}
                />
            )}
            {showOpenSession && <OpenSessionModal onOpened={(s) => { setSession(s); setShowOpenSession(false); }} />}
            {showCloseRegister && session && (
                <CloseRegisterModal session={session}
                    onClosed={(s) => { setSession(s); setShowCloseRegister(false); dispatch({ type: 'CLEAR' }); }}
                    onCancel={() => setShowCloseRegister(false)} />
            )}
            {showCheckout && session && (
                <CheckoutModal items={cart} total={cartTotal} session={session}
                    onConfirmed={handleSaleConfirmed} onCancel={() => setShowCheckout(false)} />
            )}
            {pendingProduct && (
                <ProductRegistrationModal barcode={pendingProduct.barcode}
                    onCreated={(p) => { handleProductFound(p); setPendingProduct(null); }}
                    onCancel={() => setPendingProduct(null)} />
            )}
            {supervisorAuthFor && (
                <SupervisorAuthModal
                    title="Liberação de Desconto"
                    description={`Supervisor Gestor deve autorizar o desconto para o item: ${supervisorAuthFor.name}`}
                    onAuthorized={() => {
                        setDiscountItem(supervisorAuthFor);
                        setSupervisorAuthFor(null);
                    }}
                    onCancel={() => setSupervisorAuthFor(null)}
                />
            )}
        </div>
    );
}
