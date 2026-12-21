import { test, expect } from "@playwright/test";
import { createRequire } from "node:module";
import { dismissQuickStartAutomatically } from "./quick-start-test-helper.mjs";
const backend = createRequire(
  new URL("../functions/package.json", import.meta.url),
);
const { initializeApp, deleteApp } = backend("firebase-admin/app");
const { getAuth } = backend("firebase-admin/auth");
const { getFirestore } = backend("firebase-admin/firestore");
const { PDFDocument } = backend("pdf-lib");
import { readFile } from "node:fs/promises";
let app, auth, db;
const run = Date.now().toString(36);
const localDate = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const now = new Date(),
  today = localDate(now),
  first = localDate(new Date(now.getFullYear(), now.getMonth(), 1));
const lastMonth = localDate(new Date(now.getFullYear(), now.getMonth() - 1, 1));
test.beforeAll(() => {
  if (
    process.env.GCLOUD_PROJECT !== "demo-dailybudget-receipts" ||
    process.env.FIRESTORE_EMULATOR_HOST !== "localhost:8080" ||
    process.env.FIREBASE_AUTH_EMULATOR_HOST !== "localhost:9099"
  )
    throw new Error("Reports tests require isolated demo emulators.");
  app = initializeApp(
    { projectId: "demo-dailybudget-receipts" },
    `reports-ui-${run}`,
  );
  auth = getAuth(app);
  db = getFirestore(app);
});
test.afterAll(async () => {
  if (app) await deleteApp(app);
});
test.beforeEach(async ({ page, baseURL }) => {
  expect(baseURL).toBe("http://localhost:8093");
  await dismissQuickStartAutomatically(page);
});
async function seed(tag) {
  const uid = `rep-${run}-${tag}`,
    email = `${uid}@example.test`,
    password = "EmulatorOnly123!",
    familyId = `${uid}-family`,
    area = `${uid}-daily`;
  await auth.createUser({ uid, email, password, emailVerified: true });
  const batch = db.batch();
  batch.set(db.doc(`users/${uid}`), {
    email,
    activeFamilyId: familyId,
    role: "member",
    quickStartVersion: 1,
  });
  batch.set(db.doc(`families/${familyId}`), {
    name: "Reports fixture family",
    status: "active",
    createdBy: `${uid}-admin`,
    dailyBudget: 30,
    budgetTrackingStartDate: today,
    setup: { dailyAreaId: area, dailyAreaSeeded: true },
  });
  batch.set(db.doc(`familyMembers/${familyId}_${uid}`), {
    familyId,
    userId: uid,
    email,
    displayName: "Alex",
    status: "active",
    role: "member",
  });
  batch.set(db.doc(`familyMembers/${familyId}_${uid}-other`), {
    familyId,
    userId: `${uid}-other`,
    displayName: "Sam",
    status: "active",
    role: "admin",
  });
  batch.set(db.doc(`budgetAreas/${area}`), {
    familyId,
    name: "Daily Expenses",
    isDailyExpenses: true,
    isDefault: true,
    isArchived: false,
  });
  batch.set(db.doc(`budgetAreas/${uid}-business`), {
    familyId,
    name: "Business",
    isArchived: true,
  });
  batch.set(db.doc(`categories/${uid}-grocery`), {
    familyId,
    budgetAreaId: area,
    name: "Grocery",
    type: "expense",
    isArchived: false,
    isDefault: true,
  });
  batch.set(db.doc(`categories/${uid}-transport`), {
    familyId,
    budgetAreaId: area,
    name: "Transport",
    type: "expense",
    isArchived: true,
  });
  batch.set(db.doc(`categories/${uid}-duplicate`), {
    familyId,
    budgetAreaId: `${uid}-business`,
    name: "Grocery",
    type: "expense",
    isArchived: true,
  });
  const add = (id, amount, fields = {}) =>
    batch.set(db.doc(`entries/${uid}-${id}`), {
      familyId,
      userId: uid,
      budgetAreaId: area,
      categoryId: `${uid}-grocery`,
      type: "expense",
      date: first,
      amount,
      note: "",
      ...fields,
    });
  add("grocery", 450);
  add("transport", 150, {
    categoryId: `${uid}-transport`,
    userId: `${uid}-other`,
  });
  add("refund", 100, { type: "refund", categoryId: "refund" });
  add("income", 5000, { type: "income" });
  add("cashback", 25, { type: "cashback" });
  add("lastmonth", 50, { date: lastMonth });
  add("future", 777, {
    date: localDate(new Date(now.getFullYear(), now.getMonth() + 1, 1)),
  });
  add("foreign", 99999, {
    familyId: `${uid}-foreign`,
    category: "PRIVATE OTHER FAMILY",
  });
  await batch.commit();
  return {
    uid,
    email,
    password,
    familyId,
    area,
    add: async (id, amount, fields = {}) =>
      db.doc(`entries/${uid}-${id}`).set({
        familyId,
        userId: uid,
        budgetAreaId: area,
        categoryId: `${uid}-grocery`,
        type: "expense",
        date: first,
        amount,
        note: "",
        ...fields,
      }),
  };
}
async function login(page, account) {
  await page.goto("/login");
  await page
    .getByPlaceholder("Enter your email", { exact: true })
    .fill(account.email);
  await page
    .getByPlaceholder("Enter your password", { exact: true })
    .fill(account.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("Allowance left", { exact: true })).toBeVisible({
    timeout: 45000,
  });
}
async function reports(page) {
  await page
    .getByRole("button", { name: "Show navigation menu", exact: true })
    .click();
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  await expect(page.getByTestId("category-spending-total")).toBeVisible({
    timeout: 30000,
  });
}
async function choose(page, label, value) {
  await page.getByRole("button", { name: label, exact: true }).click();
  await page.getByRole("radio", { name: value, exact: true }).click();
}
async function noOverflow(page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}
test("member can read the approved report, all six periods and independent refund totals", async ({
  page,
}) => {
  const a = await seed("filters");
  await login(page, a);
  await reports(page);
  const before = (
    await db.collection("entries").where("familyId", "==", a.familyId).get()
  ).docs.map((d) => ({ id: d.id, ...d.data() }));
  const report = page.getByTestId("category-spending-report");
  await expect(page.getByTestId("category-spending-total")).toContainText(
    "$600.00",
  );
  await expect(page.getByTestId("category-spending-net")).toContainText(
    "$500.00",
  );
  await expect(
    report.getByTestId("category-spending-row").first(),
  ).toContainText("Grocery");
  await expect(
    report.getByTestId("category-spending-row").first(),
  ).toContainText("75%");
  await expect(report).not.toContainText("PRIVATE OTHER FAMILY");
  await choose(page, "Report member", "Alex (You)");
  await expect(page.getByTestId("category-spending-total")).toContainText(
    "$450.00",
  );
  await expect(page.getByTestId("category-spending-net")).toContainText(
    "$350.00",
  );
  await choose(page, "Report member", "Sam");
  await expect(page.getByTestId("category-spending-total")).toContainText(
    "$150.00",
  );
  await expect(page.getByTestId("category-spending-net")).toHaveCount(0);
  await choose(page, "Report member", "Entire family");
  await choose(page, "Report period", "Last month");
  await expect(page.getByTestId("category-spending-total")).toContainText(
    "$50.00",
  );
  for (const period of ["Last 3 months", "Last 12 months"]) {
    await choose(page, "Report period", period);
    await expect(page.getByTestId("category-spending-total")).toContainText(
      "$650.00",
    );
  }
  await choose(page, "Report period", "Custom date range");
  await page.getByLabel("Report start date", { exact: true }).fill(first);
  await page.getByLabel("Report end date", { exact: true }).fill(today);
  await expect(page.getByTestId("category-spending-total")).toContainText(
    "$600.00",
  );
  await page.getByLabel("Report end date", { exact: true }).fill(lastMonth);
  await expect(report.getByRole("alert")).toContainText("on or after");
  await expect(page.getByTestId("category-spending-total")).toHaveCount(0);
  await choose(page, "Report period", "All available history");
  await expect(page.getByTestId("category-spending-total")).toContainText(
    "$1,427.00",
  );
  await expect(page.getByTestId("category-spending-net")).toContainText(
    "$1,327.00",
  );
  expect(
    (
      await db.collection("entries").where("familyId", "==", a.familyId).get()
    ).docs.map((d) => ({ id: d.id, ...d.data() })),
  ).toEqual(before);
});
test("live edits, legacy attribution, duplicate names, RTL and phone/desktop layout", async ({
  page,
}) => {
  const a = await seed("layout");
  await login(page, a);
  await reports(page);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await a.add("duplicate", 20, {
    budgetAreaId: `${a.uid}-business`,
    categoryId: `${a.uid}-duplicate`,
  });
  await a.add("rtl", 30, {
    categoryId: "",
    category: "هزینه‌های درمان و دارو برای خانواده با نام طولانی",
    userId: "",
  });
  await expect(page.getByTestId("category-spending-total")).toContainText(
    "$650.00",
  );
  await expect(page.getByTestId("category-spending-report")).toContainText(
    "Business · Archived",
  );
  await choose(page, "Report budget area", "Business (Archived)");
  await expect(page.getByTestId("category-spending-total")).toContainText(
    "$20.00",
  );
  await expect(page.getByTestId("category-spending-row")).toContainText("100%");
  await expect(page.getByTestId("category-spending-net")).toHaveCount(0);
  await choose(page, "Report member", "Sam");
  await expect(
    page.getByText("No expenses match these filters.", { exact: true }),
  ).toBeVisible();
  await choose(page, "Report member", "Entire family");
  await choose(page, "Report budget area", "All budget areas");
  await expect(page.getByTestId("category-spending-total")).toContainText(
    "$650.00",
  );
  for (const width of [320, 360, 430, 1280]) {
    await page.setViewportSize({ width, height: 640 });
    await noOverflow(page);
    await expect(
      page.getByText("هزینه‌های درمان و دارو برای خانواده با نام طولانی", {
        exact: true,
      }),
    ).toBeVisible();
  }
  await page.setViewportSize({ width: 360, height: 640 });
  await page.screenshot({
    path: ".expo/category-spending-360.png",
    fullPage: true,
  });
  await db.doc(`entries/${a.uid}-grocery`).update({ amount: 200 });
  await expect(page.getByTestId("category-spending-total")).toContainText(
    "$400.00",
  );
  await db.doc(`entries/${a.uid}-grocery`).delete();
  await expect(page.getByTestId("category-spending-total")).toContainText(
    "$200.00",
  );
  await a.add("missing-date", 10, { date: "invalid" });
  await expect(page.getByRole("alert")).toContainText("no valid date");
  expect(errors).toEqual([]);
});
test("Back dismisses report filters before returning to the collapsed Dashboard", async ({
  page,
}) => {
  const a = await seed("back");
  await login(page, a);
  await reports(page);
  await page
    .getByRole("button", { name: "Report period", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Period", exact: true }),
  ).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("dialog", { name: "Period", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByTestId("category-spending-total")).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByText("Allowance left", { exact: true })).toBeVisible();
  for (let i = 0; i < 3; i++) {
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await expect(
      page.getByText("Allowance left", { exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("dialog", { name: /sign out/i })).toHaveCount(
      0,
    );
  }
});
test("family switch and lost membership clear the previous report and prevent further access", async ({
  page,
}) => {
  const a = await seed("access");
  await login(page, a);
  await reports(page);
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByText("Allowance left", { exact: true })).toBeVisible();
  // Switch while the report's drawer screen is mounted but no longer focused.
  const other = `${a.uid}-second`,
    batch = db.batch();
  batch.set(db.doc(`families/${other}`), {
    name: "Second family",
    status: "active",
    dailyBudget: 30,
    createdBy: a.uid,
  });
  batch.set(db.doc(`familyMembers/${other}_${a.uid}`), {
    familyId: other,
    userId: a.uid,
    status: "active",
    role: "member",
    displayName: "Alex",
  });
  batch.set(db.doc(`entries/${a.uid}-second-entry`), {
    familyId: other,
    userId: a.uid,
    amount: 37,
    date: first,
    type: "expense",
    note: "",
  });
  batch.update(db.doc(`users/${a.uid}`), { activeFamilyId: other });
  await batch.commit();
  await reports(page);
  await expect(page.getByTestId("category-spending-total")).toContainText(
    "$37.00",
  );
  await expect(page.getByTestId("category-spending-report")).not.toContainText(
    "Grocery",
  );
  await db.doc(`familyMembers/${other}_${a.uid}`).update({ status: "left" });
  await expect(page.getByTestId("category-spending-total")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Retry report", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Retry report", exact: true }).click();
  await expect(page.getByTestId("category-spending-total")).toHaveCount(0);
  await expect(page.getByRole("alert")).toBeVisible();
});

test("Business Tax Summary isolates one area/year and downloads a real private PDF", async ({
  page,
}) => {
  const a = await seed("business"),
    areaId = `${a.uid}-business`,
    areaName = "Business دفتر 123 (Archived)",
    currentYear = now.getFullYear();
  await db.doc(`budgetAreas/${areaId}`).update({ name: "Business دفتر 123" });
  await a.add("business-income", 1200, {
    budgetAreaId: areaId,
    type: "income",
    categoryId: "income",
  });
  await a.add("business-expense", 80, {
    budgetAreaId: areaId,
    categoryId: `${a.uid}-duplicate`,
  });
  await a.add("business-refund", 20, {
    budgetAreaId: areaId,
    type: "refund",
    categoryId: "refund",
  });
  await a.add("business-cashback", 5, {
    budgetAreaId: areaId,
    type: "cashback",
    categoryId: "cashback",
  });
  await a.add("business-prior", 40, {
    budgetAreaId: areaId,
    categoryId: `${a.uid}-duplicate`,
    date: `${currentYear - 1}-12-31`,
  });
  await login(page, a);
  await reports(page);
  await choose(page, "Choose report", "Business Tax Summary");
  const report = page.getByTestId("business-tax-summary-report");
  await expect(
    report.getByRole("button", { name: "Download PDF", exact: true }),
  ).toBeDisabled();
  await choose(page, "Business report budget area", areaName);
  await expect(page.getByTestId("business-recorded-income")).toContainText(
    "$1,200.00",
  );
  await expect(page.getByTestId("business-cashback")).toContainText("$5.00");
  await expect(page.getByTestId("business-gross-expenses")).toContainText(
    "$80.00",
  );
  await expect(page.getByTestId("business-net-expenses")).toContainText(
    "$60.00",
  );
  await expect(report.getByTestId("business-expense-category")).toHaveCount(1);
  await expect(report).not.toContainText("$450.00");
  await choose(page, "Business report tax year", String(currentYear - 1));
  await expect(page.getByTestId("business-gross-expenses")).toContainText(
    "$40.00",
  );
  await expect(page.getByTestId("business-recorded-income")).toContainText(
    "$0.00",
  );
  await choose(page, "Business report tax year", String(currentYear));
  for (const width of [320, 360, 1280]) {
    await page.setViewportSize({ width, height: 640 });
    await noOverflow(page);
  }
  await page.setViewportSize({ width: 360, height: 640 });
  await page.screenshot({
    path: ".expo/business-summary-360.png",
    fullPage: true,
  });
  const before = (
    await db.collection("entries").where("familyId", "==", a.familyId).get()
  ).docs.map((d) => ({ id: d.id, ...d.data() }));
  const downloaded = page.waitForEvent("download");
  await report
    .getByRole("button", { name: "Download PDF", exact: true })
    .click();
  const download = await downloaded;
  expect(download.suggestedFilename()).toBe(
    `family-budget-business-summary-${currentYear}.pdf`,
  );
  const doc = await PDFDocument.load(await readFile(await download.path()));
  expect(doc.getTitle()).toBe(`Business Tax Summary - ${currentYear}`);
  expect(doc.getPageCount()).toBe(1);
  await expect(report).toContainText("PDF prepared.");
  await page.evaluate(() => {
    window.restoreReportObjectUrl = URL.createObjectURL;
    URL.createObjectURL = () => {
      throw new Error("private-save-diagnostic");
    };
  });
  await report
    .getByRole("button", { name: "Download PDF", exact: true })
    .click();
  await expect(report).toContainText(
    "The PDF downloaded, but could not be saved or shared on this device.",
  );
  await expect(report).not.toContainText("family access");
  await expect(report).not.toContainText("private-save-diagnostic");
  await page.evaluate(() => {
    URL.createObjectURL = window.restoreReportObjectUrl;
    delete window.restoreReportObjectUrl;
  });
  const retryDownloaded = page.waitForEvent("download");
  await report
    .getByRole("button", { name: "Download PDF", exact: true })
    .click();
  await retryDownloaded;
  await expect(report).toContainText("PDF prepared.");
  expect(
    (
      await db.collection("entries").where("familyId", "==", a.familyId).get()
    ).docs.map((d) => ({ id: d.id, ...d.data() })),
  ).toEqual(before);
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByText("Allowance left", { exact: true })).toBeVisible();
});

test("leaving Business Tax Summary during download prevents a stale file from being saved", async ({
  page,
}) => {
  const a = await seed("business-download-fence");
  await login(page, a);
  await reports(page);
  await choose(page, "Choose report", "Business Tax Summary");
  await choose(page, "Business report budget area", "Daily Expenses");
  let release, arrived;
  const paused = new Promise((r) => (release = r)),
    requested = new Promise((r) => (arrived = r)),
    downloads = [];
  page.on("download", (d) => downloads.push(d));
  await page.route("**/reports/business-tax-summary?**", async (route) => {
    const response = await route.fetch();
    arrived();
    await paused;
    await route.fulfill({ response });
  });
  await page.getByRole("button", { name: "Download PDF", exact: true }).click();
  await requested;
  await choose(page, "Choose report", "Category spending");
  const finished = page.waitForResponse((r) =>
    r.url().includes("/reports/business-tax-summary?"),
  );
  release();
  await finished;
  await page.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
  await expect(page.getByTestId("category-spending-total")).toBeVisible();
  expect(downloads).toHaveLength(0);
});
