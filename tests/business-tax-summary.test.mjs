import { test } from "node:test";
import assert from "node:assert/strict";
import {
  calculateBusinessTaxSummary,
  validReportDate,
} from "../functions/src/business-tax-summary-core.mjs";
import { calculateCategorySpending } from "../services/categorySpending.ts";
const area = { id: "business", name: "Business" },
  category = { id: "office", name: "Office", budgetAreaId: "business" };
const entry = (id, amount, fields = {}) => ({
  id,
  familyId: "family",
  budgetAreaId: "business",
  categoryId: "office",
  date: "2026-01-01",
  amount,
  type: "expense",
  ...fields,
});
const data = (entries) => ({
  familyId: "family",
  areas: [area],
  categories: [category],
  entries,
});
test("business report uses one family/area/calendar year and actual recorded income only", () => {
  const d = data([
    entry("a", 450),
    entry("b", 150, { date: "2026-12-31" }),
    entry("refund", 100, { type: "refund" }),
    entry("income", 10000, { type: "income" }),
    entry("cash", 25, { type: "cashback" }),
    entry("prior", 999, { date: "2025-12-31" }),
    entry("future", 999, { date: "2027-01-01" }),
    entry("personal", 999, { budgetAreaId: "daily" }),
    entry("foreign", 999, { familyId: "other" }),
  ]);
  d.incomeSources = [{ monthlyAmount: 99999 }];
  const result = calculateBusinessTaxSummary(d, "business", 2026);
  assert.deepEqual(
    [
      result.recordedIncome,
      result.cashback,
      result.grossExpenses,
      result.refunds,
      result.netExpenses,
    ],
    [10000, 25, 600, 100, 500],
  );
  assert.equal(result.categories.length, 1);
  assert.equal(result.entryCount, 5);
  assert.equal(result.start, "2026-01-01");
  assert.equal(result.end, "2026-12-31");
});
test("business expenses/refunds agree with the existing category report and preserve the input", () => {
  const d = data([
      entry("a", 0.1),
      entry("b", 0.2),
      entry("r", 0.1, { type: "refund" }),
    ]),
    before = structuredClone(d);
  const result = calculateBusinessTaxSummary(d, "business", 2026),
    category = calculateCategorySpending(
      d,
      { start: "2026-01-01", end: "2026-12-31" },
      "",
      "business",
    );
  assert.equal(result.netExpenses, 0.2);
  assert.equal(result.grossExpenses, category.grossExpenses);
  assert.equal(result.netExpenses, category.netExpenses);
  assert.deepEqual(d, before);
});
test("income-only, refund-only and empty years remain accurate without a planned-income setting", () => {
  const empty = calculateBusinessTaxSummary(data([]), "business", 2026);
  assert.equal(empty.recordedIncome, 0);
  assert.equal(empty.netExpenses, 0);
  assert.deepEqual(empty.categories, []);
  const result = calculateBusinessTaxSummary(
    data([
      entry("i", 5, { type: "income" }),
      entry("r", 20, { type: "refund" }),
    ]),
    "business",
    2026,
  );
  assert.equal(result.recordedIncome, 5);
  assert.equal(result.netExpenses, -20);
  assert.equal(result.categories.length, 0);
});
test("archived/missing/RTL names and duplicate IDs preserve historical records", () => {
  const e = entry("a", 10),
    d = data([
      e,
      e,
      entry("b", 20, { categoryId: "missing", category: "هزینه دفتر 123" }),
      entry("c", 30, { categoryId: "unknown" }),
    ]);
  d.categories[0].isArchived = true;
  const result = calculateBusinessTaxSummary(d, "business", 2026);
  assert.equal(result.grossExpenses, 60);
  assert.equal(result.categories.length, 3);
  assert.ok(result.categories.some((c) => c.name === "هزینه دفتر 123"));
  assert.ok(result.categories.some((c) => c.name === "Uncategorized"));
});
test("invalid years, foreign areas and invalid financial values are rejected", () => {
  for (const year of [0, -1, 2026.5, 10000, NaN])
    assert.throws(() =>
      calculateBusinessTaxSummary(data([]), "business", year),
    );
  assert.throws(() => calculateBusinessTaxSummary(data([]), "foreign", 2026));
  for (const amount of [-1, NaN, Infinity, Number.MAX_SAFE_INTEGER])
    assert.throws(() =>
      calculateBusinessTaxSummary(data([entry("a", amount)]), "business", 2026),
    );
  assert.throws(() =>
    calculateBusinessTaxSummary(
      data([entry("a", 1, { type: "unknown" })]),
      "business",
      2026,
    ),
  );
});
test("invalid dates are explicitly counted and valid leap days are retained", () => {
  assert.equal(validReportDate("2024-02-29"), true);
  assert.equal(validReportDate("2026-02-29"), false);
  const result = calculateBusinessTaxSummary(
    data([
      entry("a", 10, { date: "2024-02-29" }),
      entry("bad", 20, { date: "2024-02-30" }),
    ]),
    "business",
    2024,
  );
  assert.equal(result.grossExpenses, 10);
  assert.equal(result.undatedEntries, 1);
});
