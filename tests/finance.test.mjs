import assert from "node:assert/strict";
import test from "node:test";
import { calculateBudgetSummary } from "../services/financeCalculations.ts";
import {
  calculateEntryImpact,
  calculateMonthlyTotal,
  calculateYearlyTotal,
  calculateDailyExpensesTotals,
  calculateFinancialSummary,
} from "../services/reports.ts";
import { resolveDailyExpensesAreaId } from "../services/budgetAreaIdentity.ts";
import { moneyAmount } from "../services/incomePlan.ts";
import { DEFAULT_BUDGET_AREAS } from "../constants/defaultFinanceData.ts";

const april10 = new Date(2026, 3, 10, 12);
const entry = (type, amount, date = "2026-04-10") => ({ type, amount, date });
const summary = (entries, today = april10, dailyBudget = 30) =>
  calculateBudgetSummary(
    dailyBudget,
    calculateMonthlyTotal(entries, today.getFullYear(), today.getMonth()),
    calculateYearlyTotal(entries, today.getFullYear()),
    today,
  );

test("expenses reduce allowance and refunds restore it", () => {
  assert.equal(calculateEntryImpact(entry("expense", 50)), 50);
  assert.equal(calculateEntryImpact(entry("refund", 50)), -50);
  const entries = [entry("expense", 120), entry("refund", 20)];
  assert.equal(calculateMonthlyTotal(entries, 2026, 3), 100);
  assert.equal(calculateYearlyTotal(entries, 2026), 100);
  assert.equal(summary(entries).remainingToday, 200);
});

for (const type of ["income", "cashback"]) {
  test(`${type} cannot change any budget figure across spending/status levels`, () => {
    assert.equal(calculateEntryImpact(entry(type, 10000)), 0);
    for (const expense of [0, 400, 549, 850, 900, 950, 12000]) {
      const original = [entry("expense", expense)];
      const withReceipt = [...original, entry(type, 10000)];
      assert.deepEqual(summary(withReceipt), summary(original));
      assert.equal(calculateMonthlyTotal(withReceipt, 2026, 3), expense);
      assert.equal(calculateYearlyTotal(withReceipt, 2026), expense);
    }
  });
}

test("excess refunds leave negative spending visible but both bars empty", () => {
  const entries = [entry("expense", 100), entry("refund", 150)];
  const result = summary(entries);
  assert.equal(calculateMonthlyTotal(entries, 2026, 3), -50);
  assert.equal(result.remainingToday, 350);
  assert.equal(result.progressPercent, 0);
  assert.equal(result.yearlyProgressPercent, 0);
  assert.equal(result.status.text, "On track");
  assert.equal(result.recoveryDays, 0);
});

test("monthly status uses the whole month even when today's allowance is negative", () => {
  const result = summary([entry("expense", 400)]);
  assert.equal(result.remainingToday, -100);
  assert.equal(result.recoveryDays, 4);
  assert.equal(result.status.text, "On track");
  assert.ok(Math.abs(result.progressPercent - 44.44444444444444) < 1e-10);
});

test("monthly status thresholds and over-budget bars stay consistent", () => {
  for (const [spending, expected] of [
    [540, "On track"],
    [549, "Be careful"],
    [810, "Be careful"],
    [810.01, "On The Border! Be careful!"],
    [900, "On The Border! Be careful!"],
    [900.01, "Over budget"],
  ]) {
    const result = summary([entry("expense", spending)]);
    assert.equal(result.status.text, expected, `spending ${spending}`);
    assert.ok(result.progressPercent >= 0 && result.progressPercent <= 100);
    if (spending > 900) assert.equal(result.progressPercent, 100);
  }
});

test("yearly status uses the whole year on both the first and last day", () => {
  const firstDay = calculateBudgetSummary(30, 1000, 1000, new Date(2026, 0, 1));
  const lastDay = calculateBudgetSummary(30, 0, 1000, new Date(2026, 11, 31));
  assert.equal(firstDay.yearlyStatus.text, "On track");
  assert.equal(firstDay.yearlyUsedPercent, lastDay.yearlyUsedPercent);
  assert.ok(Math.abs(firstDay.yearlyUsedPercent - 9.132420091324201) < 1e-10);
});

