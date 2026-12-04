import { Pressable } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAppBack } from "./BackNavigation";
import { uiTokens } from "../app/components/common/dashboardStyles";

export default function AppBackButton() {
  const back = useAppBack();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      onPress={back}
      style={{
        minWidth: 44,
        minHeight: 44,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons name="arrow-back" size={24} color={uiTokens.text} />
    </Pressable>
  );
}
