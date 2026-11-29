import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { View } from "react-native";
import { auth } from "../../services/auth";
import {
  changeRecurringExpense,
  completeRecurringPending,
  getRecurringForecast,
  listRecurringExpenses,
  newRecurringRequestId,
  recurrenceFrequencies,
  type PendingRecurringEntry,
  type RecurringForecast,
  type RecurringRule,
} from "../../services/recurringExpenses";
import Text from "./common/AppText";
import PrimaryButton from "./common/PrimaryButton";
import SettingsSheet from "./common/SettingsSheet";
import AppTextInput from "./common/AppTextInput";
import AppPicker from "./common/AppPicker";
import AppDateField from "./common/AppDateField";
import FormLabel from "./common/FormLabel";
import ReceiptPanel from "../../components/ReceiptPanel";
import { uiStyles as ui, uiTokens as t } from "./common/dashboardStyles";
const money = (value: number) => `$${value.toFixed(2)}`;
const monthOptions = Array.from({ length: 13 }, (_, i) => {
  const date = new Date(new Date().getFullYear(), new Date().getMonth() + i, 1);
  return {
    value: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`,
    label: date.toLocaleDateString(undefined, {
      month: "long",
      year: "numeric",
    }),
  };
});
type Action = { rule: RecurringRule; mode: "stop" | "restart" | "edit" };
export default function RecurringExpensesSection({
  familyId,
  refreshSignal,
}: {
  familyId: string;
  refreshSignal?: number;
}) {
  const [hasPendingReceipt, setHasPendingReceipt] = useState(false);
  const [rules, setRules] = useState<RecurringRule[]>([]),
    [pending, setPending] = useState<PendingRecurringEntry[]>([]),
    [forecast, setForecast] = useState<RecurringForecast | null>(null),
    [month, setMonth] = useState(monthOptions[0].value),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [attempt, setAttempt] = useState(0),
    [action, setAction] = useState<Action | null>(null),
    [attachment, setAttachment] = useState<PendingRecurringEntry | null>(null),
    [amount, setAmount] = useState(""),
    [period, setPeriod] = useState("monthly"),
    [nextDate, setNextDate] = useState(""),
    [description, setDescription] = useState(""),
    [busy, setBusy] = useState(false),
    [actionError, setActionError] = useState("");
  const lock = useRef(false),
    activeFamily = useRef(familyId),
    request = useRef<{ fingerprint: string; id: string } | null>(null);
  activeFamily.current = familyId;
  useFocusEffect(
    useCallback(() => {
      let active = true;
      const uid = auth.currentUser?.uid;
      setLoading(true);
      setError("");
      setRules([]);
      setPending([]);
      setForecast(null);
      if (!uid) {
        setLoading(false);
        return;
      }
      void Promise.all([
        listRecurringExpenses(uid, familyId),
        getRecurringForecast(uid, familyId, month),
      ])
        .then(([data, projection]) => {
          if (
            !active ||
            auth.currentUser?.uid !== uid ||
            data.familyId !== familyId
          )
            return;
          setRules(data.rules);
          setPending(data.pending);
          setForecast(projection);
        })
        .catch((err) => {
          if (active)
            setError(
              err instanceof Error
                ? err.message
                : "Could not load recurring transactions.",
            );
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
      // Reload after a completed action or an explicit Retry while still focused.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [familyId, refreshSignal, month, attempt]),
  );
  const open = (rule: RecurringRule, mode: Action["mode"]) => {
    setAction({ rule, mode });
    setAmount(String(rule.amount));
    setPeriod(rule.frequency);
    setNextDate(rule.nextDueDate || rule.restartDate || "");
    setDescription(rule.note);
    setActionError("");
    request.current = null;
  };
  const save = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid || !action || lock.current) return;
    const { rule, mode } = action;
    const settings =
      mode === "stop"
        ? {}
        : {
            amount: Number(amount),
            ...(mode === "edit"
              ? { frequency: period, nextDueDate: nextDate, note: description }
              : {}),
          };
    const fingerprint = JSON.stringify([rule.id, mode, settings]);
    if (request.current?.fingerprint !== fingerprint)
      request.current = { fingerprint, id: newRecurringRequestId() };
    lock.current = true;
    setBusy(true);
    setActionError("");
    try {
      await changeRecurringExpense(uid, rule, mode, {
        ...settings,
        requestId: request.current.id,
      });
      if (activeFamily.current !== familyId || auth.currentUser?.uid !== uid)
        return;
      setAction(null);
      setNotice(
        mode === "stop"
          ? "Recurring transaction ended. Existing history is unchanged."
          : mode === "restart"
            ? "Recurring transaction restarted. Inactive periods were skipped."
            : "Future recurring transactions updated. Past transactions are unchanged.",
      );
      setAttempt((v) => v + 1);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Could not save. Retry or refresh the list.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const complete = async (item: PendingRecurringEntry) => {
    const uid = auth.currentUser?.uid;
    if (!uid || lock.current) return;
    lock.current = true;
    setBusy(true);
    setActionError("");
    try {
      await completeRecurringPending(uid, familyId, item.id);
      if (activeFamily.current !== familyId || auth.currentUser?.uid !== uid)
        return;
      setAttachment(null);
      setNotice(
        "Receipt saved and transaction added. Budget totals have been refreshed.",
      );
      setAttempt((v) => v + 1);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Could not complete the pending transaction. Retry.",
      );
      throw err;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: 16 }}>
      {notice ? (
        <Text accessibilityLiveRegion="polite" style={ui.helper}>
          {notice}
        </Text>
      ) : null}
      <View style={ui.card}>
        <Text style={ui.heading}>Upcoming recurring forecast</Text>
        <AppPicker
          accessibilityLabel="Forecast month"
          selectedValue={month}
          onValueChange={setMonth}
          options={monthOptions}
        />
        <Text style={ui.helper}>
          Planned transactions only. This does not change your allowance or
          spending before transactions are added.
        </Text>
        {forecast ? (
          <>
            <View style={ui.row}>
              <Text style={[ui.body, { flex: 1 }]}>Expenses</Text>
              <Text style={ui.name}>{money(forecast.expenses)}</Text>
            </View>
            <View style={ui.row}>
              <Text style={[ui.body, { flex: 1 }]}>Income</Text>
              <Text style={[ui.name, { color: t.tealText }]}>
                {money(forecast.income)}
              </Text>
            </View>
          </>
        ) : null}
      </View>
      {error ? (
        <>
          <Text accessibilityRole="alert" style={{ color: t.dangerText }}>
            {error}
          </Text>
          <PrimaryButton
            title="Retry recurring transactions"
            onPress={() => setAttempt((v) => v + 1)}
          />
        </>
      ) : null}
      {loading ? (
        <Text style={ui.helper}>Loading recurring transactions…</Text>
      ) : null}
      {pending.length ? (
        <View style={ui.card}>
          <Text style={ui.heading}>Pending receipts</Text>
          <Text style={ui.helper}>
            These due transactions are not in your entries yet. Any current
            family member can attach the receipt.
          </Text>
          {pending.map((item) => (
            <View
              key={item.id}
              style={{
                gap: 8,
                borderTopWidth: 1,
                borderTopColor: t.border,
                paddingTop: 12,
              }}
            >
              <View style={ui.row}>
                <Text style={[ui.name, { flex: 1 }]}>
                  {item.note || item.categoryName}
                </Text>
                <Text style={ui.name}>{money(item.amount)}</Text>
              </View>
              <Text style={ui.helper}>
                {item.categoryName} · {item.date}
              </Text>
              <PrimaryButton
                title="Attach receipt to pending entry"
                variant="outline"
                onPress={() => {
                  setHasPendingReceipt(false);
                  setAttachment(item);
                  setActionError("");
                }}
              />
            </View>
          ))}
        </View>
      ) : null}
      {!loading && !rules.length && !error ? (
        <Text style={ui.helper}>
          No recurring transactions yet. Enable Recurring transaction when
          adding an expense or income.
        </Text>
      ) : null}
      {rules.map((rule) => (
        <View key={rule.id} style={ui.card}>
          <View style={ui.row}>
            <Text style={[ui.heading, { flex: 1 }]}>
              {rule.note || rule.categoryName}
            </Text>
            <Text
              style={[
                ui.name,
                {
                  fontWeight: "600",
                  color: rule.type === "income" ? t.tealText : t.text,
                },
              ]}
            >
              {rule.type === "income" ? "+" : ""}
              {money(rule.amount)}
            </Text>
          </View>
          <Text style={ui.helper}>
            {rule.categoryName} ·{" "}
            {recurrenceFrequencies.find((f) => f.value === rule.frequency)
              ?.label || rule.frequency}
          </Text>
          <Text
            style={[
              ui.body,
              { color: rule.state === "active" ? t.tealText : t.muted },
            ]}
          >
            {rule.state === "active" ? "Active" : "Ended"}
            {rule.nextDueDate && rule.state === "active"
              ? ` · Next: ${rule.nextDueDate}`
              : ""}
          </Text>
          {rule.reason && rule.reason !== "paused" ? (
            <Text style={ui.helper}>
              This schedule needs review before restarting. Check the category,
              budget area and responsible member.
            </Text>
          ) : null}
          {rule.state === "active" ? (
            <>
              <PrimaryButton
                title="Edit future transactions"
                variant="outline"
                onPress={() => open(rule, "edit")}
              />
              <PrimaryButton
                title={
                  rule.type === "income"
                    ? "End Recurring Income"
                    : "End Recurring Expense"
                }
                variant="text"
                onPress={() => open(rule, "stop")}
              />
            </>
          ) : (
            <PrimaryButton
              title="Restart"
              variant="outline"
              onPress={() => open(rule, "restart")}
            />
          )}
        </View>
      ))}
      <SettingsSheet
        visible={Boolean(action)}
        title={
          action?.mode === "stop"
            ? "End recurring transaction?"
            : action?.mode === "restart"
              ? "Restart recurring transaction?"
              : "Edit future transactions"
        }
        busy={busy}
        onClose={() => {
          if (!busy) setAction(null);
        }}
      >
        {action?.mode === "stop" ? (
          <Text style={ui.body}>
            This recurring{" "}
            {action.rule.type === "income" ? "income" : "expense"} will be
            stopped. It will no longer be automatically added to your future
            monthly {action.rule.type === "income" ? "income" : "expenses"}.
            Your existing transaction history will remain unchanged.
          </Text>
        ) : (
          <>
            <FormLabel>Amount for future transactions</FormLabel>
            <AppTextInput
              accessibilityLabel="Future recurring amount"
              editable={!busy}
              value={amount}
              keyboardType="decimal-pad"
              inputMode="decimal"
              onChangeText={setAmount}
            />
            {action?.mode === "edit" ? (
              <>
                <FormLabel>Recurrence period</FormLabel>
                <AppPicker
                  accessibilityLabel="Future recurrence period"
                  selectedValue={period}
                  onValueChange={setPeriod}
                  options={recurrenceFrequencies}
                  disabled={busy}
                />
                <FormLabel>Next scheduled date</FormLabel>
                <AppDateField
                  label="Next recurring date"
                  value={nextDate}
                  onChange={setNextDate}
                  disabled={busy}
                />
                <FormLabel>Description</FormLabel>
                <AppTextInput
                  accessibilityLabel="Recurring description"
                  value={description}
                  onChangeText={setDescription}
                  editable={!busy}
                />
                <Text style={ui.helper}>
                  Only future transactions change. A frequency change starts
                  from the next date you choose.
                </Text>
              </>
            ) : (
              <Text style={ui.body}>
                This recurring{" "}
                {action?.rule.type === "income" ? "income" : "expense"} will
                become active again. Future{" "}
                {action?.rule.type === "income" ? "income" : "expenses"} will be
                automatically added{" "}
                {Number.isFinite(Number(amount))
                  ? money(Number(amount))
                  : "at the chosen amount"}{" "}
                according to its recurrence schedule until you end it. Inactive
                periods are skipped. Next:{" "}
                {action?.rule.restartDate || "review the schedule"}.
              </Text>
            )}
          </>
        )}
        {actionError ? (
          <Text accessibilityRole="alert" style={{ color: t.dangerText }}>
            {actionError}
          </Text>
        ) : null}
        <PrimaryButton
          title={
            action?.mode === "stop"
              ? "Confirm end"
              : action?.mode === "restart"
                ? "Confirm restart"
                : "Save future changes"
          }
          loading={busy}
          onPress={() => void save()}
        />
        <PrimaryButton
          title="Cancel"
          variant="text"
          disabled={busy}
          onPress={() => setAction(null)}
        />
        {actionError ? (
          <PrimaryButton
            title="Refresh and review"
            variant="text"
            disabled={busy}
            onPress={() => {
              setAction(null);
              setAttempt((v) => v + 1);
            }}
          />
        ) : null}
      </SettingsSheet>
      <SettingsSheet
        visible={Boolean(attachment)}
        title="Complete pending receipt"
        busy={busy}
        onClose={() => {
          if (!busy) setAttachment(null);
        }}
      >
        {attachment ? (
          <>
            <Text style={ui.body}>
              {attachment.note || attachment.categoryName} ·{" "}
              {money(attachment.amount)} · {attachment.date}
            </Text>
            <ReceiptPanel
              transactionId={attachment.id}
              onReceiptAvailabilityChange={setHasPendingReceipt}
              onReceiptSaved={() => complete(attachment)}
            />
            <PrimaryButton
              title="Add entry with saved receipt"
              disabled={busy || !hasPendingReceipt}
              onPress={() => void complete(attachment).catch(() => {})}
            />
          </>
        ) : null}
        {actionError ? (
          <Text accessibilityRole="alert" style={{ color: t.dangerText }}>
            {actionError}
          </Text>
        ) : null}
        <PrimaryButton
          title="Close"
          variant="text"
          disabled={busy}
          onPress={() => setAttachment(null)}
        />
      </SettingsSheet>
    </View>
  );
}