test("annual budget counts calendar-year days including leap-year century rules", () => {
  for (const [year, days] of [
    [2026, 365],
    [2024, 366],
    [2000, 366],
    [2100, 365],
  ]) {
    const budget = days * 10;
    const exact = calculateBudgetSummary(10, 0, budget, new Date(year, 0, 1));
    const over = calculateBudgetSummary(
      10,
      0,
      budget + 0.01,
      new Date(year, 0, 1),
    );
    assert.equal(exact.yearlyUsedPercent, 100);
    assert.equal(exact.yearlyProgressPercent, 100);
    assert.equal(exact.yearlyStatus.text, "On The Border! Be careful!");
    assert.equal(over.yearlyStatus.text, "Over budget");
    assert.equal(over.yearlyProgressPercent, 100);
  }
});

test("a new month starts fresh while the annual total retains earlier spending", () => {
  const entries = [entry("expense", 1000, "2026-04-10")];
  const april = summary(entries, new Date(2026, 3, 30, 12));
  const may = summary(entries, new Date(2026, 4, 1, 12));
  assert.equal(april.remainingToday, -100);
  assert.equal(april.status.text, "Over budget");
  assert.equal(may.remainingToday, 30);
  assert.equal(may.progressPercent, 0);
  assert.equal(may.status.text, "On track");
  assert.equal(may.yearlyUsedPercent, april.yearlyUsedPercent);

  const compensated = [...entries, entry("expense", 800, "2026-05-30")];
  assert.equal(calculateMonthlyTotal(compensated, 2026, 4), 800);
  assert.equal(calculateYearlyTotal(compensated, 2026), 1800);
  assert.equal(
    summary(compensated, new Date(2026, 4, 30, 12)).yearlyStatus.text,
    "On track",
  );
});

test("monthly and yearly totals respect calendar boundaries and refund dates", () => {
  const entries = [
    entry("expense", 100, "2025-12-31"),
    entry("expense", 200, "2026-01-01"),
    entry("refund", 50, "2026-04-01"),
    entry("expense", 70, "2027-01-01"),
  ];
  assert.equal(calculateMonthlyTotal(entries, 2026, 0), 200);
  assert.equal(calculateMonthlyTotal(entries, 2026, 3), -50);
  assert.equal(calculateYearlyTotal(entries, 2026), 150);
  assert.equal(calculateYearlyTotal(entries, 2027), 70);
});

test("cent arithmetic avoids fake negative balances and recovery days", () => {
  const entries = [entry("expense", 0.1), entry("expense", 0.2)];
  assert.equal(calculateMonthlyTotal(entries, 2026, 3), 0.3);
  assert.equal(calculateYearlyTotal(entries, 2026), 0.3);
  const result = summary(entries, new Date(2026, 3, 1, 12), 0.3);
  assert.equal(result.remainingToday, 0);
  assert.equal(result.recoveryDays, 0);
  const cancelled = [...entries, entry("refund", 0.3)];
  assert.equal(calculateMonthlyTotal(cancelled, 2026, 3), 0);
});

test("recovery counts whole days without dropping or adding a cent", () => {
  assert.equal(
    calculateBudgetSummary(0.3, 0.6, 0.6, new Date(2026, 3, 1)).recoveryDays,
    1,
  );
  assert.equal(
    calculateBudgetSummary(0.3, 0.61, 0.61, new Date(2026, 3, 1)).recoveryDays,
    2,
  );
});

test("no spending or zero budget never yields invalid bar percentages", () => {
  for (const dailyBudget of [0, 30]) {
    const result = calculateBudgetSummary(dailyBudget, 0, 0, april10);
    assert.equal(result.progressPercent, 0);
    assert.equal(result.yearlyProgressPercent, 0);
    assert.equal(result.recoveryDays, 0);
  }
});

