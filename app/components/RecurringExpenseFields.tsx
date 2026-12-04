import { View } from "react-native";
import RecurringInformation from "../../components/RecurringInformation";
import FormLabel from "./common/FormLabel";
import AppPicker from "./common/AppPicker";
import AppTextInput from "./common/AppTextInput";
import AppDateField from "./common/AppDateField";
import {
  recurrenceFrequencies,
  type RecurrenceSettings,
} from "../../services/recurringExpenses";
export default function RecurringExpenseFields({
  value,
  onChange,
  timeZone,
  disabled,
  showInfo = true,
}: {
  value: RecurrenceSettings;
  onChange: (value: RecurrenceSettings) => void;
  timeZone: string;
  disabled: boolean;
  showInfo?: boolean;
}) {
  return (
    <View style={{ gap: 8, marginBottom: 8 }}>
      {showInfo ? <RecurringInformation timeZone={timeZone} showLabel /> : null}
      <View
        testID="recurring-dropdown-row"
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: 8,
          alignItems: "stretch",
        }}
      >
        <View style={{ flex: 1, flexBasis: 140, minWidth: 140 }}>
          <AppPicker
            floatingLabel="How often"
            wrapLabel
            accessibilityLabel="Repeat frequency"
            disabled={disabled}
            selectedValue={value.frequency}
            onValueChange={(frequency) => onChange({ ...value, frequency })}
            options={recurrenceFrequencies}
          />
        </View>
        <View style={{ flex: 1, flexBasis: 140, minWidth: 140 }}>
          <AppPicker
            floatingLabel="For how long"
            wrapLabel
            accessibilityLabel="Repeat duration"
            disabled={disabled}
            selectedValue={value.endMode}
            onValueChange={(endMode) =>
              onChange({
                ...value,
                endMode: endMode as RecurrenceSettings["endMode"],
              })
            }
            options={[
              { label: "Until I stop it", value: "never" },
              { label: "After a number of entries", value: "count" },
              { label: "Until an end date", value: "date" },
            ]}
          />
        </View>
      </View>
      {value.endMode === "count" ? (
        <View>
          <FormLabel>
            Total scheduled transactions, including the first
          </FormLabel>
          <AppTextInput
            accessibilityLabel="Total recurring entries"
            keyboardType="number-pad"
            inputMode="numeric"
            editable={!disabled}
            value={value.count}
            onChangeText={(count) =>
              onChange({
                ...value,
                count: count.replace(/\D/g, "").slice(0, 4),
              })
            }
          />
        </View>
      ) : null}
      {value.endMode === "date" ? (
        <View>
          <FormLabel>End date</FormLabel>
          <AppDateField
            label="Recurring end date"
            disabled={disabled}
            value={value.untilDate}
            onChange={(untilDate) => onChange({ ...value, untilDate })}
          />
        </View>
      ) : null}
    </View>
  );
}
