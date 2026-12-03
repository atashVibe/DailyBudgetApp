import { useState } from "react";
import { View } from "react-native";
import Text from "./common/AppText";
import PrimaryButton from "./common/PrimaryButton";
import { dashboardStyles as ui, uiTokens as t } from "./common/dashboardStyles";
import {
  calculateFinancialSummary,
  type ReportEntry,
} from "../../services/reports";
import type { IncomeSource } from "../../services/incomePlan";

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
}: {
  entries: ReportEntry[];
  areas: { id: string; name: string }[];
  incomeSources: IncomeSource[];
  now?: Date;
}) {
  const [yearly, setYearly] = useState(false);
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
        <PrimaryButton
          title={yearly ? "Show monthly finances" : "Show yearly finances"}
          variant="text"
          onPress={() => setYearly(!yearly)}
        />
      </View>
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
    </View>
  );
}
