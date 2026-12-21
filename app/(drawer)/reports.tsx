import AppScreen from "../components/common/AppScreen";
import CategorySpendingReport from "../../components/CategorySpendingReport";
import { useCategorySpendingData } from "../../hooks/useCategorySpendingData";

export default function ReportsScreen() {
  const report = useCategorySpendingData();
  return (
    <AppScreen style={{ padding: 12 }} resetScrollOnFocus>
      <CategorySpendingReport
        key={report.data?.familyId || report.status}
        data={report.data}
        loading={report.status === "loading"}
        error={report.error}
        onRetry={report.retry}
      />
    </AppScreen>
  );
}
