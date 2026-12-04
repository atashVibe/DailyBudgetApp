import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Pressable, View } from "react-native";
import Text from "./common/AppText";
import BudgetProgress from "./common/BudgetProgress";
import { dashboardStyles as ui, uiTokens as t } from "./common/dashboardStyles";
import type { AllowancePeriod } from "../../services/allowancePlan";
import { useBackDismiss } from "../../hooks/useBackDismiss";
import { compactDashboard as compact } from "../../components/compactDashboardStyles";
const money = (value: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    value,
  );
export default function BudgetSummaryCard({
  plan,
  yearly,
  onPeriodChange,
}: {
  plan: AllowancePeriod | null;
  yearly: boolean;
  onPeriodChange: (yearly: boolean) => void;
}) {
  const [showPeriods, setShowPeriods] = useState(false);
  useBackDismiss(showPeriods, () => setShowPeriods(false), { priority: 40 });
  const status = !plan
    ? "Confirm tracking start in Report"
    : !plan.elapsedDays
      ? "Tracking has not started"
      : plan.status === "over"
        ? "Over budget"
        : plan.status === "ahead"
          ? "Spending ahead of pace"
          : `On track, ${money(plan.remaining)} under pace`;
  const statusText =
    plan?.status === "over"
      ? t.dangerText
      : plan?.status === "ahead"
        ? t.amberText
        : t.tealText;
  return (
    <View
      style={[ui.card, compact.card]}
      testID="budget-overview-card"
      accessibilityLabel="Budget overview"
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          marginBottom: 12,
        }}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontSize: 12, lineHeight: 16, color: t.muted }}>
            Allowance left
          </Text>
          <Text
            style={{
              fontSize: 30,
              lineHeight: 36,
              fontWeight: "600",
              fontVariant: ["tabular-nums"],
              color: plan && plan.remaining < 0 ? t.danger : t.text,
            }}
            adjustsFontSizeToFit
            minimumFontScale={0.6}
          >
            {plan ? money(plan.remaining) : "Not Set"}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Budget period"
          accessibilityState={{ expanded: showPeriods }}
          aria-expanded={showPeriods}
          onPress={() => setShowPeriods(!showPeriods)}
          style={[
            ui.period,
            { minHeight: 44, paddingHorizontal: 10, gap: 4, borderRadius: 10 },
          ]}
        >
          <Text style={compact.value}>
            {yearly ? "This year" : "This month"}
          </Text>
          <Ionicons name="chevron-down" size={16} color={t.muted} />
        </Pressable>
      </View>
      {showPeriods && (
        <View style={{ flexDirection: "row", gap: 8, marginBottom: 8 }}>
          {[false, true].map((value) => (
            <Pressable
              key={String(value)}
              accessibilityRole="button"
              accessibilityState={{ selected: yearly === value }}
              onPress={() => {
                onPeriodChange(value);
                setShowPeriods(false);
              }}
              style={[ui.period, { minHeight: 44 }]}
            >
              <Text style={compact.value}>
                {value ? "This year" : "This month"}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      <BudgetProgress
        compact
        value={plan?.progressPercent ?? 0}
        label={yearly ? "Yearly budget used" : "Monthly budget used"}
        timePercent={plan?.timePercent}
        footer={
          <View
            testID="spending-status"
            style={{
              alignSelf: "flex-start",
              borderRadius: 6,
              paddingHorizontal: 7,
              paddingVertical: 4,
              flexShrink: 1,
              borderWidth: 1,
              borderColor:
                plan?.status === "over"
                  ? t.danger
                  : plan?.status === "ahead"
                    ? t.amber
                    : "transparent",
              backgroundColor:
                plan?.status === "over"
                  ? t.dangerTint
                  : plan?.status === "ahead"
                    ? t.amberTint
                    : t.tint,
            }}
          >
            <Text
              style={{
                fontSize: 11,
                lineHeight: 15,
                fontWeight: "500",
                color: statusText,
              }}
            >
              {status}
            </Text>
          </View>
        }
      />
    </View>
  );
}
