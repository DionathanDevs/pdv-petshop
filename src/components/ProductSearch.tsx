import { useState, useRef, useEffect } from 'react';
import type { ProductData } from '../types/global';

interface Props {
    onProductFound: (product: ProductData) => void;
    onNewBarcode: (barcode: string) => void;
}

export default function ProductSearch({ onProductFound, onNewBarcode }: Props) {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<ProductData[]>([]);
    const [loading, setLoading] = useState(false);
    const [showDropdown, setShowDropdown] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Foco automático ao carregar (PDV começa pronto para bipar)
    useEffect(() => { inputRef.current?.focus(); }, []);

    const search = async (value: string) => {
        if (!value.trim()) { setResults([]); setShowDropdown(false); return; }
        setLoading(true);
        const found = await window.api.product.search(value);
        setResults(found);
        setShowDropdown(true);
        setLoading(false);
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        setQuery(value);
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => search(value), 300);
    };

    const handleKeyDown = async (e: React.KeyboardEvent<HTMLInputElement>) => {
        // Enter com barcode — bipar EAN (UC01)
        if (e.key === 'Enter' && query.trim()) {
            if (debounceRef.current) clearTimeout(debounceRef.current);
            setLoading(true);

            // 1. Busca no banco local primeiro
            const local = await window.api.product.getByBarcode(query.trim());
            if (local) {
                onProductFound(local);
                setQuery('');
                setResults([]);
                setShowDropdown(false);
                setLoading(false);
                return;
            }

            // 2. Resultado exato de busca por nome com 1 resultado
            const searched = await window.api.product.search(query.trim());
            if (searched.length === 1) {
                onProductFound(searched[0]);
                setQuery('');
                setResults([]);
                setShowDropdown(false);
                setLoading(false);
                return;
            }

            if (searched.length > 1) {
                setResults(searched);
                setShowDropdown(true);
                setLoading(false);
                return;
            }

            // 3. Produto não encontrado — abrir cadastro (TC01: funciona offline)
            onNewBarcode(query.trim());
            setQuery('');
            setShowDropdown(false);
            setLoading(false);
        }

        if (e.key === 'Escape') { setShowDropdown(false); setQuery(''); }
    };

    const handleSelect = (product: ProductData) => {
        onProductFound(product);
        setQuery('');
        setResults([]);
        setShowDropdown(false);
        inputRef.current?.focus();
    };

    return (
        <div className="relative">
            <div className="flex items-center gap-2 bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-lg px-3 py-2 focus-within:border-[var(--color-accent)] transition-colors">
                <span className="text-[var(--color-text-muted)] text-lg">🔍</span>
                <input
                    id="product-search-input"
                    ref={inputRef}
                    type="text"
                    value={query}
                    onChange={handleChange}
                    onKeyDown={handleKeyDown}
                    placeholder="Bipar EAN ou buscar produto... (Enter)"
                    className="flex-1 bg-transparent text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] text-sm outline-none"
                />
                {loading && <span className="text-[var(--color-text-muted)] text-xs animate-spin">⏳</span>}
            </div>

            {showDropdown && results.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-lg shadow-xl z-50 max-h-48 overflow-y-auto fade-in">
                    {results.map((p) => (
                        <button
                            key={p.id}
                            onClick={() => handleSelect(p)}
                            className="w-full text-left px-4 py-2.5 hover:bg-[var(--color-bg-hover)] transition-colors flex items-center justify-between group"
                        >
                            <div>
                                <p className="text-sm font-medium text-[var(--color-text-primary)]">{p.name}</p>
                                <p className="text-xs text-[var(--color-text-muted)]">
                                    {p.barcode ?? 'Sem código'} · {p.unit === 'KG' ? 'kg' : 'un'}
                                </p>
                            </div>
                            <p className="money text-sm font-semibold text-[var(--color-accent)] group-hover:scale-105 transition-transform">
                                R$ {p.price}
                            </p>
                        </button>
                    ))}
                </div>
            )}

            {showDropdown && results.length === 0 && !loading && query.trim() && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-[var(--color-bg-card)] border border-[var(--color-border)] rounded-lg shadow-xl z-50 px-4 py-3 fade-in">
                    <p className="text-sm text-[var(--color-text-muted)]">Produto não encontrado. Pressione <kbd className="px-1 py-0.5 bg-[var(--color-bg-hover)] rounded text-xs">Enter</kbd> para cadastrar.</p>
                </div>
            )}
        </div>
    );
}
