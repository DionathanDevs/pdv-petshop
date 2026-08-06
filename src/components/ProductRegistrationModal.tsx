import { useState, useEffect } from 'react';
import type { ProductData } from '../types/global';

interface Props {
    barcode: string | null;
    onCreated: (product: ProductData) => void;
    onCancel: () => void;
}

export default function ProductRegistrationModal({ barcode, onCreated, onCancel }: Props) {
    const [name, setName] = useState('');
    const [unit, setUnit] = useState<'UNIT' | 'KG'>('UNIT');
    const [price, setPrice] = useState('');
    const [initialStock, setInitialStock] = useState('');
    const [loading, setLoading] = useState(false);
    const [lookupStatus, setLookupStatus] = useState<'loading' | 'found' | 'offline' | 'notfound'>('loading');

    // UC01 / RF02 / TC01: Lookup automático ao abrir
    useEffect(() => {
        if (!barcode) { setLookupStatus('notfound'); return; }
        setLookupStatus('loading');
        window.api.product.eanLookup(barcode).then((res) => {
            if (res) {
                setName(res.name);
                if (res.suggestedPrice) setPrice(res.suggestedPrice);
                setLookupStatus('found');
            }
            else setLookupStatus(navigator.onLine ? 'notfound' : 'offline');
        });
    }, [barcode]);

    const handleSubmit = async () => {
        if (!name.trim() || !price) return;
        setLoading(true);
        const product = await window.api.product.create({
            barcode: barcode ?? null,
            name: name.trim(),
            unit,
            price,
        });
        // Se informou estoque inicial, registrar um ajuste com trilha de auditoria
        if (initialStock && parseFloat(initialStock.replace(',', '.')) > 0) {
            await window.api.stock.adjust({
                productId: product.id,
                newQty: initialStock.replace(',', '.'),
                reason: 'Estoque inicial no cadastro do produto',
            });
        }
        setLoading(false);
        onCreated(product);
    };

    const statusBadge = () => {
        if (lookupStatus === 'loading') return <span className="text-xs text-[var(--color-warning)] animate-pulse">🔍 Buscando na API...</span>;
        if (lookupStatus === 'found') return <span className="text-xs text-[var(--color-accent)]">✓ Dados encontrados via EAN</span>;
        if (lookupStatus === 'offline') return <span className="text-xs text-[var(--color-danger)]">⚠ Offline — preencha manualmente</span>;
        return <span className="text-xs text-[var(--color-text-muted)]">Produto não encontrado — preencha manualmente</span>;
    };

    return (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center fade-in">
            <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl shadow-2xl p-6 w-[420px]">
                <div className="flex items-center justify-between mb-4">
                    <div>
                        <h2 className="text-lg font-bold text-[var(--color-text-primary)]">Novo Produto</h2>
                        {barcode && <p className="text-xs text-[var(--color-text-muted)] font-mono mt-0.5">EAN: {barcode}</p>}
                    </div>
                    <button onClick={onCancel} className="text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]">✕</button>
                </div>

                <div className="mb-4">{statusBadge()}</div>

                <div className="space-y-3">
                    <label className="block">
                        <span className="text-xs text-[var(--color-text-muted)] uppercase tracking-wide block mb-1">Nome *</span>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            disabled={lookupStatus === 'loading'}
                            autoFocus={lookupStatus !== 'loading'}
                            placeholder="Ex: Ração Golden 15kg"
                            className="w-full bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none disabled:opacity-40"
                        />
                    </label>

                    <div>
                        <span className="text-xs text-[var(--color-text-muted)] uppercase tracking-wide block mb-1">Tipo *</span>
                        <div className="flex gap-2">
                            {(['UNIT', 'KG'] as const).map((u) => (
                                <button
                                    key={u}
                                    onClick={() => setUnit(u)}
                                    className={`flex-1 py-1.5 rounded-lg text-sm font-medium transition-colors ${unit === u
                                        ? 'bg-[var(--color-accent)] text-white'
                                        : 'bg-[var(--color-bg-card)] text-[var(--color-text-secondary)] border border-[var(--color-border)]'
                                        }`}
                                >
                                    {u === 'UNIT' ? 'Unitário (EAN)' : 'A Granel (kg)'}
                                </button>
                            ))}
                        </div>
                    </div>

                    <label className="block">
                        <span className="text-xs text-[var(--color-text-muted)] uppercase tracking-wide block mb-1">
                            Preço {unit === 'KG' ? '(R$/kg)' : '(R$/un)'} *
                        </span>
                        <input
                            type="text" inputMode="decimal" value={price}
                            onChange={(e) => setPrice(e.target.value)}
                            placeholder="0,00"
                            className="money w-full bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none"
                        />
                    </label>

                    <label className="block">
                        <span className="text-xs text-[var(--color-text-muted)] uppercase tracking-wide block mb-1">
                            Estoque Inicial {unit === 'KG' ? '(kg)' : '(un)'}
                            <span className="ml-1 text-[10px] normal-case font-normal opacity-60">— opcional</span>
                        </span>
                        <input
                            type="text" inputMode="decimal" value={initialStock}
                            onChange={(e) => setInitialStock(e.target.value)}
                            placeholder={unit === 'KG' ? '0,000' : '0'}
                            className="money w-full bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none"
                        />
                    </label>
                </div>

                <div className="flex gap-3 mt-5">
                    <button
                        onClick={onCancel}
                        className="flex-1 py-2.5 rounded-xl border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-[var(--color-text-secondary)] transition-colors text-sm"
                    >
                        Cancelar
                    </button>
                    <button
                        onClick={handleSubmit}
                        disabled={loading || !name.trim() || !price || lookupStatus === 'loading'}
                        className="flex-1 py-2.5 rounded-xl bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white font-bold text-sm transition-colors disabled:opacity-40"
                    >
                        {loading ? 'Salvando...' : 'Cadastrar'}
                    </button>
                </div>
            </div>
        </div>
    );
}
