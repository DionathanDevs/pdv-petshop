import React, { useState } from 'react';

interface Props {
    onLoginSuccess: (token: string, user: { username: string; role: 'GESTOR' | 'OPERADOR' }) => void;
}

export default function LoginPage({ onLoginSuccess }: Props) {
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
            const res = await window.api.auth.login(username.trim(), password);
            if ('error' in res) {
                if (res.error === 'INVALID_CREDENTIALS') {
                    setError('Usuário ou senha inválidos.');
                } else {
                    setError('Erro ao autenticar. Tente novamente.');
                }
            } else {
                onLoginSuccess(res.token, res.user);
            }
        } catch (err) {
            console.error('Login error:', err);
            setError('Erro de conexão com o servidor.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 flex items-center justify-center bg-[var(--color-bg-primary)] z-[9999] overflow-hidden select-none">
            {/* Soft decorative blur circles */}
            <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-[var(--color-accent)]/10 rounded-full blur-[100px] pointer-events-none animate-pulse" />
            <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-emerald-500/5 rounded-full blur-[120px] pointer-events-none animate-pulse" />

            <div className="w-[440px] bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl shadow-2xl p-8 z-10 transition-all backdrop-blur-md bg-opacity-70">
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[var(--color-accent)]/10 border border-[var(--color-accent)]/20 mb-4 text-3xl">
                        🐾
                    </div>
                    <h2 className="text-2xl font-bold text-[var(--color-text-primary)]">Acesso ao Sistema</h2>
                    <p className="text-sm text-[var(--color-text-muted)] mt-1">Insira suas credenciais para prosseguir</p>
                </div>

                {error && (
                    <div className="mb-6 p-4 rounded-xl bg-[var(--color-danger)]/10 border border-[var(--color-danger)]/20 text-xs font-semibold text-[var(--color-danger)] flex items-center gap-2 fade-in">
                        <span>⚠️</span>
                        <span>{error}</span>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-2">
                            Usuário
                        </label>
                        <input
                            type="text"
                            autoFocus
                            disabled={loading}
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            placeholder="Ex: operador ou gestor"
                            className="w-full bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl px-4 py-3 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none transition-all placeholder:text-[var(--color-text-muted)]/50 focus:ring-2 focus:ring-[var(--color-accent)]/15"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-2">
                            Senha
                        </label>
                        <input
                            type="password"
                            disabled={loading}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            className="w-full bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl px-4 py-3 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none transition-all placeholder:text-[var(--color-text-muted)]/50 focus:ring-2 focus:ring-[var(--color-accent)]/15"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3.5 mt-2 rounded-xl bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white font-bold text-sm transition-all shadow-lg hover:shadow-[var(--color-accent)]/20 disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                        {loading ? (
                            <>
                                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                Autenticando...
                            </>
                        ) : (
                            'Entrar no Sistema'
                        )}
                    </button>
                </form>

                <div className="mt-8 pt-6 border-t border-[var(--color-border)] flex items-center justify-between text-[10px] text-[var(--color-text-muted)] font-mono">
                    <span>SEMENTE INICIAL ATIVA</span>
                    <span className="text-[var(--color-accent)]">ZERO TRUST SECURITY</span>
                </div>
            </div>
        </div>
    );
}
