import { useCallback, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { auth } from "../../services/auth";
import { getFamilyContext } from "../../services/families";
import { withCloudRetry, withTimeout } from "../../services/loading";
import AppScreen from "../components/common/AppScreen";
import Text from "../components/common/AppText";
import PrimaryButton from "../components/common/PrimaryButton";
import LoadingSpinner from "../components/common/LoadingSpinner";
import { uiStyles } from "../components/common/dashboardStyles";
import RecurringExpensesSection from "../components/RecurringExpensesSection";
export default function RecurringExpensesPage() {
  const router = useRouter();
  const [familyId, setFamilyId] = useState(""),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [attempt, setAttempt] = useState(0);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      setError("");
      setFamilyId("");
      void (async () => {
        await withTimeout(auth.authStateReady());
        const uid = auth.currentUser?.uid;
        if (!uid) {
          router.replace("/login");
          return;
        }
        const family = await withCloudRetry(() => getFamilyContext(uid));
        if (active && auth.currentUser?.uid === uid) {
          if (!family) {
            router.replace("/family-setup");
            return;
          }
          setFamilyId(family.familyId);
        }
      })()
        .catch(() => {
          if (active)
            setError(
              "Could not load your family. Check your connection and retry.",
            );
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
      // A changed attempt reruns the focused screen after the user taps Retry.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [router, attempt]),
  );
  if (loading)
    return <LoadingSpinner message="Loading recurring transactions…" />;
  return (
    <AppScreen>
      <Text style={uiStyles.pageTitle}>Recurring Expenses</Text>
      <Text style={[uiStyles.helper, { marginBottom: 16 }]}>
        Expenses and income shared with your current family.
      </Text>
      {error ? (
        <>
          <Text accessibilityRole="alert">{error}</Text>
          <PrimaryButton
            title="Retry"
            onPress={() => setAttempt((v) => v + 1)}
          />
        </>
      ) : familyId ? (
        <RecurringExpensesSection familyId={familyId} />
      ) : null}
    </AppScreen>
  );
}
