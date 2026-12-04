import { useState } from "react";
import { useBackDismiss } from "../../hooks/useBackDismiss";
import { Linking, Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import AppScreen from "../components/common/AppScreen";
import Text from "../components/common/AppText";
import AppTextInput from "../components/common/AppTextInput";
import PrimaryButton from "../components/common/PrimaryButton";
import {
  uiStyles as ui,
  uiTokens as t,
} from "../components/common/dashboardStyles";

const topics = [
  {
    title: "Set up a family and income plan",
    text: "New family admins get four short setup steps. Choose whether to add expected monthly income, name each source and enter its monthly amount, set a daily family budget, then choose daily expenses only or add your business. Review and save. You can skip income or choose Set up later. Reopen it in Family settings → Family setup and income plan. The income plan is shared with current family members. It creates no income transactions and does not change the allowance.",
  },
  {
    title: "Understand your allowance and status",
    text: "A family admin confirms the Budget tracking start date in the dashboard's Overall financial summary or Family settings. Allowance shows Not Set until that date is confirmed. Both month and year views show allowance earned through today, never before tracking began, less Daily Expenses net of refunds through today. Each month starts fresh; the year view includes earlier tracked months. The bar compares spending with the active period's planned budget, and Today marks elapsed tracking days. Other areas, income and cashback do not change allowance. Historical entries are kept. Overall financial summary keeps all-area calendar-period totals separately. Income is optional: missing income shows Not Set; an explicit zero enables warnings. At 90% of income the warning is red, and at 100% or more it is critical. Allowance is a spending plan, not proof of available funds.",
  },
  {
    title: "Add, edit or delete an entry",
    text: "On Dashboard, open New entry. Choose the budget area and category, then enter the date and amount and an optional note. Use the transaction picker for income, refund or cashback. Select Add entry to save. In Recent entries, open the three-dot actions to edit, view receipts or delete. Editing opens the entry form; Update entry saves the changes. View all shows more entries. The line beneath each category shows its budget area and date.",
  },
  {
    title: "Manage budget areas and categories",
    text: "Admins use Family settings → Budget areas to add or rename a custom area, set the default for entering transactions, or archive a custom area. Open an area to manage its categories. Admins can add, rename or archive categories, choose category icons and set defaults. Daily Expenses is kept for the independent daily allowance. Changing the entry default does not change which area uses the daily allowance. Business setup adds a user-named area with starter categories. Every area contributes to the overall financial summary and is visible to family members. Archiving preserves existing entries and their financial totals.",
  },
  {
    title: "Attach and view receipts",
    text: "A family with upload access can attach receipt photos or PDFs in New entry. Choose a file, then save the entry; uploads must succeed before the entry is added to the budget. Free accounts show an information button explaining Premium. Open Family receipts or an entry's actions to view files. Every current family member can view and manage the family's receipts within the plan's access rules. A Premium admin can make a receipt required for a category in Family settings; then Add entry stays disabled until a receipt is selected.",
  },
  {
    title: "Set up recurring expenses",
    text: "Enable Recurring transaction in New entry, choose how often it repeats and how long it should continue, then save. Family Budget's cloud service adds due transactions automatically. Open Recurring Expenses to manage your family's repeats. If a category requires receipts, each due transaction waits in Pending receipts until a member attaches a receipt; it does not affect spending while pending. Admins can also require recurrence for a category in Family settings.",
  },
  {
    title: "Invite someone or join a family",
    text: "Admins open Family settings → Invite family member, enter the recipient's email and choose their role. The email includes a link and code. The recipient opens the link, continues with Google or creates an email account, verifies their email if asked, and joins. Use the invited email address. If you already have an account, sign in with that account. A family's only admin must appoint another admin or delete their current family before joining a different one. If an email does not arrive, check Spam/Junk and ask the admin to check the invitation's result.",
  },
  {
    title: "Leave a family or delete an account",
    text: "Open Account or Switch family and choose Leave family. A member can leave; the last admin must first arrange another admin or delete the family. Leaving removes access to shared family data and receipts, while keeping the personal sign-in. Account deletion is separate: open Account and follow Account & Data Deletion. Read the confirmation before deleting. Shared financial records can remain for the family under the deletion rules.",
  },
  {
    title: "Family Premium and receipt storage",
    text: "Premium belongs to the family, so its current members share receipt access. Open Family receipts or Family Premium to see the family's current access and available plans. Purchasing is available only when the store checkout is enabled; a plan description alone does not activate Premium. Cancellation, expiry and downgrade rules are shown in the plan and storage screens. If the app offers a grace period or storage selection, use that time to download receipts you want to keep and choose which fit the remaining plan. Uploading stays blocked when access or limits do not permit it.",
  },
  {
    title: "Sign-in or connection trouble",
    text: "Use the same sign-in method and email you used before. Continue with Google can create an account or sign in to an existing one. If a link opens inside an email or social app and Google does not open, use your phone's main browser. Allow the sign-in window if prompted. If the budget cannot connect, use its Retry button; do not create another account. Family Budget stores data in the cloud, so a working connection is needed to save changes. For a forgotten email password, choose Forgot Password on the sign-in page.",
  },
];

export default function HelpScreen() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  useBackDismiss(open !== null, () => setOpen(null));
  const [supportError, setSupportError] = useState("");
  const matching = topics.filter((topic) =>
    `${topic.title} ${topic.text}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  return (
    <AppScreen resetScrollOnFocus>
      <Text accessibilityRole="header" style={ui.pageTitle}>
        Help
      </Text>
      <Text style={[ui.body, { marginBottom: 16 }]}>
        Quick answers for using Family Budget. Open a topic or search below.
      </Text>
      <AppTextInput
        accessibilityLabel="Search help"
        placeholder="Search help"
        value={search}
        onChangeText={(value) => {
          setSearch(value);
          setOpen(
            value.trim()
              ? topics.find((topic) =>
                  `${topic.title} ${topic.text}`
                    .toLowerCase()
                    .includes(value.trim().toLowerCase()),
                )?.title || null
              : null,
          );
        }}
      />
      {matching.map((topic) => {
        const expanded = open === topic.title;
        return (
          <View key={topic.title} style={ui.card}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={topic.title}
              accessibilityState={{ expanded }}
              onPress={() => setOpen(open === topic.title ? null : topic.title)}
              style={[ui.row, { minHeight: 48 }]}
            >
              <Text style={[ui.heading, { flex: 1 }]}>{topic.title}</Text>
              <Ionicons
                name={expanded ? "chevron-up" : "chevron-down"}
                size={20}
                color={t.muted}
              />
            </Pressable>
            {expanded && <Text style={ui.body}>{topic.text}</Text>}
          </View>
        );
      })}
      {!matching.length && (
        <Text style={[ui.helper, { marginBottom: 16 }]}>
          No matching topics. Try another word or contact support.
        </Text>
      )}
      <PrimaryButton
        title="Open Family settings"
        variant="outline"
        onPress={() => router.push("/(drawer)/settings")}
      />
      <View style={{ height: 12 }} />
      <PrimaryButton
        title="Contact support"
        variant="text"
        onPress={() =>
          void Linking.openURL("mailto:dailybudgethub@gmail.com").catch(() =>
            setSupportError(
              "Email dailybudgethub@gmail.com from your email app.",
            ),
          )
        }
      />
      {supportError ? (
        <Text accessibilityRole="alert" style={ui.helper}>
          {supportError}
        </Text>
      ) : null}
    </AppScreen>
  );
}
