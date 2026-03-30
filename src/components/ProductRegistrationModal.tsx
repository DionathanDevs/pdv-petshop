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
    const [stock, setStock] = useState('0');
    const [loading, setLoading] = useState(false);
    const [lookupStatus, setLookupStatus] = useState<'loading' | 'found' | 'offline' | 'notfound'>('loading');

    // UC01 / RF02 / TC01: Tenta lookup automático ao abrir, mesmo antes de qualquer interação
    useEffect(() => {
        if (!barcode) {
            setLookupStatus('notfound');
            return;
        }
        setLookupStatus('loading');
        window.api.product.eanLookup(barcode).then((res) => {
            if (res) {
                setName(res.name);
                setLookupStatus('found');
            } else {
                // TC01: Campo de nome habilitado imediatamente em caso de falha
                setLookupStatus(navigator.onLine ? 'notfound' : 'offline');
            }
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
            stock,
        });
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
            <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl shadow-2xl p-6 w-[440px]">
                <div className="flex items-center justify-between mb-4">
                    <div>
                        <h2 className="text-lg font-bold text-[var(--color-text-primary)]">Novo Produto</h2>
                        {barcode && <p className="text-xs text-[var(--color-text-muted)] font-mono mt-0.5">EAN: {barcode}</p>}
                    </div>
                    <button onClick={onCancel} className="text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]">✕</button>
                </div>

                <div className="mb-4">{statusBadge()}</div>

                <div className="space-y-3">
                    {/* Nome */}
                    <label className="block">
                        <span className="text-xs text-[var(--color-text-muted)] uppercase tracking-wide block mb-1">Nome do produto *</span>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            disabled={lookupStatus === 'loading'}
                            autoFocus={lookupStatus !== 'loading'}
                            placeholder="Ex: Ração Golden Adulto 15kg"
                            className="w-full bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none disabled:opacity-40"
                        />
                    </label>

                    {/* Tipo de unidade */}
                    <div>
                        <span className="text-xs text-[var(--color-text-muted)] uppercase tracking-wide block mb-1">Tipo *</span>
                        <div className="flex gap-2">
                            <button
                                onClick={() => setUnit('UNIT')}
                                className={`flex-1 py-1.5 rounded-lg text-sm font-medium transition-colors ${unit === 'UNIT' ? 'bg-[var(--color-accent)] text-white' : 'bg-[var(--color-bg-card)] text-[var(--color-text-secondary)] border border-[var(--color-border)]'}`}
                            >
                                Unitário (EAN)
                            </button>
                            <button
                                onClick={() => setUnit('KG')}
                                className={`flex-1 py-1.5 rounded-lg text-sm font-medium transition-colors ${unit === 'KG' ? 'bg-[var(--color-accent)] text-white' : 'bg-[var(--color-bg-card)] text-[var(--color-text-secondary)] border border-[var(--color-border)]'}`}
                            >
                                A Granel (kg)
                            </button>
                        </div>
                    </div>

                    {/* Preço */}
                    <div className="flex gap-3">
                        <label className="flex-1">
                            <span className="text-xs text-[var(--color-text-muted)] uppercase tracking-wide block mb-1">
                                Preço {unit === 'KG' ? '(R$/kg)' : '(R$/un)'} *
                            </span>
                            <input
                                type="number" step="0.01" min="0" value={price}
                                onChange={(e) => setPrice(e.target.value)}
                                placeholder="0.00"
                                className="money w-full bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none"
                            />
                        </label>
                        <label className="w-28">
                            <span className="text-xs text-[var(--color-text-muted)] uppercase tracking-wide block mb-1">
                                Estoque
                            </span>
                            <input
                                type="number" step={unit === 'KG' ? '0.001' : '1'} min="0" value={stock}
                                onChange={(e) => setStock(e.target.value)}
                                className="money w-full bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none"
                            />
                        </label>
                    </div>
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
                        {loading ? 'Salvando...' : 'Cadastrar e Adicionar'}
                    </button>
                </div>
            </div>
        </div>
    );
}
