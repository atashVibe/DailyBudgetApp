import { test } from "node:test";
import assert from "node:assert/strict";
import {
  calculateCategorySpending,
  spendingRange,
  spendingRangeLabel,
  categoryBarColor,
} from "../services/categorySpending.ts";
const now = new Date(2026, 11, 20, 12);
const range = { start: "2026-12-01", end: "2026-12-20" };
const entry = (id, amount, fields = {}) => ({
  id,
  familyId: "one",
  userId: "alice",
  amount,
  type: "expense",
  date: "2026-12-02",
  budgetAreaId: "daily",
  categoryId: "grocery",
  ...fields,
});
const data = (entries) => ({
  familyId: "one",
  entries,
  categories: [
    { id: "grocery", name: "Grocery", budgetAreaId: "daily" },
    { id: "transport", name: "Transport", budgetAreaId: "daily" },
  ],
  areas: [{ id: "daily", name: "Daily Expenses" }],
  members: [],
});

test("approved example: category shares use gross expenses and net reuses expense/refund accounting", () => {
  const result = calculateCategorySpending(
    data([
      entry("g", 450),
      entry("t", 150, { categoryId: "transport" }),
      entry("r", 100, { type: "refund" }),
      entry("i", 5000, { type: "income" }),
      entry("c", 25, { type: "cashback" }),
    ]),
    range,
  );
  assert.deepEqual(
    [result.grossExpenses, result.refunds, result.netExpenses],
    [600, 100, 500],
  );
  assert.deepEqual(
    result.rows.map((r) => [r.name, r.amount, r.percent]),
    [
      ["Grocery", 450, 75],
      ["Transport", 150, 25],
    ],
  );
});
test("member and family filters never include another family's or another member's records", () => {
  const result = calculateCategorySpending(
    data([
      entry("a", 20),
      entry("b", 50, { userId: "bob" }),
      entry("foreign", 999, { familyId: "two" }),
      entry("old", 10, { userId: undefined }),
    ]),
    range,
    "alice",
  );
  assert.equal(result.netExpenses, 20);
  assert.equal(
    calculateCategorySpending(
      data([entry("old", 10, { userId: undefined })]),
      range,
    ).netExpenses,
    10,
  );
});
test("inclusive boundaries exclude future and out-of-range entries; IDs are counted once", () => {
  const a = entry("a", 10, { date: range.start });
  const result = calculateCategorySpending(
    data([
      a,
      a,
      entry("b", 20, { date: range.end }),
      entry("old", 300, { date: "2026-11-30" }),
      entry("future", 400, { date: "2026-12-21" }),
    ]),
    range,
  );
  assert.equal(result.netExpenses, 30);
});
test("last month, rolling three/twelve months and year changes use local calendar boundaries", () => {
  assert.deepEqual(spendingRange("month", now, [], "one", range), range);
  assert.deepEqual(
    spendingRange("last-month", new Date(2027, 0, 5), [], "one", range),
    { start: "2026-12-01", end: "2026-12-31" },
  );
  assert.deepEqual(spendingRange("3-months", now, [], "one", range), {
    start: "2026-10-01",
    end: "2026-12-20",
  });
  assert.deepEqual(
    spendingRange("12-months", new Date(2026, 0, 5), [], "one", range),
    { start: "2025-02-01", end: "2026-01-05" },
  );
  assert.deepEqual(
    spendingRange("last-month", new Date(2024, 2, 1), [], "one", range),
    { start: "2024-02-01", end: "2024-02-29" },
  );
});
test("custom dates are inclusive and reject invalid leap days and reversed ranges", () => {
  assert.deepEqual(spendingRange("custom", now, [], "one", range), range);
  for (const custom of [
    { start: "2026-02-29", end: range.end },
    { start: range.end, end: range.start },
    { start: "", end: range.end },
  ])
    assert.throws(() => spendingRange("custom", now, [], "one", custom));
});
test("all history uses saved dates, keeps pre-tracking records and ignores foreign-family dates", () => {
  const all = [
    entry("old", 1, { date: "2020-01-01" }),
    entry("future", 2, { date: "2027-01-01" }),
    entry("bad", 3, { date: "invalid" }),
    entry("foreign", 4, { date: "2010-01-01", familyId: "two" }),
  ];
  assert.deepEqual(spendingRange("all", now, all, "one", range), {
    start: "2020-01-01",
    end: "2027-01-01",
  });
  assert.equal(spendingRange("all", now, [], "one", range), null);
});
test("readable date labels include both years at a year boundary", () => {
  assert.equal(spendingRangeLabel(range), "Dec 1 – Dec 20, 2026");
  assert.equal(
    spendingRangeLabel({ start: "2025-12-01", end: "2026-01-01" }),
    "Dec 1, 2025 – Jan 1, 2026",
  );
});
test("archived and missing categories are kept; identical names in different areas stay separate", () => {
  const d = data([
    entry("g", 10),
    entry("other", 20, { categoryId: "other-g", budgetAreaId: "business" }),
    entry("missing", 5, { categoryId: "gone" }),
    entry("legacy", 6, { categoryId: undefined, category: "طب و درمان" }),
  ]);
  d.categories.push({
    id: "other-g",
    name: "Grocery",
    budgetAreaId: "business",
    isArchived: true,
  });
  d.areas.push({ id: "business", name: "Business" });
  const result = calculateCategorySpending(d, range);
  assert.equal(result.grossExpenses, 41);
  assert.equal(result.rows.length, 4);
  assert.deepEqual(
    result.rows.filter((r) => r.name === "Grocery").map((r) => r.qualifier),
    ["Business · Archived", "Daily Expenses"],
  );
  assert.ok(
    result.rows.some((r) => r.name === "Uncategorized" && r.amount === 5),
  );
  assert.ok(result.rows.some((r) => r.name === "طب و درمان"));
});
test("refund-only and zero periods have no invalid percentages", () => {
  const result = calculateCategorySpending(
    data([entry("r", 25, { type: "refund" })]),
    range,
  );
  assert.deepEqual(
    [
      result.grossExpenses,
      result.refunds,
      result.netExpenses,
      result.rows.length,
    ],
    [0, 25, -25, 0],
  );
  const zero = calculateCategorySpending(data([entry("z", 0)]), range);
  assert.equal(zero.rows[0].percent, 0);
  assert.deepEqual(calculateCategorySpending(data([]), null).rows, []);
});
test("cents rounding follows existing reports and never mutates the ledger", () => {
  const d = data([
    entry("a", 0.1),
    entry("b", 0.2),
    entry("r", 0.1, { type: "refund" }),
  ]);
  const before = structuredClone(d);
  assert.equal(calculateCategorySpending(d, range).netExpenses, 0.2);
  assert.deepEqual(d, before);
});
test("invalid amounts/types prevent misleading totals; undated entries are explicitly counted", () => {
  for (const amount of [NaN, Infinity, -1, Number.MAX_SAFE_INTEGER])
    assert.throws(() =>
      calculateCategorySpending(data([entry("a", amount)]), range),
    );
  assert.throws(() =>
    calculateCategorySpending(
      data([entry("a", 1, { type: "unknown" })]),
      range,
    ),
  );
  const result = calculateCategorySpending(
    data([entry("a", 10), entry("bad", 99, { date: "2026-02-30" })]),
    range,
  );
  assert.equal(result.undatedEntries, 1);
  assert.equal(result.grossExpenses, 10);
});
test("bar shades start with existing teal and get lighter without changing text color", () => {
  assert.equal(categoryBarColor(0, 5), "rgb(15, 157, 136)");
  assert.equal(categoryBarColor(4, 5), "rgb(147, 211, 201)");
});

test("budget-area filtering intersects member/date filters and keeps refunds in their own area", () => {
  const d = data([
    entry("daily", 10),
    entry("business-alice", 30, { budgetAreaId: "business" }),
    entry("business-bob", 70, { budgetAreaId: "business", userId: "bob" }),
    entry("refund", 5, { budgetAreaId: "business", type: "refund" }),
    entry("old", 90, { budgetAreaId: "business", date: "2026-11-01" }),
  ]);
  d.areas.push({ id: "business", name: "Business", isArchived: true });
  const all = calculateCategorySpending(d, range);
  assert.equal(all.grossExpenses, 110);
  const business = calculateCategorySpending(d, range, "", "business");
  assert.deepEqual(
    [business.grossExpenses, business.refunds, business.netExpenses],
    [100, 5, 95],
  );
  assert.equal(
    calculateCategorySpending(d, range, "alice", "business").netExpenses,
    25,
  );
  assert.equal(
    calculateCategorySpending(d, range, "", "daily").netExpenses,
    10,
  );
  assert.deepEqual(calculateCategorySpending(d, range, "", "missing").rows, []);
  assert.deepEqual(calculateCategorySpending(d, range, "", ""), all);
});
