// Exercise production-style static HTML with query strings. Dev SSR can render
// the query on the server, which hides hydration mismatches in invitation signup.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { readFile, mkdtemp, stat, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
if (
  process.env.GCLOUD_PROJECT !== "demo-dailybudget-receipts" ||
  process.env.EXPO_PUBLIC_FIREBASE_EMULATORS !== "1" ||
  process.env.FIREBASE_AUTH_EMULATOR_HOST !== "localhost:9099"
)
  throw new Error("Static auth tests require the isolated demo emulators.");
const folder = await mkdtemp(
  path.join(os.tmpdir(), "family-budget-static-auth-"),
);
let browser, server;
try {
  const child = spawn(
    process.execPath,
    [
      "node_modules/@expo/cli/build/bin/cli",
      "export",
      "--platform",
      "web",
      "--output-dir",
      folder,
    ],
    {
      stdio: ["ignore", "ignore", "inherit"],
      env: { ...process.env, EXPO_PUBLIC_BASE_URL: "" },
    },
  );
  const [code] = await once(child, "exit");
  assert.equal(code, 0, "Static web export must succeed.");
  const mime = {
    ".html": "text/html",
    ".js": "text/javascript",
    ".css": "text/css",
    ".json": "application/json",
    ".webmanifest": "application/manifest+json",
    ".png": "image/png",
    ".ico": "image/x-icon",
    ".ttf": "font/ttf",
    ".woff2": "font/woff2",
    ".svg": "image/svg+xml",
  };
  server = createServer(async (req, res) => {
    try {
      const relative = decodeURIComponent(
        new URL(req.url, "http://localhost").pathname,
      ).replace(/^\/+/, "");
      let file = path.resolve(folder, relative || "index.html");
      if (!file.startsWith(folder + path.sep)) {
        res.writeHead(403).end();
        return;
      }
      if (!(await stat(file).catch(() => null))?.isFile()) file += ".html";
      const bytes = await readFile(file);
      res.writeHead(200, {
        "Content-Type": mime[path.extname(file)] || "application/octet-stream",
        "Cache-Control": "no-store",
      });
      res.end(bytes);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(8097, "127.0.0.1", resolve);
  });
  browser = await chromium.launch({
    ...(process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH }
      : {}),
    headless: true,
  });
  const fixture = "00123456"; // Synthetic format-only fixture; no invitation exists.
  for (const [label, route] of [
    ["login", "/login"],
    ["signup", "/signup"],
    ["invited-signup", `/signup?inviteCode=${fixture}`],
  ]) {
    const page = await browser.newPage({
      viewport: { width: 390, height: 640 },
      ignoreHTTPSErrors: true,
    });
    const errors = [];
    page.on("pageerror", (e) =>
      errors.push((e.message.match(/React error #\d+/) || [e.name])[0]),
    );
    try {
      await page.goto("http://localhost:8097" + route, {
        waitUntil: "domcontentloaded",
      });
      await expect(
        page.getByRole("button", { name: "Continue with Google", exact: true }),
      ).toBeEnabled({ timeout: 30000 });
      if (label === "invited-signup") {
        const input = page.getByPlaceholder("Enter 8-digit invitation code");
        await expect(input).toBeVisible();
        assert.equal(
          (await input.inputValue()) === fixture,
          true,
          "Invitation context must be preserved.",
        );
        await page.reload();
        await expect(input).toBeVisible();
        assert.equal(
          (await input.inputValue()) === fixture,
          true,
          "Invitation context must survive reload.",
        );
      }
      assert.deepEqual(
        errors,
        [],
        `Static ${label} must hydrate without browser errors.`,
      );
      console.log(`Static auth startup passed: ${label}.`);
    } finally {
      await page.close();
    }
  }
} finally {
  if (browser) await browser.close();
  if (server?.listening) await new Promise((resolve) => server.close(resolve));
  await rm(folder, { recursive: true, force: true });
}
