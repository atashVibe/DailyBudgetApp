import { useRouter } from "expo-router";
import { doc, getDoc } from "firebase/firestore";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { auth, db } from "../services/auth";
import { withCloudRetry, withTimeout } from "../services/loading";
import {
  deferFamilySetup,
  moneyAmount,
  saveFamilySetup,
} from "../services/familySetup";
import { BUSINESS_STARTER_CATEGORIES } from "../constants/defaultFinanceData";
import AuthCard from "./components/common/AuthCard";
import Text from "./components/common/AppText";
import AppTextInput from "./components/common/AppTextInput";
import FormLabel from "./components/common/FormLabel";
import FormToggle from "./components/common/FormToggle";
import PrimaryButton from "./components/common/PrimaryButton";
import LoadingSpinner from "./components/common/LoadingSpinner";
import AppDateField from "./components/common/AppDateField";
import { localDate, validBudgetDate } from "../services/budgetPeriods";
import {
  uiStyles as ui,
  uiTokens as t,
} from "./components/common/dashboardStyles";

type Source = { name: string; amount: string };
const questions = [
  "Plan your income",
  "Set your daily budget",
  "Add a business?",
  "Review your setup",
];
export default function AdminSetupScreen() {
  const router = useRouter();
  const [familyId, setFamilyId] = useState("");
  const [familyName, setFamilyName] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [step, setStep] = useState(0);
  const [includeIncome, setIncludeIncome] = useState(false);
  const [sources, setSources] = useState<Source[]>([{ name: "", amount: "" }]);
  const [dailyBudget, setDailyBudget] = useState("30");
  const [trackingStartDate, setTrackingStartDate] = useState(localDate);
  const [trackingStartBeforeEdit, setTrackingStartBeforeEdit] = useState<
    string | null
  >(null);
  const [useBusiness, setUseBusiness] = useState(false);
  const [businessName, setBusinessName] = useState("");
  const [existingBusiness, setExistingBusiness] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);

  useEffect(() => {
    let active = true;
    setLoadError("");
    setLoaded(false);
    void (async () => {
      try {
        await withTimeout(auth.authStateReady());
        const user = auth.currentUser;
        if (!active) return;
        if (!user) {
          router.replace("/login");
          return;
        }
        const profile = await withCloudRetry(() =>
          getDoc(doc(db, "users", user.uid)),
        );
        const id = profile.data()?.activeFamilyId as string | undefined;
        if (!active) return;
        if (!id) {
          router.replace("/family-setup");
          return;
        }
        const [family, member] = await withCloudRetry(() =>
          Promise.all([
            getDoc(doc(db, "families", id)),
            getDoc(doc(db, "familyMembers", `${id}_${user.uid}`)),
          ]),
        );
        if (!active) return;
        if (
          !family.exists() ||
          family.data().status !== "active" ||
          member.data()?.role !== "admin" ||
          member.data()?.status !== "active"
        ) {
          router.replace("/(drawer)/dashboard");
          return;
        }
        const data = family.data(),
          setup = data.setup || {};
        let areaName = "";
        if (setup.businessAreaId) {
          const area = await withCloudRetry(() =>
            getDoc(doc(db, "budgetAreas", setup.businessAreaId)),
          );
          if (area.exists() && area.data().familyId === id)
            areaName = String(area.data().name || "");
        }
        if (!active || auth.currentUser?.uid !== user.uid) return;
        const income = Array.isArray(setup.incomeSources)
          ? setup.incomeSources
          : [];
        setSources(
          income.length
            ? income.map((source: { name: string; monthlyAmount: number }) => ({
                name: source.name,
                amount: String(source.monthlyAmount),
              }))
            : [{ name: "", amount: "" }],
        );
        setIncludeIncome(income.length > 0);
        setDailyBudget(String(data.dailyBudget ?? 30));
        setTrackingStartDate(
          validBudgetDate(data.budgetTrackingStartDate)
            ? data.budgetTrackingStartDate
            : localDate(),
        );
        setTrackingStartBeforeEdit(
          validBudgetDate(data.budgetTrackingStartDate)
            ? data.budgetTrackingStartDate
            : null,
        );
        setUseBusiness(Boolean(setup.useBusiness));
        setBusinessName(areaName);
        setExistingBusiness(Boolean(areaName));
        setCompleted(setup.version === 1);
        setFamilyName(String(data.name || "Your family"));
        setFamilyId(id);
        setLoaded(true);
      } catch {
        if (active)
          setLoadError(
            "We couldn't load your family setup. Check your connection and retry.",
          );
      }
    })();
    return () => {
      active = false;
    };
  }, [attempt, router]);

  const incomeValid =
    !includeIncome ||
    (sources.length > 0 &&
      sources.every(
        (source) =>
          source.name.trim() && moneyAmount(source.amount, true) !== null,
      ));
  const dailyAmount = moneyAmount(dailyBudget);
  const businessValid = !useBusiness || Boolean(businessName.trim());
  const changeStep = (next: number) => {
    setError("");
    setStep(next);
  };
  const next = () => {
    if (step === 0 && !incomeValid)
      setError(
        "Give each income source a name and a monthly amount of zero or more, with up to two decimal places.",
      );
    else if (step === 1 && dailyAmount === null)
      setError(
        "Enter a daily budget greater than zero, with up to two decimal places.",
      );
    else if (
      step === 1 &&
      (!validBudgetDate(trackingStartDate) || trackingStartDate > localDate())
    )
      setError("Choose a valid budget tracking start date, today or earlier.");
    else if (step === 2 && !businessValid)
      setError("Enter the name of your business.");
    else changeStep(step + 1);
  };
  const finish = async (later = false) => {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      if (later) {
        if (!completed) await deferFamilySetup(familyId);
      } else {
        if (
          !incomeValid ||
          dailyAmount === null ||
          !businessValid ||
          !validBudgetDate(trackingStartDate) ||
          trackingStartDate > localDate()
        ) {
          setError(
            "Check your income, daily budget and business answers before saving.",
          );
          return;
        }
        await saveFamilySetup(familyId, {
          dailyBudget: dailyAmount,
          trackingStartDate,
          expectedTrackingStartDate: trackingStartBeforeEdit,
          incomeSources: includeIncome
            ? sources.map((source) => ({
                name: source.name.trim(),
                monthlyAmount: moneyAmount(source.amount, true)!,
              }))
            : [],
          businessName: useBusiness ? businessName.trim() : null,
        });
      }
      router.replace("/(drawer)/dashboard");
    } catch {
      setError(
        "We couldn't save your setup. Your answers are still here. Check your connection and try again.",
      );
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  if (loadError)
    return (
      <AuthCard title="Family setup">
        <Text accessibilityRole="alert" style={ui.body}>
          {loadError}
        </Text>
        <PrimaryButton
          title="Retry setup"
          onPress={() => setAttempt((value) => value + 1)}
        />
        <PrimaryButton
          title="Back to app"
          variant="text"
          onPress={() => router.replace("/")}
        />
      </AuthCard>
    );
  if (!loaded) return <LoadingSpinner message="Loading family setup…" />;
  const monthlyTotal =
    sources.reduce(
      (total, source) =>
        total + Math.round((moneyAmount(source.amount) || 0) * 100),
      0,
    ) / 100;
  return (
    <AuthCard key={step} title="Set up your family">
      <Text style={ui.helper}>
        {familyName} · Step {step + 1} of 4
      </Text>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel="Family setup progress"
        accessibilityValue={{ min: 1, max: 4, now: step + 1 }}
        style={{ height: 4, backgroundColor: t.border, borderRadius: 4 }}
      >
        <View
          style={{
            height: 4,
            width: `${(step + 1) * 25}%`,
            backgroundColor: t.primary,
            borderRadius: 4,
          }}
        />
      </View>
      <Text accessibilityRole="header" style={ui.heading}>
        {questions[step]}
      </Text>
      {step === 0 && (
        <>
          <Text style={ui.body}>
            Would you like to enter your family’s expected monthly income?
          </Text>
          <FormToggle
            label="Add expected monthly income"
            value={includeIncome}
            onChange={setIncludeIncome}
          />
          <Text style={ui.helper}>
            Optional. This monthly plan enables the overall balance and spending
            warnings. It does not add transactions or change your Daily Expenses
            allowance. Turn it off to remove the plan.
          </Text>
          {includeIncome && (
            <>
              {sources.map((source, index) => (
                <View key={index} style={{ gap: 8 }}>
                  <FormLabel>Income source {index + 1}</FormLabel>
                  <AppTextInput
                    accessibilityLabel={`Income source ${index + 1} name`}
                    placeholder="e.g. Salary or freelance work"
                    maxLength={80}
                    value={source.name}
                    onChangeText={(name) =>
                      setSources((current) =>
                        current.map((item, i) =>
                          i === index ? { ...item, name } : item,
                        ),
                      )
                    }
                  />
                  <FormLabel>Expected monthly amount ($)</FormLabel>
                  <AppTextInput
                    accessibilityLabel={`Income source ${index + 1} monthly amount`}
                    placeholder="0.00"
                    inputMode="decimal"
                    keyboardType="decimal-pad"
                    value={source.amount}
                    onChangeText={(amount) =>
                      setSources((current) =>
                        current.map((item, i) =>
                          i === index ? { ...item, amount } : item,
                        ),
                      )
                    }
                  />
                  {sources.length > 1 && (
                    <PrimaryButton
                      title={`Remove source ${index + 1}`}
                      variant="text"
                      onPress={() =>
                        setSources((current) =>
                          current.filter((_, i) => i !== index),
                        )
                      }
                    />
                  )}
                </View>
              ))}
              <PrimaryButton
                title="Add income source"
                variant="outline"
                disabled={sources.length >= 20}
                onPress={() =>
                  setSources((current) => [
                    ...current,
                    { name: "", amount: "" },
                  ])
                }
              />
            </>
          )}
        </>
      )}
      {step === 1 && (
        <>
          <Text style={ui.body}>
            How much would you like to budget for Daily Expenses each day?
          </Text>
          <FormLabel>Daily family budget ($)</FormLabel>
          <AppTextInput
            accessibilityLabel="Daily family budget"
            placeholder="0.00"
            value={dailyBudget}
            onChangeText={setDailyBudget}
            inputMode="decimal"
            keyboardType="decimal-pad"
          />
          <Text style={ui.helper}>
            Allowance grows by this amount each day, starting on the date below.
          </Text>
          <FormLabel>Budget tracking start date</FormLabel>
          <AppDateField
            label="Budget tracking start date"
            value={trackingStartDate}
            onChange={setTrackingStartDate}
            disabled={busy}
            maximumDate={new Date()}
          />
          <Text style={ui.helper}>
            Choose the actual date your family started tracking its allowance.
            Confirm it when you finish setup.
          </Text>
        </>
      )}
      {step === 2 && (
        <>
          <Text style={ui.body}>
            Will you use Family Budget for daily expenses only, or for a
            business too?
          </Text>
          <FormToggle
            label="Use for a business too"
            value={useBusiness}
            onChange={setUseBusiness}
          />
          {useBusiness && (
            <>
              <FormLabel>Business name</FormLabel>
              <AppTextInput
                accessibilityLabel="Business name"
                placeholder="e.g. Mia's Studio"
                maxLength={80}
                value={businessName}
                onChangeText={setBusinessName}
              />
              <Text style={ui.helper}>
                We’ll add a budget area with starter categories:{" "}
                {BUSINESS_STARTER_CATEGORIES.map(
                  (category) => category.name,
                ).join(", ")}
                . Admins can add, rename, archive and choose icons for
                categories in Family settings.
              </Text>
              <Text style={ui.helper}>
                Only Daily Expenses uses the daily allowance. All areas appear
                in your overall financial summary and are visible to current
                family members.
              </Text>
            </>
          )}
          {existingBusiness && (
            <Text style={ui.helper}>
              Your existing business area will be reused. Turning this off keeps
              its entries and categories; archive the area in Family settings
              when you no longer need it.
            </Text>
          )}
        </>
      )}
      {step === 3 && (
        <View style={{ gap: 12 }} testID="family-setup-review">
          <Text style={ui.body}>
            Expected monthly income:{" "}
            {includeIncome
              ? `$${monthlyTotal.toFixed(2)} from ${sources.length} source${sources.length === 1 ? "" : "s"}`
              : "Not added"}
          </Text>
          {includeIncome &&
            sources.map((source, index) => (
              <Text key={index} style={ui.helper}>
                {source.name}: ${Number(source.amount).toFixed(2)} / month
              </Text>
            ))}
          <Text style={ui.body}>
            Daily family budget: ${dailyAmount?.toFixed(2)}
          </Text>
          <Text style={ui.body}>
            Budget tracking start: {trackingStartDate}
          </Text>
          <Text style={ui.body}>
            Business: {useBusiness ? businessName : "Daily expenses only"}
          </Text>
          <Text style={ui.helper}>
            You can change these answers in Family settings → Family setup and
            income plan. Find instructions anytime in Help.
          </Text>
        </View>
      )}
      {error ? (
        <Text
          accessibilityRole="alert"
          style={{ ...ui.body, color: t.dangerText }}
        >
          {error}
        </Text>
      ) : null}
      <PrimaryButton
        title={step === 3 ? "Save setup" : "Continue"}
        loading={busy}
        onPress={step === 3 ? () => void finish() : next}
      />
      {step > 0 && (
        <PrimaryButton
          title="Back"
          variant="outline"
          disabled={busy}
          onPress={() => changeStep(step - 1)}
        />
      )}
      <PrimaryButton
        title={completed ? "Cancel" : "Set up later"}
        variant="text"
        disabled={busy}
        onPress={() => void finish(true)}
      />
    </AuthCard>
  );
}
