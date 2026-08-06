import React, { useState } from 'react';

interface Props {
    title: string;
    description: string;
    onAuthorized: () => void;
    onCancel: () => void;
}

export default function SupervisorAuthModal({ title, description, onAuthorized, onCancel }: Props) {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!username.trim() || !password.trim()) {
            setError('Preencha todos os campos.');
            return;
        }

        setLoading(true);
        setError(null);

        try {
            const isAuthorized = await window.api.auth.verifyGestor({
                username: username.trim(),
                password
            });

            if (isAuthorized) {
                onAuthorized();
            } else {
                setError('Credenciais de supervisor inválidas ou usuário não é Gestor.');
            }
        } catch (err) {
            console.error('Supervisor auth error:', err);
            setError('Erro ao verificar autorização.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/70 z-[10000] flex items-center justify-center fade-in" onClick={onCancel}>
            <div
                className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl shadow-2xl p-6 w-[400px] relative overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="text-center mb-6">
                    <span className="text-2xl mb-2 block">🔒</span>
                    <h3 className="text-base font-bold text-[var(--color-text-primary)]">{title}</h3>
                    <p className="text-xs text-[var(--color-text-muted)] mt-1">{description}</p>
                </div>

                {error && (
                    <div className="mb-4 p-3 rounded-lg bg-[var(--color-danger)]/10 border border-[var(--color-danger)]/20 text-[11px] font-semibold text-[var(--color-danger)] text-center fade-in">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-1">
                            Usuário Supervisor (Gestor)
                        </label>
                        <input
                            type="text"
                            autoFocus
                            disabled={loading}
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            placeholder="Ex: gestor"
                            className="w-full bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-1">
                            Senha
                        </label>
                        <input
                            type="password"
                            disabled={loading}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            className="w-full bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none"
                        />
                    </div>

                    <div className="flex gap-2 pt-2">
                        <button
                            type="button"
                            onClick={onCancel}
                            disabled={loading}
                            className="flex-1 py-2 rounded-lg border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-[var(--color-text-secondary)] text-xs transition-colors"
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className="flex-[2] py-2 rounded-lg bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5"
                        >
                            {loading ? 'Verificando...' : 'Autorizar'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