test("the month-passed indicator is independent of all entries", () => {
  const result = summary([
    entry("expense", 100),
    entry("refund", 200),
    entry("income", 5000),
    entry("cashback", 10),
  ]);
  assert.equal(result.monthPassedPercent, summary([]).monthPassedPercent);
});

const areas = [
  { id: "daily-id", name: "Daily Expenses", isDailyExpenses: true },
  { id: "custom-id", name: "User's custom area", isDefault: true },
];
const scopedEntry = (
  id,
  areaId,
  amount,
  type = "expense",
  date = "2026-04-01",
) => ({ id, budgetAreaId: areaId, amount, type, date });
const firstApril = new Date(2026, 3, 1, 12);
const daily = (entries, date = firstApril) => {
  const totals = calculateDailyExpensesTotals(entries, "daily-id", date);
  return {
    ...totals,
    ...calculateBudgetSummary(
      30,
      totals.spentThisMonth,
      totals.spentThisYear,
      date,
    ),
  };
};
const finances = (entries, sources, month = 3) =>
  calculateFinancialSummary(entries, areas, sources, 2026, month);

test("requested example: $500 in another area leaves the $18 daily allowance intact", () => {
  const entries = [
    scopedEntry("daily", "daily-id", 12),
    scopedEntry("custom", "custom-id", 500),
  ];
  assert.equal(daily(entries).spentToday, 12);
  assert.equal(daily(entries).remainingToday, 18);
  assert.equal(daily(entries).recoveryDays, 0);
  const overall = finances(entries, [{ monthlyAmount: 5000 }]);
  assert.equal(overall.totalIncome, 5000);
  assert.equal(overall.totalExpenses, 512);
  assert.equal(overall.remainingBalance, 4488);
  assert.deepEqual(
    overall.areaExpenses.map((area) => area.totalExpenses),
    [12, 500],
  );
});

test("adding, editing and deleting custom expenses cannot change daily figures", () => {
  const base = [scopedEntry("daily", "daily-id", 12)];
  for (const amount of [500, 90000]) {
    const entries = [...base, scopedEntry("custom", "custom-id", amount)];
    assert.deepEqual(daily(entries), daily(base));
    assert.equal(finances(entries).totalExpenses, 12 + amount);
  }
  assert.equal(finances(base).totalExpenses, 12);
});

test("editing, deleting and reassigning daily expenses recalculates the correct area", () => {
  const base = [
    scopedEntry("daily", "daily-id", 12),
    scopedEntry("other", "custom-id", 500),
  ];
  const edited = base.map((item) =>
    item.id === "daily" ? { ...item, amount: 20 } : item,
  );
  assert.equal(daily(edited).remainingToday, 10);
  assert.equal(finances(edited).totalExpenses, 520);
  const reassigned = base.map((item) =>
    item.id === "other" ? { ...item, budgetAreaId: "daily-id" } : item,
  );
  assert.equal(daily(reassigned).remainingToday, -482);
  assert.equal(daily(reassigned).recoveryDays, 17);
  assert.equal(finances(reassigned).totalExpenses, 512);
  const movedOut = base.map((item) => ({ ...item, budgetAreaId: "custom-id" }));
  assert.equal(daily(movedOut).remainingToday, 30);
  assert.equal(finances(movedOut).totalExpenses, 512);
  const deleted = base.filter((item) => item.id !== "daily");
  assert.equal(daily(deleted).remainingToday, 30);
  assert.equal(finances(deleted).totalExpenses, 500);
});

test("custom-area refunds, income and cashback do not change the daily plan", () => {
  const base = [scopedEntry("daily", "daily-id", 12)];
  for (const type of ["refund", "income", "cashback"]) {
    assert.deepEqual(
      daily([...base, scopedEntry(type, "custom-id", 500, type)]),
      daily(base),
    );
  }
  const refunded = [...base, scopedEntry("refund", "daily-id", 2, "refund")];
  assert.equal(daily(refunded).remainingToday, 20);
  assert.equal(finances(refunded).totalExpenses, 10);
});

