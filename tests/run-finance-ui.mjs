import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, expect } from "@playwright/test";

// Component browser tests do not sign in, initialize Firebase or touch user data.
const root = fileURLToPath(new URL("../", import.meta.url));
const output = path.join(root, ".expo", "finance-ui");
await mkdir(output, { recursive: true });
const build = spawn(
  process.execPath,
  [
    "node_modules/@expo/cli/build/bin/cli",
    "export:embed",
    "--entry-file",
    "tests/finance-ui-fixture.tsx",
    "--platform",
    "web",
    "--dev",
    "false",
    "--minify",
    "false",
    "--max-workers",
    "2",
    "--bundle-output",
    path.join(output, "fixture.js"),
    "--assets-dest",
    output,
  ],
  {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, EXPO_NO_TELEMETRY: "1" },
  },
);
const [code] = await once(build, "exit");
assert.equal(code, 0, "Finance component bundle must build");
const html =
  '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>@font-face{font-family:Inter;src:url(/Inter.ttf)}body{margin:0}#root{display:flex;flex-direction:column}</style></head><body><div id="root"></div><script src="/fixture.js"></script></body></html>';
const server = createServer(async (req, res) => {
  const pathname = decodeURIComponent(
    new URL(req.url, "http://localhost").pathname,
  );
  if (pathname === "/") {
    res.setHeader("Content-Type", "text/html");
    res.end(html);
    return;
  }
  const file =
    pathname === "/Inter.ttf"
      ? path.join(root, "assets", "Inter.ttf")
      : path.resolve(output, `.${pathname}`);
  if (pathname !== "/Inter.ttf" && !file.startsWith(output + path.sep)) {
    res.writeHead(403).end();
    return;
  }
  try {
    res.setHeader(
      "Content-Type",
      pathname.endsWith(".js")
        ? "application/javascript"
        : pathname.endsWith(".ttf")
          ? "font/ttf"
          : "application/octet-stream",
    );
    res.end(await readFile(file));
  } catch {
    res.writeHead(404).end();
  }
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
let browser;
try {
  browser = await chromium.launch({
    channel:
      process.env.PLAYWRIGHT_CHANNEL ||
      (process.platform === "win32" ? "chrome" : undefined),
    headless: true,
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  const daily = page.getByTestId("daily-expenses-today");
  const overall = page.getByTestId("overall-financial-summary");
  await expect(daily).toContainText("Remaining daily allowance: $18.00");
  await expect(overall).toContainText("$5,000.00");
  await expect(overall).toContainText("$512.00");
  await expect(overall).toContainText("$4,488.00");
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 1000 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      `No horizontal overflow at ${width}px`,
    );
    await page.screenshot({
      path: path.join(output, `example-${width}.png`),
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const yearly = page.getByRole("button", {
    name: "Show yearly finances",
    exact: true,
  });
  await yearly.focus();
  await page.keyboard.press("Enter");
  await expect(overall).toContainText("$60,000.00");
  await page
    .getByRole("button", { name: "Show monthly finances", exact: true })
    .click();
  await page.getByRole("button", { name: "No income", exact: true }).click();
  await expect(overall.getByText("Not Set", { exact: true })).toHaveCount(2);
  await expect(overall.getByRole("alert")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Set zero income", exact: true })
    .click();
  await expect(overall.getByRole("alert")).toContainText("Critical");
  await expect(overall).toContainText("-$512.00");
  await page.getByRole("button", { name: "Set income", exact: true }).click();
  await page
    .getByRole("button", { name: "Near income limit", exact: true })
    .click();
  await expect(overall.getByRole("alert")).toContainText("approaching");
  const warningColor = await overall
    .getByRole("alert")
    .evaluate((element) => getComputedStyle(element).borderColor);
  assert.equal(warningColor, "rgb(220, 38, 38)");
  await page
    .getByRole("button", { name: "Exhaust income", exact: true })
    .click();
  await expect(overall.getByRole("alert")).toContainText("Critical");
  await expect(page.getByTestId("budget-overview-card")).toContainText(
    "not available money",
  );
  await expect(daily).toContainText("Remaining daily allowance: $18.00");
  await page.screenshot({
    path: path.join(output, "exhausted-390.png"),
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Edit custom expense", exact: true })
    .click();
  await expect(overall).toContainText("$100,012.00");
  await expect(daily).toContainText("Remaining daily allowance: $18.00");
  await page
    .getByRole("button", { name: "Reassign custom expense", exact: true })
    .click();
  await expect(daily).toContainText("Remaining daily allowance: -$99,982.00");
  await page
    .getByRole("button", { name: "Delete custom expense", exact: true })
    .click();
  await expect(daily).toContainText("Remaining daily allowance: $18.00");
  await expect(overall).toContainText("$4,988.00");
  assert.deepEqual(
    errors,
    [],
    "Summary components must have no browser runtime errors",
  );
  process.stdout.write(
    "Finance UI passed: example, missing/zero income, red/critical warnings, edits/reassignment/deletion, keyboard period toggle, and 320/390/1280px layouts.\n",
  );
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}
