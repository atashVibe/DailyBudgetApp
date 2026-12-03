export type IncomeSource = { name: string; monthlyAmount: number };

export function moneyAmount(value: string, allowZero = false): number | null {
  const trimmed = value.trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(trimmed)) return null;
  const amount = Number(trimmed);
  return Number.isFinite(amount) &&
    (allowZero ? amount >= 0 : amount > 0) &&
    amount <= 999999999
    ? Math.round(amount * 100) / 100
    : null;
}
