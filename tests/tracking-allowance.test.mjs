import test from "node:test";
import assert from "node:assert/strict";
import { allowancePeriod, validBudgetDate } from "../services/budgetPeriods.ts";
import { calculateAllowancePlan } from "../services/allowancePlan.ts";
import {
  calculateDailyExpensesTotals,
  calculateFinancialSummary,
} from "../services/reports.ts";
import {
  formatEnteredAmount,
  amountDisplayLayout,
} from "../services/amountDisplay.ts";

const now = new Date(2026, 6, 15, 12);
test("a July 10 start earns six days, never January–June or July 1–9", () => {
  const plan = calculateAllowancePlan(30, 20, 20, now, "2026-07-10");
  assert.equal(plan.month.earned, 180);
  assert.equal(plan.year.earned, 180);
  assert.equal(plan.month.remaining, 160);
  assert.equal(plan.year.remaining, 160);
  assert.equal(plan.month.budget, 22 * 30);
  assert.equal(plan.month.elapsedDays, 6);
  assert.equal(plan.month.days, 22);
  assert.equal(plan.year.start, "2026-07-10");
  assert.equal(plan.year.end, "2026-12-31");
});
test("missing or invalid tracking dates cannot fabricate an allowance", () => {
  for (const date of [null, "", "2026-02-30", "2026-13-01", "not-a-date"])
    assert.deepEqual(calculateAllowancePlan(30, 0, 0, now, date), {
      month: null,
      year: null,
      dailyBudget: 30,
    });
});
test("an explicitly earlier start is retained while monthly allowance still resets", () => {
  const plan = calculateAllowancePlan(30, 10, 100, now, "2025-11-10");
  assert.equal(plan.month.start, "2026-07-01");
  assert.equal(plan.month.remaining, 450 - 10);
  assert.equal(plan.year.start, "2026-01-01");
  assert.equal(plan.year.remaining, 196 * 30 - 100);
  assert.equal(
    calculateAllowancePlan(30, 0, 100, new Date(2026, 7, 1, 12), "2026-07-10")
      .month.remaining,
    30,
  );
});
test("leap days and DST transitions count calendar days, including both endpoints", () => {
  assert.equal(
    allowancePeriod("month", new Date(2024, 1, 29, 12), "2024-02-28")
      .elapsedDays,
    2,
  );
  assert.equal(
    allowancePeriod("year", new Date(2024, 11, 31, 12), "2024-01-01").days,
    366,
  );
  assert.equal(
    allowancePeriod("year", new Date(2100, 11, 31, 12), "2100-01-01").days,
    365,
  );
  assert.equal(
    allowancePeriod("month", new Date(2026, 2, 9, 12), "2026-03-07")
      .elapsedDays,
    3,
  );
  assert.equal(
    allowancePeriod("month", new Date(2026, 10, 2, 12), "2026-10-31")
      .elapsedDays,
    2,
  );
  assert.equal(
    allowancePeriod("year", new Date(2026, 11, 31, 12), "2026-07-10")
      .timePercent,
    100,
  );
});
test("a future tracking date earns nothing rather than a negative allowance", () => {
  const result = calculateAllowancePlan(30, 0, 0, now, "2027-01-01");
  assert.equal(result.month.earned, 0);
  assert.equal(result.year.remaining, 0);
  assert.equal(result.year.days, 0);
});
test("allowance spending shares the start/today boundaries without erasing historical or other-area entries", () => {
  const entries = [
    {
      id: "old",
      date: "2026-07-09",
      budgetAreaId: "daily",
      type: "expense",
      amount: 999,
    },
    {
      id: "first",
      date: "2026-07-10",
      budgetAreaId: "daily",
      type: "expense",
      amount: 25,
    },
    {
      id: "refund",
      date: "2026-07-15",
      budgetAreaId: "daily",
      type: "refund",
      amount: 5,
    },
    {
      id: "future",
      date: "2026-07-16",
      budgetAreaId: "daily",
      type: "expense",
      amount: 888,
    },
    {
      id: "business",
      date: "2026-07-15",
      budgetAreaId: "other",
      type: "expense",
      amount: 777,
    },
    {
      id: "income",
      date: "2026-07-15",
      budgetAreaId: "daily",
      type: "income",
      amount: 1000,
    },
  ];
  const before = structuredClone(entries);
  const totals = calculateDailyExpensesTotals(
    entries,
    "daily",
    now,
    "2026-07-10",
  );
  assert.equal(totals.spentThisMonth, 20);
  assert.equal(totals.spentThisYear, 20);
  assert.equal(totals.spentToday, -5);
  assert.equal(
    calculateDailyExpensesTotals(entries, "daily", now, null).spentThisMonth,
    0,
  );
  assert.equal(
    calculateFinancialSummary(entries, [], [], 2026, 6).totalExpenses,
    2684,
  );
  assert.deepEqual(entries, before);
});
test("cent precision, refund credit, overspending and recovery remain correct", () => {
  const fractional = calculateAllowancePlan(
    0.3,
    0.6,
    0.6,
    new Date(2026, 6, 11, 12),
    "2026-07-10",
  );
  assert.equal(fractional.month.remaining, 0);
  assert.equal(fractional.month.recoveryDays, 0);
  assert.equal(
    calculateAllowancePlan(30, -5, -5, now, "2026-07-15").month.remaining,
    35,
  );
  const ahead = calculateAllowancePlan(30, 31, 31, now, "2026-07-15").month;
  assert.equal(ahead.status, "ahead");
  assert.equal(ahead.recoveryDays, 1);
  const over = calculateAllowancePlan(30, 1000, 1000, now, "2026-07-15").month;
  assert.equal(over.status, "over");
  assert.equal(over.progressPercent, 100);
});
test("amount formatting retains large entered digits rather than converting them to exponent notation or rounding", () => {
  assert.equal(
    formatEnteredAmount("123456789012345678901234567890.12"),
    "123456789012345678901234567890.12",
  );
  assert.equal(formatEnteredAmount("00012.3"), "12.30");
  assert.equal(formatEnteredAmount(""), "");
  assert.equal(formatEnteredAmount("1."), "1.00");
  assert.ok(amountDisplayLayout("1234567890.12", 240).fontSize < 34);
  assert.ok(amountDisplayLayout("9".repeat(60), 240).height > 48);
});
test("start date validation rejects impossible dates without rejecting real leap dates", () => {
  assert.equal(validBudgetDate("2024-02-29"), true);
  for (const value of [
    undefined,
    0,
    "2026-02-29",
    "2026-2-01",
    "0000-01-01",
    "2026-04-31",
  ])
    assert.equal(validBudgetDate(value), false);
});
