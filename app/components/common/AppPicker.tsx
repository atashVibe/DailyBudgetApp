import { Picker } from "@react-native-picker/picker";
import { Platform, Pressable, View } from "react-native";
import { useEffect, useState } from "react";
import { uiTokens } from "./dashboardStyles";
import Ionicons from "@expo/vector-icons/Ionicons";
import Text from "./AppText";
import SettingsSheet from "./SettingsSheet";
import PrimaryButton from "./PrimaryButton";
import { compactDashboard as compact } from "../../../components/compactDashboardStyles";

type PickerOption = {
  label: string;
  value: string;
  type?: string;
};

type Props = {
  selectedValue: string;
  onValueChange: (value: string) => void;
  options: PickerOption[];
  disabled?: boolean;
  tall?: boolean;
  accessibilityLabel?: string;
  floatingLabel?: string;
  wrapLabel?: boolean;
};

export default function AppPicker({
  selectedValue,
  onValueChange,
  options,
  disabled = false,
  tall = false,
  accessibilityLabel,
  floatingLabel,
  wrapLabel = false,
}: Props) {
  const [focused, setFocused] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);
  if (floatingLabel)
    return (
      <>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          accessibilityState={{ disabled, expanded: open }}
          aria-expanded={open}
          disabled={disabled}
          onPress={() => setOpen(true)}
          style={[
            compact.field,
            wrapLabel && {
              height: undefined,
              minHeight: 50,
              flexGrow: 1,
              paddingBottom: 8,
            },
            { opacity: disabled ? 0.55 : 1 },
          ]}
        >
          <Text pointerEvents="none" style={compact.floatingLabel}>
            {floatingLabel}
          </Text>
          <Text
            numberOfLines={wrapLabel ? undefined : 1}
            style={[compact.value, { flex: 1 }]}
          >
            {options.find((option) => option.value === selectedValue)?.label ||
              "Choose"}
          </Text>
          <Ionicons name="chevron-down" size={16} color={uiTokens.muted} />
        </Pressable>
        <SettingsSheet
          visible={open}
          title={floatingLabel}
          onClose={() => setOpen(false)}
        >
          {options.map((option) => (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{
                checked: selectedValue === option.value,
                disabled,
              }}
              disabled={disabled}
              onPress={() => {
                onValueChange(option.value);
                setOpen(false);
              }}
              style={{
                minHeight: 48,
                paddingHorizontal: 10,
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                borderRadius: 8,
                backgroundColor:
                  selectedValue === option.value
                    ? uiTokens.tint
                    : uiTokens.card,
              }}
            >
              <Text style={[compact.value, { flex: 1 }]}>{option.label}</Text>
              {selectedValue === option.value ? (
                <Ionicons
                  name="checkmark"
                  size={20}
                  color={uiTokens.tealText}
                />
              ) : null}
            </Pressable>
          ))}
          <PrimaryButton
            title="Cancel"
            variant="text"
            onPress={() => setOpen(false)}
          />
        </SettingsSheet>
      </>
    );
  return (
    <View
      style={{
        ...(tall ? { height: 48 } : {}),
        borderWidth: focused ? 2 : 1,
        borderColor: focused ? uiTokens.primary : uiTokens.border,
        borderRadius: 12,
        marginBottom: tall ? 0 : 16,
        overflow: "hidden",
        backgroundColor: "#ffffff",
      }}
    >
      <Picker
        accessibilityLabel={accessibilityLabel}
        enabled={!disabled}
        selectedValue={selectedValue}
        onValueChange={onValueChange}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          color: "#111827",
          backgroundColor: "#ffffff",
          width: "100%",
          minWidth: 0,
          fontSize: 16,
          fontFamily: uiTokens.font,
          height: tall ? 46 : 48,
          paddingVertical: Platform.OS === "web" ? 0 : undefined,
          paddingHorizontal: Platform.OS === "web" ? 12 : undefined,
          borderWidth: Platform.OS === "web" ? 0 : undefined,
        }}
        dropdownIconColor="#111827"
      >
        {options.map((option) => (
          <Picker.Item
            key={option.value}
            label={
              option.type && (focused || option.value !== selectedValue)
                ? `${selectedValue === option.value ? "✓ " : ""}${option.label} · ${option.type === "expense" ? "Expense" : "+ " + option.type.charAt(0).toUpperCase() + option.type.slice(1)}`
                : option.label
            }
            color={
              option.type && option.type !== "expense"
                ? uiTokens.tealText
                : uiTokens.text
            }
            style={
              option.type && selectedValue === option.value
                ? { backgroundColor: uiTokens.tint }
                : undefined
            }
            value={option.value}
          />
        ))}
      </Picker>
    </View>
  );
}
