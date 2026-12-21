// Production report and Back components, synthetic props, task-owned AVD only.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import assert from "node:assert/strict";
const sdk =
  process.env.ANDROID_HOME ||
  path.join(os.homedir(), "AppData/Local/Android/Sdk");
const adb = path.join(
  sdk,
  "platform-tools",
  process.platform === "win32" ? "adb.exe" : "adb",
);
const serial = "emulator-5584";
const call = (args, binary = false) =>
  execFileSync(adb, ["-s", serial, ...args], {
    env: {
      ...process.env,
      ANDROID_USER_HOME: path.resolve(".expo/android-user"),
    },
    windowsHide: true,
    encoding: binary ? undefined : "utf8",
    timeout: 60000,
    maxBuffer: 8 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  });
assert.equal(
  call(["shell", "getprop", "ro.boot.qemu.avd_name"]).trim(),
  "FamilyBudgetReports",
  "Only operate the task-created AVD",
);
assert.equal(call(["shell", "getprop", "sys.boot_completed"]).trim(), "1");
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const decode = (value) =>
  value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
function snapshot() {
  call([
    "shell",
    "uiautomator",
    "dump",
    "/sdcard/family-budget-report-test.xml",
  ]);
  const xml = call([
    "exec-out",
    "cat",
    "/sdcard/family-budget-report-test.xml",
  ]);
  const nodes = [...xml.matchAll(/<node\b[^>]*>/g)].map((match) =>
    Object.fromEntries(
      [...match[0].matchAll(/([\w:-]+)=(?:"([^"]*)"|'([^']*)')/g)].map((a) => [
        a[1],
        decode(a[2] ?? a[3]),
      ]),
    ),
  );
  return { xml, nodes };
}
const has = (state, label) =>
  state.nodes.some((n) => n.text === label || n["content-desc"] === label);
async function wait(label, visible = true) {
  for (let i = 0; i < 12; i++) {
    const state = snapshot();
    if (has(state, label) === visible) return state;
    await delay(300);
  }
  throw new Error(`Expected ${visible ? "visible" : "hidden"}: ${label}`);
}
async function tap(label) {
  const state = await wait(label),
    node = state.nodes.find(
      (n) => n.text === label || n["content-desc"] === label,
    );
  const [, x1, y1, x2, y2] = node.bounds
    .match(/\[(\d+),(\d+)\]\[(\d+),(\d+)\]/)
    .map(Number);
  const x = String(Math.round((x1 + x2) / 2)),
    y = String(Math.round((y1 + y2) / 2));
  call(["shell", "input", "swipe", x, y, x, y, "150"]);
  await delay(350);
  console.log(`Tapped ${label}`);
}
const back = () => call(["shell", "input", "keyevent", "4"]);
const open = () =>
  call([
    "shell",
    "am",
    "start",
    "-a",
    "android.intent.action.VIEW",
    "-d",
    "exp://127.0.0.1:8098",
    "-p",
    "host.exp.exponent",
  ]);
call(["reverse", "tcp:8098", "tcp:8098"]);
call(["shell", "input", "keyevent", "224"]);
call(["shell", "wm", "dismiss-keyguard"]);
call(["shell", "svc", "power", "stayon", "true"]);
call(["shell", "settings", "put", "system", "screen_off_timeout", "1800000"]);
for (const name of [
  "window_animation_scale",
  "transition_animation_scale",
  "animator_duration_scale",
])
  call(["shell", "settings", "put", "global", name, "0"]);
let state = snapshot();
for (
  let i = 0;
  i < 15 &&
  !has(state, "Enter test Dashboard") &&
  !has(state, "Native test Dashboard");
  i++
) {
  if (state.nodes.some((n) => n.text?.includes("SDK version:"))) {
    back();
    open();
  }
  await delay(500);
  state = snapshot();
}
if (has(state, "Enter test Dashboard")) await tap("Enter test Dashboard");
await wait("Native test Dashboard");
call(["logcat", "-c"]);
await tap("Visit reports");
await wait("Category spending");
await wait("$600.00");
await tap("Report budget area");
await tap("Daily Expenses");
await wait("$600.00");
await tap("Report budget area");
await tap("All budget areas");
await tap("Report member");
await tap("Sam");
await wait("$150.00");
await tap("Report period");
await tap("Last month");
await wait("No expenses match these filters.");
await tap("Report member");
await tap("Entire family");
await wait("$50.00");
await tap("Report period");
await tap("This month");
await wait("$600.00");
await tap("Report period");
back();
await wait("Last month", false);
await wait("$600.00");
await tap("Report period");
await tap("Custom date range");
await tap("Report start date");
assert.ok(
  snapshot().xml.includes("android.widget.DatePicker"),
  "Native date picker opened",
);
back();
assert.ok(
  !snapshot().xml.includes("android.widget.DatePicker"),
  "Native Back dismissed date picker",
);
await wait("$600.00");
const output = ".expo/business-native-verification";
mkdirSync(output, { recursive: true });
writeFileSync(
  `${output}/report.png`,
  call(["exec-out", "screencap", "-p"], true),
);
await tap("Choose report");
await tap("Business Tax Summary");
await tap("Business report budget area");
await tap("Daily Expenses");
await wait("$650.00");
call(["shell", "input", "swipe", "900", "1900", "900", "900", "450"]);
await tap("Download PDF");
await wait("PDF prepared.");
writeFileSync(
  `${output}/business-report.png`,
  call(["exec-out", "screencap", "-p"], true),
);
await tap("Back");
await wait("Native test Dashboard");
for (let i = 0; i < 5; i++) {
  back();
  await wait("Native test Dashboard");
}
await wait("Sign out confirmation", false);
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
  "Application error logs",
);
const report = {
  device: "isolated Android API 35 AVD",
  productionReportAndBackComponents: true,
  syntheticData: true,
  memberAndPeriodFiltersPassed: true,
  nativeDatePickerPassed: true,
  budgetAreaFilterPassed: true,
  businessReportSelectionPassed: true,
  businessDownloadActionPassed: true,
  filterBackDismissalPassed: true,
  returnsToDashboardPassed: true,
  repeatedDashboardBackPassed: true,
  productionAccountUsed: false,
  physicalPhoneVerified: false,
};
writeFileSync(`${output}/verification.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
