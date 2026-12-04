import { allowancePeriod } from "./budgetPeriods.ts";
export function calculateAllowancePlan(
  dailyBudget: number,
  spentThisMonth: number,
  spentThisYear: number,
  now: Date,
  trackingStart: string | null,
) {
  const dailyCents = Math.round(dailyBudget * 100);
  const calculate = (period: "month" | "year", spent: number) => {
    const range = allowancePeriod(period, now, trackingStart);
    if (!range) return null;
    const spendingCents = Math.round(spent * 100);
    const budgetCents = dailyCents * range.days;
    const earnedCents = dailyCents * range.elapsedDays;
    const remainingCents = earnedCents - spendingCents;
    const usedPercent =
      budgetCents > 0 ? (spendingCents / budgetCents) * 100 : 0;
    const status =
      spendingCents > budgetCents
        ? "over"
        : spendingCents > earnedCents
          ? "ahead"
          : "on-track";
    return {
      ...range,
      budget: budgetCents / 100,
      spending: spendingCents / 100,
      earned: earnedCents / 100,
      remaining: remainingCents / 100,
      usedPercent,
      progressPercent: Math.max(0, Math.min(100, usedPercent)),
      status,
      recoveryDays:
        remainingCents < 0 && dailyCents > 0
          ? Math.ceil(-remainingCents / dailyCents)
          : 0,
    };
  };
  return {
    month: calculate("month", spentThisMonth),
    year: calculate("year", spentThisYear),
    dailyBudget,
  };
}
export type AllowancePlan = ReturnType<typeof calculateAllowancePlan>;
export type AllowancePeriod = NonNullable<AllowancePlan["month"]>;
