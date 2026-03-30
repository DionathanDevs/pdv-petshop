import { useCallback } from 'react';
import { format } from '../lib/moneyLib';

export type NumPadMode = 'qty' | 'price' | 'disc' | 'calc';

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
    { id: 'qty', label: 'QTD / KG' },
    { id: 'price', label: 'PREÇO' },
    { id: 'disc', label: 'DESC %' },
    { id: 'calc', label: 'CALC' },
];

export default function NumPad({
    value,
    mode,
    selectedItemName,
    onDigit,
    onDot,
    onBackspace,
    onClear,
    onConfirm,
    onModeChange,
}: NumPadProps) {
    // Formata o preview do valor conforme modo
    const preview = (() => {
        const n = parseFloat(value);
        if (isNaN(n)) return '';
        if (mode === 'qty') return `${value} ${value === '1' ? 'un' : 'un / kg'}`;
        if (mode === 'price') return format(value);
        if (mode === 'disc') return `${value}%`;
        return format(value); // calc
    })();

    const btn = (
        label: string,
        onClick: () => void,
        className = 'bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-hover)] text-[var(--color-text-primary)]',
    ) => (
        <button
            key={label}
            onClick={onClick}
            className={`flex items-center justify-center rounded-xl font-semibold text-xl transition-all active:scale-95 select-none ${className}`}
        >
            {label}
        </button>
    );

    return (
        <div className="flex flex-col gap-3 p-3 h-full">
            {/* Seletor de modo */}
            <div className="grid grid-cols-4 gap-1">
                {MODES.map((m) => (
                    <button
                        key={m.id}
                        onClick={() => onModeChange(m.id)}
                        className={`py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors ${mode === m.id
                                ? 'bg-[var(--color-accent)] text-white'
                                : 'bg-[var(--color-bg-card)] text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)] border border-[var(--color-border)]'
                            }`}
                    >
                        {m.label}
                    </button>
                ))}
            </div>

            {/* Display */}
            <div className="bg-[var(--color-bg-primary)] rounded-xl px-4 py-3 border border-[var(--color-border)]">
                {selectedItemName && mode !== 'calc' && (
                    <p className="text-[10px] text-[var(--color-text-muted)] truncate mb-1">{selectedItemName}</p>
                )}
                <p className="money text-right text-3xl font-bold text-[var(--color-text-primary)] tracking-tight min-h-[40px]">
                    {value || '0'}
                </p>
                {preview && (
                    <p className="text-right text-xs text-[var(--color-accent)] money mt-0.5">{preview}</p>
                )}
            </div>

            {/* Grid de botões */}
            <div className="grid grid-cols-3 gap-2 flex-1">
                {btn('7', () => onDigit('7'))}
                {btn('8', () => onDigit('8'))}
                {btn('9', () => onDigit('9'))}

                {btn('4', () => onDigit('4'))}
                {btn('5', () => onDigit('5'))}
                {btn('6', () => onDigit('6'))}

                {btn('1', () => onDigit('1'))}
                {btn('2', () => onDigit('2'))}
                {btn('3', () => onDigit('3'))}

                {btn('⌫', onBackspace, 'bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-hover)] text-[var(--color-warning)]')}
                {btn('0', () => onDigit('0'))}
                {btn(',', onDot, 'bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-hover)] text-[var(--color-text-secondary)]')}

                {btn('C', onClear, 'bg-[var(--color-danger)]/20 hover:bg-[var(--color-danger)]/30 text-[var(--color-danger)] col-span-1')}
                {btn('✓ Aplicar', onConfirm, 'bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white col-span-2 text-base')}
            </div>
        </div>
    );
}
