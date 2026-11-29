export type TransactionType = "expense" | "income" | "refund" | "cashback";
export const transactionTypes = [
  { value: "income", label: "Income", icon: "wallet-outline" },
  { value: "refund", label: "Refund", icon: "return-down-back-outline" },
  { value: "cashback", label: "Cashback", icon: "cash-outline" },
] as const;
export const transactionLabel = (type: string) =>
  transactionTypes.find((item) => item.value === type)?.label || "Expense";
export const transactionIcon = (type: string) =>
  transactionTypes.find((item) => item.value === type)?.icon ||
  "pricetag-outline";
export const isDefaultTransaction = (
  value: string,
): value is Exclude<TransactionType, "expense"> =>
  transactionTypes.some((item) => item.value === value);
