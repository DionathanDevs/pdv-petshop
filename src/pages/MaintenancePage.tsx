import { useState } from 'react';
import ProductRegistrationModal from '../components/ProductRegistrationModal';

export default function MaintenancePage() {
    const [showRegistration, setShowRegistration] = useState(false);

    return (
        <div className="flex-1 p-8 bg-[var(--color-bg-primary)] overflow-y-auto fade-in">
            <h1 className="text-2xl font-bold text-[var(--color-text-primary)] mb-2">Módulo de Manutenção</h1>
            <p className="text-sm text-[var(--color-text-muted)] mb-8">Configure produtos e parâmetros do sistema. Para gerenciar estoque, use a aba <strong className="text-[var(--color-accent)]">Estoque</strong> no menu superior.</p>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                
                {/* Card de Produtos */}
                <div className="bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-2xl p-6 shadow-sm hover:border-[var(--color-accent)]/50 transition-colors">
                    <div className="text-4xl mb-4">📦</div>
                    <h2 className="text-lg font-bold text-[var(--color-text-primary)] mb-2">Gestão de Produtos</h2>
                    <p className="text-sm text-[var(--color-text-muted)] mb-6">
                        Cadastre novos produtos, defina preços e códigos de barras.
                    </p>
                    
                    <button
                        onClick={() => setShowRegistration(true)}
                        className="w-full py-2.5 rounded-xl bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white font-bold text-sm transition-colors"
                    >
                        + Cadastrar Produto
                    </button>
                </div>

                <div className="bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-2xl p-6 shadow-sm opacity-50 cursor-not-allowed">
                    <div className="text-4xl mb-4">⚙️</div>
                    <h2 className="text-lg font-bold text-[var(--color-text-primary)] mb-2">Configurações</h2>
                    <p className="text-sm text-[var(--color-text-muted)] mb-6">
                        Em breve: ajuste de impressora, usuários e regras de negócio.
                    </p>
                    <button disabled className="w-full py-2.5 rounded-xl border border-[var(--color-border)] text-[var(--color-text-muted)] font-bold text-sm">
                        Módulo Indisponível
                    </button>
                </div>

            </div>

            {showRegistration && (
                <ProductRegistrationModal
                    barcode={null}
                    onCreated={(p) => {
                        setShowRegistration(false);
                        alert(`Produto cadastrado: ${p.name}`);
                    }}
                    onCancel={() => setShowRegistration(false)}
                />
            )}
        </div>
    );
}
