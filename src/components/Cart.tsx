import type { CartItem } from '../pages/POSPage';
import { format } from '../lib/moneyLib';

interface Props {
    items: CartItem[];
    selectedId: number | null;
    onSelect: (item: CartItem) => void;
    onEdit: (item: CartItem) => void;
    onRemove: (productId: number) => void;
}

export default function Cart({ items, selectedId, onSelect, onEdit, onRemove }: Props) {
    if (items.length === 0) {
        return (
            <div className="flex flex-col h-full items-center justify-center gap-2 text-[var(--color-text-muted)]">
                <span className="text-5xl">🛒</span>
                <p className="text-sm">Carrinho vazio</p>
                <p className="text-xs opacity-60">Bipe um produto ou busque pelo nome</p>
            </div>
        );
    }

    return (
        <div className="h-full overflow-y-auto px-2 py-2 space-y-1.5">
            {items.map((item, idx) => {
                const isSelected = item.productId === selectedId;
                return (
                    <div
                        key={item.productId}
                        onClick={() => onSelect(item)}
                        className={`rounded-xl border transition-all fade-in cursor-pointer ${isSelected
                                ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/10'
                                : 'border-[var(--color-border)] bg-[var(--color-bg-card)] hover:border-[var(--color-border)]'
                            }`}
                    >
                        <div className="px-3 py-2.5 flex items-center gap-2">
                            {/* Número */}
                            <span className={`text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${isSelected ? 'bg-[var(--color-accent)] text-white' : 'bg-[var(--color-bg-hover)] text-[var(--color-text-muted)]'
                                }`}>
                                {idx + 1}
                            </span>

                            {/* Info */}
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-[var(--color-text-primary)] truncate">{item.name}</p>
                                <div className="flex items-center gap-2 mt-0.5">
                                    <span className="text-xs text-[var(--color-text-muted)]">
                                        {item.unit === 'KG' ? `${item.quantity} kg` : `${item.quantity} un`}
                                        {' × '}{format(item.unitPrice)}
                                    </span>
                                    {Number(item.discountPct) > 0 && (
                                        <span className="text-[10px] text-[var(--color-warning)] bg-[var(--color-warning)]/10 px-1.5 py-0.5 rounded-full">
                                            -{item.discountPct}%
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Subtotal */}
                            <p className={`money text-base font-bold shrink-0 ${isSelected ? 'text-[var(--color-accent)]' : 'text-[var(--color-text-primary)]'}`}>
                                {format(item.subtotal)}
                            </p>

                            {/* Botão Editar — visível apenas quando selecionado */}
                            {isSelected && (
                                <button
                                    onClick={(e) => { e.stopPropagation(); onEdit(item); }}
                                    className="shrink-0 px-2.5 py-1 rounded-lg bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white text-xs font-bold transition-colors"
                                >
                                    Editar
                                </button>
                            )}

                            {/* Remover */}
                            <button
                                onClick={(e) => { e.stopPropagation(); onRemove(item.productId); }}
                                className="text-[var(--color-text-muted)] hover:text-[var(--color-danger)] transition-colors text-xs shrink-0 w-5 h-5 flex items-center justify-center rounded hover:bg-[var(--color-danger)]/10"
                                title="Remover"
                            >
                                ✕
                            </button>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
