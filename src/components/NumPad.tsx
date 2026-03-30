import { useState } from 'react';
import { add, subtract, format } from '../lib/moneyLib';
import Decimal from 'decimal.js';

export type NumPadMode = 'price' | 'disc' | 'calc';

interface NumPadProps {
    value: string;
    mode: NumPadMode;
    selectedItemName?: string;
    onDigit: (d: string) => void;
    onDot: () => void;
    onBackspace: () => void;
    onClear: () => void;
    onConfirm: () => void;
    onModeChange: (m: NumPadMode) => void;
}

const MODES: { id: NumPadMode; label: string }[] = [
    { id: 'price', label: 'PREÇO' },
    { id: 'disc', label: 'DESC %' },
    { id: 'calc', label: 'CALC' },
];

type CalcOp = '+' | '-' | '×' | '÷';

export default function NumPad({
    value, mode, selectedItemName,
    onDigit, onDot, onBackspace, onClear, onConfirm, onModeChange,
}: NumPadProps) {
    // Estado interno da calculadora
    const [calcStored, setCalcStored] = useState('0');
    const [calcOp, setCalcOp] = useState<CalcOp | null>(null);
    const [calcNew, setCalcNew] = useState(true);

    const preview = (() => {
        if (!value) return '';
        const n = parseFloat(value);
        if (isNaN(n)) return '';
        if (mode === 'price') return format(value);
        if (mode === 'disc') return `${value}%`;
        return format(value);
    })();

    // ── Calculadora interna ────────────────────────────────────────────────────
    const setCalcOperation = (op: CalcOp) => {
        if (value) {
            if (!calcNew) execCalc(op);
            setCalcStored(value);
        }
        setCalcOp(op);
        setCalcNew(true);
    };

    const execCalc = (nextOp?: CalcOp) => {
        if (!calcOp || calcNew) {
            if (nextOp) { setCalcOp(nextOp); setCalcNew(true); }
            return;
        }
        const a = calcStored;
        const b = value || '0';
        let result = '0';
        try {
            if (calcOp === '+') result = add(a, b);
            else if (calcOp === '-') result = subtract(a, b);
            else if (calcOp === '×') result = new Decimal(a).times(new Decimal(b)).toFixed(2);
            else if (calcOp === '÷') result = new Decimal(a).dividedBy(new Decimal(b)).toFixed(2);
        } catch { result = '0'; }
        onClear();
        onDigit(result.replace('.', ''));           // hack: feed result back
        setCalcStored(result);
        if (nextOp) { setCalcOp(nextOp); setCalcNew(true); }
        else { setCalcOp(null); setCalcNew(true); }
    };

    // Reset interno ao trocar modo
    const handleModeChange = (m: NumPadMode) => {
        setCalcOp(null);
        setCalcStored('0');
        setCalcNew(true);
        onClear();
        onModeChange(m);
    };

    const nb = (label: string, onClick: () => void, cls = '') => (
        <button key={label} onClick={onClick}
            className={`flex items-center justify-center rounded-xl font-semibold text-lg transition-all active:scale-95 select-none ${cls}`}
        >{label}</button>
    );

    const numCls = 'bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-hover)] text-[var(--color-text-primary)]';
    const opCls = 'bg-[var(--color-accent)]/20 hover:bg-[var(--color-accent)]/30 text-[var(--color-accent)]';

    return (
        <div className="flex flex-col gap-3 p-3 h-full">
            {/* Seletor de modo */}
            <div className="grid grid-cols-3 gap-1">
                {MODES.map((m) => (
                    <button key={m.id} onClick={() => handleModeChange(m.id)}
                        className={`py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors ${mode === m.id
                            ? 'bg-[var(--color-accent)] text-white'
                            : 'bg-[var(--color-bg-card)] text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)] border border-[var(--color-border)]'
                            }`}
                    >{m.label}</button>
                ))}
            </div>

            {/* Display */}
            <div className="bg-[var(--color-bg-primary)] rounded-xl px-4 py-3 border border-[var(--color-border)]">
                {selectedItemName && mode !== 'calc' && (
                    <p className="text-[10px] text-[var(--color-text-muted)] truncate mb-1">✏️ {selectedItemName}</p>
                )}
                {mode === 'calc' && calcOp && (
                    <p className="text-xs text-[var(--color-text-muted)] money text-right">{calcStored} {calcOp}</p>
                )}
                <p className="money text-right text-3xl font-bold text-[var(--color-text-primary)] tracking-tight min-h-[40px]">
                    {value || '0'}
                </p>
                {preview && <p className="text-right text-xs text-[var(--color-accent)] money mt-0.5">{preview}</p>}
            </div>

            {/* Grid de botões — layout muda conforme modo */}
            {mode === 'calc' ? (
                // Calculadora completa com operadores na coluna direita
                <div className="grid grid-cols-4 gap-2 flex-1">
                    {nb('C', () => { onClear(); setCalcOp(null); setCalcStored('0'); setCalcNew(true); },
                        'col-span-2 bg-[var(--color-danger)]/20 text-[var(--color-danger)] hover:bg-[var(--color-danger)]/30')}
                    {nb('⌫', onBackspace, numCls)}
                    {nb('÷', () => setCalcOperation('÷'), opCls)}

                    {['7', '8', '9'].map((d) => nb(d, () => onDigit(d), numCls))}
                    {nb('×', () => setCalcOperation('×'), opCls)}

                    {['4', '5', '6'].map((d) => nb(d, () => onDigit(d), numCls))}
                    {nb('-', () => setCalcOperation('-'), opCls)}

                    {['1', '2', '3'].map((d) => nb(d, () => onDigit(d), numCls))}
                    {nb('+', () => setCalcOperation('+'), opCls)}

                    {nb('0', () => onDigit('0'), 'col-span-2 ' + numCls)}
                    {nb(',', onDot, numCls)}
                    {nb('=', () => execCalc(), 'bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white')}
                </div>
            ) : (
                // Numpad simples + botão Aplicar para PREÇO e DESC%
                <div className="grid grid-cols-3 gap-2 flex-1">
                    {['7', '8', '9', '4', '5', '6', '1', '2', '3'].map((d) => nb(d, () => onDigit(d), numCls))}
                    {nb('⌫', onBackspace, numCls + ' text-[var(--color-warning)]')}
                    {nb('0', () => onDigit('0'), numCls)}
                    {nb(',', onDot, numCls + ' text-[var(--color-text-secondary)]')}

                    {nb('C', onClear, 'bg-[var(--color-danger)]/20 text-[var(--color-danger)] hover:bg-[var(--color-danger)]/30')}
                    {nb('✓ Aplicar', onConfirm, 'col-span-2 bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white text-base font-bold')}
                </div>
            )}
        </div>
    );
}
