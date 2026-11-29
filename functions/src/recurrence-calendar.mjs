// Calendar dates stay in the creator's saved IANA zone. Month-end and leap-day
// repeats stay anchored to the original day, rather than drifting after a clamp.
export const frequencies = Object.freeze({
  daily: ["day", 1],
  weekly: ["day", 7],
  fortnightly: ["day", 14],
  monthly: ["month", 1],
  quarterly: ["month", 3],
  yearly: ["month", 12],
});
const DAY = 86400000;
const formatters = new Map();
export function validDate(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    Number(value.slice(0, 4)) < 1000
  )
    return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return (
    Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value
  );
}
export function timeZone(value) {
  if (typeof value !== "string" || value.length > 100)
    throw new Error("Choose a valid time zone.");
  return new Intl.DateTimeFormat("en-CA", { timeZone: value }).resolvedOptions()
    .timeZone;
}
export function localDate(instant, zone) {
  if (!formatters.has(zone))
    formatters.set(
      zone,
      new Intl.DateTimeFormat("en-CA", {
        timeZone: zone,
        calendar: "iso8601",
        numberingSystem: "latn",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }),
    );
  const parts = Object.fromEntries(
    formatters
      .get(zone)
      .formatToParts(new Date(instant))
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}
export function occurrenceDate(anchor, frequency, index) {
  if (
    !validDate(anchor) ||
    !frequencies[frequency] ||
    !Number.isSafeInteger(index) ||
    index < 0
  )
    throw new Error("Invalid recurring date.");
  const [unit, step] = frequencies[frequency],
    [year, month, day] = anchor.split("-").map(Number);
  let result;
  if (unit === "day")
    result = new Date(Date.UTC(year, month - 1, day) + index * step * DAY);
  else {
    const target = month - 1 + index * step,
      targetYear = year + Math.floor(target / 12),
      targetMonth = target % 12;
    const last = new Date(
      Date.UTC(targetYear, targetMonth + 1, 0),
    ).getUTCDate();
    result = new Date(Date.UTC(targetYear, targetMonth, Math.min(day, last)));
  }
  if (!Number.isFinite(result.getTime()) || result.getUTCFullYear() > 9999)
    return null;
  return result.toISOString().slice(0, 10);
}
export function indexOnOrAfter(anchor, frequency, date, minimum = 0) {
  if (!validDate(date)) throw new Error("Invalid date.");
  const [unit, step] = frequencies[frequency] || [];
  const [year, month] = date.split("-").map(Number),
    [startYear, startMonth] = anchor.split("-").map(Number);
  let index =
    unit === "day"
      ? Math.ceil((Date.parse(date) - Date.parse(anchor)) / (step * DAY))
      : Math.floor(((year - startYear) * 12 + month - startMonth) / step);
  index = Math.max(minimum, 0, index);
  if (occurrenceDate(anchor, frequency, index) < date) index++;
  return index;
}
export function startOfDay(date, zone) {
  if (!validDate(date)) throw new Error("Invalid date.");
  const utc = Date.parse(`${date}T00:00:00Z`);
  // Find the first millisecond of this local calendar date. This also handles
  // midnight offset changes/nonexistent midnight without assuming 24h days.
  let lo = utc - 36 * 3600000,
    hi = utc + 36 * 3600000;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (localDate(mid, zone) < date) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
