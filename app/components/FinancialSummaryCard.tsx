import { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import Text from "./common/AppText";
import { compactDashboard as compact } from "../../components/compactDashboardStyles";
import { dashboardStyles as ui, uiTokens as t } from "./common/dashboardStyles";
import {
  calculateFinancialSummary,
  type ReportEntry,
} from "../../services/reports";
import type { IncomeSource } from "../../services/incomePlan";
import type { AllowancePlan } from "../../services/allowancePlan";
import BudgetProgress from "./common/BudgetProgress";
import InfoButton from "../../components/InfoButton";
import { useBackDismiss } from "../../hooks/useBackDismiss";

const money = (amount: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount);

export default function FinancialSummaryCard({
  entries,
  areas,
  incomeSources,
  now = new Date(),
  yearly,
  allowance,
  trackingSettings,
  onAddIncome,
}: {
  entries: ReportEntry[];
  areas: { id: string; name: string }[];
  incomeSources: IncomeSource[];
  now?: Date;
  yearly: boolean;
  allowance: AllowancePlan;
  trackingSettings?: ReactNode;
  onAddIncome?: () => void;
}) {
  const [details, setDetails] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  useBackDismiss(details, () => setDetails(false));
  useBackDismiss(showInfo, () => setShowInfo(false), { priority: 25 });
  const daily = yearly ? allowance.year : allowance.month;
  const summary = calculateFinancialSummary(
    entries,
    areas,
    incomeSources,
    now.getFullYear(),
    yearly ? undefined : now.getMonth(),
  );
  const readableDate = (date: Date) =>
    date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return (
    <View style={[ui.card, compact.card]} testID="overall-financial-summary">
      <Text style={ui.title}>Report</Text>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        <Text style={[ui.detail, { flex: 1 }]}>
          {readableDate(
            new Date(now.getFullYear(), yearly ? 0 : now.getMonth(), 1),
          )}{" "}
          –{" "}
          {readableDate(
            new Date(now.getFullYear(), yearly ? 12 : now.getMonth() + 1, 0),
          )}{" "}
          · All budget areas
        </Text>
      </View>
      <View testID="daily-budget-figures" style={{ marginTop: 4, gap: 6 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text style={ui.detail}>Daily Expenses plan</Text>
          <InfoButton
            largeTarget
            label="Spending calculation"
            expanded={showInfo}
            onPress={() => setShowInfo(!showInfo)}
          />
        </View>
        {showInfo && (
          <Text style={ui.detail}>
            Monthly allowance is earned through today and resets each month.
            Yearly allowance is also earned through today. Both start no earlier
            than your confirmed tracking date, less Daily Expenses net of
            refunds. The bar uses the full active period budget; Today marks
            elapsed tracking days. Income and cashback do not change allowance.
          </Text>
        )}
        <View style={{ flexDirection: "row", gap: 8 }}>
          {[
            ["Budget", daily?.budget],
            ["Spent", daily?.spending],
            ["Daily budget", allowance.dailyBudget],
          ].map(([label, value]) => (
            <View key={String(label)} style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <Text style={ui.detail}>{label}</Text>
              <Text
                style={{
                  fontSize: 15,
                  fontVariant: ["tabular-nums"],
                  flexShrink: 1,
                }}
              >
                {value == null ? "Not Set" : money(Number(value))}
              </Text>
            </View>
          ))}
        </View>
      </View>
      {summary.totalIncome !== null ? (
        <View style={{ marginTop: 8 }}>
          {(
            [
              ["Total income", summary.totalIncome],
              ["Remaining overall balance", summary.remainingBalance],
            ] as const
          ).map(([label, value]) => (
            <View
              key={label}
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                gap: 12,
                marginTop: 10,
              }}
            >
              <Text style={[ui.detail, { flex: 1 }]}>{label}</Text>
              <Text
                style={{
                  color:
                    label === "Remaining overall balance" && summary.warning
                      ? t.dangerText
                      : t.text,
                  fontWeight: "600",
                  fontVariant: ["tabular-nums"],
                  flexShrink: 1,
                }}
              >
                {value === null ? "Not Set" : money(value)}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <View
          testID="income-not-set"
          style={{
            backgroundColor: "#F3F4F6",
            borderRadius: 10,
            padding: 12,
            marginTop: 14,
            flexDirection: "row",
            alignItems: "flex-start",
            gap: 8,
          }}
        >
          <View
            style={{
              width: 24,
              height: 24,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: t.muted,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="logo-usd" size={16} color={t.muted} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: 14, fontWeight: "600", color: t.text }}>
              Income not set
            </Text>
            <Text style={ui.detail}>
              Add income to see your balance and warnings.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={onAddIncome}
              style={{
                minHeight: 44,
                alignSelf: "flex-start",
                justifyContent: "center",
                paddingHorizontal: 4,
              }}
            >
              <Text
                style={{ fontSize: 13, color: t.tealText, fontWeight: "600" }}
              >
                Add income
              </Text>
            </Pressable>
          </View>
        </View>
      )}
      {summary.warning && (
        <View
          accessibilityRole="alert"
          accessibilityLiveRegion="assertive"
          testID="overall-financial-warning"
          style={{
            backgroundColor: t.dangerTint,
            borderColor: t.danger,
            borderWidth: 1,
            padding: 12,
            borderRadius: t.radius,
            marginTop: 12,
          }}
        >
          <Text style={{ color: t.dangerText, fontWeight: "600" }}>
            {summary.warning === "critical"
              ? "Critical: Overall funds are exhausted. Total expenses have reached or exceeded available income."
              : "Warning: Total expenses are approaching available income (90% or more used)."}
          </Text>
          <Text style={[ui.detail, { color: t.dangerText, marginTop: 6 }]}>
            The daily allowance is a spending plan; it does not represent
            available funds.
          </Text>
        </View>
      )}
      <Text style={[ui.title, { fontSize: 16, marginTop: 16 }]}>
        Expenses by budget area
      </Text>
      {summary.areaExpenses.map((area) => (
        <View key={area.id} style={{ marginTop: 10, gap: 5 }}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <Text
              style={[
                ui.detail,
                {
                  flex: 1,
                  minWidth: 0,
                  writingDirection: "auto",
                  textAlign: "auto",
                },
              ]}
            >
              {area.name}
            </Text>
            <Text style={[ui.detail, { fontVariant: ["tabular-nums"] }]}>
              {money(area.totalExpenses)}
            </Text>
          </View>
          <View
            testID={`area-expense-bar-${area.id}`}
            style={{
              height: 6,
              backgroundColor: t.border,
              borderRadius: 3,
              overflow: "hidden",
            }}
          >
            <View
              style={{
                height: 6,
                borderRadius: 3,
                backgroundColor: t.primary,
                width: `${summary.totalExpenses > 0 ? Math.max(0, Math.min(100, (area.totalExpenses / summary.totalExpenses) * 100)) : 0}%`,
              }}
            />
          </View>
        </View>
      ))}
      <View
        testID="report-total-expenses"
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          gap: 12,
          borderTopWidth: 1,
          borderTopColor: t.border,
          marginTop: 12,
          paddingTop: 10,
        }}
      >
        <Text style={{ fontSize: 13, fontWeight: "600" }}>Total expenses</Text>
        <Text
          style={{
            fontSize: 14,
            fontWeight: "600",
            fontVariant: ["tabular-nums"],
          }}
        >
          {money(summary.totalExpenses)}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Budget details"
        accessibilityState={{ expanded: details }}
        aria-expanded={details}
        onPress={() => setDetails(!details)}
        style={{
          minHeight: 44,
          marginTop: 8,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Text style={{ fontSize: 13, color: t.muted }}>Details</Text>
        <Ionicons
          name={details ? "chevron-up" : "chevron-down"}
          size={16}
          color={t.muted}
        />
      </Pressable>
      <View
        style={{ display: details ? "flex" : "none", gap: 14, marginTop: 8 }}
      >
        {trackingSettings}
        <Text style={ui.detail}>
          Expenses are net of refunds. Archived areas and unassigned entries are
          included. Daily Expenses allowance and rollover are calculated
          separately.
        </Text>
        <Text style={ui.detail}>
          {summary.incomeBasis === "plan"
            ? `Income uses your expected monthly plan${yearly ? " × 12" : ""}; recorded income is not added again.`
            : summary.incomeBasis === "entries"
              ? "Income uses recorded income for this period."
              : "Income is optional. Add it in Family settings or record an income entry to enable the balance and warnings."}
        </Text>
        {summary.cashback !== 0 && (
          <Text style={ui.detail}>
            Cashback: {money(summary.cashback)}
            {summary.totalIncome !== null
              ? " (included in total income)."
              : "."}
          </Text>
        )}
        {details && allowance.month && (
          <View testID="month-progress-row">
            <View style={ui.progressRow}>
              <Text style={ui.progressTitle}>Month progress</Text>
              <Text style={ui.detail}>
                {allowance.month.elapsedDays} of {allowance.month.days} days (
                {allowance.month.timePercent.toFixed(0)}%)
              </Text>
            </View>
            <BudgetProgress
              value={allowance.month.timePercent}
              label="Month progress"
            />
          </View>
        )}
        {details && !yearly && allowance.year && (
          <View testID="yearly-spending-row">
            <View style={ui.progressRow}>
              <Text style={ui.progressTitle}>Yearly spending</Text>
              <Text style={[ui.detail, { flexShrink: 1, textAlign: "right" }]}>
                {money(allowance.year.spending)} /{" "}
                {money(allowance.year.budget)} (
                {allowance.year.usedPercent.toFixed(0)}%)
              </Text>
            </View>
            <BudgetProgress
              value={allowance.year.progressPercent}
              label="Yearly budget used"
            />
          </View>
        )}
        {details && !yearly && daily && daily.recoveryDays > 0 && (
          <Text style={[ui.detail, { color: t.dangerText }]}>
            Recovery plan: No extra spending for {daily.recoveryDays} day
            {daily.recoveryDays === 1 ? "" : "s"}.
          </Text>
        )}
      </View>
    </View>
  );
}
