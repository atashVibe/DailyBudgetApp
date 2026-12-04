import { useState } from "react";
import { Platform, View } from "react-native";
import AppTextInput from "./AppTextInput";
import Text from "./AppText";
import { uiTokens } from "./dashboardStyles";
import {
  amountDisplayLayout,
  formatEnteredAmount,
} from "../../../services/amountDisplay";
export default function AmountInput({
  value,
  onChange,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const [width, setWidth] = useState(240);
  const layout = amountDisplayLayout(value, width);
  return (
    <View
      style={{ position: "relative", minWidth: 0 }}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      <Text
        accessible={false}
        style={{
          position: "absolute",
          left: 16,
          top: 0,
          lineHeight: 48,
          zIndex: 1,
          fontSize: 26,
          color: uiTokens.muted,
        }}
      >
        $
      </Text>
      <AppTextInput
        accessibilityLabel="Entry amount"
        editable={!disabled}
        placeholder="0.00"
        keyboardType="decimal-pad"
        inputMode="decimal"
        value={value}
        onChangeText={onChange}
        onBlur={() => onChange(formatEnteredAmount(value))}
        multiline
        scrollEnabled={false}
        submitBehavior="blurAndSubmit"
        style={{
          ...layout,
          ...(Platform.OS === "web" ? { outlineColor: uiTokens.primary } : {}),
          paddingLeft: 40,
          paddingRight: 14,
          paddingVertical: 0,
          includeFontPadding: false,
          width: "100%",
          minWidth: 0,
          textAlign: "center",
          textAlignVertical: "center",
          fontVariant: ["tabular-nums"],
          marginBottom: 0,
        }}
      />
    </View>
  );
}
