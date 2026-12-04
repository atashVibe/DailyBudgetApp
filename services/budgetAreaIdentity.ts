export const DAILY_EXPENSES_NAME = "Daily Expenses";

export type DailyAreaCandidate = {
  id: string;
  name: string;
  isDailyExpenses?: boolean;
  isArchived?: boolean;
};

// The saved ID is authoritative, including after a name or input-default change.
// Names are used only to adopt an older installation's seeded area once.
export function resolveDailyExpensesAreaId(
  areas: DailyAreaCandidate[],
  savedId?: string | null,
): string | null {
  if (savedId) return savedId;
  const ordered = [...areas].sort(
    (a, b) =>
      Number(Boolean(a.isArchived)) - Number(Boolean(b.isArchived)) ||
      a.id.localeCompare(b.id),
  );
  return (
    ordered.find((area) => area.isDailyExpenses)?.id ??
    ordered.find((area) => area.name === "Daily Life")?.id ??
    ordered.find((area) => area.name === DAILY_EXPENSES_NAME)?.id ??
    null
  );
}
