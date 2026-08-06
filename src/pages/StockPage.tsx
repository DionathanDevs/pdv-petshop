import { useState, useEffect, useCallback } from 'react';
import { format } from '../lib/moneyLib';
import Decimal from 'decimal.js';

// ─── Types ────────────────────────────────────────────────────────────────────

interface StockProduct {
    id: number;
    name: string;
    barcode: string | null;
    unit: string;
    price: string;
    stockQty: string;
    minStock: string;
    leadTimeDays: number;
    minOrderQty: string;
}

interface StockAdjustment {
    id: number;
    productId: number;
    qtyBefore: string;
    qtyAfter: string;
    delta: string;
    reason: string;
    operator: string;
    createdAt: string;
}

interface StockSuggestion {
    productId: number;
    productName: string;
    unit: string;
    stockQty: string;
    minStock: string;
    giroDaily: string;
    leadTimeDays: number;
    minOrderQty: string;
    suggestedQty: string;
}

type Tab = 'inventory' | 'adjust' | 'suggestions';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function StockBadge({ qty, minQty }: { qty: string; minQty: string }) {
    const q = new Decimal(qty || '0');
    const min = new Decimal(minQty || '0');

    if (q.lte(0)) return (
        <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[var(--color-danger)]/15 text-[var(--color-danger)] border border-[var(--color-danger)]/30">
            Esgotado
        </span>
    );
    if (min.gt(0) && q.lte(min)) return (
        <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[var(--color-warning)]/15 text-[var(--color-warning)] border border-[var(--color-warning)]/30">
            Mínimo
        </span>
    );
    return (
        <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[var(--color-accent)]/15 text-[var(--color-accent)] border border-[var(--color-accent)]/30">
            OK
        </span>
    );
}

function formatQty(qty: string, unit: string) {
    const q = new Decimal(qty || '0');
    if (unit === 'KG') return `${q.toFixed(3)} kg`;
    return `${q.toFixed(0)} un`;
}

// ─── Aba Inventário ───────────────────────────────────────────────────────────

