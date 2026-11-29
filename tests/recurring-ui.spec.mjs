import { test, expect } from "@playwright/test";
import { createRequire } from "node:module";
const backend = createRequire(
  new URL("../functions/package.json", import.meta.url),
);
const { initializeApp, deleteApp } = backend("firebase-admin/app");
const { getAuth } = backend("firebase-admin/auth");
const { getFirestore } = backend("firebase-admin/firestore");
let app, auth, db;
const run = Date.now().toString(36);
test.beforeAll(() => {
  if (
    process.env.GCLOUD_PROJECT !== "demo-dailybudget-receipts" ||
    process.env.FIRESTORE_EMULATOR_HOST !== "localhost:8080" ||
    process.env.FIREBASE_AUTH_EMULATOR_HOST !== "localhost:9099"
  )
    throw new Error(
      "Invitation browser tests require the isolated local demo emulators.",
    );
  app = initializeApp(
    { projectId: "demo-dailybudget-receipts" },
    `recurring-ui-${run}`,
  );
  auth = getAuth(app);
  db = getFirestore(app);
});
test.afterAll(async () => {
  if (app) await deleteApp(app);
});
test.beforeEach(({ baseURL }) => expect(baseURL).toBe("http://localhost:8093"));
async function seed(tag, withFamily = true) {
  const uid = `recui-${run}-${tag}`,
    email = `${uid}@example.test`,
    password = "EmulatorOnly123!",
    familyId = `${uid}-family`;
  await auth.createUser({ uid, email, password, emailVerified: true });
  if (withFamily) {
    const batch = db.batch();
    batch.set(db.doc(`families/${familyId}`), {
      name: `Invitation ${tag}`,
      status: "active",
      dailyBudget: 30,
      createdBy: uid,
    });
    batch.set(db.doc(`users/${uid}`), {
      activeFamilyId: familyId,
      email,
      role: "admin",
    });
    batch.set(db.doc(`familyMembers/${familyId}_${uid}`), {
      familyId,
      userId: uid,
      email,
      role: "admin",
      status: "active",
    });
    batch.set(db.doc(`budgetAreas/${familyId}-area`), {
      familyId,
      name: "Daily Life",
      isDefault: true,
      isArchived: false,
      createdBy: uid,
    });
    batch.set(db.doc(`categories/${familyId}-category`), {
      familyId,
      budgetAreaId: `${familyId}-area`,
      name: "Grocery",
      type: "expense",
      isDefault: true,
      isArchived: false,
      createdBy: uid,
    });
    await batch.commit();
  }
  return { uid, email, password, familyId };
}
async function login(page, account, inviteCode, destination) {
  await page.goto(inviteCode ? `/login?inviteCode=${inviteCode}` : "/login", {
    waitUntil: "domcontentloaded",
  });
  await expect(
    page.getByRole("button", { name: "Continue with Google", exact: true }),
  ).toBeEnabled({ timeout: 30000 });
  await page
    .getByPlaceholder("Enter your email", { exact: true })
    .fill(account.email);
  await page
    .getByPlaceholder("Enter your password", { exact: true })
    .fill(account.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByText(
      destination || (inviteCode ? "Join a family" : "Budget overview"),
      {
        exact: true,
      },
    ),
  ).toBeVisible({ timeout: 30000 });
}
async function schedule(page, owner, date, count = "3") {
  await login(page, owner);
  await page.getByLabel("Entry amount", { exact: true }).fill("25.40");
  await page.getByLabel("Entry date", { exact: true }).fill(date);
  await page
    .getByRole("switch", { name: "Recurring expense", exact: true })
    .check();
  await page
    .getByLabel("Repeat frequency", { exact: true })
    .selectOption("monthly");
  await page
    .getByLabel("Repeat duration", { exact: true })
    .selectOption("count");
  await page.getByLabel("Total recurring entries", { exact: true }).fill(count);
  await page
    .getByTestId("new-entry-card")
    .screenshot({ path: "test-results/recurring-fields.png" });
  const saved = page.waitForResponse(
    (r) =>
      r.url() === "http://localhost:8791/recurring" &&
      r.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Add entry", exact: true }).click();
  expect((await saved).status()).toBe(200);
  await expect(page.getByLabel("Entry amount", { exact: true })).toHaveValue(
    "",
  );
  return (
    await db
      .collection("recurringExpenses")
      .where("familyId", "==", owner.familyId)
      .get()
  ).docs[0];
}
test("a future recurring expense asks frequency and duration, leaves spending untouched, and supports pause/resume/stop", async ({
  page,
}) => {
  const owner = await seed("future");
  const rule = await schedule(page, owner, "2032-01-31");
  expect(rule.data().nextDueDate).toBe("2032-01-31");
  expect(rule.data().postedCount).toBe(0);
  expect(
    (
      await db
        .collection("entries")
        .where("familyId", "==", owner.familyId)
        .get()
    ).empty,
  ).toBe(true);
  await page
    .getByRole("button", { name: "Recurring expenses", exact: true })
    .click();
  await expect(
    page.getByText("Next: 2032-01-31", { exact: false }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Pause repeats", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Resume repeats", exact: true }),
  ).toBeVisible();
  expect((await rule.ref.get()).data().state).toBe("paused");
  await page
    .getByRole("button", { name: "Resume repeats", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Pause repeats", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/recurring-phone.png",
    fullPage: true,
  });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
  await page.getByRole("button", { name: "Stop repeats", exact: true }).click();
  await page
    .getByRole("button", { name: "Stop future entries", exact: true })
    .click();
  await expect(
    page.getByText("No active recurring expenses.", { exact: true }),
  ).toBeVisible();
  expect((await rule.ref.get()).data().state).toBe("stopped");
});
test("today's first recurring entry is added once and editing it keeps the future schedule unchanged", async ({
  page,
}) => {
  const owner = await seed("today");
  const today = await page.evaluate(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
  const rule = await schedule(page, owner, today, "2");
  const entries = await db
    .collection("entries")
    .where("familyId", "==", owner.familyId)
    .get();
  expect(entries.size).toBe(1);
  expect(entries.docs[0].data().amount).toBe(25.4);
  await page
    .getByRole("button", { name: /Entry actions/ })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Edit this entry", exact: true })
    .click();
  await expect(
    page.getByText(
      "Changes apply only to this entry. Manage future repeats below.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("switch", { name: "Recurring expense", exact: true }),
  ).toHaveCount(0);
  await page.getByLabel("Entry amount", { exact: true }).fill("30");
  await page.getByRole("button", { name: "Update entry", exact: true }).click();
  await expect
    .poll(async () => (await entries.docs[0].ref.get()).data().amount)
    .toBe(30);
  expect((await rule.ref.get()).data().amountCents).toBe(2540);
  expect((await rule.ref.get()).data().postedCount).toBe(1);
});
test("required receipts disable repeats, income has no recurring toggle, and an end date can be chosen", async ({
  page,
}) => {
  const owner = await seed("receipt");
  await db
    .doc(`categories/${owner.familyId}-category`)
    .update({ requiresReceipt: true });
  await db.doc(`categories/${owner.familyId}-income`).set({
    familyId: owner.familyId,
    budgetAreaId: `${owner.familyId}-area`,
    name: "Salary",
    type: "income",
    isArchived: false,
  });
  await login(page, owner);
  await expect(
    page.getByRole("switch", { name: "Recurring expense", exact: true }),
  ).toBeDisabled();
  await page
    .getByLabel("Entry category", { exact: true })
    .selectOption(`${owner.familyId}-income`);
  await expect(
    page.getByRole("switch", { name: "Recurring expense", exact: true }),
  ).toHaveCount(0);
  await db
    .doc(`categories/${owner.familyId}-category`)
    .update({ requiresReceipt: false });
  await page.reload();
  await expect(
    page.getByRole("switch", { name: "Recurring expense", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("switch", { name: "Recurring expense", exact: true })
    .check();
  await page
    .getByLabel("Repeat duration", { exact: true })
    .selectOption("date");
  await expect(
    page.getByLabel("Recurring end date", { exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Recurring end date", { exact: true })
    .fill("2032-12-31");
  await page
    .getByLabel("Repeat duration", { exact: true })
    .selectOption("never");
  await expect(
    page.getByLabel("Recurring end date", { exact: true }),
  ).toHaveCount(0);
});
test("an uncertain save keeps the settings and a retry confirms the same schedule without duplicating an expense", async ({
  page,
}) => {
  const owner = await seed("retry");
  await login(page, owner);
  await page.getByLabel("Entry amount", { exact: true }).fill("9.99");
  await page
    .getByRole("switch", { name: "Recurring expense", exact: true })
    .check();
  let intercepted = false;
  await page.route("http://localhost:8791/recurring", async (route) => {
    if (route.request().method() !== "POST" || intercepted)
      return route.continue();
    intercepted = true;
    const response = await route.fetch();
    expect(response.status()).toBe(200);
    await route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        message:
          "The result could not be confirmed. Retry with the same settings.",
      }),
    });
  });
  await page.getByRole("button", { name: "Add entry", exact: true }).click();
  await expect(
    page.getByText(
      "The result could not be confirmed. Retry with the same settings.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(page.getByLabel("Entry amount", { exact: true })).toHaveValue(
    "9.99",
  );
  await expect(
    page.getByRole("switch", { name: "Recurring expense", exact: true }),
  ).toBeChecked();
  await page.getByRole("button", { name: "Add entry", exact: true }).click();
  await expect(page.getByLabel("Entry amount", { exact: true })).toHaveValue(
    "",
  );
  expect(
    (
      await db
        .collection("recurringExpenses")
        .where("familyId", "==", owner.familyId)
        .get()
    ).size,
  ).toBe(1);
  expect(
    (
      await db
        .collection("entries")
        .where("familyId", "==", owner.familyId)
        .get()
    ).size,
  ).toBe(1);
});
