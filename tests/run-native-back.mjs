// Local Android integration test of the actual production Back provider/hooks.
// Requires the SDK-54 Expo Go fixture server on 8098 and our disposable AVD.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import assert from "node:assert/strict";

const sdk =
  process.env.ANDROID_HOME ||
  path.join(
    os.homedir(),
    process.platform === "win32" ? "AppData/Local/Android/Sdk" : "Android/Sdk",
  );
const adb = path.join(
  sdk,
  "platform-tools",
  process.platform === "win32" ? "adb.exe" : "adb",
);
const serial = "emulator-5584";
const env = {
  ...process.env,
  ANDROID_USER_HOME: path.resolve(".expo/android-user"),
};
const call = (args, binary = false) =>
  execFileSync(adb, ["-s", serial, ...args], {
    env,
    encoding: binary ? undefined : "utf8",
    timeout: 60000,
    maxBuffer: 8 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
assert.equal(
  call(["shell", "getprop", "ro.boot.qemu.avd_name"]).trim(),
  "FamilyBudgetBackFix35",
  "Never operate a user's phone or another AVD",
);
assert.equal(call(["shell", "getprop", "sys.boot_completed"]).trim(), "1");
call(["shell", "input", "keyevent", "224"]);
call(["shell", "wm", "dismiss-keyguard"]);
call(["shell", "svc", "power", "stayon", "true"]);
call(["shell", "settings", "put", "system", "screen_off_timeout", "1800000"]);
const output = ".expo/native-back-verification";
mkdirSync(output, { recursive: true });
const decode = (value) =>
  value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#10;/g, "\n");
function snapshot() {
  call([
    "shell",
    "uiautomator",
    "dump",
    "/sdcard/family-budget-native-back.xml",
  ]);
  const xml = call([
    "exec-out",
    "cat",
    "/sdcard/family-budget-native-back.xml",
  ]);
  const nodes = [...xml.matchAll(/<node\b[^>]*>/g)].map((match) =>
    Object.fromEntries(
      [...match[0].matchAll(/([\w:-]+)=(?:"([^"]*)"|'([^']*)')/g)].map(
        (attr) => [attr[1], decode(attr[2] ?? attr[3])],
      ),
    ),
  );
  return { xml, nodes };
}
const has = (screen, label) =>
  screen.nodes.some(
    (node) => node.text === label || node["content-desc"] === label,
  );
async function wait(label, visible = true) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const screen = snapshot();
    if (has(screen, label) === visible) return screen;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(
    `Native fixture expected ${visible ? "visible" : "hidden"}: ${label}`,
  );
}
async function tap(label) {
  const screen = await wait(label);
  const node = screen.nodes.find(
    (node) => node.text === label || node["content-desc"] === label,
  );
  const bounds = node.bounds
    .match(/\[(\d+),(\d+)\]\[(\d+),(\d+)\]/)
    .slice(1)
    .map(Number);
  assert.ok(bounds[2] > bounds[0] && bounds[3] > bounds[1]);
  console.log(
    `Native press: ${label} at ${Math.round((bounds[0] + bounds[2]) / 2)},${Math.round((bounds[1] + bounds[3]) / 2)}`,
  );
  // Let the native screen finish its transition before injecting a touch.
  await new Promise((resolve) => setTimeout(resolve, 500));
  call([
    "shell",
    "input",
    "swipe",
    String(Math.round((bounds[0] + bounds[2]) / 2)),
    String(Math.round((bounds[1] + bounds[3]) / 2)),
    String(Math.round((bounds[0] + bounds[2]) / 2)),
    String(Math.round((bounds[1] + bounds[3]) / 2)),
    "150",
  ]);
}
let hardwareBackPresses = 0,
  appBackPresses = 0;
async function back() {
  call(["shell", "input", "keyevent", "4"]);
  hardwareBackPresses++;
}
async function dashboard() {
  const screen = await wait("Native test Dashboard");
  assert.ok(!has(screen, "Navigation fixture login"));
  assert.ok(!has(screen, "Sign out confirmation"));
  return screen;
}

call(["reverse", "tcp:8098", "tcp:8098"]);
for (const setting of [
  "window_animation_scale",
  "transition_animation_scale",
  "animator_duration_scale",
])
  call(["shell", "settings", "put", "global", setting, "0"]);
call(["logcat", "-c"]);
// Open with Expo CLI first: expo start tests/native-back-app --go --android
// Cold launch is verified on the signed APK, not on Expo Go's launcher.
let initial = snapshot();
for (
  let attempt = 0;
  attempt < 15 &&
  !has(initial, "Enter test Dashboard") &&
  !has(initial, "Native test Dashboard");
  attempt++
) {
  await new Promise((resolve) => setTimeout(resolve, 500));
  initial = snapshot();
}
if (initial.nodes.some((node) => node.text?.includes("SDK version:"))) {
  // Close Expo Go's own native developer menu, not the app's navigation.
  call(["shell", "input", "keyevent", "4"]);
  await new Promise((resolve) => setTimeout(resolve, 500));
  initial = snapshot();
}
if (has(initial, "Enter test Dashboard")) {
  await tap("Enter test Dashboard");
}
await dashboard();
for (let press = 0; press < 5; press++) {
  await back();
  await dashboard();
}
console.log("Native Dashboard floor retained despite login history: passed");
await tap("Note and recurring");
await wait("Expanded dashboard controls");
await back();
await wait("Expanded dashboard controls", false);
await dashboard();
await tap("Open period dropdown");
await wait("Open period choices");
await back();
await wait("Open period choices", false);
await dashboard();
await tap("Open popup");
await wait("Native popup");
await back();
await wait("Native popup", false);
await dashboard();
await tap("Show navigation menu");
await wait("Navigation fixture menu");
await back();
await wait("Navigation fixture menu", false);
await dashboard();
console.log(
  "Native Back closes expanded controls, dropdown, popup and drawer first: passed",
);
await tap("Note and recurring");
await wait("Expanded dashboard controls");
await tap("Back");
appBackPresses++;
await wait("Expanded dashboard controls", false);
await dashboard();
await tap("Visit settings");
await wait("Native settings page");
await tap("Expand budget area");
await wait("Expanded area categories");
await back();
await wait("Expanded area categories", false);
await wait("Native settings page");
await tap("Visit help");
await wait("Native help page");
await back();
await wait("Native settings page");
await back();
await dashboard();
await wait("Expanded dashboard controls", false);
for (let press = 0; press < 5; press++) {
  await back();
  await dashboard();
}
await tap("Back");
appBackPresses++;
await dashboard();
writeFileSync(
  `${output}/dashboard.png`,
  call(["exec-out", "screencap", "-p"], true),
);
writeFileSync(`${output}/dashboard.xml`, snapshot().xml);
console.log(
  "Native visited-screen history and repeated Back at collapsed Dashboard: passed",
);
await tap("Sign out");
await wait("Sign out confirmation");
await back();
await wait("Sign out confirmation", false);
await dashboard();
await tap("Sign out");
await wait("Sign out confirmation");
await tap("Confirm test sign out");
await wait("Navigation fixture login");
await tap("Enter settings directly");
await wait("Native settings page");
await back();
await dashboard();
await back();
await dashboard();
await tap("Sign out");
await wait("Sign out confirmation");
await tap("Confirm test sign out");
await wait("Navigation fixture login");
await tap("Enter settings directly");
await wait("Native settings page");
await tap("Back");
appBackPresses++;
await dashboard();
const pid = call(["shell", "pidof", "host.exp.exponent"]).trim();
const errors = call([
  "logcat",
  "--pid",
  pid,
  "-d",
  "-v",
  "brief",
  "AndroidRuntime:E",
  "ReactNativeJS:E",
  "*:S",
]);
assert.ok(
  !/FATAL EXCEPTION|ReactNativeJS|AndroidRuntime/.test(errors),
  "Native fixture emitted an application error",
);
const report = {
  device: `isolated Android API ${call(["shell", "getprop", "ro.build.version.sdk"]).trim()} AVD`,
  productionBackHandlers: true,
  syntheticNavigationFixture: true,
  hardwareBackPresses,
  appBackPresses,
  dashboardFloorPassed: true,
  temporaryUiPriorityPassed: true,
  visitedScreensPassed: true,
  explicitSignOutOnlyPassed: true,
  directEntrySkipsAuthHistoryPassed: true,
  productionAccountsUsed: false,
  physicalPhoneVerified: false,
  appErrorLogs: false,
};
writeFileSync(`${output}/verification.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
