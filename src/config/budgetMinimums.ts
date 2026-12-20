// Approximate equivalents of PKR 10,000 in each supported currency.
// Review and update these minimums whenever exchange rates shift significantly.
export const BUDGET_MINIMUMS: Record<string, number> = {
  PKR: 10000,
  USD: 40,
  EUR: 35,
  GBP: 30,
  AED: 150,
  SAR: 150,
  CAD: 55,
  AUD: 60,
};

export function getBudgetMinimum(currency: string): number {
  return BUDGET_MINIMUMS[currency] ?? BUDGET_MINIMUMS.USD;
}

export function formatBudgetMinimum(amount: number): string {
  return amount.toLocaleString('en-US');
}

export type CustomBudgetCheck =
  | { isValid: true }
  | { isValid: false; reason: 'empty' | 'invalid_number' | 'below_minimum'; minimum: number };

export function checkCustomBudgetMinimum(rawAmount: string, currency: string): CustomBudgetCheck {
  const minimum = getBudgetMinimum(currency);
  const trimmed = rawAmount.trim();

  if (!trimmed) {
    return { isValid: false, reason: 'empty', minimum };
  }

  const normalized = trimmed.replace(/,/g, '');
  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    return { isValid: false, reason: 'invalid_number', minimum };
  }

  const numeric = parseFloat(normalized);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return { isValid: false, reason: 'invalid_number', minimum };
  }

  if (numeric < minimum) {
    return { isValid: false, reason: 'below_minimum', minimum };
  }

  return { isValid: true };
}

export function filterBudgetRangesByMinimum(ranges: readonly string[], currency: string): string[] {
  const minimum = getBudgetMinimum(currency);

  return ranges.filter((label) => {
    if (label === 'Select a range' || label === 'Flexible / Undecided' || label.endsWith('+')) {
      return true;
    }

    const matches = label.match(/[\d,]+/g);
    if (!matches || matches.length === 0) {
      return true;
    }

    const upperBound = parseFloat(matches[matches.length - 1].replace(/,/g, ''));
    if (!Number.isFinite(upperBound)) {
      return true;
    }

    return upperBound >= minimum;
  });
}
