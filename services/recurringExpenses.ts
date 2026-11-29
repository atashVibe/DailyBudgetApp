import * as Crypto from "expo-crypto";
import { auth } from "./auth";
import { receiptRequest } from "./receipts";
export const recurrenceFrequencies = [
  { label: "Daily", value: "daily" },
  { label: "Weekly", value: "weekly" },
  { label: "Every two weeks", value: "fortnightly" },
  { label: "Monthly", value: "monthly" },
  { label: "Every three months", value: "quarterly" },
  { label: "Yearly", value: "yearly" },
];
export type RecurrenceSettings = {
  enabled: boolean;
  frequency: string;
  endMode: "never" | "count" | "date";
  count: string;
  untilDate: string;
};
export const emptyRecurrence = (): RecurrenceSettings => ({
  enabled: false,
  frequency: "monthly",
  endMode: "never",
  count: "12",
  untilDate: "",
});
export const deviceTimeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
};
export type RecurringRule = {
  id: string;
  type: "expense" | "income";
  restartDate?: string | null;
  revision: string;
  familyId: string;
  categoryId: string;
  budgetAreaId: string;
  categoryName: string;
  amount: number;
  note: string;
  startDate: string;
  frequency: string;
  endMode: string;
  count: number | null;
  untilDate: string | null;
  timeZone: string;
  state: "active" | "paused" | "stopped" | "completed";
  postedCount: number;
  nextDueDate: string | null;
  reason: string | null;
};
export type NewRecurringExpense = {
  familyId: string;
  type?: "expense" | "income";
  awaitReceiptForFirst?: boolean;
  amount: number;
  note: string;
  budgetAreaId: string;
  categoryId: string;
  startDate: string;
  timeZone: string;
  frequency: string;
  endMode: string;
  count: number;
  untilDate: string;
  requestId: string;
};
async function request<T>(
  uid: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await receiptRequest(
      path,
      {
        signal: controller.signal,
        ...(body
          ? {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            }
          : {}),
      },
      uid,
    );
    const data = await response.json();
    if (auth.currentUser?.uid !== uid)
      throw new Error(
        "Your signed-in account changed. Reopen recurring expenses.",
      );
    return data as T;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError")
      throw new Error(
        body
          ? "We could not confirm this schedule update. Keep the same settings and retry to check the result."
          : "Recurring expenses could not be loaded. Check your connection and retry.",
      );
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
export const newRecurringRequestId = () => Crypto.randomUUID();
export const createRecurringExpense = (
  uid: string,
  input: NewRecurringExpense,
) =>
  request<{
    ruleId: string;
    entryId: string | null;
    pendingId?: string | null;
    posted: boolean;
  }>(uid, "/recurring", input);
export const listRecurringExpenses = (uid: string, familyId: string) =>
  request<{
    familyId: string;
    rules: RecurringRule[];
    pending: PendingRecurringEntry[];
  }>(uid, `/recurring?familyId=${encodeURIComponent(familyId)}`);
export const changeRecurringExpense = (
  uid: string,
  rule: RecurringRule,
  action: "pause" | "resume" | "stop" | "restart" | "edit",
  settings: {
    amount?: number;
    frequency?: string;
    nextDueDate?: string;
    note?: string;
    requestId?: string;
  } = {},
) =>
  request<RecurringRule>(uid, "/recurring/action", {
    id: rule.id,
    familyId: rule.familyId,
    revision: rule.revision,
    action,
    ...settings,
  });

export type PendingRecurringEntry = {
  id: string;
  ruleId: string;
  familyId: string;
  categoryName: string;
  amount: number;
  date: string;
  note: string;
  type: string;
};
export const completeRecurringPending = (
  uid: string,
  familyId: string,
  id: string,
) =>
  request<{ entryId: string }>(uid, "/recurring/pending/complete", {
    familyId,
    id,
  });
export type RecurringForecast = {
  familyId: string;
  month: string;
  expenses: number;
  income: number;
  count: number;
};
export const getRecurringForecast = (
  uid: string,
  familyId: string,
  month: string,
) =>
  request<RecurringForecast>(
    uid,
    `/recurring/forecast?familyId=${encodeURIComponent(familyId)}&month=${encodeURIComponent(month)}`,
  );
