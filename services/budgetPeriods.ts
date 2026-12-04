export type BudgetPeriod = "month" | "year";
const dayMs = 86400000;
export function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function validBudgetDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return (
    year > 0 &&
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}
function ordinal(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getTime() / dayMs;
}
export function allowancePeriod(
  period: BudgetPeriod,
  now: Date,
  trackingStart: string | null,
) {
  if (!validBudgetDate(trackingStart)) return null;
  const year = now.getFullYear(),
    month = now.getMonth();
  const calendarStart = localDate(
    new Date(year, period === "year" ? 0 : month, 1),
  );
  const end = localDate(new Date(year, period === "year" ? 12 : month + 1, 0));
  const start = trackingStart > calendarStart ? trackingStart : calendarStart;
  const days = Math.max(0, ordinal(end) - ordinal(start) + 1);
  const elapsedDays = Math.max(
    0,
    Math.min(days, ordinal(localDate(now)) - ordinal(start) + 1),
  );
  return {
    start,
    end,
    days,
    elapsedDays,
    timePercent: days ? (elapsedDays / days) * 100 : 0,
  };
}
