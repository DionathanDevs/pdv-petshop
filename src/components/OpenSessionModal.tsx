import { useState } from 'react';
import type { CashSessionData } from '../types/global';
import { format } from '../lib/moneyLib';

interface Props {
    onOpened: (session: CashSessionData) => void;
}

export default function OpenSessionModal({ onOpened }: Props) {
    const [opening, setOpening] = useState('0.00');
    const [loading, setLoading] = useState(false);

    const handleOpen = async () => {
        setLoading(true);
        const finalOpening = opening.trim() === '' ? '0' : opening;
        const session = await window.api.session.open(finalOpening);
        setLoading(false);
        onOpened(session);
    };

    return (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center fade-in">
            <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl shadow-2xl p-8 w-96">
                <div className="text-center mb-6">
                    <div className="text-5xl mb-3">🏪</div>
                    <h1 className="text-xl font-bold text-[var(--color-text-primary)]">Abrir Caixa</h1>
                    <p className="text-sm text-[var(--color-text-secondary)] mt-1">Informe o troco inicial disponível</p>
                </div>

                <label className="block mb-6">
                    <span className="text-xs text-[var(--color-text-muted)] uppercase tracking-wide block mb-2">
                        Saldo Inicial (R$)
                    </span>
                    <input
                        type="text"
                        inputMode="decimal"
                        value={opening}
                        onChange={(e) => setOpening(e.target.value)}
                        className="money w-full bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-xl px-4 py-3 text-2xl text-center text-[var(--color-text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]/50"
                        placeholder="0,00"
                        autoFocus
                    />
                    <p className="text-xs text-[var(--color-text-muted)] text-center mt-1">{format(opening)}</p>
                </label>

                <button
                    onClick={handleOpen}
                    disabled={loading}
                    className="w-full py-3 rounded-xl bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white font-bold text-base transition-colors disabled:opacity-50"
                >
                    {loading ? 'Abrindo...' : 'Abrir Caixa'}
                </button>
            </div>
        </div>
    );
}
