// Pure shared report logic: used by both the app preview and server PDF.
// No tax treatment, settings, database writes or expected-income inputs.
export function validReportDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const [year, month, day] = value.split("-").map(Number),
    date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return (
    year > 0 &&
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}
export function calculateBusinessTaxSummary(data, areaId, year) {
  if (!Number.isInteger(year) || year < 1 || year > 9999)
    throw new Error("Choose a valid tax year.");
  const area = data.areas.find((a) => a.id === areaId);
  if (!area) throw new Error("Choose a budget area from your current family.");
  const start = `${String(year).padStart(4, "0")}-01-01`,
    end = `${String(year).padStart(4, "0")}-12-31`;
  const categories = new Map(data.categories.map((c) => [c.id, c])),
    groups = new Map(),
    seen = new Set();
  let income = 0,
    expenses = 0,
    refunds = 0,
    cashback = 0,
    undatedEntries = 0,
    entryCount = 0;
  const safe = (value) => {
    if (!Number.isSafeInteger(value))
      throw new Error("The selected total is too large to display accurately.");
    return value;
  };
  for (const entry of data.entries) {
    if (
      entry.familyId !== data.familyId ||
      entry.budgetAreaId !== areaId ||
      seen.has(entry.id)
    )
      continue;
    seen.add(entry.id);
    if (!validReportDate(entry.date)) {
      undatedEntries++;
      continue;
    }
    if (entry.date < start || entry.date > end) continue;
    if (!["expense", "refund", "income", "cashback"].includes(entry.type))
      throw new Error(
        "An entry has an unrecognized transaction type. Review your entries before using this report.",
      );
    const cents = Math.round(entry.amount * 100);
    if (
      !Number.isFinite(entry.amount) ||
      entry.amount < 0 ||
      !Number.isSafeInteger(cents)
    )
      throw new Error(
        "An entry has an invalid amount. Review your entries before using this report.",
      );
    entryCount++;
    if (entry.type === "income") {
      income = safe(income + cents);
      continue;
    }
    if (entry.type === "cashback") {
      cashback = safe(cashback + cents);
      continue;
    }
    if (entry.type === "refund") {
      refunds = safe(refunds + cents);
      continue;
    }
    expenses = safe(expenses + cents);
    const category = categories.get(entry.categoryId),
      matching = category?.budgetAreaId === areaId ? category : undefined;
    const key = JSON.stringify([
      entry.categoryId || "",
      entry.categoryId ? "" : entry.category?.trim() || "",
    ]);
    const row = groups.get(key) || {
      key,
      name: matching?.name || entry.category?.trim() || "Uncategorized",
      archived: matching?.isArchived === true,
      cents: 0,
    };
    row.cents = safe(row.cents + cents);
    groups.set(key, row);
  }
  const names = new Map();
  groups.forEach((row) => names.set(row.name, (names.get(row.name) || 0) + 1));
  return {
    familyId: data.familyId,
    areaId,
    areaName: area.name,
    year,
    start,
    end,
    recordedIncome: income / 100,
    cashback: cashback / 100,
    grossExpenses: expenses / 100,
    refunds: refunds / 100,
    netExpenses: safe(expenses - refunds) / 100,
    entryCount,
    undatedEntries,
    categories: [...groups.values()]
      .sort(
        (a, b) =>
          a.name.localeCompare(b.name, "en") || a.key.localeCompare(b.key),
      )
      .map((row) => ({
        key: row.key,
        name: row.name,
        qualifier: names.get(row.name) > 1 && row.archived ? "Archived" : "",
        amount: row.cents / 100,
      })),
  };
}
