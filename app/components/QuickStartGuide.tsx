import { useEffect, useState } from "react";
import { View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { auth } from "../../services/auth";
import {
  completeQuickStart,
  hasSeenQuickStart,
} from "../../services/quickStart";
import SettingsSheet from "./common/SettingsSheet";
import Text from "./common/AppText";
import PrimaryButton from "./common/PrimaryButton";
import { uiStyles as ui, uiTokens as t } from "./common/dashboardStyles";
const steps = [
  {
    icon: "wallet-outline",
    title: "Set your family budget",
    text: "Your family admin sets the Daily Expenses allowance and organizes budget areas and categories in Family settings. The dashboard also shows overall spending across all areas. Income is optional.",
  },
  {
    icon: "add-circle-outline",
    title: "Add your entries",
    text: "Use New entry for expenses, income, refunds and cashback. Only Daily Expenses spending and refunds change your daily allowance. Other areas, income and cashback leave that allowance unchanged.",
  },
  {
    icon: "people-outline",
    title: "Share with your family",
    text: "Admins invite people from Family settings. Current family members share the budget, entries and family receipts.",
  },
  {
    icon: "repeat-outline",
    title: "Attach receipts and repeat",
    text: "Family Premium lets you attach photos and PDFs. Enable Recurring transaction for repeats. Receipt-required repeats wait in Pending receipts until a receipt is attached.",
  },
] as const;
export default function QuickStartGuide({
  userId,
  showAutomatically = false,
  open = false,
  onClose,
}: {
  userId: string;
  showAutomatically?: boolean;
  open?: boolean;
  onClose?: () => void;
}) {
  const [visible, setVisible] = useState(open),
    [step, setStep] = useState(0);
  useEffect(() => {
    let active = true;
    if (open) {
      setStep(0);
      setVisible(true);
    } else if (showAutomatically)
      void hasSeenQuickStart(userId).then((seen) => {
        if (active && !seen && auth.currentUser?.uid === userId)
          setVisible(true);
      });
    return () => {
      active = false;
    };
  }, [userId, showAutomatically, open]);
  const close = () => {
    setVisible(false);
    void completeQuickStart(userId);
    onClose?.();
  };
  const current = steps[step];
  return (
    <SettingsSheet
      resetOnBlur={false}
      visible={visible}
      title="Welcome to Family Budget"
      subtitle={`Step ${step + 1} of ${steps.length}`}
      onClose={close}
    >
      <View style={{ gap: 12 }} accessibilityLiveRegion="polite">
        <Ionicons name={current.icon} size={32} color={t.tealText} />
        <Text accessibilityRole="header" style={ui.heading}>
          {current.title}
        </Text>
        <Text style={ui.body}>{current.text}</Text>
      </View>
      <PrimaryButton
        title={step === steps.length - 1 ? "Get started" : "Next"}
        onPress={() =>
          step === steps.length - 1 ? close() : setStep((s) => s + 1)
        }
      />
      {step > 0 && (
        <PrimaryButton
          title="Back"
          variant="text"
          onPress={() => setStep((s) => s - 1)}
        />
      )}
      {step < steps.length - 1 && (
        <PrimaryButton title="Skip guide" variant="text" onPress={close} />
      )}
    </SettingsSheet>
  );
}
