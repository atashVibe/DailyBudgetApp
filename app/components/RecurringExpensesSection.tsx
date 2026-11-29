import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { auth } from "../../services/auth";
import {
  listRecurringExpenses,
  changeRecurringExpense,
  recurrenceFrequencies,
  type RecurringRule,
} from "../../services/recurringExpenses";
import Text from "./common/AppText";
import PrimaryButton from "./common/PrimaryButton";
import SettingsSheet from "./common/SettingsSheet";
import { uiStyles as ui, uiTokens as t } from "./common/dashboardStyles";
const reasons: Record<string, string> = {
  "owner-unavailable":
    "The member who scheduled this expense is no longer available. A current member can resume it.",
  "receipt-required":
    "This category now requires an individual receipt. Automatic entries are paused.",
  "category-unavailable":
    "The expense category or budget area is no longer available.",
  "entry-conflict":
    "An entry conflict needs attention. Stop this schedule and review its entries.",
};
export default function RecurringExpensesSection({
  familyId,
  refreshSignal,
}: {
  familyId: string;
  refreshSignal?: number;
}) {
  const actionLock = useRef(false);
  const activeFamily = useRef(familyId);
  activeFamily.current = familyId;
  const [rules, setRules] = useState<RecurringRule[]>([]),
    [expanded, setExpanded] = useState(false),
    [loading, setLoading] = useState(true),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0),
    [busy, setBusy] = useState(false),
    [stop, setStop] = useState<RecurringRule | null>(null);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      const uid = auth.currentUser?.uid;
      setError("");
      setLoading(true);
      if (!uid) {
        setLoading(false);
        return;
      }
      void listRecurringExpenses(uid, familyId)
        .then((data) => {
          if (active && data.familyId === familyId) setRules(data.rules);
        })
        .catch((err) => {
          if (active)
            setError(
              err instanceof Error
                ? err.message
                : "Could not load recurring expenses.",
            );
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [familyId, refreshSignal, attempt]),
  );
  const act = async (
    rule: RecurringRule,
    action: "pause" | "resume" | "stop",
  ) => {
    const uid = auth.currentUser?.uid;
    if (!uid || actionLock.current) return;
    actionLock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await changeRecurringExpense(uid, rule, action);
      if (
        activeFamily.current !== rule.familyId ||
        auth.currentUser?.uid !== uid
      )
        return;
      setStop(null);
      setMessage(
        result.state === "completed"
          ? "This schedule has ended. No future entries will be added."
          : action === "stop"
            ? "Future repeats stopped. Earlier expenses stay."
            : action === "pause"
              ? "Repeats paused."
              : "Repeats resumed. Dates during the pause are skipped.",
      );
      setAttempt((v) => v + 1);
    } catch (err) {
      setStop(null);
      setError(
        err instanceof Error
          ? err.message
          : "Could not update this recurring expense.",
      );
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  };
  if (!loading && !error && !rules.length && !expanded && !message) return null;
  return (
    <View style={{ marginTop: 16, gap: 8 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Recurring expenses"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((v) => !v)}
        style={{
          minHeight: 48,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
        }}
      >
        <Text style={[ui.body, { flex: 1, fontWeight: "600" }]}>
          Recurring expenses
        </Text>
        {rules.length ? <Text style={ui.badgeText}>{rules.length}</Text> : null}
        <Ionicons
          name={expanded ? "chevron-up" : "chevron-down"}
          size={18}
          color={t.muted}
        />
      </Pressable>
      {loading ? (
        <Text style={ui.helper}>Loading recurring expenses…</Text>
      ) : null}
      {message ? (
        <Text accessibilityLiveRegion="polite" style={ui.helper}>
          {message}
        </Text>
      ) : null}
      {error ? (
        <View>
          <Text
            accessibilityRole="alert"
            style={{ color: t.danger, fontSize: 13 }}
          >
            {error}
          </Text>
          <PrimaryButton
            variant="text"
            title="Retry recurring expenses"
            onPress={() => setAttempt((v) => v + 1)}
          />
        </View>
      ) : null}
      {expanded && !loading ? (
        <View style={{ gap: 12 }}>
          {!rules.length ? (
            <Text style={ui.helper}>No active recurring expenses.</Text>
          ) : (
            rules.map((rule) => (
              <View
                key={rule.id}
                style={{
                  borderTopWidth: 1,
                  borderTopColor: t.border,
                  paddingTop: 12,
                  gap: 5,
                }}
              >
                <View style={ui.row}>
                  <Text style={[ui.name, { flex: 1, fontWeight: "600" }]}>
                    {rule.categoryName}
                  </Text>
                  <Text
                    style={{ fontVariant: ["tabular-nums"], fontWeight: "600" }}
                  >
                    ${rule.amount.toFixed(2)}
                  </Text>
                </View>
                <Text style={ui.helper}>
                  {recurrenceFrequencies.find((f) => f.value === rule.frequency)
                    ?.label || rule.frequency}{" "}
                  ·{" "}
                  {rule.state === "paused"
                    ? "Paused"
                    : `Next: ${rule.nextDueDate}`}
                </Text>
                <Text style={ui.helper}>
                  {rule.endMode === "count"
                    ? `${rule.postedCount} of ${rule.count} entries added`
                    : rule.endMode === "date"
                      ? `Ends ${rule.untilDate}`
                      : "Until stopped"}{" "}
                  · {rule.timeZone}
                </Text>
                {rule.reason && reasons[rule.reason] ? (
                  <Text style={ui.helper}>{reasons[rule.reason]}</Text>
                ) : null}
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <PrimaryButton
                      title={
                        rule.state === "paused"
                          ? "Resume repeats"
                          : "Pause repeats"
                      }
                      variant="outline"
                      disabled={busy}
                      onPress={() =>
                        void act(
                          rule,
                          rule.state === "paused" ? "resume" : "pause",
                        )
                      }
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <PrimaryButton
                      title="Stop repeats"
                      variant="text"
                      disabled={busy}
                      onPress={() => setStop(rule)}
                    />
                  </View>
                </View>
              </View>
            ))
          )}
        </View>
      ) : null}
      <SettingsSheet
        visible={Boolean(stop)}
        title="Stop recurring expense?"
        busy={busy}
        onClose={() => {
          if (!busy) setStop(null);
        }}
      >
        <Text style={ui.body}>
          Future entries for this schedule will stop. Expenses already added to
          the family budget stay.
        </Text>
        <PrimaryButton
          title="Stop future entries"
          variant="danger"
          loading={busy}
          onPress={() => {
            if (stop) void act(stop, "stop");
          }}
        />
        <PrimaryButton
          title="Cancel"
          variant="text"
          disabled={busy}
          onPress={() => setStop(null)}
        />
      </SettingsSheet>
    </View>
  );
}
