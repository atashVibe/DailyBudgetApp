import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import Text from "./common/AppText";
import AppDateField from "./common/AppDateField";
import PrimaryButton from "./common/PrimaryButton";
import FormLabel from "./common/FormLabel";
import { uiTokens as t, dashboardStyles as ui } from "./common/dashboardStyles";
import { localDate, validBudgetDate } from "../../services/budgetPeriods";
import { saveBudgetTrackingStart } from "../../services/familySetup";
import { useBackDismiss } from "../../hooks/useBackDismiss";

export default function BudgetTrackingSection({
  familyId,
  startDate,
  isAdmin,
  onSaved,
  compact = false,
}: {
  familyId: string;
  startDate: string | null;
  isAdmin: boolean;
  onSaved: (value: string) => void;
  compact?: boolean;
}) {
  const [editing, setEditing] = useState(!startDate);
  const [value, setValue] = useState(startDate || localDate());
  const [base, setBase] = useState(startDate);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const lock = useRef(false);
  useBackDismiss(
    editing && Boolean(startDate),
    () => {
      if (busy) return false;
      setEditing(false);
      setError("");
    },
    { priority: 30 },
  );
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
            Tracking start:{" "}
            {compact && startDate
              ? new Date(`${startDate}T12:00:00`).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })
              : startDate}
          </Text>
          <PrimaryButton
            title={compact ? "Edit" : "Edit start date"}
            accessibilityLabel="Edit start date"
            style={compact ? { minHeight: 44, paddingVertical: 8 } : undefined}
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
