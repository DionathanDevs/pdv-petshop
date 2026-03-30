import { useState, useEffect, useCallback } from 'react';
import { add, subtract, format } from '../lib/moneyLib';

interface Props {
    onClose: () => void;
}

type CalcOp = '+' | '-' | '×' | '÷' | null;

export default function Calculator({ onClose }: Props) {
    const [display, setDisplay] = useState('0');
    const [stored, setStored] = useState('0');
    const [op, setOp] = useState<CalcOp>(null);
    const [newEntry, setNewEntry] = useState(true);

    const handleKey = useCallback((e: KeyboardEvent) => {
        if (e.key === 'Escape') onClose();
        if (e.key >= '0' && e.key <= '9') appendDigit(e.key);
        if (e.key === '.') appendDot();
        if (e.key === 'Enter' || e.key === '=') calculate();
        if (e.key === '+') setOperation('+');
        if (e.key === '-') setOperation('-');
        if (e.key === '*') setOperation('×');
        if (e.key === '/') { e.preventDefault(); setOperation('÷'); }
        if (e.key === 'Backspace') backspace();
    }, [display, stored, op, newEntry]); // eslint-disable-line

    useEffect(() => {
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [handleKey]);

    const appendDigit = (d: string) => {
        setDisplay((prev) => {
            if (newEntry) { setNewEntry(false); return d; }
            return prev === '0' ? d : prev + d;
        });
    };

    const appendDot = () => {
        setDisplay((prev) => {
            if (newEntry) { setNewEntry(false); return '0.'; }
            return prev.includes('.') ? prev : prev + '.';
        });
    };

    const backspace = () => {
        setDisplay((prev) => {
            if (prev.length <= 1) return '0';
            return prev.slice(0, -1);
        });
    };

    const setOperation = (o: CalcOp) => {
        if (!newEntry) calculate();
        setOp(o);
        setStored(display);
        setNewEntry(true);
    };

    const calculate = () => {
        if (!op || newEntry) return;
        let result = '0';
        try {
            if (op === '+') result = add(stored, display);
            else if (op === '-') result = subtract(stored, display);
            else if (op === '×') result = String(parseFloat(stored) * parseFloat(display));
            else if (op === '÷') result = String(parseFloat(stored) / parseFloat(display));
        } catch { result = 'Erro'; }
        setDisplay(result);
        setOp(null);
        setNewEntry(true);
    };

    const clear = () => { setDisplay('0'); setStored('0'); setOp(null); setNewEntry(true); };

    const btn = (label: string, onClick: () => void, className = '') => (
        <button
            key={label}
            onClick={onClick}
            className={`flex items-center justify-center rounded-lg text-lg font-medium transition-all active:scale-95 ${className}`}
        >
            {label}
        </button>
    );

    return (
        <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center fade-in" onClick={onClose}>
            <div
                className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl shadow-2xl p-4 w-72"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex justify-between items-center mb-3">
                    <p className="text-xs text-[var(--color-text-muted)] uppercase tracking-widest">Calculadora</p>
                    <button onClick={onClose} className="text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] text-sm">✕</button>
                </div>

                {/* Display */}
                <div className="bg-[var(--color-bg-primary)] rounded-xl px-4 py-3 mb-3 text-right">
                    {op && <p className="text-xs text-[var(--color-text-muted)] money">{stored} {op}</p>}
                    <p className="money text-3xl font-bold text-[var(--color-text-primary)] truncate">{display}</p>
                    {!isNaN(parseFloat(display)) && (
                        <p className="text-xs text-[var(--color-accent)] money mt-0.5">{format(display)}</p>
                    )}
                </div>

                {/* Botões */}
                <div className="grid grid-cols-4 gap-2 h-56">
                    {btn('C', clear, 'col-span-2 bg-[var(--color-danger)]/20 text-[var(--color-danger)] hover:bg-[var(--color-danger)]/30')}
                    {btn('⌫', backspace, 'bg-[var(--color-bg-card)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-hover)]')}
                    {btn('÷', () => setOperation('÷'), 'bg-[var(--color-accent)]/20 text-[var(--color-accent)] hover:bg-[var(--color-accent)]/30')}

                    {['7', '8', '9'].map((d) => btn(d, () => appendDigit(d), 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)]'))}
                    {btn('×', () => setOperation('×'), 'bg-[var(--color-accent)]/20 text-[var(--color-accent)] hover:bg-[var(--color-accent)]/30')}

                    {['4', '5', '6'].map((d) => btn(d, () => appendDigit(d), 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)]'))}
                    {btn('-', () => setOperation('-'), 'bg-[var(--color-accent)]/20 text-[var(--color-accent)] hover:bg-[var(--color-accent)]/30')}

                    {['1', '2', '3'].map((d) => btn(d, () => appendDigit(d), 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)]'))}
                    {btn('+', () => setOperation('+'), 'bg-[var(--color-accent)]/20 text-[var(--color-accent)] hover:bg-[var(--color-accent)]/30')}

                    {btn('0', () => appendDigit('0'), 'col-span-2 bg-[var(--color-bg-card)] text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)]')}
                    {btn('.', appendDot, 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)]')}
                    {btn('=', calculate, 'bg-[var(--color-accent)] text-white hover:bg-[var(--color-accent-hover)]')}
                </div>
            </div>
        </div>
    );
}
