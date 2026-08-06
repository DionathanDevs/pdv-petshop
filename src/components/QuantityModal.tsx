import { useState, useRef, useEffect } from 'react';
import type { CartItem } from '../pages/POSPage';
import { calcSubtotal, format } from '../lib/moneyLib';

interface Props {
    item: CartItem;
    onConfirm: (qty: string) => void;
    onCancel: () => void;
}

export default function QuantityModal({ item, onConfirm, onCancel }: Props) {
    const [qty, setQty] = useState(
        item.unit === 'KG' ? (item.quantity === '0.000' ? '' : item.quantity) : (item.quantity === '1' ? '' : item.quantity)
    );
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        // Focus automatically
        setTimeout(() => inputRef.current?.focus(), 50);
    }, []);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (isValid) {
            onConfirm(qty);
        }
    };

    const isValid = parseFloat(qty || '0') > 0;
    const subtotalPreview = qty ? calcSubtotal(item.unitPrice, qty, item.discountPct) : '0.00';

    return (
        <div className="fixed inset-0 bg-black/65 z-50 flex items-center justify-center fade-in" onClick={onCancel}>
            <div
                className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl shadow-2xl p-6 w-[400px]"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="mb-4 text-center">
                    <p className="text-xs text-[var(--color-text-muted)] uppercase tracking-widest mb-1">
                        {item.unit === 'KG' ? 'Peso em kg' : 'Quantidade'}
                    </p>
                    <p className="text-sm font-semibold text-[var(--color-text-primary)] truncate">{item.name}</p>
                    <p className="text-xs text-[var(--color-text-muted)]">
                        {format(item.unitPrice)}{item.unit === 'KG' ? '/kg' : '/un'}
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="relative">
                        <input
                            ref={inputRef}
                            type="text"
                            inputMode="decimal"
                            value={qty}
                            onChange={(e) => setQty(e.target.value)}
                            className="money w-full bg-[var(--color-bg-primary)] border-2 border-[var(--color-accent)] rounded-xl px-4 py-3 text-3xl font-bold text-[var(--color-text-primary)] focus:outline-none focus:ring-4 focus:ring-[var(--color-accent)]/20 text-center"
                            placeholder={item.unit === 'KG' ? '0,000' : '0'}
                        />
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xl text-[var(--color-text-muted)] font-bold">
                            {item.unit === 'KG' ? 'kg' : 'un'}
                        </span>
                    </div>

                    <div className="bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl px-4 py-3 flex justify-between items-center">
                        <span className="text-[10px] text-[var(--color-text-muted)] uppercase">Subtotal</span>
                        <span className="money text-xl font-bold text-[var(--color-accent)]">{format(subtotalPreview)}</span>
                    </div>

                    <div className="flex gap-2 pt-2">
                        <button
                            type="button"
                            onClick={onCancel}
                            className="flex-1 py-2.5 rounded-xl border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-[var(--color-text-secondary)] text-sm transition-colors"
                        >
                            [ESC] Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={!isValid}
                            className="flex-[2] py-2.5 rounded-xl bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white font-bold text-sm transition-colors disabled:opacity-50"
                        >
                            [ENTER] Confirmar
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
