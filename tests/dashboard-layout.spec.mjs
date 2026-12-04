import { test, expect } from "@playwright/test";
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
const backend = createRequire(
  new URL("../functions/package.json", import.meta.url),
);
const { initializeApp, deleteApp } = backend("firebase-admin/app");
const { getAuth } = backend("firebase-admin/auth");
const { getFirestore } = backend("firebase-admin/firestore");

test("compact shared dashboard fits 360x640 and keeps disclosures, defaults and Report values", async ({
  page,
}) => {
  expect(process.env.GCLOUD_PROJECT).toBe("demo-dailybudget-receipts");
  expect(process.env.FIREBASE_AUTH_EMULATOR_HOST).toBe("localhost:9099");
  expect(process.env.FIRESTORE_EMULATOR_HOST).toBe("localhost:8080");
  const app = initializeApp(
    { projectId: "demo-dailybudget-receipts" },
    `layout-${Date.now()}`,
  );
  const db = getFirestore(app),
    auth = getAuth(app),
    uid = `layout-${Date.now()}`,
    familyId = `${uid}-family`;
  const email = `${uid}@example.test`;
  try {
    await auth.createUser({
      uid,
      email,
      emailVerified: true,
      password: "EmulatorOnly123!",
    });
    const batch = db.batch();
    batch.set(db.doc(`users/${uid}`), {
      email,
      role: "admin",
      activeFamilyId: familyId,
      quickStartVersion: 1,
    });
    batch.set(db.doc(`familyMembers/${familyId}_${uid}`), {
      familyId,
      userId: uid,
      email,
      role: "admin",
      status: "active",
    });
    batch.set(db.doc(`families/${familyId}`), {
      name: "Layout fixture",
      createdBy: uid,
      status: "active",
      dailyBudget: 30,
      budgetTrackingStartDate: "2026-12-01",
      setup: {
        dailyAreaId: `${uid}-daily`,
        dailyAreaSeeded: true,
        dailyAreaRevision: 1,
        version: 1,
      },
    });
    batch.set(db.doc(`budgetAreas/${uid}-daily`), {
      familyId,
      name: "Daily Expenses",
      isDailyExpenses: true,
      isDefault: true,
      isArchived: false,
    });
    batch.set(db.doc(`budgetAreas/${uid}-other`), {
      familyId,
      name: "مصروف المنزل",
      isDefault: false,
      isArchived: false,
    });
    batch.set(db.doc(`categories/${uid}-grocery`), {
      familyId,
      budgetAreaId: `${uid}-daily`,
      name: "Grocery",
      type: "expense",
      isDefault: true,
      isArchived: false,
    });
    for (const [id, type, amount, area] of [
      ["daily", "expense", 100, "daily"],
      ["refund", "refund", 20, "daily"],
      ["other", "expense", 20, "other"],
    ])
      batch.set(db.doc(`entries/${uid}-${id}`), {
        familyId,
        userId: uid,
        type,
        amount,
        budgetAreaId: `${uid}-${area}`,
        categoryId: `${uid}-grocery`,
        date: "2026-12-03",
        note: "Original",
        createdAt: new Date(),
      });
    await batch.commit();
    const originalFamily = (await db.doc(`families/${familyId}`).get()).data();
    await page.setViewportSize({ width: 360, height: 640 });
    await page.clock.setFixedTime(new Date("2026-12-04T12:00:00"));
    await page.goto("/login");
    await expect(
      page.getByRole("button", { name: "Continue with Google", exact: true }),
    ).toBeEnabled({ timeout: 30000 });
    await page
      .getByPlaceholder("Enter your email", { exact: true })
      .fill(email);
    await page
      .getByPlaceholder("Enter your password", { exact: true })
      .fill("EmulatorOnly123!");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    const overview = page.getByTestId("budget-overview-card"),
      entry = page.getByTestId("new-entry-card"),
      recent = page.getByTestId("recent-entries-card"),
      report = page.getByTestId("overall-financial-summary");
    await expect(overview).toContainText("$40.00");
    await expect(
      entry.getByRole("button", { name: "Add entry", exact: true }),
    ).toBeEnabled();
    await page.evaluate(() => document.fonts.ready);
    const boxes = await Promise.all(
      [overview, entry, recent, report].map((card) => card.boundingBox()),
    );
    expect(boxes[0].y).toBeGreaterThanOrEqual(0);
    expect(boxes[1].y + boxes[1].height).toBeLessThanOrEqual(640);
    expect(boxes[2].y).toBeLessThan(640);
    expect(boxes[2].y + boxes[2].height).toBeGreaterThan(640);
    for (let i = 1; i < boxes.length; i++)
      expect(boxes[i].y).toBeGreaterThanOrEqual(
        boxes[i - 1].y + boxes[i - 1].height,
      );
    expect((await overview.getByRole("progressbar").boundingBox()).height).toBe(
      8,
    );
    const today = await overview
        .getByText("Today", { exact: true })
        .boundingBox(),
      status = await overview.getByTestId("spending-status").boundingBox();
    expect(
      Math.abs(today.y + today.height / 2 - status.y - status.height / 2),
    ).toBeLessThan(2);
    for (const [locator, height] of [
      [page.getByLabel("Entry amount", { exact: true }), 58],
      [entry.getByRole("button", { name: "Budget area", exact: true }), 50],
      [entry.getByRole("button", { name: "Entry category", exact: true }), 50],
      [page.getByLabel("Entry date", { exact: true }), 50],
      [entry.getByRole("button", { name: "Add entry", exact: true }), 46],
    ])
      expect((await locator.boundingBox()).height).toBe(height);
    await expect(
      entry.getByRole("button", { name: "Budget area", exact: true }),
    ).toContainText("Daily Expenses");
    await expect(
      entry.getByRole("button", { name: "Note and recurring", exact: true }),
    ).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByPlaceholder("Optional note")).not.toBeVisible();
    const dashboardImage = await page.screenshot({
      path: test.info().outputPath("dashboard-360x640.png"),
    });
    await mkdir(".expo/compact-dashboard", { recursive: true });
    await writeFile(
      ".expo/compact-dashboard/dashboard-360x640.png",
      dashboardImage,
    );
    await page.getByLabel("Entry amount", { exact: true }).fill("123.45");
    await entry
      .getByRole("button", { name: "Note and recurring", exact: true })
      .click();
    await page.getByPlaceholder("Optional note").fill("Keep this note");
    await entry
      .getByRole("button", { name: "Note and recurring", exact: true })
      .click();
    await entry
      .getByRole("button", { name: "Note and recurring", exact: true })
      .click();
    await expect(page.getByPlaceholder("Optional note")).toHaveValue(
      "Keep this note",
    );
    await expect(
      page.getByRole("switch", { name: "Recurring transaction", exact: true }),
    ).not.toBeChecked();
    await expect(
      page.getByRole("button", {
        name: "Manage recurring expenses",
        exact: true,
      }),
    ).toBeVisible();
    await entry
      .getByRole("button", { name: "Note and recurring", exact: true })
      .click();
    await expect(report.getByText("Report", { exact: true })).toBeVisible();
    await expect(report).toContainText("Dec 1 – Dec 31 · All budget areas");
    await expect(report.getByTestId("daily-budget-figures")).toContainText(
      "$930.00",
    );
    await expect(report.getByTestId("daily-budget-figures")).toContainText(
      "$80.00",
    );
    await expect(report.getByTestId("report-total-expenses")).toContainText(
      "$100.00",
    );
    await expect(report.getByText("Total income", { exact: true })).toHaveCount(
      0,
    );
    await expect(
      report.getByText("Remaining overall balance", { exact: true }),
    ).toHaveCount(0);
    await expect(report.getByTestId("income-not-set")).toBeVisible();
    const reportImage = await report.screenshot({
      path: test.info().outputPath("report-360.png"),
    });
    await writeFile(".expo/compact-dashboard/report-360.png", reportImage);
    const dailyBar = report.getByTestId(`area-expense-bar-${uid}-daily`);
    const ratio = await dailyBar.evaluate(
      (element) =>
        element.firstElementChild.getBoundingClientRect().width /
        element.getBoundingClientRect().width,
    );
    expect(ratio).toBeCloseTo(0.8, 2);
    await expect(
      report.getByTestId("budget-tracking-setting"),
    ).not.toBeVisible();
    await report
      .getByRole("button", { name: "Budget details", exact: true })
      .click();
    await expect(report.getByTestId("budget-tracking-setting")).toBeVisible();
    await expect(
      report.getByRole("button", { name: "Edit start date", exact: true }),
    ).toBeVisible();
    await expect(report.getByText(/Expenses are net of refunds/)).toBeVisible();
    await report
      .getByRole("button", { name: "Budget details", exact: true })
      .click();
    await report
      .getByRole("button", { name: "Add income", exact: true })
      .click();
    await expect
      .poll(async () => (await entry.boundingBox()).y)
      .toBeGreaterThanOrEqual(0);
    await expect
      .poll(async () => (await entry.boundingBox()).y)
      .toBeLessThan(100);
    await expect(page.getByLabel("Entry amount", { exact: true })).toHaveValue(
      "123.45",
    );
    await expect(
      entry.getByRole("button", { name: "Entry category", exact: true }),
    ).toContainText("Grocery");
    expect((await db.doc(`families/${familyId}`).get()).data()).toEqual(
      originalFamily,
    );
    expect(
      (await db.collection("entries").where("familyId", "==", familyId).get())
        .size,
    ).toBe(3);
    for (const width of [320, 360, 390, 1280]) {
      await page.setViewportSize({ width, height: 640 });
      const amountInput = page.getByLabel("Entry amount", { exact: true });
      for (const digits of [45, 70, 120]) {
        const longAmount = "9".repeat(digits) + ".12";
        await amountInput.fill(longAmount);
        await expect
          .poll(() =>
            amountInput.evaluate(
              (element) =>
                element.scrollWidth <= element.clientWidth + 1 &&
                element.scrollHeight <= element.clientHeight + 1,
            ),
          )
          .toBe(true);
        await amountInput.blur();
        await expect(amountInput).toHaveValue(longAmount);
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    await page.setViewportSize({ width: 360, height: 640 });
    await entry
      .getByRole("button", { name: "Budget area", exact: true })
      .click();
    await page
      .getByRole("radio", { name: "مصروف المنزل", exact: true })
      .click();
    await expect(
      entry.getByRole("button", { name: "Budget area", exact: true }),
    ).toContainText("مصروف المنزل");
  } finally {
    await deleteApp(app);
  }
});
