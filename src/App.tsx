import { useState, useEffect } from 'react';
import type { CashSessionData } from './types/global';

import POSPage from './pages/POSPage';
import ReportPage from './pages/ReportPage';
import MaintenancePage from './pages/MaintenancePage';
import StockPage from './pages/StockPage';
import LoginPage from './components/LoginPage';

type ActivePage = 'pdv' | 'reports' | 'maintenance' | 'stock';

interface UserState {
    username: string;
    role: 'GESTOR' | 'OPERADOR';
}

export default function App() {
    const [user, setUser] = useState<UserState | null>(null);
    const [authenticating, setAuthenticating] = useState(true);
    const [session, setSession] = useState<CashSessionData | null>(null);
    const [loadingSession, setLoadingSession] = useState(true);
    const [activePage, setActivePage] = useState<ActivePage>('pdv');

    // 1. Verificar autenticação ao iniciar
    useEffect(() => {
        const initAuth = async () => {
            const token = localStorage.getItem('token');
            if (token) {
                window.api.auth.setToken(token);
                try {
                    const userData = await window.api.auth.validate();
                    if (userData) {
                        setUser(userData);
                    } else {
                        localStorage.removeItem('token');
                        window.api.auth.setToken('');
                    }
                } catch (e) {
                    console.error('Validation error on start:', e);
                }
            }
            setAuthenticating(false);
        };
        initAuth();
    }, []);

    // 2. Carregar caixa atual se autenticado
    useEffect(() => {
        if (!user) return;
        
        setLoadingSession(true);
        window.api.session.current().then((s) => {
            setSession(s);
            setLoadingSession(false);
        }).catch((err) => {
            console.error('Error fetching session:', err);
            setLoadingSession(false);
        });
    }, [user]);

    // 3. Forçar controle de rotas no frontend
    useEffect(() => {
        if (user && user.role === 'OPERADOR') {
            if (activePage === 'maintenance' || activePage === 'reports') {
                setActivePage('pdv');
            }
        }
    }, [activePage, user]);

    const handleLoginSuccess = (token: string, userData: UserState) => {
        localStorage.setItem('token', token);
        window.api.auth.setToken(token);
        setUser(userData);
    };

    const handleLogout = () => {
        localStorage.removeItem('token');
        window.api.auth.setToken('');
        setUser(null);
        setSession(null);
        setActivePage('pdv');
    };

    if (authenticating) {
        return (
            <div className="flex h-full items-center justify-center bg-[var(--color-bg-primary)]">
                <p className="text-[var(--color-text-secondary)] animate-pulse text-sm">Verificando credenciais...</p>
            </div>
        );
    }

    if (!user) {
        return <LoginPage onLoginSuccess={handleLoginSuccess} />;
    }

    if (loadingSession) {
        return (
            <div className="flex h-full items-center justify-center bg-[var(--color-bg-primary)]">
                <p className="text-[var(--color-text-secondary)] animate-pulse text-sm">Iniciando PDV...</p>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full bg-[var(--color-bg-primary)] text-[var(--color-text-primary)] overflow-hidden select-none">
            
            {/* Navbar / Roteador Global */}
            <nav className="flex items-center gap-4 px-4 py-2.5 bg-[var(--color-bg-secondary)] border-b border-[var(--color-border)] shrink-0 z-50 shadow-sm">
                <span className="text-sm font-bold text-[var(--color-accent)] mr-4">🐾 PDV PetShop</span>
                
                <div className="flex bg-[var(--color-bg-card)] rounded-lg p-1 border border-[var(--color-border)] gap-1">
                    <button 
                        onClick={() => setActivePage('pdv')}
                        className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${activePage === 'pdv' ? 'bg-[var(--color-accent)] text-white shadow-sm' : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'}`}
                    >
                        Venda (Caixa)
                    </button>
                    <button 
                        onClick={() => setActivePage('stock')}
                        className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${activePage === 'stock' ? 'bg-[var(--color-accent)] text-white shadow-sm' : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'}`}
                    >
                        Estoque
                    </button>
                    {user.role === 'GESTOR' && (
                        <>
                            <button 
                                onClick={() => setActivePage('maintenance')}
                                className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${activePage === 'maintenance' ? 'bg-[var(--color-accent)] text-white shadow-sm' : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'}`}
                            >
                                Manutenção
                            </button>
                            <button 
                                onClick={() => setActivePage('reports')}
                                className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${activePage === 'reports' ? 'bg-[var(--color-accent)] text-white shadow-sm' : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'}`}
                            >
                                Relatórios
                            </button>
                        </>
                    )}
                </div>

                <div className="ml-auto flex items-center gap-4">
                    {/* Status do Caixa */}
                    <div className="flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full shadow-sm ${session?.status === 'OPEN' ? 'bg-[var(--color-accent)] animate-pulse shadow-[var(--color-accent)]' : 'bg-[var(--color-text-muted)]'}`} />
                        <span className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                            {session?.status === 'OPEN' ? 'Caixa Aberto' : 'Caixa Fechado'}
                        </span>
                    </div>

                    {/* Perfil do Usuário */}
                    <div className="flex items-center gap-3 pl-4 border-l border-[var(--color-border)]">
                        <div className="text-right">
                            <p className="text-xs font-bold text-[var(--color-text-primary)]">{user.username}</p>
                            <span className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                                user.role === 'GESTOR' 
                                    ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' 
                                    : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            }`}>
                                {user.role}
                            </span>
                        </div>
                        <button
                            onClick={handleLogout}
                            title="Sair do sistema"
                            className="p-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-card)] hover:border-red-500/30 hover:text-red-400 text-xs transition-colors"
                        >
                            🚪 Sair
                        </button>
                    </div>
                </div>
            </nav>

            {/* Area Principal da Página */}
            <div className="flex flex-1 overflow-hidden relative">
                {activePage === 'pdv' && (
                    <POSPage session={session} setSession={setSession} user={user} />
                )}
                {activePage === 'stock' && (
                    <StockPage user={user} />
                )}
                {user.role === 'GESTOR' && activePage === 'maintenance' && (
                    <MaintenancePage />
                )}
                {user.role === 'GESTOR' && activePage === 'reports' && (
                    <ReportPage />
                )}
            </div>
        </div>
    );
}
