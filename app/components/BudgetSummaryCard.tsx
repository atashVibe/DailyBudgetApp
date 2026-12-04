import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Pressable, View } from "react-native";
import Text from "./common/AppText";
import BudgetProgress from "./common/BudgetProgress";
import { dashboardStyles as ui, uiTokens as t } from "./common/dashboardStyles";
import type { AllowancePeriod } from "../../services/allowancePlan";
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
  const status = !plan
    ? "Confirm tracking start in the financial summary"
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
    <View style={ui.card} testID="budget-overview-card">
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          marginBottom: 10,
        }}
      >
        <Text style={ui.title}>Budget overview</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Budget period"
          accessibilityState={{ expanded: showPeriods }}
          onPress={() => setShowPeriods(!showPeriods)}
          style={ui.period}
        >
          <Text style={ui.detail}>{yearly ? "This year" : "This month"}</Text>
          <Ionicons name="chevron-down" size={14} color={t.muted} />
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
              style={ui.period}
            >
              <Text style={ui.detail}>
                {value ? "This year" : "This month"}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      <View
        style={{
          flexDirection: "row",
          alignItems: "baseline",
          flexWrap: "wrap",
          gap: 6,
          marginBottom: 10,
        }}
      >
        <Text
          style={{
            fontSize: 30,
            fontWeight: "600",
            fontVariant: ["tabular-nums"],
            color: plan && plan.remaining < 0 ? t.danger : t.text,
          }}
        >
          {plan ? money(plan.remaining) : "Not Set"}
        </Text>
        <Text style={{ fontSize: 15, color: t.muted }}>Allowance Left</Text>
      </View>
      <BudgetProgress
        value={plan?.progressPercent ?? 0}
        label={yearly ? "Yearly budget used" : "Monthly budget used"}
        timePercent={plan?.timePercent}
      />
      <View
        testID="spending-status"
        style={{
          alignSelf: "flex-start",
          borderRadius: 6,
          paddingHorizontal: 8,
          paddingVertical: 5,
          marginTop: 12,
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
        <Text style={{ fontSize: 13, fontWeight: "500", color: statusText }}>
          {status}
        </Text>
      </View>
    </View>
  );
}
