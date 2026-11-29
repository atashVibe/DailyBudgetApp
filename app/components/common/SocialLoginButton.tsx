import { FontAwesome } from "@expo/vector-icons";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import Text from "./AppText";
import { uiTokens } from "./dashboardStyles";

export default function SocialLoginButton({
  provider,
  title,
  disabled,
  onPress,
}: {
  provider: "google" | "apple";
  title: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled }}
      activeOpacity={0.75}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, disabled && styles.disabled]}
    >
      <View style={styles.row}>
        <FontAwesome
          name={provider}
          size={22}
          color={provider === "google" ? "#4285F4" : uiTokens.text}
          style={styles.icon}
        />
        <Text style={styles.text}>{title}</Text>
      </View>
    </TouchableOpacity>
  );
}
const styles = StyleSheet.create({
  button: {
    height: 58,
    backgroundColor: uiTokens.card,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 29,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
  icon: { width: 30, textAlign: "center", marginRight: 8 },
  text: { color: uiTokens.text, fontSize: 17, fontWeight: "600" },
  disabled: { opacity: 0.55 },
});
