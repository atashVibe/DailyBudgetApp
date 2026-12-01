import PrimaryButton from "../common/PrimaryButton";
import { View } from "react-native";
import Text from "../common/AppText";
import type { FamilyMember } from "../../../services/families";
import { uiStyles as s, uiTokens as t } from "../common/dashboardStyles";
export default function MembersSection({
  members,
  loading,
  error,
  onRetry,
}: {
  members: FamilyMember[];
  loading: boolean;
  error?: string;
  onRetry?: () => void;
}) {
  const label = (member: FamilyMember) =>
    member.name ||
    (member.email && !member.email.endsWith("@privaterelay.appleid.com")
      ? member.email
      : "Family member");
  return (
    <View style={s.card}>
      <Text style={s.heading}>Family members</Text>
      {loading ? (
        <View
          accessibilityLabel="Loading family members"
          accessibilityState={{ busy: true }}
          style={{ height: 48, borderRadius: 8, backgroundColor: t.border }}
        />
      ) : error ? (
        <View style={{ gap: 8 }}>
          <Text style={s.helper} accessibilityRole="alert">
            {error}
          </Text>
          <PrimaryButton
            title="Retry family members"
            variant="outline"
            onPress={() => onRetry?.()}
          />
        </View>
      ) : members.length ? (
        members.map((member) => (
          <View
            key={member.userId}
            testID={`family-member-${member.userId}`}
            style={s.row}
          >
            <View style={[s.iconTile, { borderRadius: 22 }]}>
              <Text style={[s.badgeText, { fontSize: 16 }]}>
                {label(member)
                  .trim()
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((part) => Array.from(part)[0])
                  .join("")
                  .toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.name}>{label(member)}</Text>
            </View>
            <View style={{ alignItems: "center", gap: 4 }}>
              {member.role === "admin" && (
                <View style={s.badge}>
                  <Text style={s.badgeText}>Admin</Text>
                </View>
              )}
              {member.isCurrentUser && <Text style={s.helper}>You</Text>}
            </View>
          </View>
        ))
      ) : (
        <Text style={s.helper}>No active family members found.</Text>
      )}
    </View>
  );
}
