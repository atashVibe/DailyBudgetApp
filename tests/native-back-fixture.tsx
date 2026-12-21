// Isolated native navigation fixture: production Back handlers, synthetic UI,
// deliberately retained login history, no Firebase or production account/data.
import { useState } from "react";
import { View } from "react-native";
import { registerRootComponent } from "expo";
import { ExpoRoot, Stack, useRouter } from "expo-router";
import { Drawer } from "expo-router/drawer";
import {
  DrawerToggleButton,
  useDrawerStatus,
  type DrawerContentComponentProps,
} from "@react-navigation/drawer";
import { BackNavigationProvider } from "../components/BackNavigation";
import NativeDrawerBackGuard from "../components/NativeDrawerBackGuard";
import AppBackButton from "../components/AppBackButton";
import DashboardDisclosure from "../components/DashboardDisclosure";
import { useDashboardBack } from "../hooks/useDashboardBack";
import { useBackDismiss } from "../hooks/useBackDismiss";
import Text from "../app/components/common/AppText";
import PrimaryButton from "../app/components/common/PrimaryButton";
import SettingsSheet from "../app/components/common/SettingsSheet";
import AppScreen from "../app/components/common/AppScreen";
import ReportsView from "../components/ReportsView";
import {
  spendingFixtureData,
  spendingFixtureNow,
} from "./category-spending-fixture-data";

function Root() {
  return (
    <BackNavigationProvider>
      <Stack initialRouteName="login" screenOptions={{ headerShown: false }} />
    </BackNavigationProvider>
  );
}
function Login() {
  const router = useRouter();
  return (
    <View style={{ padding: 24, gap: 12, marginTop: 48 }}>
      <Text>Navigation fixture login</Text>
      <PrimaryButton
        title="Enter test Dashboard"
        onPress={() => router.push("/(drawer)/dashboard")}
      />
      <PrimaryButton
        title="Enter settings directly"
        onPress={() => router.push("/(drawer)/settings")}
      />
    </View>
  );
}
function Menu({ navigation }: DrawerContentComponentProps) {
  useBackDismiss(useDrawerStatus() === "open", () => navigation.closeDrawer(), {
    priority: 80,
  });
  return (
    <View style={{ padding: 24, gap: 12, marginTop: 48 }}>
      <Text>Navigation fixture menu</Text>
      {["dashboard", "settings", "help"].map((name) => (
        <PrimaryButton
          key={name}
          title={`Open ${name}`}
          onPress={() => navigation.navigate(name)}
        />
      ))}
    </View>
  );
}
function DrawerLayout() {
  return (
    <Drawer
      backBehavior="history"
      screenLayout={({ children, navigation }) => (
        <NativeDrawerBackGuard navigation={navigation}>
          {children}
        </NativeDrawerBackGuard>
      )}
      drawerContent={(props) => <Menu {...props} />}
      screenOptions={({ navigation }) => ({
        headerLeft: () => (
          <View style={{ flexDirection: "row" }}>
            <AppBackButton navigation={navigation} />
            <DrawerToggleButton />
          </View>
        ),
      })}
    >
      <Drawer.Screen name="dashboard" options={{ title: "Dashboard" }} />
      <Drawer.Screen name="settings" options={{ title: "Family settings" }} />
      <Drawer.Screen name="help" options={{ title: "Help" }} />
      <Drawer.Screen name="reports" options={{ title: "Reports" }} />
    </Drawer>
  );
}
function Dashboard() {
  useDashboardBack();
  const router = useRouter();
  const [dropdown, setDropdown] = useState(false),
    [popup, setPopup] = useState(false),
    [signOut, setSignOut] = useState(false);
  useBackDismiss(dropdown, () => setDropdown(false), { priority: 40 });
  return (
    <View style={{ flex: 1, padding: 16, gap: 8 }}>
      <Text>Native test Dashboard</Text>
      <DashboardDisclosure>
        <Text>Expanded dashboard controls</Text>
      </DashboardDisclosure>
      <PrimaryButton
        title="Open period dropdown"
        onPress={() => setDropdown(true)}
      />
      {dropdown ? <Text>Open period choices</Text> : null}
      <PrimaryButton title="Open popup" onPress={() => setPopup(true)} />
      <PrimaryButton
        title="Visit settings"
        onPress={() => router.push("/(drawer)/settings")}
      />
      <PrimaryButton title="Sign out" onPress={() => setSignOut(true)} />
      <PrimaryButton
        title="Visit reports"
        onPress={() => router.push("/(drawer)/reports")}
      />
      <SettingsSheet
        visible={popup}
        title="Native popup"
        onClose={() => setPopup(false)}
      >
        <Text>Popup content</Text>
      </SettingsSheet>
      <SettingsSheet
        visible={signOut}
        title="Sign out confirmation"
        onClose={() => setSignOut(false)}
      >
        <Text>Explicit sign-out fixture</Text>
        <PrimaryButton
          title="Confirm test sign out"
          onPress={() => router.replace("/login")}
        />
      </SettingsSheet>
    </View>
  );
}
function Settings() {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  useBackDismiss(expanded, () => setExpanded(false));
  return (
    <View style={{ padding: 16, gap: 12 }}>
      <Text>Native settings page</Text>
      <PrimaryButton
        title="Expand budget area"
        onPress={() => setExpanded(true)}
      />
      {expanded ? <Text>Expanded area categories</Text> : null}
      <PrimaryButton
        title="Visit help"
        onPress={() => router.push("/(drawer)/help")}
      />
    </View>
  );
}
function Help() {
  return <Text>Native help page</Text>;
}
function Reports() {
  return (
    <AppScreen style={{ padding: 12 }}>
      <ReportsView
        data={spendingFixtureData}
        now={spendingFixtureNow}
        onDownload={async () => {}}
      />
    </AppScreen>
  );
}
const modules = {
  "./_layout.tsx": {
    default: Root,
    unstable_settings: { initialRouteName: "login" },
  },
  "./login.tsx": { default: Login },
  "./(drawer)/_layout.tsx": { default: DrawerLayout },
  "./(drawer)/dashboard.tsx": { default: Dashboard },
  "./(drawer)/settings.tsx": { default: Settings },
  "./(drawer)/help.tsx": { default: Help },
  "./(drawer)/reports.tsx": { default: Reports },
};
const context = Object.assign(
  (id: string) => modules[id as keyof typeof modules],
  {
    keys: () => Object.keys(modules),
    resolve: (id: string) => id,
    id: "native-back-test",
  },
);
registerRootComponent(() => (
  <ExpoRoot context={context as Parameters<typeof ExpoRoot>[0]["context"]} />
));
