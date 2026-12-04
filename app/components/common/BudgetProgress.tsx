import { View } from "react-native";
import type { ReactNode } from "react";
import Text from "./AppText";
import { uiTokens as t } from "./dashboardStyles";
export default function BudgetProgress({
  value,
  label,
  timePercent,
  compact = false,
  footer,
}: {
  value: number;
  label: string;
  timePercent?: number;
  compact?: boolean;
  footer?: ReactNode;
}) {
  const time = Math.max(0, Math.min(100, timePercent ?? 0));
  return (
    <View style={{ position: "relative" }}>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={label}
        accessibilityValue={{ min: 0, max: 100, now: value }}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        style={{
          height: compact ? 8 : 10,
          backgroundColor: t.border,
          borderRadius: 10,
          overflow: "hidden",
          marginTop: compact ? 0 : 5,
        }}
      >
        <View
          style={{
            height: "100%",
            width: `${value}%`,
            backgroundColor: compact ? t.primary : t.pressed,
            borderRadius: 10,
          }}
        />
      </View>
      {timePercent !== undefined && (
        <>
          <View
            testID="budget-time-indicator"
            accessibilityLabel={`Today: ${time.toFixed(1)}% of tracking period elapsed`}
            pointerEvents="none"
            style={{
              position: "absolute",
              left: `${time}%`,
              transform: [{ translateX: time >= 100 ? -2 : 0 }],
              top: compact ? -3 : 2,
              width: 2,
              height: 16,
              backgroundColor: t.text,
            }}
          />
          {!compact && (
            <View
              style={{
                marginTop: 5,
                marginLeft: `${Math.max(0, Math.min(84, time - 5))}%`,
              }}
            >
              <Text style={{ fontSize: 12, color: t.muted }}>Today</Text>
            </View>
          )}
        </>
      )}
      {compact && (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            marginTop: 8,
          }}
        >
          {timePercent !== undefined ? (
            <Text style={{ fontSize: 11, color: t.muted }}>Today</Text>
          ) : null}
          {footer}
        </View>
      )}
    </View>
  );
}