test("custom spending cannot affect monthly accumulation, reset or annual status", () => {
  const base = [scopedEntry("daily", "daily-id", 12)];
  const withCustom = [...base, scopedEntry("custom", "custom-id", 500000)];
  for (const date of [
    new Date(2026, 3, 10),
    new Date(2026, 3, 30),
    new Date(2026, 4, 1),
  ])
    assert.deepEqual(daily(withCustom, date), daily(base, date));
  assert.equal(daily(withCustom, new Date(2026, 4, 1)).remainingToday, 30);
  assert.equal(daily(withCustom, new Date(2026, 4, 1)).spentThisYear, 12);
});

test("daily identity follows the saved internal ID even after renaming or changing the entry default", () => {
  const renamed = [
    { ...areas[0], name: "Renamed daily area" },
    { ...areas[1], name: "Daily Expenses" },
  ];
  assert.equal(resolveDailyExpensesAreaId(renamed, "daily-id"), "daily-id");
  assert.equal(resolveDailyExpensesAreaId(renamed), "daily-id");
  assert.equal(
    resolveDailyExpensesAreaId([
      { id: "business", name: "Custom", isDefault: true },
    ]),
    null,
  );
  assert.equal(resolveDailyExpensesAreaId([], "reserved-id"), "reserved-id");
});

test("legacy daily area adoption retains its ID without selecting the custom default", () => {
  const legacy = [{ id: "old-daily", name: "Daily Life" }, ...areas];
  assert.equal(
    resolveDailyExpensesAreaId(legacy.filter((area) => !area.isDailyExpenses)),
    "old-daily",
  );
  assert.equal(
    resolveDailyExpensesAreaId(
      areas.map(({ isDailyExpenses, ...area }) => area),
    ),
    "daily-id",
  );
});

test("missing income keeps expense tracking active with no balance or warnings", () => {
  const entries = [
    scopedEntry("custom", "custom-id", 999999),
    scopedEntry("daily", "daily-id", 12),
  ];
  for (const sources of [undefined, null, []]) {
    const result = finances(entries, sources);
    assert.equal(result.totalIncome, null);
    assert.equal(result.remainingBalance, null);
    assert.equal(result.warning, null);
    assert.equal(result.totalExpenses, 1000011);
    assert.equal(result.areaExpenses.length, 2);
    assert.equal(daily(entries).remainingToday, 18);
  }
});

test("explicit zero income differs from missing income at zero and positive spending", () => {
  for (const entries of [[], [scopedEntry("custom", "custom-id", 12)]]) {
    const unset = finances(entries, []);
    const zero = finances(entries, [{ monthlyAmount: 0 }]);
    assert.equal(unset.warning, null);
    assert.equal(zero.totalIncome, 0);
    assert.equal(zero.remainingBalance, entries.length ? -12 : 0);
    assert.equal(zero.warning, "critical");
  }
  assert.equal(
    finances([scopedEntry("income", "custom-id", 0, "income")]).warning,
    "critical",
  );
});

test("income can be enabled, removed and re-enabled without changing daily figures", () => {
  const entries = [scopedEntry("custom", "custom-id", 500)];
  assert.equal(finances(entries, []).remainingBalance, null);
  assert.equal(
    finances(entries, [{ monthlyAmount: 1000 }]).remainingBalance,
    500,
  );
  assert.equal(finances(entries, []).warning, null);
  assert.equal(finances(entries, [{ monthlyAmount: 0 }]).warning, "critical");
  assert.equal(daily(entries).remainingToday, 30);
});

