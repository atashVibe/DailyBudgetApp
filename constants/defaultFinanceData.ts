export const DEFAULT_BUDGET_AREAS = [
  {
    name: "Daily Expenses",
    isDefault: true,
    categories: [
      { name: "Clothes", isDefault: false, type: "expense" },
      { name: "Eating Out", isDefault: false, type: "expense" },
      { name: "Fun", isDefault: false, type: "expense" },
      { name: "Gas", isDefault: false, type: "expense" },
      { name: "Grocery", isDefault: true, type: "expense" },
      { name: "Health", isDefault: false, type: "expense" },
      { name: "Subscriptions", isDefault: false, type: "expense" },
      { name: "Other", isDefault: false, type: "expense" },
    ],
  },
];

// Optional custom areas keep user-provided names.
export const BUSINESS_STARTER_CATEGORIES = [
  { name: "Advertising", isDefault: false, type: "expense" },
  { name: "Assets", isDefault: false, type: "expense" },
  { name: "Commissions", isDefault: false, type: "expense" },
  { name: "Subscriptions", isDefault: false, type: "expense" },
  { name: "Supplies", isDefault: false, type: "expense" },
  { name: "Travel", isDefault: false, type: "expense" },
  { name: "Other Expense", isDefault: true, type: "expense" },
];
