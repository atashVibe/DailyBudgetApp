import { useState } from "react";
import { View } from "react-native";
import InfoButton from "./InfoButton";
import Text from "../app/components/common/AppText";
import SettingsSheet from "../app/components/common/SettingsSheet";
import PrimaryButton from "../app/components/common/PrimaryButton";
import { uiStyles } from "../app/components/common/dashboardStyles";

export default function RecurringInformation({
  timeZone,
  showLabel = false,
  entryHint = false,
}: {
  timeZone: string;
  showLabel?: boolean;
  entryHint?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      {showLabel ? <Text style={uiStyles.body}>Recurring</Text> : null}
      <InfoButton
        largeTarget
        label="About recurring transactions"
        expanded={open}
        onPress={() => setOpen(!open)}
      />
      <SettingsSheet
        visible={open}
        title="Recurring"
        onClose={() => setOpen(false)}
      >
        <Text style={uiStyles.body}>
          Added automatically on due dates, even when the app is closed. Uses{" "}
          {timeZone}. Future entries are not added to spending early. Due dates
          are checked hourly. Receipt-required transactions wait for an
          attachment.
        </Text>
        {entryHint ? (
          <Text style={uiStyles.body}>
            Start today or on a future date. Receipts can be attached to each
            entry after it is added.
          </Text>
        ) : null}
        <PrimaryButton
          title="Close"
          variant="text"
          onPress={() => setOpen(false)}
        />
      </SettingsSheet>
    </View>
  );
}
