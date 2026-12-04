export type ReportEntry = {
  id?: string;
  budgetAreaId?: string;
  amount: number;
  type: "expense" | "income" | "refund" | "cashback";
  date?: string;
};

export function calculateDailyExpensesTotals(
  entries: ReportEntry[],
  dailyAreaId: string | null,
  today = new Date(),
  trackingStart?: string | null,
) {
  const dailyEntries = dailyAreaId
    ? entries.filter(
        (entry) =>
          entry.budgetAreaId === dailyAreaId &&
          (trackingStart === undefined ||
            (validBudgetDate(trackingStart) &&
              Boolean(
                entry.date &&
                entry.date >= trackingStart &&
                entry.date <= localDate(today),
              ))),
      )
    : [];
  const todayEntries = dailyEntries.filter((entry) => {
    const date = entry.date ? new Date(entry.date + "T00:00:00") : null;
    return (
      date?.getFullYear() === today.getFullYear() &&
      date.getMonth() === today.getMonth() &&
      date.getDate() === today.getDate()
    );
  });
  return {
    spentToday:
      todayEntries.reduce(
        (cents, entry) => cents + Math.round(calculateEntryImpact(entry) * 100),
        0,
      ) / 100,
    spentThisMonth: calculateMonthlyTotal(
      dailyEntries,
      today.getFullYear(),
      today.getMonth(),
    ),
    spentThisYear: calculateYearlyTotal(dailyEntries, today.getFullYear()),
  };
}

export type FinancialSummary = {
  totalIncome: number | null;
  incomeBasis: "plan" | "entries" | null;
  totalExpenses: number;
  grossExpenses: number;
  refunds: number;
  cashback: number;
  remainingBalance: number | null;
  warning: "approaching" | "critical" | null;
  areaExpenses: { id: string; name: string; totalExpenses: number }[];
};

// A single ledger pass counts each document once, including archived, unknown,
// and unassigned areas. Area subtotals are a breakdown, never added a second time.
export function calculateFinancialSummary(
  entries: ReportEntry[],
  areas: { id: string; name: string }[],
  incomeSources: { monthlyAmount: number }[] | null | undefined,
  year: number,
  month?: number,
): FinancialSummary {
  const areaCents = new Map(areas.map((area) => [area.id, 0]));
  const names = new Map(areas.map((area) => [area.id, area.name]));
  const seen = new Set<string>();
  let expenseCents = 0,
    refundCents = 0,
    incomeCents = 0,
    cashbackCents = 0;
  let hasIncomeEntry = false;
  for (const entry of entries) {
    if (entry.id && seen.has(entry.id)) continue;
    if (entry.id) seen.add(entry.id);
    if (!entry.date) continue;
    const date = new Date(entry.date + "T00:00:00");
    if (
      date.getFullYear() !== year ||
      (month !== undefined && date.getMonth() !== month)
    )
      continue;
    const cents = Math.round(entry.amount * 100);
    if (entry.type === "income") {
      hasIncomeEntry = true; // An explicitly entered zero is still income information.
      incomeCents += cents;
    } else if (entry.type === "cashback") {
      cashbackCents += cents;
    } else if (entry.type === "expense" || entry.type === "refund") {
      if (entry.type === "expense") expenseCents += cents;
      else refundCents += cents;
      const id = entry.budgetAreaId || "";
      const impact = entry.type === "expense" ? cents : -cents;
      areaCents.set(id, (areaCents.get(id) || 0) + impact);
    }
  }
  const hasPlan = Boolean(incomeSources?.length);
  // Expected monthly income already represents the period's available income.
  // Do not add recorded income to that plan and count the same salary twice.
  const availableCents = hasPlan
    ? incomeSources!.reduce(
        (total, source) => total + Math.round(source.monthlyAmount * 100),
        0,
      ) * (month === undefined ? 12 : 1)
    : hasIncomeEntry
      ? incomeCents
      : null;
  const totalIncomeCents =
    availableCents === null ? null : availableCents + cashbackCents;
  const netExpenseCents = expenseCents - refundCents;
  const remainingCents =
    totalIncomeCents === null ? null : totalIncomeCents - netExpenseCents;
  const warning =
    remainingCents === null
      ? null
      : remainingCents <= 0
        ? "critical"
        : totalIncomeCents! > 0 && netExpenseCents >= totalIncomeCents! * 0.9
          ? "approaching"
          : null;
  return {
    totalIncome: totalIncomeCents === null ? null : totalIncomeCents / 100,
    incomeBasis: hasPlan ? "plan" : hasIncomeEntry ? "entries" : null,
    totalExpenses: netExpenseCents / 100,
    grossExpenses: expenseCents / 100,
    refunds: refundCents / 100,
    cashback: cashbackCents / 100,
    remainingBalance: remainingCents === null ? null : remainingCents / 100,
    warning,
    areaExpenses: [...areaCents].map(([id, cents]) => ({
      id,
      name: names.get(id) || (id ? "Unknown budget area" : "Unassigned"),
      totalExpenses: cents / 100,
    })),
  };
}

export const calculateMonthlyTotal = (
  entries: ReportEntry[],
  year: number,
  month: number,
) => {
  let totalCents = 0;

  entries.forEach((entry) => {
    if (!entry.date) return;

    const entryDate = new Date(entry.date + "T00:00:00");

    const isTargetMonth =
      entryDate.getFullYear() === year && entryDate.getMonth() === month;

    if (!isTargetMonth) return;

    totalCents += Math.round(calculateEntryImpact(entry) * 100);
  });

  return totalCents / 100;
};

export const calculateYearlyTotal = (entries: ReportEntry[], year: number) => {
  let totalCents = 0;

  entries.forEach((entry) => {
    if (!entry.date) return;

    const entryDate = new Date(entry.date + "T00:00:00");

    if (entryDate.getFullYear() !== year) return;

    totalCents += Math.round(calculateEntryImpact(entry) * 100);
  });

  return totalCents / 100;
};

export const calculateEntryImpact = (entry: ReportEntry) => {
  switch (entry.type) {
    case "expense":
      return entry.amount;

    case "refund":
      return -entry.amount;

    case "cashback":
    case "income":
      return 0;

    default:
      return 0;
  }
};
import { localDate, validBudgetDate } from "./budgetPeriods.ts";
