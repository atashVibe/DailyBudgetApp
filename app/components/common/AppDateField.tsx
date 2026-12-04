import React, { useState } from "react";
import { Platform, Pressable, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import Text from "./AppText";
import { uiTokens } from "./dashboardStyles";
const local = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export default function AppDateField({
  value,
  onChange,
  label,
  disabled = false,
  maximumDate,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  disabled?: boolean;
  maximumDate?: Date;
}) {
  const [open, setOpen] = useState(false);
  if (Platform.OS === "web")
    return React.createElement("input", {
      type: "date",
      "aria-label": label,
      value,
      disabled,
      max: maximumDate ? local(maximumDate) : undefined,
      onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
        onChange(event.target.value),
      style: {
        height: 48,
        width: "100%",
        minWidth: 0,
        maxWidth: "100%",
        boxSizing: "border-box",
        border: `1px solid ${uiTokens.border}`,
        borderRadius: 12,
        padding: "0 12px",
        fontSize: 16,
        fontFamily: uiTokens.font,
        color: uiTokens.text,
        backgroundColor: uiTokens.card,
        outlineColor: uiTokens.pressed,
        appearance: "none",
      },
    });
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={{
          height: 48,
          borderWidth: 1,
          borderColor: uiTokens.border,
          borderRadius: 12,
          paddingHorizontal: 12,
          justifyContent: "center",
        }}
      >
        <Text>{value || "Choose date"}</Text>
      </Pressable>
      {open ? (
        <DateTimePicker
          value={value ? new Date(`${value}T12:00:00`) : new Date()}
          mode="date"
          maximumDate={maximumDate}
          display="default"
          onChange={(_event, selected) => {
            setOpen(false);
            if (selected) onChange(local(selected));
          }}
        />
      ) : null}
    </View>
  );
}
