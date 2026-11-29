import { Switch, View } from "react-native";
import Text from "./AppText";
import { uiStyles, uiTokens } from "./dashboardStyles";
export default function FormToggle({
  label,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  value: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <View
      style={{
        minHeight: 48,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
      }}
    >
      <Text style={[uiStyles.body, { flex: 1 }]}>{label}</Text>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        hitSlop={10}
        trackColor={{ false: uiTokens.border, true: uiTokens.pressed }}
        thumbColor={uiTokens.card}
        ios_backgroundColor={uiTokens.border}
      />
    </View>
  );
}
