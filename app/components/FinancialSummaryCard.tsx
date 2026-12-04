import { useState, type ReactNode } from "react";
import { View } from "react-native";
import Text from "./common/AppText";
import PrimaryButton from "./common/PrimaryButton";
import { dashboardStyles as ui, uiTokens as t } from "./common/dashboardStyles";
import {
  calculateFinancialSummary,
  type ReportEntry,
} from "../../services/reports";
import type { IncomeSource } from "../../services/incomePlan";
import type { AllowancePlan } from "../../services/allowancePlan";
import BudgetProgress from "./common/BudgetProgress";
import InfoButton from "../../components/InfoButton";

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
}: {
  entries: ReportEntry[];
  areas: { id: string; name: string }[];
  incomeSources: IncomeSource[];
  now?: Date;
  yearly: boolean;
  allowance: AllowancePlan;
  trackingSettings?: ReactNode;
}) {
  const [details, setDetails] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const daily = yearly ? allowance.year : allowance.month;
  const summary = calculateFinancialSummary(
    entries,
    areas,
    incomeSources,
    now.getFullYear(),
    yearly ? undefined : now.getMonth(),
  );
  return (
    <View style={ui.card} testID="overall-financial-summary">
      <Text style={ui.title}>Overall financial summary</Text>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        <Text style={[ui.detail, { flex: 1 }]}>
          {yearly ? "This year" : "This month"} · All budget areas
        </Text>
      </View>
      <View testID="daily-budget-figures" style={{ marginTop: 12, gap: 6 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text style={ui.detail}>Daily Expenses plan</Text>
          <InfoButton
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
            ["Daily Budget", allowance.dailyBudget],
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
        {daily && (
          <Text style={ui.detail}>
            {daily.start} – {daily.end}
          </Text>
        )}
      </View>
      {trackingSettings}
      {(
        [
          ["Total income", summary.totalIncome],
          ["Total expenses", summary.totalExpenses],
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
      <Text style={[ui.detail, { marginTop: 12 }]}>
        {summary.incomeBasis === "plan"
          ? `Income uses your expected monthly plan${yearly ? " × 12" : ""}; recorded income is not added again.`
          : summary.incomeBasis === "entries"
            ? "Income uses recorded income for this period."
            : "Income is optional. Add it in Family settings or record an income entry to enable the balance and warnings."}
      </Text>
      {summary.cashback !== 0 && (
        <Text style={ui.detail}>
          Cashback: {money(summary.cashback)}
          {summary.totalIncome !== null ? " (included in total income)." : "."}
        </Text>
      )}
      <Text style={[ui.title, { fontSize: 16, marginTop: 16 }]}>
        Expenses by budget area
      </Text>
      {summary.areaExpenses.map((area) => (
        <View
          key={area.id}
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            gap: 12,
            marginTop: 8,
          }}
        >
          <Text style={[ui.detail, { flex: 1 }]}>{area.name}</Text>
          <Text style={ui.detail}>{money(area.totalExpenses)}</Text>
        </View>
      ))}
      <Text style={[ui.detail, { marginTop: 12 }]}>
        Expenses are net of refunds. Archived areas and unassigned entries are
        included. Daily Expenses allowance and rollover are calculated
        separately.
      </Text>
      <PrimaryButton
        title="Details"
        accessibilityLabel="Budget details"
        accessibilityState={{ expanded: details }}
        variant="text"
        onPress={() => setDetails(!details)}
      />
      {details && (
        <View style={{ gap: 14, marginTop: 8 }}>
          {allowance.month && (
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
          {!yearly && allowance.year && (
            <View testID="yearly-spending-row">
              <View style={ui.progressRow}>
                <Text style={ui.progressTitle}>Yearly spending</Text>
                <Text
                  style={[ui.detail, { flexShrink: 1, textAlign: "right" }]}
                >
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
          {!yearly && daily && daily.recoveryDays > 0 && (
            <Text style={[ui.detail, { color: t.dangerText }]}>
              Recovery plan: No extra spending for {daily.recoveryDays} day
              {daily.recoveryDays === 1 ? "" : "s"}.
            </Text>
          )}
        </View>
      )}
    </View>
  );
}
