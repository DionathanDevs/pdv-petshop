import { useState } from 'react';
import type { CartItem } from '../App';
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

    const appendDigit = (d: string) => {
        setQty((prev) => {
            if (item.unit === 'UNIT') {
                // Unitário: sem decimais
                const next = prev + d;
                return String(parseInt(next, 10) || d);
            }
            return prev + d;
        });
    };

    const appendDot = () => {
        if (item.unit === 'UNIT') return; // unitário não tem vírgula
        setQty((prev) => prev.includes('.') ? prev : (prev || '0') + '.');
    };

    const backspace = () => {
        setQty((prev) => prev.length <= 1 ? '' : prev.slice(0, -1));
    };

    const subtotalPreview = qty ? calcSubtotal(item.unitPrice, qty, item.discountPct) : '0.00';
    const isValid = parseFloat(qty || '0') > 0;

    const numBtn = (label: string, onClick: () => void, cls = '') => (
        <button
            key={label}
            onClick={onClick}
            className={`flex items-center justify-center rounded-xl text-xl font-semibold transition-all active:scale-95 select-none
        bg-[var(--color-bg-hover)] hover:bg-[var(--color-border)] text-[var(--color-text-primary)] ${cls}`}
        >
            {label}
        </button>
    );

    return (
        <div className="fixed inset-0 bg-black/65 z-50 flex items-center justify-center fade-in" onClick={onCancel}>
            <div
                className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl shadow-2xl p-6 w-[480px]"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Produto */}
                <div className="mb-4 text-center">
                    <p className="text-xs text-[var(--color-text-muted)] uppercase tracking-widest mb-1">
                        {item.unit === 'KG' ? 'Peso em kg' : 'Quantidade'}
                    </p>
                    <p className="text-sm font-semibold text-[var(--color-text-primary)] truncate">{item.name}</p>
                    <p className="text-xs text-[var(--color-text-muted)]">
                        {format(item.unitPrice)}{item.unit === 'KG' ? '/kg' : '/un'}
                    </p>
                </div>

                {/* Display */}
                <div className="bg-[var(--color-bg-primary)] rounded-xl px-4 py-3 mb-4 border border-[var(--color-border)] text-center">
                    <p className="money text-5xl font-bold text-[var(--color-text-primary)] min-h-[64px] flex items-center justify-center">
                        {qty || <span className="text-[var(--color-text-muted)] text-2xl">{item.unit === 'KG' ? '0.000' : '0'}</span>}
                        {qty && <span className="text-base text-[var(--color-text-muted)] ml-1">{item.unit === 'KG' ? 'kg' : 'un'}</span>}
                    </p>
                    {isValid && (
                        <p className="money text-sm text-[var(--color-accent)] mt-1">= {format(subtotalPreview)}</p>
                    )}
                </div>

                {/* Grid numérico */}
                <div className="grid grid-cols-3 gap-2 mb-4" style={{ height: '240px' }}>
                    {['7', '8', '9', '4', '5', '6', '1', '2', '3'].map((d) => numBtn(d, () => appendDigit(d)))}
                    {numBtn('⌫', backspace, 'text-[var(--color-warning)]')}
                    {numBtn('0', () => appendDigit('0'))}
                    {item.unit === 'KG'
                        ? numBtn(',', appendDot, 'text-[var(--color-text-secondary)]')
                        : <div />
                    }
                </div>

                {/* Ações */}
                <div className="flex gap-2">
                    <button
                        onClick={onCancel}
                        className="flex-1 py-2.5 rounded-xl border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-[var(--color-text-secondary)] text-sm transition-colors"
                    >
                        Cancelar
                    </button>
                    <button
                        onClick={() => isValid && onConfirm(qty)}
                        disabled={!isValid}
                        className="flex-2 flex-[2] py-2.5 rounded-xl bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white font-bold text-sm disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                        ✓ Confirmar
                    </button>
                </div>
            </div>
        </div>
    );
}
