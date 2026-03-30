import { useState, useEffect } from 'react';
import type { CashFlowData } from '../types/global';
import { format, sumAll } from '../lib/moneyLib';

interface Props { sessionId: number; }

export default function CashFlowPanel({ sessionId }: Props) {
    const [flows, setFlows] = useState<CashFlowData[]>([]);
    const [showForm, setShowForm] = useState(false);
    const [type, setType] = useState<'IN' | 'OUT'>('OUT');
    const [amount, setAmount] = useState('');
    const [description, setDescription] = useState('');
    const [loading, setLoading] = useState(false);

    const load = async () => {
        const data = await window.api.cashflow.list(sessionId);
        setFlows(data);
    };

    useEffect(() => { load(); }, [sessionId]); // eslint-disable-line

    const handleSubmit = async () => {
        if (!amount || !description) return;
        setLoading(true);
        await window.api.cashflow.add({ sessionId, type, amount, description });
        setAmount('');
        setDescription('');
        setShowForm(false);
        setLoading(false);
        load();
    };

    const totalIn = sumAll(flows.filter((f) => f.type === 'IN').map((f) => f.amount));
    const totalOut = sumAll(flows.filter((f) => f.type === 'OUT').map((f) => f.amount));

    return (
        <div className="flex flex-col h-full p-4 gap-4 overflow-hidden">
            {/* Resumo */}
            <div className="grid grid-cols-2 gap-3">
                <div className="bg-[var(--color-bg-card)] rounded-xl p-3 border border-[var(--color-border)]">
                    <p className="text-xs text-[var(--color-text-muted)] uppercase tracking-wide mb-1">Entradas</p>
                    <p className="money text-lg font-bold text-[var(--color-accent)]">{format(totalIn)}</p>
                </div>
                <div className="bg-[var(--color-bg-card)] rounded-xl p-3 border border-[var(--color-border)]">
                    <p className="text-xs text-[var(--color-text-muted)] uppercase tracking-wide mb-1">Saídas</p>
                    <p className="money text-lg font-bold text-[var(--color-danger)]">{format(totalOut)}</p>
                </div>
            </div>

            {/* Botão de sangria / entrada */}
            <button
                onClick={() => setShowForm((v) => !v)}
                className="w-full py-2 rounded-lg border border-dashed border-[var(--color-border)] text-[var(--color-text-secondary)] text-sm hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] transition-colors"
            >
                {showForm ? '✕ Cancelar' : '+ Registrar Movimentação'}
            </button>

            {/* Formulário de movimentação */}
            {showForm && (
                <div className="bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-xl p-3 space-y-3 fade-in">
                    <div className="flex gap-2">
                        <button
                            onClick={() => setType('OUT')}
                            className={`flex-1 py-1.5 rounded-lg text-sm font-medium transition-colors ${type === 'OUT' ? 'bg-[var(--color-danger)] text-white' : 'bg-[var(--color-bg-hover)] text-[var(--color-text-secondary)]'}`}
                        >
                            Sangria (Saída)
                        </button>
                        <button
                            onClick={() => setType('IN')}
                            className={`flex-1 py-1.5 rounded-lg text-sm font-medium transition-colors ${type === 'IN' ? 'bg-[var(--color-accent)] text-white' : 'bg-[var(--color-bg-hover)] text-[var(--color-text-secondary)]'}`}
                        >
                            Entrada
                        </button>
                    </div>
                    <input
                        type="number" step="0.01" min="0" placeholder="Valor (R$)"
                        value={amount} onChange={(e) => setAmount(e.target.value)}
                        className="money w-full bg-[var(--color-bg-hover)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none"
                    />
                    <input
                        type="text" placeholder="Descrição"
                        value={description} onChange={(e) => setDescription(e.target.value)}
                        className="w-full bg-[var(--color-bg-hover)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none"
                    />
                    <button
                        onClick={handleSubmit}
                        disabled={loading || !amount || !description}
                        className="w-full py-2 rounded-lg bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white text-sm font-semibold disabled:opacity-40 transition-colors"
                    >
                        {loading ? 'Salvando...' : 'Confirmar'}
                    </button>
                </div>
            )}

            {/* Histórico */}
            <div className="flex-1 overflow-y-auto space-y-1.5">
                <p className="text-xs text-[var(--color-text-muted)] uppercase tracking-wide">Histórico da Sessão</p>
                {flows.length === 0 && (
                    <p className="text-xs text-[var(--color-text-muted)] py-4 text-center">Nenhuma movimentação ainda</p>
                )}
                {flows.map((f) => (
                    <div key={f.id} className="flex items-center justify-between bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-lg px-3 py-2">
                        <div>
                            <p className="text-xs text-[var(--color-text-secondary)]">{f.description}</p>
                            <p className="text-[10px] text-[var(--color-text-muted)]">
                                {new Date(f.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                            </p>
                        </div>
                        <p className={`money text-sm font-bold ${f.type === 'IN' ? 'text-[var(--color-accent)]' : 'text-[var(--color-danger)]'}`}>
                            {f.type === 'OUT' ? '-' : '+'}{format(f.amount)}
                        </p>
                    </div>
                ))}
            </div>
        </div>
    );
}
