import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import Text from "./common/AppText";
import AppDateField from "./common/AppDateField";
import PrimaryButton from "./common/PrimaryButton";
import FormLabel from "./common/FormLabel";
import { uiTokens as t, dashboardStyles as ui } from "./common/dashboardStyles";
import { localDate, validBudgetDate } from "../../services/budgetPeriods";
import { saveBudgetTrackingStart } from "../../services/familySetup";

export default function BudgetTrackingSection({
  familyId,
  startDate,
  isAdmin,
  onSaved,
}: {
  familyId: string;
  startDate: string | null;
  isAdmin: boolean;
  onSaved: (value: string) => void;
}) {
  const [editing, setEditing] = useState(!startDate);
  const [value, setValue] = useState(startDate || localDate());
  const [base, setBase] = useState(startDate);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const lock = useRef(false);
  useEffect(() => {
    if (!editing) {
      setValue(startDate || localDate());
      setBase(startDate);
    }
  }, [startDate, editing]);
  if (!isAdmin)
    return (
      <Text style={ui.detail}>
        Tracking start: {startDate || "A family admin must confirm the date."}
      </Text>
    );
  return (
    <View testID="budget-tracking-setting" style={{ gap: 8, marginTop: 12 }}>
      {editing ? (
        <>
          <FormLabel>Budget tracking start date</FormLabel>
          <AppDateField
            label="Budget tracking start date"
            value={value}
            onChange={setValue}
            disabled={busy}
            maximumDate={new Date()}
          />
          <Text style={ui.detail}>
            Confirm when your family started tracking its allowance. Earlier
            entries stay in your history.
          </Text>
          {error ? (
            <Text accessibilityRole="alert" style={{ color: t.dangerText }}>
              {error}
            </Text>
          ) : null}
          <PrimaryButton
            title={startDate ? "Save start date" : "Confirm start date"}
            loading={busy}
            onPress={async () => {
              if (lock.current) return;
              if (!validBudgetDate(value) || value > localDate()) {
                setError("Choose a valid date, today or earlier.");
                return;
              }
              lock.current = true;
              setBusy(true);
              setError("");
              try {
                await saveBudgetTrackingStart(familyId, value, base);
                onSaved(value);
                setEditing(false);
              } catch (failure) {
                setError(
                  (failure as { code?: string })?.code ===
                    "app/tracking-start-changed"
                    ? "The start date changed. Cancel and review it before saving again."
                    : "Could not save the start date. Check your connection and access, then retry.",
                );
              } finally {
                lock.current = false;
                setBusy(false);
              }
            }}
          />
          {startDate && (
            <PrimaryButton
              title="Cancel"
              variant="text"
              disabled={busy}
              onPress={() => {
                setEditing(false);
                setError("");
              }}
            />
          )}
        </>
      ) : (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
          }}
        >
          <Text style={[ui.detail, { flex: 1 }]}>
            Tracking start: {startDate}
          </Text>
          <PrimaryButton
            title="Edit start date"
            variant="text"
            onPress={() => {
              setBase(startDate);
              setValue(startDate || localDate());
              setEditing(true);
              setError("");
            }}
          />
        </View>
      )}
    </View>
  );
}
