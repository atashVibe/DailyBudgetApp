import { Image, View } from "react-native";
import Text from "./AppText";
import { APP_ICON, APP_NAME } from "../../../constants/branding";
import { uiStyles as ui } from "./dashboardStyles";
export default function BrandHeader() {
  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        gap: 10,
        marginBottom: 12,
      }}
    >
      <Image
        source={APP_ICON}
        accessibilityLabel={`${APP_NAME} app icon`}
        style={{ width: 48, height: 48, borderRadius: 12 }}
      />
      <Text
        accessibilityRole="header"
        style={[ui.heading, { textAlign: "center" }]}
      >
        {APP_NAME}
      </Text>
    </View>
  );
}
