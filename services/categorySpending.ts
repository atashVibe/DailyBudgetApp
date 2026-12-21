import { localDate, validBudgetDate } from "./budgetPeriods.ts";
import { calculateEntryImpact } from "./reports.ts";

export const spendingPeriods = [
  { value: "month", label: "This month" },
  { value: "last-month", label: "Last month" },
  { value: "3-months", label: "Last 3 months" },
  { value: "12-months", label: "Last 12 months" },
  { value: "custom", label: "Custom date range" },
  { value: "all", label: "All available history" },
] as const;
export type SpendingPeriod = (typeof spendingPeriods)[number]["value"];
export type SpendingEntry = {
  id: string;
  familyId: string;
  userId?: string;
  amount: number;
  type: string;
  date?: string;
  budgetAreaId?: string;
  categoryId?: string;
  category?: string;
};
export type SpendingCategory = {
  id: string;
  name: string;
  budgetAreaId?: string;
  isArchived?: boolean;
};
export type SpendingMember = { userId: string; name: string };
export type SpendingData = {
  familyId: string;
  entries: SpendingEntry[];
  categories: SpendingCategory[];
  areas: { id: string; name: string; isArchived?: boolean }[];
  members: SpendingMember[];
};
export type SpendingRange = { start: string; end: string };

export function spendingRange(
  period: SpendingPeriod,
  now: Date,
  entries: SpendingEntry[],
  familyId: string,
  custom: SpendingRange,
): SpendingRange | null {
  const year = now.getFullYear(),
    month = now.getMonth();
  if (period === "custom") {
    if (!validBudgetDate(custom.start) || !validBudgetDate(custom.end))
      throw new Error("Choose a valid start and end date.");
    if (custom.start > custom.end)
      throw new Error("The end date must be on or after the start date.");
    return custom;
  }
  if (period === "all") {
    const dates = entries
      .filter((e) => e.familyId === familyId)
      .map((e) => e.date)
      .filter(validBudgetDate)
      .sort();
    return dates.length
      ? { start: dates[0], end: dates[dates.length - 1] }
      : null;
  }
  if (period === "last-month")
    return {
      start: localDate(new Date(year, month - 1, 1)),
      end: localDate(new Date(year, month, 0)),
    };
  const months = period === "3-months" ? 3 : period === "12-months" ? 12 : 1;
  return {
    start: localDate(new Date(year, month - months + 1, 1)),
    end: localDate(now),
  };
}

export function spendingRangeLabel(range: SpendingRange | null) {
  if (!range) return "No recorded dates";
  const format = (value: string, year: boolean) => {
    const [y, m, d] = value.split("-").map(Number);
    const date = new Date(0);
    date.setFullYear(y, m - 1, d);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      ...(year ? { year: "numeric" } : {}),
    });
  };
  return `${format(range.start, range.start.slice(0, 4) !== range.end.slice(0, 4))} – ${format(range.end, true)}`;
}

export function categoryBarColor(index: number, count: number) {
  const fraction = count > 1 ? Math.min(index / (count - 1), 1) * 0.55 : 0;
  return `rgb(${[15, 157, 136].map((channel) => Math.round(channel + (255 - channel) * fraction)).join(", ")})`;
}

export function calculateCategorySpending(
  data: SpendingData,
  range: SpendingRange | null,
  memberId = "",
  areaId = "",
) {
  const categories = new Map(data.categories.map((c) => [c.id, c]));
  const areas = new Map(data.areas.map((a) => [a.id, a.name]));
  const seen = new Set<string>();
  const groups = new Map<
    string,
    {
      key: string;
      name: string;
      areaName: string;
      archived: boolean;
      cents: number;
    }
  >();
  let grossCents = 0,
    refundCents = 0,
    netCents = 0,
    undatedEntries = 0;
  for (const entry of data.entries) {
    if (
      entry.familyId !== data.familyId ||
      (memberId && entry.userId !== memberId) ||
      (areaId && entry.budgetAreaId !== areaId)
    )
      continue;
    if (seen.has(entry.id)) continue;
    seen.add(entry.id);
    if (entry.type === "income" || entry.type === "cashback") continue;
    if (!["expense", "refund"].includes(entry.type))
      throw new Error(
        "An entry has an unrecognized transaction type. Review your entries before using this report.",
      );
    if (!validBudgetDate(entry.date)) {
      undatedEntries++;
      continue;
    }
    if (!range || entry.date < range.start || entry.date > range.end) continue;
    const cents = Math.round(entry.amount * 100);
    if (
      !Number.isFinite(entry.amount) ||
      entry.amount < 0 ||
      !Number.isSafeInteger(cents)
    )
      throw new Error(
        "An entry has an invalid amount. Review your entries before using this report.",
      );
    // Reuse the existing expense/refund rule; income/cashback are not spending.
    netCents += Math.round(
      calculateEntryImpact({
        ...entry,
        type: entry.type as "expense" | "refund",
      }) * 100,
    );
    if (entry.type === "refund") {
      refundCents += cents;
      if (!Number.isSafeInteger(netCents) || !Number.isSafeInteger(refundCents))
        throw new Error(
          "The selected total is too large to display accurately.",
        );
      continue;
    }
    grossCents += cents;
    if (!Number.isSafeInteger(netCents) || !Number.isSafeInteger(grossCents))
      throw new Error("The selected total is too large to display accurately.");
    const category = entry.categoryId
      ? categories.get(entry.categoryId)
      : undefined;
    const matching =
      category && category.budgetAreaId === entry.budgetAreaId
        ? category
        : undefined;
    const key = JSON.stringify([
      entry.budgetAreaId || "",
      entry.categoryId || "",
      entry.categoryId ? "" : entry.category?.trim() || "",
    ]);
    const group = groups.get(key) || {
      key,
      name: matching?.name || entry.category?.trim() || "Uncategorized",
      areaName:
        areas.get(entry.budgetAreaId || "") ||
        (entry.budgetAreaId ? "Unknown budget area" : "Unassigned"),
      archived: matching?.isArchived === true,
      cents: 0,
    };
    group.cents += cents;
    groups.set(key, group);
  }
  if (!Number.isSafeInteger(netCents) || !Number.isSafeInteger(refundCents))
    throw new Error("The selected total is too large to display accurately.");
  const names = new Map<string, number>();
  groups.forEach((row) => names.set(row.name, (names.get(row.name) || 0) + 1));
  const sorted = [...groups.values()].sort(
    (a, b) =>
      b.cents - a.cents ||
      a.name.localeCompare(b.name) ||
      a.key.localeCompare(b.key),
  );
  return {
    grossExpenses: grossCents / 100,
    refunds: refundCents / 100,
    netExpenses: netCents / 100,
    undatedEntries,
    rows: sorted.map((row, index) => ({
      ...row,
      amount: row.cents / 100,
      percent: grossCents ? (row.cents / grossCents) * 100 : 0,
      qualifier:
        (names.get(row.name) || 0) > 1
          ? `${row.areaName}${row.archived ? " · Archived" : ""}`
          : "",
      color: categoryBarColor(index, sorted.length),
    })),
  };
}
