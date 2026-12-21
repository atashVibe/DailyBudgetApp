import type { SpendingData } from "../services/categorySpending";
export const spendingFixtureNow = new Date(2026, 11, 20, 12);
export const spendingFixtureData: SpendingData = {
  familyId: "fixture",
  members: [
    { userId: "alex", name: "Alex" },
    { userId: "sam", name: "Sam" },
  ],
  areas: [{ id: "daily", name: "Daily Expenses" }],
  categories: [
    { id: "grocery", name: "Grocery", budgetAreaId: "daily" },
    { id: "transport", name: "Transport", budgetAreaId: "daily" },
  ],
  entries: [
    {
      id: "g",
      familyId: "fixture",
      userId: "alex",
      budgetAreaId: "daily",
      categoryId: "grocery",
      date: "2026-12-01",
      amount: 450,
      type: "expense",
    },
    {
      id: "t",
      familyId: "fixture",
      userId: "sam",
      budgetAreaId: "daily",
      categoryId: "transport",
      date: "2026-12-01",
      amount: 150,
      type: "expense",
    },
    {
      id: "r",
      familyId: "fixture",
      userId: "alex",
      budgetAreaId: "daily",
      date: "2026-12-01",
      amount: 100,
      type: "refund",
    },
    {
      id: "old",
      familyId: "fixture",
      userId: "alex",
      budgetAreaId: "daily",
      categoryId: "grocery",
      date: "2026-11-01",
      amount: 50,
      type: "expense",
    },
  ],
};
