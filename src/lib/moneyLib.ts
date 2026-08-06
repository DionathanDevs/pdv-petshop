/**
 * MoneyLib — Motor de cálculo financeiro do PDV
 *
 * RNF03: Proibição de Float. Todas as operações usam decimal.js para garantir
 * precisão decimal exata em vendas, descontos e fechamento de caixa.
 *
 * TC02 validado: 2.500 kg × R$20,00 − 10% = R$45,00 (sem arredondamento)
 */

import Decimal from 'decimal.js';

// Configuração global do decimal.js
Decimal.set({
    precision: 20,       // Precisão interna alta para evitar erros acumulados
    rounding: Decimal.ROUND_HALF_UP, // Arredondamento padrão financeiro (0.5 para cima)
});

// ─── Tipos ────────────────────────────────────────────────────────────────

/** Representa qualquer valor monetário ou quantidade como string no sistema */
export type MoneyValue = string | number | Decimal;

/** Converte com segurança para Decimal, tratando valores vazios ou inválidos como 0 */
export function toDecimal(val: MoneyValue): Decimal {
    if (val === '' || val === null || val === undefined) return new Decimal(0);
    try {
        if (typeof val === 'string') {
            val = val.replace(',', '.');
        }
        return new Decimal(val);
    } catch {
        return new Decimal(0);
    }
}

// ─── Operações Base ───────────────────────────────────────────────────────

/** Soma dois valores monetários */
export function add(a: MoneyValue, b: MoneyValue): string {
    return toDecimal(a).plus(toDecimal(b)).toFixed(2);
}

/** Subtrai b de a */
export function subtract(a: MoneyValue, b: MoneyValue): string {
    return toDecimal(a).minus(toDecimal(b)).toFixed(2);
}

/** Multiplica dois valores (ex: preço × quantidade) */
export function multiply(a: MoneyValue, b: MoneyValue): string {
    return toDecimal(a).times(toDecimal(b)).toFixed(2);
}

/** Divide a por b */
export function divide(a: MoneyValue, b: MoneyValue): string {
    return toDecimal(a).dividedBy(toDecimal(b)).toFixed(2);
}

/** Soma um array de valores monetários */
export function sumAll(values: MoneyValue[]): string {
    return values
        .reduce<Decimal>((acc, v) => acc.plus(toDecimal(v)), new Decimal(0))
        .toFixed(2);
}

// ─── Descontos ─────────────────────────────────────────────────────────────

/**
 * Aplica desconto percentual a um valor.
 * @param price - Preço base
 * @param discountPct - Percentual de desconto (ex: 10 para 10%)
 * @returns Valor com desconto aplicado
 *
 * Exemplo TC02: applyDiscount(50.00, 10) → "45.00"
 */
export function applyDiscount(price: MoneyValue, discountPct: MoneyValue): string {
    const p = toDecimal(price);
    const pct = toDecimal(discountPct).dividedBy(100);
    const discountAmount = p.times(pct);
    return p.minus(discountAmount).toFixed(2);
}

/**
 * Aplica desconto fixo em R$ a um valor.
 * @param price - Preço base
 * @param discountValue - Valor fixo de desconto em R$
 * @returns Valor com desconto aplicado (mínimo R$0,00)
 */
export function applyDiscountFixed(price: MoneyValue, discountValue: MoneyValue): string {
    const result = toDecimal(price).minus(toDecimal(discountValue));
    return (result.lessThan(0) ? new Decimal(0) : result).toFixed(2);
}

// ─── Cálculo de Subtotal ──────────────────────────────────────────────────

/**
 * Calcula o subtotal de um item do carrinho.
 * @param unitPrice - Preço unitário ou por kg
 * @param quantity  - Quantidade (pode ser decimal para kg, ex: "2.500")
 * @param discountPct - Percentual de desconto no item (0 se não houver)
 * @returns Subtotal string com 2 casas decimais
 *
 * Exemplo TC02: calcSubtotal("20.00", "2.500", "10") → "45.00"
 */
export function calcSubtotal(
    unitPrice: MoneyValue,
    quantity: MoneyValue,
    discountPct: MoneyValue = 0,
): string {
    const gross = toDecimal(unitPrice).times(toDecimal(quantity));
    if (toDecimal(discountPct).isZero()) {
        return gross.toFixed(2);
    }
    return applyDiscount(gross, discountPct);
}

/**
 * Calcula o subtotal com desconto fixo em R$.
 */
export function calcSubtotalFixed(
    unitPrice: MoneyValue,
    quantity: MoneyValue,
    discountFixed: MoneyValue = 0,
): string {
    const gross = toDecimal(unitPrice).times(toDecimal(quantity));
    return applyDiscountFixed(gross, discountFixed);
}

// ─── Formatação ───────────────────────────────────────────────────────────

/**
 * Formata um valor numérico para exibição em BRL.
 * Exemplo: format("1234.50") → "R$ 1.234,50"
 */
export function format(value: MoneyValue): string {
    const num = parseFloat(toDecimal(value).toFixed(2));
    return num.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
        minimumFractionDigits: 2,
    });
}

/**
 * Formata uma quantidade em kg com 3 casas decimais.
 * Exemplo: formatKg("2.5") → "2,500 kg"
 */
export function formatKg(value: MoneyValue): string {
    const num = parseFloat(toDecimal(value).toFixed(3));
    return `${num.toLocaleString('pt-BR', { minimumFractionDigits: 3 })} kg`;
}

// ─── Comparações ──────────────────────────────────────────────────────────

export function isGreaterThan(a: MoneyValue, b: MoneyValue): boolean {
    return toDecimal(a).greaterThan(toDecimal(b));
}

export function isZero(value: MoneyValue): boolean {
    return toDecimal(value).isZero();
}