test("income transactions enable the overview only in their accounting period", () => {
  const entries = [
    scopedEntry("salary", "custom-id", 5000, "income"),
    scopedEntry("custom", "custom-id", 500),
  ];
  assert.equal(finances(entries, []).remainingBalance, 4500);
  assert.equal(finances(entries, [], 4).totalIncome, null);
  assert.equal(
    finances(
      entries.filter((entry) => entry.id !== "salary"),
      [],
    ).totalIncome,
    null,
  );
  assert.equal(daily(entries).remainingToday, 30);
});

test("monthly income plans and recorded salaries are never counted twice", () => {
  const entries = [
    scopedEntry("salary", "custom-id", 5000, "income"),
    scopedEntry("custom", "custom-id", 512),
  ];
  const result = finances(entries, [
    { monthlyAmount: 3000 },
    { monthlyAmount: 2000 },
  ]);
  assert.equal(result.totalIncome, 5000);
  assert.equal(result.incomeBasis, "plan");
  assert.equal(result.remainingBalance, 4488);
});

test("overall warnings start at 90%, become critical at 100%, and never alter daily allowance", () => {
  for (const [amount, warning] of [
    [89.99, null],
    [90, "approaching"],
    [99.99, "approaching"],
    [100, "critical"],
    [100.01, "critical"],
  ]) {
    const entries = [scopedEntry("custom", "custom-id", amount)];
    assert.equal(finances(entries, [{ monthlyAmount: 100 }]).warning, warning);
    assert.equal(daily(entries).remainingToday, 30);
  }
});

test("all expenses count once, including archived, unknown and unassigned areas", () => {
  const entries = [
    scopedEntry("a", "daily-id", 0.1),
    scopedEntry("b", "custom-id", 0.2),
    scopedEntry("c", "archived-id", 100),
    scopedEntry("d", "missing-id", 20),
    scopedEntry("e", undefined, 10),
  ];
  const result = calculateFinancialSummary(
    [...entries, entries[0]],
    [
      ...areas,
      { id: "archived-id", name: "Archived custom area", isArchived: true },
    ],
    [],
    2026,
    3,
  );
  assert.equal(result.totalExpenses, 130.3);
  assert.equal(
    result.areaExpenses.reduce(
      (cents, area) => cents + Math.round(area.totalExpenses * 100),
      0,
    ),
    13030,
  );
});

test("yearly financial summaries use the full year's expenses and twelve monthly income plans", () => {
  const entries = [
    scopedEntry("a", "daily-id", 12),
    scopedEntry("b", "custom-id", 500, "expense", "2026-05-01"),
    scopedEntry("old", "custom-id", 1000, "expense", "2025-12-31"),
  ];
  const result = calculateFinancialSummary(
    entries,
    areas,
    [{ monthlyAmount: 5000 }],
    2026,
  );
  assert.equal(result.totalIncome, 60000);
  assert.equal(result.totalExpenses, 512);
  assert.equal(result.remainingBalance, 59488);
});

test("cashback is separate from daily spending and does not imply income was entered", () => {
  const entries = [scopedEntry("cashback", "custom-id", 10, "cashback")];
  assert.equal(finances(entries, []).totalIncome, null);
  assert.equal(finances(entries, []).cashback, 10);
  assert.equal(
    finances(entries, [{ monthlyAmount: 100 }]).remainingBalance,
    110,
  );
  assert.equal(daily(entries).remainingToday, 30);
});

test("income input accepts explicit zero while empty/invalid values remain unset", () => {
  assert.equal(moneyAmount("0", true), 0);
  assert.equal(moneyAmount("0.00", true), 0);
  assert.equal(moneyAmount("", true), null);
  assert.equal(moneyAmount("  ", true), null);
  assert.equal(moneyAmount("-1", true), null);
  assert.equal(moneyAmount("1.001", true), null);
  assert.equal(moneyAmount("0"), null); // Daily budget still requires a positive amount.
});

test("only Daily Expenses has a predefined budget area name", () => {
  assert.deepEqual(
    DEFAULT_BUDGET_AREAS.map((area) => area.name),
    ["Daily Expenses"],
  );
});
