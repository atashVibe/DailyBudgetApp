import { useState, useEffect } from "react";
import { Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import Text from "./AppText";
import SettingsSheet from "./SettingsSheet";
import PrimaryButton from "./PrimaryButton";
import { uiStyles as ui, uiTokens as t } from "./dashboardStyles";
import {
  transactionTypes,
  transactionIcon,
  transactionLabel,
  isDefaultTransaction,
} from "../../../services/transactionTypes";
import type { Category } from "../../../services/categories";
import { compactDashboard as compact } from "../../../components/compactDashboardStyles";
export default function TransactionPicker({
  value,
  onChange,
  categories,
  disabled = false,
  floatingLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  categories: Category[];
  disabled?: boolean;
  floatingLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);
  const kind = value.startsWith("type:") ? value.slice(5) : "";
  const label = isDefaultTransaction(kind)
    ? transactionLabel(kind)
    : categories.find((c) => c.id === value)?.name || "Choose a category";
  const choose = (next: string) => {
    onChange(next);
    setOpen(false);
  };
  const row = (id: string, name: string, icon: string, income: boolean) => (
    <Pressable
      key={id}
      accessibilityRole="radio"
      accessibilityLabel={name}
      accessibilityState={{ checked: value === id }}
      onPress={() => choose(id)}
      style={[
        ui.row,
        {
          minHeight: 48,
          paddingHorizontal: 8,
          borderRadius: 8,
          backgroundColor: value === id ? t.tint : t.card,
        },
      ]}
    >
      <Ionicons
        name={icon as React.ComponentProps<typeof Ionicons>["name"]}
        size={20}
        color={income ? t.tealText : t.muted}
      />
      <Text style={[ui.name, { flex: 1, color: income ? t.tealText : t.text }]}>
        {name}
      </Text>
      {id === value ? (
        <Ionicons name="checkmark" size={20} color={t.tealText} />
      ) : null}
    </Pressable>
  );
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Entry category"
        accessibilityHint={`Selected: ${label}`}
        accessibilityState={{ disabled, expanded: open }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[
          ui.row,
          {
            height: 48,
            justifyContent: "space-between",
            borderWidth: 1,
            borderColor: t.border,
            borderRadius: 12,
            paddingHorizontal: 12,
            opacity: disabled ? 0.55 : 1,
          },
          floatingLabel ? compact.field : null,
        ]}
      >
        {floatingLabel ? (
          <Text pointerEvents="none" style={compact.floatingLabel}>
            {floatingLabel}
          </Text>
        ) : null}
        <Text
          numberOfLines={1}
          style={[ui.name, floatingLabel ? compact.value : null, { flex: 1 }]}
        >
          {label}
        </Text>
        <Ionicons
          name="chevron-down"
          size={floatingLabel ? 16 : 18}
          color={t.muted}
        />
      </Pressable>
      <SettingsSheet
        visible={open}
        title="Choose category or transaction type"
        onClose={() => setOpen(false)}
      >
        <View>
          {categories.map((c) =>
            row(c.id, c.name, c.iconName || "pricetag-outline", false),
          )}
          {!categories.length ? (
            <Text style={ui.helper}>
              Ask your family administrator to add an expense category.
            </Text>
          ) : null}
          <View style={[ui.divider, { marginVertical: 12 }]} />
          <Text style={[ui.helper, { marginBottom: 4 }]}>
            Other transaction types
          </Text>
          {transactionTypes.map((item) =>
            row(
              `type:${item.value}`,
              item.label,
              transactionIcon(item.value),
              true,
            ),
          )}
        </View>
        <PrimaryButton
          title="Cancel"
          variant="text"
          onPress={() => setOpen(false)}
        />
      </SettingsSheet>
    </>
  );
}
