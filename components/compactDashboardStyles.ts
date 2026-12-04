import { StyleSheet } from "react-native";
import { uiTokens as t } from "../app/components/common/dashboardStyles";

// Opt-in presentation tokens; other screens retain the shared defaults.
export const compactDashboard = StyleSheet.create({
  card: { padding: 12, marginBottom: 10 },
  field: {
    height: 50,
    borderWidth: 1,
    borderColor: t.border,
    borderRadius: 12,
    backgroundColor: t.card,
    paddingHorizontal: 10,
    paddingTop: 16,
    paddingBottom: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minWidth: 0,
  },
  floatingLabel: {
    position: "absolute",
    top: 4,
    left: 10,
    fontSize: 10,
    lineHeight: 12,
    color: t.muted,
    fontWeight: "500",
  },
  value: {
    fontSize: 14,
    lineHeight: 19,
    color: t.text,
    writingDirection: "auto",
    textAlign: "auto",
  },
});
