import { useState, useEffect } from 'react';
import type { CashSessionData, SaleData, CashFlowData } from '../types/global';
import { sumAll, format } from '../lib/moneyLib';

interface Props {
    session: CashSessionData;
    onClosed: (session: CashSessionData) => void;
    onCancel: () => void;
}

type PayMethod = 'CASH' | 'PIX' | 'CARD';

export default function CloseRegisterModal({ session, onClosed, onCancel }: Props) {
    const [sales, setSales] = useState<SaleData[]>([]);
    const [flows, setFlows] = useState<CashFlowData[]>([]);
    const [loading, setLoading] = useState(true);
    const [closing, setClosing] = useState(false);

    useEffect(() => {
        Promise.all([
            window.api.sale.listBySession(session.id),
            window.api.cashflow.list(session.id),
        ]).then(([s, f]) => { setSales(s); setFlows(f); setLoading(false); });
    }, [session.id]);

    // TC04 — Auditoria por método de pagamento
    const totalByMethod = (method: PayMethod): string => {
        const relevant = sales.filter((s) => s.paymentMethod === method || s.paymentMethod === 'MIXED');
        return sumAll(relevant.map((s) => s.total));
    };

    const totalCash = totalByMethod('CASH');
    const totalPix = totalByMethod('PIX');
    const totalCard = totalByMethod('CARD');
    const totalOut = sumAll(flows.filter((f) => f.type === 'OUT').map((f) => f.amount));

    // Saldo esperado em dinheiro: abertura + vendas dinheiro - sangrias
    const expectedCash = sumAll([session.openingBalance, totalCash]).replace(
        /^([\d.]+)$/, (v) => String(parseFloat(v) - parseFloat(totalOut))
    );

    const handleClose = async () => {
        setClosing(true);
        const closed = await window.api.session.close(session.id);
        setClosing(false);
        onClosed(closed);
    };

    return (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center fade-in">
            <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl shadow-2xl p-6 w-[480px] max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between mb-5">
                    <div>
                        <h2 className="text-lg font-bold text-[var(--color-text-primary)]">Fechar Caixa</h2>
                        <p className="text-xs text-[var(--color-text-muted)] mt-0.5">Relatório de Fechamento — Auditoria</p>
                    </div>
                    <button onClick={onCancel} className="text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]">✕</button>
                </div>

                {loading ? (
                    <p className="text-center text-[var(--color-text-muted)] py-8 animate-pulse">Calculando...</p>
                ) : (
                    <div className="space-y-4">
                        {/* Resumo de vendas por método */}
                        <div className="bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-xl p-4 space-y-3">
                            <p className="text-xs text-[var(--color-text-muted)] uppercase tracking-wide font-semibold">Vendas por Método</p>
                            {[
                                { label: '💰 Dinheiro', value: totalCash, color: 'text-[var(--color-accent)]' },
                                { label: '📱 Pix', value: totalPix, color: 'text-blue-400' },
                                { label: '💳 Cartão', value: totalCard, color: 'text-purple-400' },
                            ].map(({ label, value, color }) => (
                                <div key={label} className="flex items-center justify-between">
                                    <span className="text-sm text-[var(--color-text-secondary)]">{label}</span>
                                    <span className={`money text-sm font-bold ${color}`}>{format(value)}</span>
                                </div>
                            ))}
                        </div>

                        {/* Fluxo de caixa */}
                        <div className="bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-xl p-4 space-y-3">
                            <p className="text-xs text-[var(--color-text-muted)] uppercase tracking-wide font-semibold">Balanço de Caixa</p>
                            <div className="flex justify-between text-sm">
                                <span className="text-[var(--color-text-secondary)]">Troco inicial</span>
                                <span className="money font-medium">{format(session.openingBalance)}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                                <span className="text-[var(--color-text-secondary)]">Total de saídas (sangrias)</span>
                                <span className="money text-[var(--color-danger)] font-medium">- {format(totalOut)}</span>
                            </div>
                            <div className="border-t border-[var(--color-border)] pt-2 flex justify-between">
                                <span className="text-sm font-semibold text-[var(--color-text-primary)]">Esperado em dinheiro</span>
                                <span className="money text-base font-bold text-[var(--color-accent)]">
                                    {format(sumAll([session.openingBalance, totalCash, `-${totalOut}`]))}
                                </span>
                            </div>
                        </div>

                        <p className="text-xs text-[var(--color-text-muted)] text-center">
                            Total de {sales.length} venda(s) nesta sessão
                        </p>

                        <div className="flex gap-3 pt-2">
                            <button
                                onClick={onCancel}
                                className="flex-1 py-2.5 rounded-xl border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-[var(--color-text-secondary)] transition-colors text-sm"
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={handleClose}
                                disabled={closing}
                                className="flex-1 py-2.5 rounded-xl bg-[var(--color-danger)] hover:opacity-80 text-white font-bold text-sm transition-opacity disabled:opacity-50"
                            >
                                {closing ? 'Fechando...' : 'Confirmar Fechamento'}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
