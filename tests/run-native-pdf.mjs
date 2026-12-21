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
const serial = process.env.NATIVE_PDF_SERIAL || "emulator-5584";
const run = (args, binary = false) =>
  execFileSync(adb, ["-s", serial, ...args], {
    env: {
      ...process.env,
      ANDROID_USER_HOME: path.resolve(".expo/android-user"),
    },
    encoding: binary ? undefined : "utf8",
    windowsHide: true,
    timeout: 30000,
    maxBuffer: 8 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  });
assert.equal(
  run(["shell", "getprop", "ro.boot.qemu.avd_name"]).trim(),
  "FamilyBudgetPdfDownload",
  "Only the task-owned PDF emulator",
);
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function snapshot() {
  run(["shell", "uiautomator", "dump", "/sdcard/family-budget-pdf-test.xml"]);
  const xml = run(["exec-out", "cat", "/sdcard/family-budget-pdf-test.xml"]);
  const nodes = [...xml.matchAll(/<node\b[^>]*>/g)].map((m) =>
    Object.fromEntries(
      [...m[0].matchAll(/([\w:-]+)="([^"]*)"/g)].map((a) => [a[1], a[2]]),
    ),
  );
  return { xml, nodes };
}
const has = (s, label) =>
  s.nodes.some((n) => n.text === label || n["content-desc"] === label);
async function wait(label) {
  for (let i = 0; i < 15; i++) {
    const state = snapshot();
    if (has(state, label)) return state;
    await delay(250);
  }
  throw new Error(`Expected PDF test state: ${label}`);
}
run(["reverse", "tcp:8098", "tcp:8098"]);
run(["reverse", "tcp:8793", "tcp:8793"]);
run(["shell", "input", "keyevent", "224"]);
run(["shell", "wm", "dismiss-keyguard"]);
run(["shell", "svc", "power", "stayon", "true"]);
for (const name of [
  "window_animation_scale",
  "transition_animation_scale",
  "animator_duration_scale",
])
  run(["shell", "settings", "put", "global", name, "0"]);
const open = () =>
  run([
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
run(["shell", "am", "force-stop", "host.exp.exponent"]);
open(); // The fixture starts the actual production save helper after mounting.
const output = ".expo/pdf-download-native";
mkdirSync(output, { recursive: true });
const legacy = process.argv.includes("--expect-legacy-failure");
if (legacy) {
  await wait("FAILED: native Blob has no arrayBuffer method");
} else {
  let activity = "";
  for (let i = 0; i < 60; i++) {
    activity = run(["shell", "dumpsys", "activity", "activities"]);
    if (
      /topResumedActivity=.*ChooserActivity|mResumedActivity:.*ChooserActivity/.test(
        activity,
      )
    )
      break;
    await delay(300);
  }
  assert.ok(
    /topResumedActivity=.*ChooserActivity|mResumedActivity:.*ChooserActivity/.test(
      activity,
    ),
    "Real Android share chooser opened",
  );
  writeFileSync(
    `${output}/share-sheet.png`,
    run(["exec-out", "screencap", "-p"], true),
  );
  run(["shell", "input", "keyevent", "4"]);
  await wait("PASS: PDF saved byte-for-byte and Android share completed");
}
writeFileSync(
  `${output}/${legacy ? "reproduction" : "completed"}.png`,
  run(["exec-out", "screencap", "-p"], true),
);
const report = {
  device: "isolated Android API 35 AVD",
  realNativeBlob: true,
  realFileSystem: true,
  sdkMocksUsed: false,
  productionAccountUsed: false,
  syntheticPdf: true,
  originalMissingBlobMethodReproduced: legacy,
  downloadedPdfBytesVerified: !legacy,
  realAndroidShareSheetVerified: !legacy,
  physicalPhoneVerified: false,
};
writeFileSync(
  `${output}/${legacy ? "reproduction" : "verification"}.json`,
  JSON.stringify(report, null, 2),
);
console.log(JSON.stringify(report, null, 2));
