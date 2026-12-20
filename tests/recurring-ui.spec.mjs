import {
  dismissQuickStartAutomatically,
  openDashboardExtras,
} from "./quick-start-test-helper.mjs";
import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await dismissQuickStartAutomatically(page);
});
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
      destination || (inviteCode ? "Join a family" : "Allowance left"),
      {
        exact: true,
      },
    ),
  ).toBeVisible({ timeout: 30000 });
}
async function choose(page, label) {
  await page
    .getByRole("button", { name: "Entry category", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "Choose category or transaction type",
    exact: true,
  });
  await dialog.getByRole("radio", { name: label, exact: true }).click();
  // iPhone WebKit cannot focus the underlying form until Modal's exit finishes.
  await expect(dialog).not.toBeVisible();
}

async function navigateFromMenu(page, name) {
  await page
    .getByRole("button", { name: "Show navigation menu", exact: true })
    .click();
  await page
    .getByRole("button", { name: new RegExp(`(?:^| )${name}$`) })
    .and(page.locator("[href]"))
    .click();
}

test("Back closes temporary UI, follows visited screens and stays signed in on Dashboard", async ({
  page,
}) => {
  const owner = await seed("back-ui");
  for (let n = 0; n < 12; n++)
    await db.doc(`categories/${owner.familyId}-extra-${n}`).set({
      familyId: owner.familyId,
      budgetAreaId: `${owner.familyId}-area`,
      name: `Extra category ${n}`,
      type: "expense",
      isArchived: false,
    });
  await page.setViewportSize({ width: 360, height: 640 });
  await login(page, owner);
  await page.getByLabel("Entry amount", { exact: true }).fill("28.75");
  await openDashboardExtras(page);
  await page.getByPlaceholder("Optional note").fill("Unsaved navigation draft");
  await page
    .getByRole("switch", { name: "Recurring transaction", exact: true })
    .check();
  await page
    .getByRole("button", { name: "About recurring transactions", exact: true })
    .click();
  const info = page.getByRole("dialog", { name: "Recurring", exact: true });
  await expect(info).toContainText(
    "Future entries are not added to spending early.",
  );
  await page.goBack();
  await expect(info).not.toBeVisible();
  await expect(
    page.getByRole("button", { name: "Note and recurring", exact: true }),
  ).toHaveAttribute("aria-expanded", "true");
  await page
    .getByRole("button", { name: "Repeat frequency", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "How often", exact: true }),
  ).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("dialog", { name: "How often", exact: true }),
  ).not.toBeVisible();
  await expect(
    page.getByRole("button", { name: "Repeat frequency", exact: true }),
  ).toContainText("Monthly");
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Note and recurring", exact: true }),
  ).toHaveAttribute("aria-expanded", "false");
  await openDashboardExtras(page);
  await expect(page.getByPlaceholder("Optional note")).toHaveValue(
    "Unsaved navigation draft",
  );
  await expect(page.getByLabel("Entry amount", { exact: true })).toHaveValue(
    "28.75",
  );
  await page
    .getByRole("button", { name: "Show navigation menu", exact: true })
    .click();
  await page.goBack();
  await expect(
    page.getByRole("button", { name: "Family settings", exact: true }),
  ).not.toBeInViewport();
  await expect(
    page.getByRole("button", { name: "Note and recurring", exact: true }),
  ).toHaveAttribute("aria-expanded", "true");
  await navigateFromMenu(page, "Family settings");
  const area = page.getByRole("button", {
    name: "Toggle budget area Daily Expenses",
    exact: true,
  });
  await expect(area).toBeVisible();
  await area.click();
  const add = page.getByRole("button", {
    name: "+ Add category to Daily Expenses",
    exact: true,
  });
  await expect(add).toBeVisible();
  const addBox = await add.boundingBox(),
    firstCategory = await page
      .getByText("Extra category 0", { exact: true })
      .boundingBox();
  expect(addBox.y + addBox.height).toBeLessThanOrEqual(firstCategory.y);
  await add.click();
  await expect(
    page.getByRole("dialog", { name: "New category", exact: true }),
  ).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("dialog", { name: "New category", exact: true }),
  ).not.toBeVisible();
  await expect(add).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(add).not.toBeVisible();
  await expect(area).toBeVisible();
  await navigateFromMenu(page, "Help");
  await expect(page).toHaveURL(/\/help$/);
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(
    page.getByRole("button", { name: "Note and recurring", exact: true }),
  ).toHaveAttribute("aria-expanded", "false");
  await page.goBack();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(
    page.getByText("Sign out of Family Budget?", { exact: true }),
  ).toHaveCount(0);
  // Repeated Back at the floor must never traverse the saved sign-in history.
  for (let press = 0; press < 5; press++) {
    await page.goBack();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect
      .poll(() => page.evaluate(() => history.state?.familyBudgetUiBack?.kind))
      .toBe("guard");
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await expect(
      page.getByText("Sign out of Family Budget?", { exact: true }),
    ).toHaveCount(0);
  }
  await page.reload();
  await expect(page.getByText("Allowance left", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.goBack();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(
    page.getByRole("dialog", { name: "Sign out confirmation", exact: true }),
  ).toHaveCount(0);
  expect(
    (
      await db
        .collection("entries")
        .where("familyId", "==", owner.familyId)
        .get()
    ).size,
  ).toBe(0);
  expect(
    (
      await db
        .collection("recurringExpenses")
        .where("familyId", "==", owner.familyId)
        .get()
    ).size,
  ).toBe(0);
});

