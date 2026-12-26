export interface FormattedBudget {
  display: string;
  full: string;
}

const COMPACT_USD = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
});

const FULL_USD = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

const FULL_NUM = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
});

const COMPACT_NUM = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

/**
 * Formats the KPI pipeline total cleanly without truncation: uses Intl.NumberFormat compact notation
 * above $999 (e.g. $1.2M, $150B) and keeps the exact USD figure in `full` for tooltips.
 */
export function formatPipelineCurrency(amount: number): FormattedBudget {
  const safe = Number.isFinite(amount) ? amount : 0;
  const full = FULL_USD.format(safe);
  const display = Math.abs(safe) >= 1000 ? COMPACT_USD.format(safe) : full;
  return { display, full };
}

/**
 * Formats an individual inquiry's budget for display with thousands separators,
 * switching to compact notation when numeric magnitude exceeds 9 digits (>= 1,000,000,000)
 * while retaining the full value in `full`.
 */
export function formatLeadBudget(
  budgetRange?: string | null,
  budgetEstimate?: number | null,
  currency?: string | null
): FormattedBudget {
  const cleanCurrency = (currency || 'USD').trim().toUpperCase();
  const prefix = cleanCurrency === 'USD' ? '$' : `${cleanCurrency} `;

  if (budgetRange && budgetRange.trim()) {
    const raw = budgetRange.trim();
    const numericCandidate = Number(raw.replace(/[^0-9.-]/g, ''));
    const hasSinglePureNumber =
      /^[A-Za-z$€£PKR\s]*[\d,]+(?:\.\d+)?$/.test(raw) &&
      Number.isFinite(numericCandidate) &&
      Math.abs(numericCandidate) >= 1_000_000_000;

    if (hasSinglePureNumber) {
      const exactNum = FULL_NUM.format(numericCandidate);
      const compactNum = COMPACT_NUM.format(numericCandidate);
      return {
        display: `${prefix}${compactNum}`,
        full: `${prefix}${exactNum}`,
      };
    }

    return { display: raw, full: raw };
  }

  if (typeof budgetEstimate === 'number' && Number.isFinite(budgetEstimate) && budgetEstimate > 0) {
    const exact = `${prefix}${FULL_NUM.format(budgetEstimate)}`;
    const display =
      Math.abs(budgetEstimate) >= 1_000_000_000
        ? `${prefix}${COMPACT_NUM.format(budgetEstimate)}`
        : exact;
    return { display, full: exact };
  }

  return { display: 'Flexible', full: 'Flexible budget' };
}
