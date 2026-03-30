import { useState, useEffect } from 'react';
import type { SessionDetailData, MonthlySummaryData } from '../types/global';
import { format, sumAll } from '../lib/moneyLib';

type View = 'daily' | 'monthly';

export default function ReportPage() {
    const [view, setView] = useState<View>('daily');
    const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [selectedMonth, setSelectedMonth] = useState(() => new Date().toISOString().slice(0, 7));
    const [dailyData, setDailyData] = useState<SessionDetailData[]>([]);
    const [monthlyData, setMonthlyData] = useState<MonthlySummaryData>({});
    const [loading, setLoading] = useState(false);
    const [expandedSession, setExpandedSession] = useState<number | null>(null);

    const loadDaily = async () => {
        setLoading(true);
        const data = await window.api.report.dailySessions(selectedDate);
        setDailyData(data);
        setLoading(false);
    };

    const loadMonthly = async () => {
        setLoading(true);
        const data = await window.api.report.monthlySummary(selectedMonth);
        setMonthlyData(data);
        setLoading(false);
    };

    useEffect(() => {
        if (view === 'daily') loadDaily();
        else loadMonthly();
    }, [view, selectedDate, selectedMonth]); // eslint-disable-line

    // ── Diário ─────────────────────────────────────────────────────────────────
    const totalSales = sumAll(dailyData.flatMap((s) => s.sales.map((sale) => sale.total)));
    const totalFlowOut = sumAll(
        dailyData.flatMap((s) => s.cashFlows.filter((f) => f.type === 'OUT').map((f) => f.amount))
    );

    const methodLabel: Record<string, string> = {
        CASH: '💵 Dinheiro', PIX: '📱 Pix', CARD: '💳 Cartão', MIXED: '🔀 Misto',
    };

    return (
        <div className="flex flex-col h-full bg-[var(--color-bg-primary)] text-[var(--color-text-primary)]">

            {/* Header */}
            <div className="flex items-center gap-4 px-5 py-3 border-b border-[var(--color-border)] bg-[var(--color-bg-secondary)]">
                <h1 className="text-base font-bold">📊 Relatórios</h1>

                <div className="flex gap-1 bg-[var(--color-bg-card)] rounded-lg p-1">
                    {(['daily', 'monthly'] as View[]).map((v) => (
                        <button
                            key={v}
                            onClick={() => setView(v)}
                            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${view === v ? 'bg-[var(--color-accent)] text-white' : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)]'
                                }`}
                        >
                            {v === 'daily' ? 'Por Dia' : 'Por Mês'}
                        </button>
                    ))}
                </div>

                {view === 'daily' ? (
                    <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)}
                        className="bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-lg px-3 py-1 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none"
                    />
                ) : (
                    <input type="month" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)}
                        className="bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-lg px-3 py-1 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none"
                    />
                )}
            </div>

            <div className="flex-1 overflow-y-auto p-5">
                {loading ? (
                    <div className="flex items-center justify-center h-40">
                        <p className="text-[var(--color-text-muted)] animate-pulse">Carregando...</p>
                    </div>
                ) : view === 'daily' ? (
                    <>
                        {/* Cards de resumo do dia */}
                        <div className="grid grid-cols-3 gap-4 mb-6">
                            {[
                                { label: 'Total Vendas', value: totalSales, color: 'text-[var(--color-accent)]' },
                                { label: 'Total Saídas', value: totalFlowOut, color: 'text-[var(--color-danger)]' },
                                { label: 'Saldo Líquido', value: String(parseFloat(totalSales) - parseFloat(totalFlowOut)), color: 'text-blue-400' },
                            ].map(({ label, value, color }) => (
                                <div key={label} className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-xl p-4">
                                    <p className="text-xs text-[var(--color-text-muted)] uppercase tracking-wide mb-1">{label}</p>
                                    <p className={`money text-2xl font-bold ${color}`}>{format(value)}</p>
                                </div>
                            ))}
                        </div>

                        {/* Sessões do dia */}
                        {dailyData.length === 0 ? (
                            <div className="text-center py-12 text-[var(--color-text-muted)]">
                                <p className="text-4xl mb-3">📭</p>
                                <p>Nenhuma sessão encontrada para este dia</p>
                            </div>
                        ) : dailyData.map((session) => {
                            const sessionTotal = sumAll(session.sales.map((s) => s.total));
                            const isExpanded = expandedSession === session.id;
                            return (
                                <div key={session.id} className="mb-4 bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-xl overflow-hidden">
                                    {/* Header da sessão */}
                                    <button
                                        onClick={() => setExpandedSession(isExpanded ? null : session.id)}
                                        className="w-full flex items-center justify-between px-4 py-3 hover:bg-[var(--color-bg-hover)] transition-colors"
                                    >
                                        <div className="flex items-center gap-3">
                                            <span className={`w-2 h-2 rounded-full ${session.status === 'OPEN' ? 'bg-[var(--color-accent)] animate-pulse' : 'bg-[var(--color-text-muted)]'}`} />
                                            <div className="text-left">
                                                <p className="text-sm font-semibold">Sessão #{session.id}</p>
                                                <p className="text-xs text-[var(--color-text-muted)]">
                                                    {new Date(session.openedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                                                    {session.closedAt && ` – ${new Date(session.closedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`}
                                                    {' · '}{session.sales.length} venda(s)
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <p className="money text-base font-bold text-[var(--color-accent)]">{format(sessionTotal)}</p>
                                            <span className="text-[var(--color-text-muted)] text-xs">{isExpanded ? '▲' : '▼'}</span>
                                        </div>
                                    </button>

                                    {/* Detalhes (expandido) */}
                                    {isExpanded && (
                                        <div className="border-t border-[var(--color-border)] fade-in">
                                            {/* Vendas */}
                                            {session.sales.length > 0 && (
                                                <div className="px-4 py-3">
                                                    <p className="text-xs text-[var(--color-text-muted)] uppercase tracking-wide mb-2">Vendas</p>
                                                    <div className="space-y-2">
                                                        {session.sales.map((sale) => (
                                                            <div key={sale.id} className="flex items-center justify-between bg-[var(--color-bg-card)] rounded-lg px-3 py-2">
                                                                <div>
                                                                    <p className="text-xs text-[var(--color-text-secondary)]">
                                                                        {new Date(sale.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                                                                        {' · '}{methodLabel[sale.paymentMethod] ?? sale.paymentMethod}
                                                                    </p>
                                                                    <p className="text-[10px] text-[var(--color-text-muted)]">{sale.items.length} item(ns)</p>
                                                                </div>
                                                                <p className="money text-sm font-bold text-[var(--color-accent)]">{format(sale.total)}</p>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Fluxo manual (sangrias/entradas) */}
                                            {session.cashFlows.filter((f) => f.type === 'OUT').length > 0 && (
                                                <div className="px-4 pb-3">
                                                    <p className="text-xs text-[var(--color-text-muted)] uppercase tracking-wide mb-2">Saídas Manuais</p>
                                                    <div className="space-y-1.5">
                                                        {session.cashFlows.filter((f) => f.type === 'OUT').map((f) => (
                                                            <div key={f.id} className="flex items-center justify-between bg-[var(--color-bg-card)] rounded-lg px-3 py-2">
                                                                <p className="text-xs text-[var(--color-text-secondary)]">{f.description}</p>
                                                                <p className="money text-sm font-bold text-[var(--color-danger)]">-{format(f.amount)}</p>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </>
                ) : (
                    // ── Visão Mensal ──────────────────────────────────────────────────
                    <>
                        <p className="text-sm text-[var(--color-text-muted)] mb-4">
                            Totais por dia em <strong className="text-[var(--color-text-primary)]">{selectedMonth}</strong>
                        </p>
                        {Object.keys(monthlyData).length === 0 ? (
                            <div className="text-center py-12 text-[var(--color-text-muted)]">
                                <p className="text-4xl mb-3">📭</p>
                                <p>Nenhum dado encontrado para este mês</p>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {/* Totais globais do mês */}
                                <div className="grid grid-cols-2 gap-4 mb-6">
                                    <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-xl p-4">
                                        <p className="text-xs text-[var(--color-text-muted)] uppercase tracking-wide mb-1">Total Entradas no Mês</p>
                                        <p className="money text-xl font-bold text-[var(--color-accent)]">
                                            {format(sumAll(Object.values(monthlyData).flatMap((d) => d.in)))}
                                        </p>
                                    </div>
                                    <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-xl p-4">
                                        <p className="text-xs text-[var(--color-text-muted)] uppercase tracking-wide mb-1">Total Saídas no Mês</p>
                                        <p className="money text-xl font-bold text-[var(--color-danger)]">
                                            {format(sumAll(Object.values(monthlyData).flatMap((d) => d.out)))}
                                        </p>
                                    </div>
                                </div>

                                {/* Tabela por dia */}
                                <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-xl overflow-hidden">
                                    <div className="grid grid-cols-4 px-4 py-2 border-b border-[var(--color-border)] text-[10px] text-[var(--color-text-muted)] uppercase tracking-wide">
                                        <span>Data</span><span className="text-right">Entradas</span><span className="text-right">Saídas</span><span className="text-right">Saldo</span>
                                    </div>
                                    {Object.entries(monthlyData)
                                        .sort(([a], [b]) => b.localeCompare(a))
                                        .map(([day, vals]) => {
                                            const inTotal = sumAll(vals.in);
                                            const outTotal = sumAll(vals.out);
                                            const balance = String(parseFloat(inTotal) - parseFloat(outTotal));
                                            return (
                                                <div key={day} className="grid grid-cols-4 px-4 py-2.5 border-b border-[var(--color-border)] last:border-0 hover:bg-[var(--color-bg-hover)] transition-colors">
                                                    <span className="text-sm text-[var(--color-text-secondary)]">
                                                        {new Date(day + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })}
                                                    </span>
                                                    <span className="text-right money text-sm text-[var(--color-accent)]">{format(inTotal)}</span>
                                                    <span className="text-right money text-sm text-[var(--color-danger)]">{format(outTotal)}</span>
                                                    <span className={`text-right money text-sm font-bold ${parseFloat(balance) >= 0 ? 'text-[var(--color-accent)]' : 'text-[var(--color-danger)]'}`}>{format(balance)}</span>
                                                </div>
                                            );
                                        })}
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
