import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet } from "react-native";
import { uiTokens } from "../app/components/common/dashboardStyles";

type Props = {
  label: string;
  hint?: string;
  expanded: boolean;
  onPress: () => void;
  largeTarget?: boolean;
};

// Use this for every information action. Keep the approved Budget Overview
// appearance here rather than adding per-screen size, color or border overrides.
export default function InfoButton({
  label,
  hint,
  expanded,
  onPress,
  largeTarget = false,
}: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ expanded }}
      aria-expanded={expanded}
      hitSlop={14}
      onPress={onPress}
      style={[styles.button, largeTarget && { width: 44, height: 44 }]}
    >
      <Ionicons
        name="information-circle-outline"
        size={20}
        color={uiTokens.muted}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
});
