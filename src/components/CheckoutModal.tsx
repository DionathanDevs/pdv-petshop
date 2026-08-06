import { useState, useEffect } from 'react';
import type { CartItem } from '../pages/POSPage';
import type { CashSessionData } from '../types/global';
import { format, subtract } from '../lib/moneyLib';
import Decimal from 'decimal.js';

type PayMethod = 'CASH' | 'PIX' | 'CARD' | 'MIXED';

interface Props {
    items: CartItem[];
    total: string;
    session: CashSessionData;
    onConfirmed: () => void;
    onCancel: () => void;
}

interface MixedAmounts { CASH: string; PIX: string; CARD: string; }

export default function CheckoutModal({ items, total, session, onConfirmed, onCancel }: Props) {
    const [method, setMethod] = useState<PayMethod>('CASH');
    const [amountPaid, setAmountPaid] = useState('');
    const [mixed, setMixed] = useState<MixedAmounts>({ CASH: '', PIX: '', CARD: '' });
    const [loading, setLoading] = useState(false);
    const [done, setDone] = useState(false);
    const [changeValue, setChangeValue] = useState('0.00');
    
    // Keyboard shortcuts for Checkout
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (done || loading) return;
            
            switch (e.key) {
                case 'F1': e.preventDefault(); setMethod('CASH'); break;
                case 'F2': e.preventDefault(); setMethod('PIX'); break;
                case 'F3': e.preventDefault(); setMethod('CARD'); break;
                case 'F4': e.preventDefault(); setMethod('MIXED'); break;
                case 'Escape': 
                    e.preventDefault();
                    onCancel(); 
                    break;
                case 'Enter':
                    e.preventDefault();
                    handleConfirm();
                    break;
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [done, loading, onCancel, amountPaid, mixed, method, total]);

    // ── Troco em tempo real ──────────────────────────────────────────────────
    useEffect(() => {
        if (method === 'CASH') {
            const paid = new Decimal(amountPaid || '0');
            const tot = new Decimal(total);
            setChangeValue(paid.gt(tot) ? paid.minus(tot).toFixed(2) : '0.00');
        } else if (method === 'MIXED') {
            // Troco = dinheiro pago − parte do total que cabe ao dinheiro
            // parte cash do total = total − (PIX + CARD)
            const cashPaid = new Decimal(mixed.CASH || '0');
            const nonCash = new Decimal(mixed.PIX || '0').plus(new Decimal(mixed.CARD || '0'));
            const cashNeeded = new Decimal(total).minus(nonCash);
            const chg = cashPaid.minus(cashNeeded.gt(0) ? cashNeeded : new Decimal(0));
            setChangeValue(chg.gt(0) ? chg.toFixed(2) : '0.00');
        } else {
            setChangeValue('0.00');
        }
    }, [amountPaid, total, method, mixed]);

    // ── Totalizadores ────────────────────────────────────────────────────────
    const mixedTotal = () =>
        new Decimal(mixed.CASH || '0').plus(mixed.PIX || '0').plus(mixed.CARD || '0').toFixed(2);

    // ── Validações ───────────────────────────────────────────────────────────
    const isValid = () => {
        const tot = new Decimal(total);
        if (method === 'CASH') return new Decimal(amountPaid || '0').gte(tot);
        if (method === 'PIX' || method === 'CARD') return true;
        if (method === 'MIXED') return new Decimal(mixedTotal()).gte(tot);
        return false;
    };

    // ── Confirmação ──────────────────────────────────────────────────────────
    const handleConfirm = async () => {
        if (!isValid()) return;
        setLoading(true);

        const paid = method === 'CASH' ? amountPaid : method === 'MIXED' ? mixedTotal() : total;
        const change = (method === 'CASH' || method === 'MIXED') ? changeValue : '0.00';

        await window.api.sale.create({
            sessionId: session.id,
            total,
            discount: '0',
            paymentMethod: method,
            amountPaid: paid,
            change,
            items: items.map((i) => ({
                productId: i.productId,
                name: i.name,
                quantity: i.quantity,
                unitPrice: i.unitPrice,
                discount: i.discountPct,
                subtotal: i.subtotal,
            })),
        });

        setLoading(false);
        setDone(true);
        setTimeout(() => onConfirmed(), 1400);
    };

    const methodBtn = (m: PayMethod, label: string, emoji: string) => (
        <button key={m} onClick={() => setMethod(m)}
            className={`flex-1 flex flex-col items-center gap-1 py-3 rounded-xl border-2 transition-all ${method === m
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/10 text-[var(--color-accent)]'
                    : 'border-[var(--color-border)] text-[var(--color-text-muted)] hover:border-[var(--color-text-muted)]'
                }`}
        >
            <span className="text-xl">{emoji}</span>
            <span className="text-xs font-bold">{label}</span>
        </button>
    );

    // ── Tela de sucesso ───────────────────────────────────────────────────────
    if (done) {
        return (
            <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center fade-in">
                <div className="flex flex-col items-center gap-4 p-10 bg-[var(--color-bg-secondary)] rounded-2xl border border-[var(--color-accent)] shadow-2xl shadow-[var(--color-accent)]/20">
                    <div className="text-6xl animate-bounce">✅</div>
                    <p className="text-2xl font-bold text-[var(--color-accent)]">Venda Concluída!</p>
                    {parseFloat(changeValue) > 0 && (
                        <p className="text-[var(--color-text-secondary)] money text-lg">
                            💰 Troco em dinheiro:{' '}
                            <span className="font-bold text-[var(--color-warning)]">{format(changeValue)}</span>
                        </p>
                    )}
                </div>
            </div>
        );
    }

    return (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center fade-in">
            <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl shadow-2xl p-6 w-[480px]">

                {/* Header */}
                <div className="flex justify-between items-center mb-5">
                    <div>
                        <h2 className="text-lg font-bold text-[var(--color-text-primary)]">Finalizar Venda</h2>
                        <p className="text-xs text-[var(--color-text-muted)] mt-0.5">{items.length} item(ns) no carrinho</p>
                    </div>
                    <button onClick={onCancel} className="text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]">✕</button>
                </div>

                {/* Total */}
                <div className="bg-[var(--color-bg-primary)] rounded-xl px-5 py-4 mb-5 text-center border border-[var(--color-border)]">
                    <p className="text-xs text-[var(--color-text-muted)] uppercase tracking-widest mb-1">Total a Cobrar</p>
                    <p className="money text-4xl font-bold text-[var(--color-accent)]">{format(total)}</p>
                </div>

                {/* Métodos */}
                <div className="flex gap-2 mb-5">
                    {methodBtn('CASH', 'Dinheiro [F1]', '💵')}
                    {methodBtn('PIX', 'Pix [F2]', '📱')}
                    {methodBtn('CARD', 'Cartão [F3]', '💳')}
                    {methodBtn('MIXED', 'Misto [F4]', '🔀')}
                </div>

                {/* ── CASH ── */}
                {method === 'CASH' && (
                    <div className="space-y-3 mb-5">
                        <label className="block">
                            <span className="text-xs text-[var(--color-text-muted)] uppercase tracking-wide block mb-1">Valor Recebido (R$)</span>
                            <input type="text" inputMode="decimal" value={amountPaid}
                                onChange={(e) => setAmountPaid(e.target.value)} autoFocus placeholder="0,00"
                                className="money w-full text-2xl text-center bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-xl px-4 py-3 text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none"
                            />
                        </label>
                        {amountPaid && new Decimal(amountPaid || '0').lt(new Decimal(total)) && (
                            <p className="text-xs text-[var(--color-danger)] text-center">
                                ⚠ Valor insuficiente — faltam {format(subtract(total, amountPaid))}
                            </p>
                        )}
                        {parseFloat(changeValue) > 0 && (
                            <div className="flex items-center justify-between bg-[var(--color-warning)]/10 border border-[var(--color-warning)]/30 rounded-xl px-4 py-3">
                                <span className="text-sm text-[var(--color-warning)] font-semibold">💰 Troco</span>
                                <span className="money text-xl font-bold text-[var(--color-warning)]">{format(changeValue)}</span>
                            </div>
                        )}
                    </div>
                )}

                {method === 'PIX' && (
                    <div className="mb-5 bg-blue-500/10 border border-blue-500/20 rounded-xl px-4 py-3 text-center">
                        <p className="text-sm text-blue-400">Confirme o recebimento do Pix antes de concluir</p>
                    </div>
                )}

                {method === 'CARD' && (
                    <div className="mb-5 bg-purple-500/10 border border-purple-500/20 rounded-xl px-4 py-3 text-center">
                        <p className="text-sm text-purple-400">Confirme a aprovação no terminal de cartão</p>
                    </div>
                )}

                {/* ── MIXED ── */}
                {method === 'MIXED' && (
                    <div className="space-y-2 mb-5">
                        {(['CASH', 'PIX', 'CARD'] as const).map((m) => (
                            <div key={m} className="flex items-center gap-3">
                                <span className="text-xs text-[var(--color-text-muted)] w-20">
                                    {m === 'CASH' ? '💵 Dinheiro' : m === 'PIX' ? '📱 Pix' : '💳 Cartão'}
                                </span>
                                <input type="text" inputMode="decimal" value={mixed[m]}
                                    onChange={(e) => setMixed((prev) => ({ ...prev, [m]: e.target.value }))}
                                    placeholder="0,00"
                                    className="money flex-1 bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-lg px-3 py-1.5 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none"
                                />
                            </div>
                        ))}

                        {/* Resumo */}
                        <div className="pt-2 border-t border-[var(--color-border)] space-y-1">
                            <div className="flex justify-between">
                                <span className="text-xs text-[var(--color-text-muted)]">Total informado</span>
                                <span className={`money text-sm font-bold ${new Decimal(mixedTotal()).gte(new Decimal(total)) ? 'text-[var(--color-accent)]' : 'text-[var(--color-danger)]'}`}>
                                    {format(mixedTotal())}
                                </span>
                            </div>
                            {/* Troco em dinheiro no misto */}
                            {parseFloat(changeValue) > 0 && (
                                <div className="flex justify-between">
                                    <span className="text-xs text-[var(--color-warning)]">💰 Troco em dinheiro</span>
                                    <span className="money text-sm font-bold text-[var(--color-warning)]">{format(changeValue)}</span>
                                </div>
                            )}
                            {new Decimal(mixedTotal()).lt(new Decimal(total)) && (
                                <p className="text-xs text-[var(--color-danger)]">
                                    ⚠ Faltam {format(new Decimal(total).minus(new Decimal(mixedTotal())).toFixed(2))}
                                </p>
                            )}
                        </div>
                    </div>
                )}

                {/* Botões */}
                <div className="flex gap-3">
                    <button onClick={onCancel}
                        className="flex-1 py-3 rounded-xl border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-[var(--color-text-secondary)] transition-colors text-sm">
                        Cancelar
                    </button>
                    <button onClick={handleConfirm} disabled={!isValid() || loading}
                        className="flex-1 py-3 rounded-xl bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white font-bold text-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
                        {loading ? 'Processando...' : '✓ Confirmar Pagamento'}
                    </button>
                </div>
            </div>
        </div>
    );
}
