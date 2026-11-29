import test from "node:test";
import assert from "node:assert/strict";
import {
  validDate,
  timeZone,
  localDate,
  occurrenceDate,
  indexOnOrAfter,
  startOfDay,
} from "../src/recurrence-calendar.mjs";
test("month ends and leap years remain anchored rather than drifting", () => {
  assert.equal(occurrenceDate("2027-01-31", "monthly", 1), "2027-02-28");
  assert.equal(occurrenceDate("2027-01-31", "monthly", 2), "2027-03-31");
  assert.equal(occurrenceDate("2028-02-29", "yearly", 1), "2029-02-28");
  assert.equal(occurrenceDate("2028-02-29", "yearly", 4), "2032-02-29");
  assert.equal(occurrenceDate("2027-01-31", "quarterly", 1), "2027-04-30");
  assert.equal(occurrenceDate("2026-12-27", "fortnightly", 1), "2027-01-10");
});
test("resuming skips paused dates without losing the original anchor", () => {
  assert.equal(indexOnOrAfter("2027-01-31", "monthly", "2027-03-01"), 2);
  assert.equal(indexOnOrAfter("2027-01-31", "monthly", "2027-02-28"), 1);
  assert.equal(indexOnOrAfter("2027-01-31", "monthly", "2027-02-28", 3), 3);
  assert.equal(indexOnOrAfter("2026-12-01", "weekly", "2026-12-09"), 2);
});
test("local due dates respect DST, date boundaries and fractional offsets", () => {
  for (const [date, zone, utc] of [
    ["2027-03-14", "America/Los_Angeles", "2027-03-14T08:00:00.000Z"],
    ["2027-03-15", "America/Los_Angeles", "2027-03-15T07:00:00.000Z"],
    ["2027-11-07", "America/Los_Angeles", "2027-11-07T07:00:00.000Z"],
    ["2027-11-08", "America/Los_Angeles", "2027-11-08T08:00:00.000Z"],
    ["2027-01-01", "Asia/Kathmandu", "2026-12-31T18:15:00.000Z"],
    ["2027-01-01", "Pacific/Kiritimati", "2026-12-31T10:00:00.000Z"],
  ]) {
    assert.equal(new Date(startOfDay(date, zone)).toISOString(), utc);
    assert.equal(localDate(startOfDay(date, zone), zone), date);
    assert.notEqual(localDate(startOfDay(date, zone) - 1, zone), date);
  }
});
test("bad dates and zones cannot create schedules", () => {
  for (const date of [
    "2027-02-29",
    "2028-02-30",
    "2027-13-01",
    "01/01/2027",
    null,
  ])
    assert.equal(validDate(date), false);
  assert.equal(validDate("2028-02-29"), true);
  assert.throws(() => timeZone("Not/AZone"));
  assert.throws(() => occurrenceDate("2027-01-01", "unknown", 1));
});
