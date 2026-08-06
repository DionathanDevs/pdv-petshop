import { useState, useRef, useEffect } from 'react';
import type { CartItem } from '../pages/POSPage';
import { calcSubtotal, format } from '../lib/moneyLib';
import Decimal from 'decimal.js';

interface Props {
    item: CartItem;
    onConfirm: (discountPct: string) => void;
    onCancel: () => void;
}

export default function DiscountModal({ item, onConfirm, onCancel }: Props) {
    const [discount, setDiscount] = useState(
        Number(item.discountPct) > 0 ? item.discountPct : ''
    );
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        // Focus when modal opens
        setTimeout(() => inputRef.current?.focus(), 50);
    }, []);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onConfirm(discount || '0');
    };

    // Calculate subtotal dynamically
    const subtotalPreview = calcSubtotal(item.unitPrice, item.quantity, discount || '0');
    // Discount value in BRL
    const gross = new Decimal(item.unitPrice).times(new Decimal(item.quantity));
    const finalAmount = new Decimal(subtotalPreview);
    const discountAmount = gross.minus(finalAmount);

    return (
        <div className="fixed inset-0 bg-black/65 z-50 flex items-center justify-center fade-in" onClick={onCancel}>
            <div
                className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl shadow-2xl p-6 w-[400px]"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="mb-4 text-center">
                    <p className="text-xs text-[var(--color-text-muted)] uppercase tracking-widest mb-1">
                        Aplicar Desconto
                    </p>
                    <p className="text-sm font-semibold text-[var(--color-text-primary)] truncate">{item.name}</p>
                    <p className="text-xs text-[var(--color-text-muted)]">
                        {item.quantity} x {format(item.unitPrice)}
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="relative">
                        <label className="text-xs text-[var(--color-text-muted)] uppercase mb-2 block">
                            Desconto em %
                        </label>
                        <div className="relative flex items-center">
                            <input
                                ref={inputRef}
                                type="text"
                                inputMode="decimal"
                                value={discount}
                                onChange={(e) => setDiscount(e.target.value)}
                                className="money w-full bg-[var(--color-bg-primary)] border-2 border-[var(--color-accent)] rounded-xl px-4 py-3 text-3xl font-bold text-[var(--color-text-primary)] focus:outline-none focus:ring-4 focus:ring-[var(--color-accent)]/20 text-center"
                                placeholder="0,00"
                            />
                            <span className="absolute right-4 text-xl text-[var(--color-text-muted)] font-bold">%</span>
                        </div>
                    </div>

                    <div className="bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl px-4 py-3 flex justify-between items-center">
                        <div>
                            <p className="text-[10px] text-[var(--color-text-muted)] uppercase">Valor Desconto</p>
                            <p className="text-sm font-semibold text-[var(--color-warning)]">
                                {discountAmount.gt(0) ? '-' + format(discountAmount.toString()) : 'R$ 0,00'}
                            </p>
                        </div>
                        <div className="text-right">
                            <p className="text-[10px] text-[var(--color-text-muted)] uppercase">Subtotal Final</p>
                            <p className="money text-xl font-bold text-[var(--color-accent)]">{format(subtotalPreview)}</p>
                        </div>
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
                            className="flex-[2] py-2.5 rounded-xl bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white font-bold text-sm transition-colors"
                        >
                            [ENTER] Confirmar
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
