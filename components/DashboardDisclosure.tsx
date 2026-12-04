import { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import Text from "../app/components/common/AppText";
import { uiTokens as t } from "../app/components/common/dashboardStyles";
import { useBackDismiss } from "../hooks/useBackDismiss";

export default function DashboardDisclosure({
  children,
}: {
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  useBackDismiss(open, () => setOpen(false));
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Note and recurring"
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        onPress={() => setOpen(!open)}
        style={{
          minHeight: 44,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <Text style={{ fontSize: 13, color: t.muted }}>Note and recurring</Text>
        <Ionicons
          name={open ? "chevron-up" : "chevron-down"}
          size={16}
          color={t.muted}
        />
      </Pressable>
      <View style={{ display: open ? "flex" : "none", paddingBottom: 8 }}>
        {children}
      </View>
    </>
  );
}
