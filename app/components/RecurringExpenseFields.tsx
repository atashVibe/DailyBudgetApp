import { View } from "react-native";
import Text from "./common/AppText";
import FormLabel from "./common/FormLabel";
import AppPicker from "./common/AppPicker";
import AppTextInput from "./common/AppTextInput";
import AppDateField from "./common/AppDateField";
import { uiStyles } from "./common/dashboardStyles";
import {
  recurrenceFrequencies,
  type RecurrenceSettings,
} from "../../services/recurringExpenses";
export default function RecurringExpenseFields({
  value,
  onChange,
  timeZone,
  disabled,
}: {
  value: RecurrenceSettings;
  onChange: (value: RecurrenceSettings) => void;
  timeZone: string;
  disabled: boolean;
}) {
  return (
    <View style={{ gap: 8, marginBottom: 16 }}>
      <FormLabel>How often</FormLabel>
      <AppPicker
        accessibilityLabel="Repeat frequency"
        disabled={disabled}
        selectedValue={value.frequency}
        onValueChange={(frequency) => onChange({ ...value, frequency })}
        options={recurrenceFrequencies}
      />
      <FormLabel>For how long</FormLabel>
      <AppPicker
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
      <Text style={uiStyles.helper}>
        Added automatically on due dates, even when the app is closed. Uses{" "}
        {timeZone}. Future entries are not added to spending early. Due dates
        are checked hourly. Receipt-required transactions wait for an
        attachment.
      </Text>
    </View>
  );
}
