// Isolated browser fixture: real summary components, synthetic props, no Firebase.
import { useState } from "react";
import { AppRegistry, View } from "react-native";
import BudgetSummaryCard from "../app/components/BudgetSummaryCard";
import FinancialSummaryCard from "../app/components/FinancialSummaryCard";
import PrimaryButton from "../app/components/common/PrimaryButton";
import {
  calculateDailyExpensesTotals,
  calculateFinancialSummary,
  type ReportEntry,
} from "../services/reports";
import type { IncomeSource } from "../services/incomePlan";

const now = new Date(2026, 3, 1, 12);
const areas = [
  { id: "daily", name: "Daily Expenses" },
  { id: "custom", name: "Custom business area" },
];
const example: ReportEntry[] = [
  {
    id: "daily",
    budgetAreaId: "daily",
    date: "2026-04-01",
    type: "expense",
    amount: 12,
  },
  {
    id: "custom",
    budgetAreaId: "custom",
    date: "2026-04-01",
    type: "expense",
    amount: 500,
  },
];
function FinanceFixture() {
  const [sources, setSources] = useState<IncomeSource[]>([
    { name: "Salary", monthlyAmount: 5000 },
  ]);
  const [entries, setEntries] = useState(example);
  const daily = calculateDailyExpensesTotals(entries, "daily", now);
  const overall = calculateFinancialSummary(entries, areas, sources, 2026, 3);
  return (
    <View
      style={{
        padding: 16,
        backgroundColor: "#F7F8FA",
        maxWidth: 800,
        width: "100%",
        alignSelf: "center",
      }}
    >
      <BudgetSummaryCard
        dailyBudget={30}
        {...daily}
        now={now}
        fundsExhausted={overall.warning === "critical"}
      />
      <FinancialSummaryCard
        entries={entries}
        areas={areas}
        incomeSources={sources}
        now={now}
      />
      <View testID="fixture-controls">
        <PrimaryButton title="No income" onPress={() => setSources([])} />
        <PrimaryButton
          title="Set income"
          onPress={() => setSources([{ name: "Salary", monthlyAmount: 5000 }])}
        />
        <PrimaryButton
          title="Set zero income"
          onPress={() => setSources([{ name: "Zero", monthlyAmount: 0 }])}
        />
        <PrimaryButton
          title="Near income limit"
          onPress={() =>
            setEntries([example[0], { ...example[1], amount: 4488 }])
          }
        />
        <PrimaryButton
          title="Exhaust income"
          onPress={() =>
            setEntries([example[0], { ...example[1], amount: 4988 }])
          }
        />
        <PrimaryButton
          title="Edit custom expense"
          onPress={() =>
            setEntries([example[0], { ...example[1], amount: 100000 }])
          }
        />
        <PrimaryButton
          title="Reassign custom expense"
          onPress={() =>
            setEntries((current) =>
              current.map((entry) =>
                entry.id === "custom"
                  ? { ...entry, budgetAreaId: "daily" }
                  : entry,
              ),
            )
          }
        />
        <PrimaryButton
          title="Delete custom expense"
          onPress={() => setEntries([example[0]])}
        />
      </View>
    </View>
  );
}
AppRegistry.registerComponent("FinanceFixture", () => FinanceFixture);
AppRegistry.runApplication("FinanceFixture", {
  rootTag: document.getElementById("root"),
});