function InventoryTab({ products, loading, onSelect, selectedId }: {
    products: StockProduct[];
    loading: boolean;
    onSelect: (p: StockProduct) => void;
    selectedId: number | null;
}) {
    const [search, setSearch] = useState('');
    const filtered = products.filter(p =>
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        (p.barcode?.includes(search))
    );

    return (
        <div className="flex flex-col h-full">
            <div className="p-4 border-b border-[var(--color-border)]">
                <input
                    type="text"
                    placeholder="🔍 Buscar produto..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className="w-full bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none"
                />
            </div>

            {loading ? (
                <div className="flex-1 flex items-center justify-center">
                    <p className="text-[var(--color-text-muted)] animate-pulse text-sm">Carregando estoque...</p>
                </div>
            ) : (
                <div className="flex-1 overflow-y-auto">
                    <table className="w-full text-sm">
                        <thead className="sticky top-0 bg-[var(--color-bg-secondary)] border-b border-[var(--color-border)] z-10">
                            <tr>
                                <th className="text-left px-4 py-2.5 text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">Produto</th>
                                <th className="text-center px-4 py-2.5 text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">Status</th>
                                <th className="text-right px-4 py-2.5 text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">Estoque</th>
                                <th className="text-right px-4 py-2.5 text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">Mínimo</th>
                                <th className="text-right px-4 py-2.5 text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">Preço</th>
                                <th className="text-right px-4 py-2.5 text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">Lead Time</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map(p => (
                                <tr
                                    key={p.id}
                                    onClick={() => onSelect(p)}
                                    className={`border-b border-[var(--color-border)] cursor-pointer transition-colors ${selectedId === p.id ? 'bg-[var(--color-accent)]/10' : 'hover:bg-[var(--color-bg-hover)]'}`}
                                >
                                    <td className="px-4 py-3">
                                        <p className="font-medium text-[var(--color-text-primary)]">{p.name}</p>
                                        {p.barcode && <p className="text-xs text-[var(--color-text-muted)] font-mono">{p.barcode}</p>}
                                    </td>
                                    <td className="px-4 py-3 text-center">
                                        <StockBadge qty={p.stockQty} minQty={p.minStock} />
                                    </td>
                                    <td className={`px-4 py-3 text-right font-bold money ${new Decimal(p.stockQty || '0').lte(0) ? 'text-[var(--color-danger)]' : 'text-[var(--color-text-primary)]'}`}>
                                        {formatQty(p.stockQty, p.unit)}
                                    </td>
                                    <td className="px-4 py-3 text-right text-[var(--color-text-muted)]">
                                        {formatQty(p.minStock, p.unit)}
                                    </td>
                                    <td className="px-4 py-3 text-right money text-[var(--color-accent)]">
                                        {format(p.price)}
                                    </td>
                                    <td className="px-4 py-3 text-right text-[var(--color-text-muted)] text-xs">
                                        {p.leadTimeDays}d
                                    </td>
                                </tr>
                            ))}
                            {filtered.length === 0 && (
                                <tr><td colSpan={6} className="px-4 py-8 text-center text-[var(--color-text-muted)] text-sm">Nenhum produto encontrado.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

// ─── Aba Ajuste Manual ────────────────────────────────────────────────────────

function AdjustTab({ products, onAdjusted }: { products: StockProduct[]; onAdjusted: () => void }) {
    const [selectedProduct, setSelectedProduct] = useState<StockProduct | null>(null);
    const [newQty, setNewQty] = useState('');
    const [reason, setReason] = useState('');
    const [history, setHistory] = useState<StockAdjustment[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [search, setSearch] = useState('');

    const loadHistory = useCallback(async (productId: number) => {
        const data = await window.api.stock.history(productId);
        setHistory(data);
    }, []);

    const handleSelectProduct = (p: StockProduct) => {
        setSelectedProduct(p);
        setNewQty(new Decimal(p.stockQty || '0').toFixed(p.unit === 'KG' ? 3 : 0));
        setReason('');
        setError('');
        setSuccess('');
        loadHistory(p.id);
    };

    const handleSubmit = async () => {
        if (!selectedProduct) return;
        if (!reason.trim()) { setError('O motivo do ajuste é obrigatório.'); return; }
        if (newQty === '') { setError('Informe o novo saldo.'); return; }

        setLoading(true);
        setError('');
        const result = await window.api.stock.adjust({
            productId: selectedProduct.id,
            newQty,
            reason,
        });
        setLoading(false);

        if (result?.error) {
            setError('Erro ao salvar ajuste. Tente novamente.');
        } else {
            setSuccess(`Estoque de "${selectedProduct.name}" ajustado com sucesso!`);
            setSelectedProduct({ ...selectedProduct, stockQty: result.product.stockQty });
            setReason('');
            loadHistory(selectedProduct.id);
            onAdjusted();
        }
    };

    return (
        <div className="flex gap-4 h-full overflow-hidden p-4">
            {/* Coluna Esquerda - Seleção de Produto */}
            <div className="w-72 shrink-0 bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-xl overflow-hidden flex flex-col">
                <div className="p-2 border-b border-[var(--color-border)]">
                    <input
                        type="text"
                        placeholder="🔍 Buscar produto..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        className="w-full bg-[var(--color-bg-hover)] border border-[var(--color-border)] rounded-lg px-3 py-1.5 text-xs text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none"
                    />
                </div>
                <div className="flex-1 overflow-y-auto">
                    {products
                        .filter(p =>
                            p.name.toLowerCase().includes(search.toLowerCase()) ||
                            (p.barcode?.includes(search))
                        )
                        .map(p => (
                        <button
                            key={p.id}
                            onClick={() => handleSelectProduct(p)}
                            className={`w-full text-left px-4 py-3 border-b border-[var(--color-border)] transition-colors ${selectedProduct?.id === p.id ? 'bg-[var(--color-accent)]/15 text-[var(--color-accent)]' : 'hover:bg-[var(--color-bg-hover)] text-[var(--color-text-secondary)]'}`}
                        >
                            <p className="text-sm font-medium leading-tight">{p.name}</p>
                            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">{formatQty(p.stockQty, p.unit)} em estoque</p>
                        </button>
                    ))}
                </div>
            </div>

            {/* Coluna Direita - Formulário + Histórico */}
            <div className="flex-1 flex flex-col gap-4 overflow-hidden">
                {selectedProduct ? (
                    <>
                        <div className="bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-xl p-5">
                            <h3 className="font-bold text-[var(--color-text-primary)] mb-4">{selectedProduct.name}</h3>

                            <div className="grid grid-cols-2 gap-4 mb-4">
                                <div>
                                    <label className="text-xs text-[var(--color-text-muted)] uppercase block mb-1">Saldo Atual</label>
                                    <p className="money text-2xl font-bold text-[var(--color-accent)]">{formatQty(selectedProduct.stockQty, selectedProduct.unit)}</p>
                                </div>
                                <div>
                                    <label className="text-xs text-[var(--color-text-muted)] uppercase block mb-1">
                                        Novo Saldo {selectedProduct.unit === 'KG' ? '(kg)' : '(un)'}
                                    </label>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        value={newQty}
                                        onChange={e => setNewQty(e.target.value)}
                                        className="money w-full bg-[var(--color-bg-primary)] border-2 border-[var(--color-accent)] rounded-lg px-3 py-2 text-xl font-bold text-[var(--color-text-primary)] focus:outline-none"
                                    />
                                </div>
                            </div>

                            <div className="mb-4">
                                <label className="text-xs text-[var(--color-text-muted)] uppercase block mb-1">
                                    Motivo do Ajuste <span className="text-[var(--color-danger)]">*</span>
                                </label>
                                <textarea
                                    value={reason}
                                    onChange={e => setReason(e.target.value)}
                                    placeholder="Ex: Quebra, validade vencida, contagem de inventário..."
                                    rows={2}
                                    className="w-full bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none resize-none"
                                />
                            </div>

                            {error && <p className="text-xs text-[var(--color-danger)] mb-3">⚠ {error}</p>}
                            {success && <p className="text-xs text-[var(--color-accent)] mb-3">✓ {success}</p>}

                            <button
                                onClick={handleSubmit}
                                disabled={loading || !reason.trim()}
                                className="w-full py-2.5 rounded-xl bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white font-bold text-sm transition-colors disabled:opacity-40"
                            >
                                {loading ? 'Salvando...' : '✓ Confirmar Ajuste com Trilha de Auditoria'}
                            </button>
                        </div>

                        {/* Histórico de Ajustes */}
                        <div className="flex-1 bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-xl overflow-hidden flex flex-col">
                            <p className="px-4 py-3 text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-widest border-b border-[var(--color-border)]">Trilha de Auditoria</p>
                            <div className="flex-1 overflow-y-auto">
                                {history.length === 0 ? (
                                    <p className="px-4 py-6 text-sm text-center text-[var(--color-text-muted)]">Nenhum ajuste registrado.</p>
                                ) : (
                                    history.map(h => {
                                        const isPositive = new Decimal(h.delta || '0').gte(0);
                                        return (
                                            <div key={h.id} className="flex items-start gap-3 px-4 py-3 border-b border-[var(--color-border)]">
                                                <span className={`text-lg ${isPositive ? 'text-[var(--color-accent)]' : 'text-[var(--color-danger)]'}`}>
                                                    {isPositive ? '↑' : '↓'}
                                                </span>
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-sm text-[var(--color-text-primary)]">{h.reason}</p>
                                                    <p className="text-xs text-[var(--color-text-muted)]">
                                                        {h.qtyBefore} → {h.qtyAfter} &middot; {h.operator} &middot;{' '}
                                                        {new Date(h.createdAt).toLocaleString('pt-BR')}
                                                    </p>
                                                </div>
                                                <span className={`text-sm font-bold money ${isPositive ? 'text-[var(--color-accent)]' : 'text-[var(--color-danger)]'}`}>
                                                    {isPositive ? '+' : ''}{h.delta}
                                                </span>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-center">
                        <div className="text-5xl mb-4">👈</div>
                        <p className="text-[var(--color-text-muted)] text-sm">Selecione um produto na lista ao lado para ajustar o saldo.</p>
                    </div>
                )}
            </div>
        </div>
    );
}

// ─── Aba Sugestão de Pedido ───────────────────────────────────────────────────

function SuggestionsTab() {
    const [suggestions, setSuggestions] = useState<StockSuggestion[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        window.api.stock.suggestions().then((data: StockSuggestion[]) => {
            setSuggestions(data);
            setLoading(false);
        });
    }, []);

    return (
        <div className="flex flex-col h-full">
            <div className="px-4 py-3 border-b border-[var(--color-border)] bg-[var(--color-bg-card)] flex items-center justify-between">
                <div>
                    <p className="text-sm font-bold text-[var(--color-text-primary)]">Sugestão de Pedido (US-10)</p>
                    <p className="text-xs text-[var(--color-text-muted)]">
                        Fórmula: ARREDONDAR_PARA_CIMA(Giro_Diário_30d × Lead_Time, Lote_Mínimo)
                    </p>
                </div>
                <button
                    onClick={() => { setLoading(true); window.api.stock.suggestions().then((d: StockSuggestion[]) => { setSuggestions(d); setLoading(false); }); }}
                    className="px-3 py-1.5 rounded-lg text-xs border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] transition-colors"
                >
                    ↺ Recalcular
                </button>
            </div>

            {loading ? (
                <div className="flex-1 flex items-center justify-center">
                    <p className="text-[var(--color-text-muted)] animate-pulse text-sm">Calculando sugestões...</p>
                </div>
            ) : suggestions.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
                    <div className="text-5xl mb-4">✅</div>
                    <p className="font-bold text-[var(--color-accent)]">Estoque em dia!</p>
                    <p className="text-[var(--color-text-muted)] text-sm mt-2">
                        Nenhum produto abaixo do ponto de reposição nos últimos 30 dias.
                    </p>
                </div>
            ) : (
                <div className="flex-1 overflow-y-auto">
                    <table className="w-full text-sm">
                        <thead className="sticky top-0 bg-[var(--color-bg-secondary)] border-b border-[var(--color-border)]">
                            <tr>
                                <th className="text-left px-4 py-2.5 text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">Produto</th>
                                <th className="text-right px-4 py-2.5 text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">Estoque</th>
                                <th className="text-right px-4 py-2.5 text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">Giro/dia</th>
                                <th className="text-right px-4 py-2.5 text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">Lead Time</th>
                                <th className="text-right px-4 py-2.5 text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">Lote Min.</th>
                                <th className="text-right px-4 py-2.5 text-xs font-bold text-[var(--color-accent)] uppercase tracking-wider">Sugestão Pedido</th>
                            </tr>
                        </thead>
                        <tbody>
                            {suggestions.map(s => (
                                <tr key={s.productId} className="border-b border-[var(--color-border)] hover:bg-[var(--color-bg-hover)] transition-colors">
                                    <td className="px-4 py-3">
                                        <p className="font-medium text-[var(--color-text-primary)]">{s.productName}</p>
                                        <p className="text-xs text-[var(--color-text-muted)]">{s.unit === 'KG' ? 'A granel (kg)' : 'Unitário'}</p>
                                    </td>
                                    <td className={`px-4 py-3 text-right font-bold money ${new Decimal(s.stockQty || '0').lte(0) ? 'text-[var(--color-danger)]' : 'text-[var(--color-warning)]'}`}>
                                        {formatQty(s.stockQty, s.unit)}
                                    </td>
                                    <td className="px-4 py-3 text-right text-[var(--color-text-muted)] money">
                                        {new Decimal(s.giroDaily).toFixed(2)}/{s.unit === 'KG' ? 'kg' : 'un'}
                                    </td>
                                    <td className="px-4 py-3 text-right text-[var(--color-text-muted)]">{s.leadTimeDays}d</td>
                                    <td className="px-4 py-3 text-right text-[var(--color-text-muted)] money">{formatQty(s.minOrderQty, s.unit)}</td>
                                    <td className="px-4 py-3 text-right">
                                        <span className="money font-bold text-[var(--color-accent)] text-base">{formatQty(s.suggestedQty, s.unit)}</span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

// ─── Página Principal ─────────────────────────────────────────────────────────

interface StockPageProps {
    user: { username: string; role: 'GESTOR' | 'OPERADOR' };
}

export default function StockPage({ user }: StockPageProps) {
    const [activeTab, setActiveTab] = useState<Tab>('inventory');
    const [products, setProducts] = useState<StockProduct[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedId, setSelectedId] = useState<number | null>(null);

    useEffect(() => {
        if (user.role === 'OPERADOR' && activeTab === 'suggestions') {
            setActiveTab('inventory');
        }
    }, [activeTab, user.role]);

    const loadProducts = useCallback(async () => {
        const data = await window.api.stock.list();
        setProducts(data);
        setLoading(false);
    }, []);

    useEffect(() => { loadProducts(); }, [loadProducts]);

    const tabBtn = (tab: Tab, label: string, icon: string) => (
        <button
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${activeTab === tab ? 'bg-[var(--color-accent)] text-white' : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)]'}`}
        >
            <span>{icon}</span> {label}
        </button>
    );

    // Sumários para o header
    const zeroStock = products.filter(p => new Decimal(p.stockQty || '0').lte(0)).length;
    const lowStock = products.filter(p => {
        const q = new Decimal(p.stockQty || '0');
        const min = new Decimal(p.minStock || '0');
        return min.gt(0) && q.gt(0) && q.lte(min);
    }).length;

    return (
        <div className="flex flex-col flex-1 overflow-hidden bg-[var(--color-bg-primary)] fade-in">
            {/* Header do Módulo */}
            <div className="flex items-center justify-between px-6 py-4 bg-[var(--color-bg-secondary)] border-b border-[var(--color-border)] shrink-0">
                <div className="flex items-center gap-4">
                    <span className="text-3xl">📦</span>
                    <div>
                        <h1 className="text-lg font-bold text-[var(--color-text-primary)]">Gestão de Estoque</h1>
                        <div className="flex items-center gap-4 mt-0.5">
                            <span className="text-xs text-[var(--color-text-muted)]">{products.length} produtos</span>
                            {zeroStock > 0 && (
                                <span className="text-xs font-bold text-[var(--color-danger)]">⚠ {zeroStock} esgotado(s)</span>
                            )}
                            {lowStock > 0 && (
                                <span className="text-xs font-bold text-[var(--color-warning)]">⚡ {lowStock} no mínimo</span>
                            )}
                        </div>
                    </div>
                </div>

                <div className="flex bg-[var(--color-bg-card)] rounded-lg p-1 border border-[var(--color-border)] gap-1">
                    {tabBtn('inventory', 'Inventário', '📋')}
                    {tabBtn('adjust', 'Ajuste Manual', '⚖️')}
                    {user.role === 'GESTOR' && tabBtn('suggestions', 'Sugestão de Pedido', '🛒')}
                </div>
            </div>

            {/* Conteúdo da Aba */}
            <div className="flex-1 overflow-hidden">
                {activeTab === 'inventory' && (
                    <InventoryTab
                        products={products}
                        loading={loading}
                        onSelect={p => setSelectedId(p.id)}
                        selectedId={selectedId}
                    />
                )}
                {activeTab === 'adjust' && (
                    <AdjustTab products={products} onAdjusted={loadProducts} />
                )}
                {activeTab === 'suggestions' && <SuggestionsTab />}
            </div>
        </div>
    );
}