test("recurring fields fit phone and desktop widths and info closes outside or with Back", async ({
  page,
}) => {
  const owner = await seed("recurring-layout");
  await login(page, owner);
  await openDashboardExtras(page);
  await page
    .getByRole("switch", { name: "Recurring transaction", exact: true })
    .check();
  const frequency = page.getByRole("button", {
    name: "Repeat frequency",
    exact: true,
  });
  const duration = page.getByRole("button", {
    name: "Repeat duration",
    exact: true,
  });
  await duration.click();
  await page
    .getByRole("radio", { name: "After a number of entries", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "For how long", exact: true }),
  ).not.toBeVisible();
  await expect(
    page.getByLabel("Total recurring entries", { exact: true }),
  ).toBeVisible();
  for (const width of [320, 360, 430, 1280]) {
    await page.setViewportSize({ width, height: 850 });
    const a = await frequency.boundingBox(),
      b = await duration.boundingBox();
    expect(a.width).toBeGreaterThanOrEqual(140);
    expect(b.x + b.width).toBeLessThanOrEqual(width);
    const floatingLabel = await duration
      .getByText("For how long", { exact: true })
      .boundingBox();
    const selectedLabel = await duration
      .getByText("After a number of entries", { exact: true })
      .boundingBox();
    expect(selectedLabel.y).toBeGreaterThanOrEqual(
      floatingLabel.y + floatingLabel.height,
    );
    expect(selectedLabel.y + selectedLabel.height).toBeLessThanOrEqual(
      b.y + b.height - 4,
    );
    if (width >= 360) expect(Math.abs(a.y - b.y)).toBeLessThan(1);
    else expect(b.y).toBeGreaterThanOrEqual(a.y + a.height);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `test-results/recurring-layout-${width}.png`,
      fullPage: true,
    });
  }
  const infoButton = page.getByRole("button", {
    name: "About recurring transactions",
    exact: true,
  });
  await infoButton.click();
  await page
    .getByRole("button", { name: "Close dialog", exact: true })
    .first()
    .click({ position: { x: 10, y: 10 } });
  await expect(
    page.getByRole("dialog", { name: "Recurring", exact: true }),
  ).not.toBeVisible();
  await infoButton.click();
  await page.goBack();
  await expect(
    page.getByRole("dialog", { name: "Recurring", exact: true }),
  ).not.toBeVisible();
  await expect(duration).toContainText("After a number of entries");
});
async function createSchedule(
  page,
  owner,
  { date = "2032-01-31", amount = "25.40" } = {},
) {
  await login(page, owner);
  await page.getByLabel("Entry amount", { exact: true }).fill(amount);
  await page.getByLabel("Entry date", { exact: true }).fill(date);
  await openDashboardExtras(page);
  const toggle = page.getByRole("switch", {
    name: "Recurring transaction",
    exact: true,
  });
  if (!(await toggle.isChecked())) await toggle.check();
  await expect(
    page.getByLabel("Repeat frequency", { exact: true }),
  ).toContainText("Monthly");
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
async function manage(page) {
  await openDashboardExtras(page);
  await page
    .getByRole("button", { name: "Manage recurring expenses", exact: true })
    .click();
  await expect(
    page.getByText("Upcoming recurring forecast", { exact: true }),
  ).toBeVisible();
}
async function regularMember(owner, tag) {
  const uid = `recui-${run}-${tag}`,
    email = `${uid}@example.test`,
    password = "EmulatorOnly123!";
  await auth.createUser({ uid, email, password, emailVerified: true });
  await db
    .doc(`users/${uid}`)
    .set({ email, activeFamilyId: owner.familyId, role: "member" });
  await db.doc(`familyMembers/${owner.familyId}_${uid}`).set({
    familyId: owner.familyId,
    userId: uid,
    email,
    role: "member",
    status: "active",
  });
  return { uid, email, password, familyId: owner.familyId };
}
test("regular members use default transaction types without expense categories and keep the accounting correct", async ({
  page,
}) => {
  const owner = await seed("types"),
    member = await regularMember(owner, "types-member");
  // This accounting fixture has an explicitly confirmed full-month plan.
  const trackingStart = await page.evaluate(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  });
  await db
    .doc(`families/${owner.familyId}`)
    .update({ budgetTrackingStartDate: trackingStart });
  await login(page, member);
  const result = [];
  for (const [label, amount, type] of [
    ["Grocery", "40", "expense"],
    ["Income", "50", "income"],
    ["Refund", "5", "refund"],
    ["Cashback", "2", "cashback"],
  ]) {
    await choose(page, label);
    await page.getByLabel("Entry amount", { exact: true }).fill(amount);
    await expect(page.getByLabel("Entry amount", { exact: true })).toHaveValue(
      amount,
    );
    await page.getByRole("button", { name: "Add entry", exact: true }).click();
    await expect(page.getByLabel("Entry amount", { exact: true })).toHaveValue(
      "",
    );
    const items = await db
      .collection("entries")
      .where("familyId", "==", owner.familyId)
      .where("type", "==", type)
      .get();
    expect(items.size).toBe(1);
    expect(items.docs[0].data().amount).toBe(Number(amount));
    if (type !== "expense") expect(items.docs[0].data().categoryId).toBe("");
    const expectedSpending = type === "expense" || type === "income" ? 40 : 35;
    const days = await page.evaluate(() => {
      const d = new Date();
      return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    });
    await expect
      .poll(async () =>
        Number(
          await page
            .getByRole("progressbar", {
              name: "Monthly budget used",
              exact: true,
            })
            .getAttribute("aria-valuenow"),
        ),
      )
      .toBeCloseTo((expectedSpending / (30 * days)) * 100, 5);
    result.push(
      Number(
        await page
          .getByRole("progressbar", {
            name: "Monthly budget used",
            exact: true,
          })
          .getAttribute("aria-valuenow"),
      ),
    );
  }
  expect(result[1]).toBeCloseTo(result[0], 5);
  expect(result[2]).toBeLessThan(result[1]);
  expect(result[3]).toBeCloseTo(result[2], 5);
  expect(
    (
      await db
        .collection("categories")
        .where("familyId", "==", owner.familyId)
        .get()
    ).size,
  ).toBe(1);
  await expect(page.getByText("+$50.00", { exact: true })).toBeVisible();
});
test("admins manage only expense categories and a mandatory recurrence flag keeps the Monthly period enabled", async ({
  page,
}) => {
  const owner = await seed("required-period");
  await db.doc(`categories/${owner.familyId}-old-income`).set({
    familyId: owner.familyId,
    budgetAreaId: `${owner.familyId}-area`,
    name: "Legacy wages",
    type: "income",
    isArchived: false,
  });
  await login(page, owner);
  await page.goto("/settings");
  await expect(
    page.getByRole("button", {
      name: "Category actions for Legacy wages",
      exact: true,
    }),
  ).toHaveCount(0);
  await page
    .getByRole("button", {
      name: "Toggle budget area Daily Expenses",
      exact: true,
    })
    .click();
  await page.getByRole("button", { name: /Add category to / }).click();
  await expect(
    page.getByRole("radio", { name: "Income", exact: true }),
  ).toHaveCount(0);
  await page.getByLabel("Category name", { exact: true }).fill("Subscriptions");
  await page
    .getByRole("switch", {
      name: "Require recurring transactions",
      exact: true,
    })
    .check();
  await page.getByRole("button", { name: "Add category", exact: true }).click();
  await expect(
    page.getByRole("button", {
      name: "Category actions for Subscriptions",
      exact: true,
    }),
  ).toBeVisible();
  const cats = await db
    .collection("categories")
    .where("familyId", "==", owner.familyId)
    .where("name", "==", "Subscriptions")
    .get();
  expect(cats.size).toBe(1);
  expect(cats.docs[0].data().requiresRecurrence).toBe(true);
  expect(cats.docs[0].data().type).toBe("expense");
  await page.goto("/dashboard");
  await expect(page.getByLabel("Entry amount", { exact: true })).toBeVisible();
  await choose(page, "Subscriptions");
  await openDashboardExtras(page);
  const toggle = page.getByRole("switch", {
    name: "Recurring transaction",
    exact: true,
  });
  await expect(toggle).toBeChecked();
  await expect(toggle).toBeDisabled();
  await expect(
    page.getByLabel("Repeat frequency", { exact: true }),
  ).toContainText("Monthly");
  await page.getByLabel("Entry amount", { exact: true }).fill("10");
  await expect(page.getByLabel("Entry amount", { exact: true })).toHaveValue(
    "10",
  );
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
  await expect(toggle).toBeChecked();
  await expect(
    page.getByLabel("Repeat frequency", { exact: true }),
  ).toBeVisible();
  expect(
    (await db.doc(`categories/${owner.familyId}-old-income`).get()).data().type,
  ).toBe("income");
  expect(
    (
      await db
        .collection("recurringExpenses")
        .where("familyId", "==", owner.familyId)
        .get()
    ).size,
  ).toBe(1);
});
test("all family members can end and restart the same schedule with a new future amount and no backfill", async ({
  page,
}) => {
  const owner = await seed("restart"),
    member = await regularMember(owner, "restart-member");
  const rule = await createSchedule(page, owner);
  await page.evaluate(() => localStorage.clear());
  await login(page, member);
  await manage(page);
  await page
    .getByRole("button", { name: "End Recurring Expense", exact: true })
    .click();
  const end = page.getByRole("dialog", {
    name: "End recurring transaction?",
    exact: true,
  });
  await expect(
    end.getByText(/Your existing transaction history will remain unchanged/),
  ).toBeVisible();
  await end.getByRole("button", { name: "Confirm end", exact: true }).click();
  await expect(page.getByText("Ended", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Restart", exact: true }).click();
  const restart = page.getByRole("dialog", {
    name: "Restart recurring transaction?",
    exact: true,
  });
  await restart
    .getByLabel("Future recurring amount", { exact: true })
    .fill("35.50");
  await expect(restart.getByText(/until you end it/)).toContainText("$35.50");
  await restart
    .getByRole("button", { name: "Confirm restart", exact: true })
    .click();
  await expect(
    page.getByText("Active · Next: 2032-01-31", { exact: true }),
  ).toBeVisible();
  const saved = (await rule.ref.get()).data();
  expect(saved.amountCents).toBe(3550);
  expect(saved.state).toBe("active");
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
  ).toBe(0);
});
test("editing a future cadence preserves the already generated first transaction", async ({
  page,
}) => {
  const owner = await seed("edit-future");
  const today = await page.evaluate(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
  const rule = await createSchedule(page, owner, { date: today, amount: "10" });
  const oldEntry = (
    await db.collection("entries").where("familyId", "==", owner.familyId).get()
  ).docs[0];
  const oldData = oldEntry.data();
  await manage(page);
  await page
    .getByRole("button", { name: "Edit future transactions", exact: true })
    .click();
  const edit = page.getByRole("dialog", {
    name: "Edit future transactions",
    exact: true,
  });
  await edit.getByLabel("Future recurring amount", { exact: true }).fill("29");
  await edit
    .getByLabel("Future recurrence period", { exact: true })
    .selectOption("weekly");
  await edit
    .getByLabel("Next recurring date", { exact: true })
    .fill("2032-01-07");
  await edit
    .getByLabel("Recurring description", { exact: true })
    .fill("Updated renewal");
  await edit
    .getByRole("button", { name: "Save future changes", exact: true })
    .click();
  await expect(
    page.getByText("Updated renewal", { exact: true }),
  ).toBeVisible();
  expect((await rule.ref.get()).data().amountCents).toBe(2900);
  expect((await rule.ref.get()).data().frequency).toBe("weekly");
  expect((await oldEntry.ref.get()).data()).toEqual(oldData);
});
test("required-receipt recurring items stay pending and a saved original adds the transaction exactly once", async ({
  page,
}) => {
  const owner = await seed("pending");
  await db.doc(`receiptAccess/${owner.uid}`).set({ administrator: true });
  await db
    .doc(`categories/${owner.familyId}-category`)
    .update({ requiresReceipt: true, requiresRecurrence: true });
  const today = await page.evaluate(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
  await createSchedule(page, owner, { date: today, amount: "19" });
  expect(
    (
      await db
        .collection("entries")
        .where("familyId", "==", owner.familyId)
        .get()
    ).size,
  ).toBe(0);
  await manage(page);
  await expect(
    page.getByText("Pending receipts", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: "Attach receipt to pending entry",
      exact: true,
    })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "Complete pending receipt",
    exact: true,
  });
  await expect(
    dialog.getByRole("button", {
      name: "Add entry with saved receipt",
      exact: true,
    }),
  ).toBeDisabled();
  const sharp = backend("sharp"),
    bytes = await sharp({
      create: { width: 2, height: 2, channels: 3, background: "red" },
    })
      .png()
      .toBuffer();
  const chooser = page.waitForEvent("filechooser");
  await dialog
    .getByRole("button", { name: "Choose a photo", exact: true })
    .click();
  await (
    await chooser
  ).setFiles({ name: "receipt.png", mimeType: "image/png", buffer: bytes });
  await expect(
    page.getByText(
      "Receipt saved and transaction added. Budget totals have been refreshed.",
      { exact: true },
    ),
  ).toBeVisible({ timeout: 30000 });
  const entries = await db
    .collection("entries")
    .where("familyId", "==", owner.familyId)
    .get();
  expect(entries.size).toBe(1);
  expect(entries.docs[0].data().amount).toBe(19);
  expect(entries.docs[0].data().receiptId).toBeTruthy();
});
test("legacy non-expense category references and archived labels survive transaction edits", async ({
  page,
}) => {
  const owner = await seed("legacy-edit");
  const categoryId = `${owner.familyId}-old-income`,
    entryId = `${owner.familyId}-legacy-entry`;
  await db.doc(`categories/${categoryId}`).set({
    familyId: owner.familyId,
    budgetAreaId: `${owner.familyId}-area`,
    name: "Legacy sales",
    type: "income",
    isArchived: true,
  });
  await db.doc(`entries/${entryId}`).set({
    familyId: owner.familyId,
    userId: owner.uid,
    budgetAreaId: `${owner.familyId}-area`,
    categoryId,
    type: "income",
    amount: 88,
    note: "Old note",
    date: "2026-11-01",
    createdAt: new Date(),
  });
  await login(page, owner);
  await expect(page.getByText("Legacy sales", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Entry actions", exact: true })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Edit this entry", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Entry category", exact: true }),
  ).toContainText("Income");
  await openDashboardExtras(page);

  await page
    .getByPlaceholder("Optional note", { exact: true })
    .fill("Edited legacy note");
  await page.getByRole("button", { name: "Update entry", exact: true }).click();
  await expect
    .poll(async () => (await db.doc(`entries/${entryId}`).get()).data().note)
    .toBe("Edited legacy note");
  const data = (await db.doc(`entries/${entryId}`).get()).data();
  expect(data.categoryId).toBe(categoryId);
  expect(data.type).toBe("income");
  expect(data.amount).toBe(88);
  expect(
    (await db.doc(`categories/${categoryId}`).get()).data().isArchived,
  ).toBe(true);
});
