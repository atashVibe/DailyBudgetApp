import { dismissQuickStartAutomatically } from "./quick-start-test-helper.mjs";
import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await dismissQuickStartAutomatically(page);
});
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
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
    `invitation-ui-${run}`,
  );
  auth = getAuth(app);
  db = getFirestore(app);
});
test.afterAll(async () => {
  if (app) await deleteApp(app);
});
test.beforeEach(({ baseURL }) => expect(baseURL).toBe("http://localhost:8093"));

test("confirmed tracking start drives the simplified dashboard without altering historical entries", async ({
  page,
  browser,
}) => {
  await page.clock.setFixedTime(new Date("2026-07-15T12:00:00"));
  const owner = await seed("tracking-start");
  const existing = [
    ["old", "2026-07-09", "expense", 900, `${owner.familyId}-area`],
    ["tracked", "2026-07-10", "expense", 60, `${owner.familyId}-area`],
    ["refund", "2026-07-15", "refund", 10, `${owner.familyId}-area`],
    ["other", "2026-07-15", "expense", 100, "other-tracking-area"],
    ["future", "2026-07-16", "expense", 40, `${owner.familyId}-area`],
  ];
  for (const [id, date, type, amount, budgetAreaId] of existing)
    await db.doc(`entries/${owner.uid}-${id}`).set({
      familyId: owner.familyId,
      userId: owner.uid,
      budgetAreaId,
      date,
      type,
      amount,
      note: "Preserve original",
      categoryId: `${owner.familyId}-category`,
    });
  await login(page, owner);
  const overview = page.getByTestId("budget-overview-card");
  const finances = page.getByTestId("overall-financial-summary");
  await expect(overview).toContainText("Not Set");
  expect(
    (await db.doc(`families/${owner.familyId}`).get()).data()
      .budgetTrackingStartDate,
  ).toBeUndefined();
  await page
    .getByLabel("Budget tracking start date", { exact: true })
    .fill("2026-07-10");
  await page
    .getByRole("button", { name: "Confirm start date", exact: true })
    .click();
  await expect(overview.getByText("$130.00", { exact: true })).toBeVisible();
  await expect(overview.getByTestId("budget-time-indicator")).toHaveAttribute(
    "aria-label",
    /27.3%/,
  );
  await expect(finances.getByTestId("daily-budget-figures")).toContainText(
    "$660.00",
  );
  await expect(finances.getByTestId("daily-budget-figures")).toContainText(
    "$50.00",
  );
  await expect(finances).toContainText("$1,090.00");
  const cards = [
    overview,
    page.getByTestId("new-entry-card"),
    page.getByTestId("recent-entries-card"),
    finances,
  ];
  const boxes = await Promise.all(cards.map((card) => card.boundingBox()));
  for (let index = 1; index < boxes.length; index++)
    expect(boxes[index].y).toBeGreaterThanOrEqual(
      boxes[index - 1].y + boxes[index - 1].height,
    );
  await page
    .getByRole("button", { name: "Budget period", exact: true })
    .click();
  await page.getByRole("button", { name: "This year", exact: true }).click();
  await expect(overview.getByText("$130.00", { exact: true })).toBeVisible();
  await expect(finances.getByTestId("daily-budget-figures")).toContainText(
    "$5,250.00",
  );
  await page
    .getByRole("button", { name: "Edit start date", exact: true })
    .click();
  await page
    .getByLabel("Budget tracking start date", { exact: true })
    .fill("2026-07-01");
  await page
    .getByRole("button", { name: "Save start date", exact: true })
    .click();
  await expect(overview.getByText("-$500.00", { exact: true })).toBeVisible();
  await page.reload();
  await expect(overview.getByText("-$500.00", { exact: true })).toBeVisible();
  const family = (await db.doc(`families/${owner.familyId}`).get()).data();
  expect(family.budgetTrackingStartDate).toBe("2026-07-01");
  await page
    .getByTestId("new-entry-card")
    .screenshot({ path: test.info().outputPath("new-entry-reference.png") });
  await page
    .getByTestId("recent-entries-card")
    .screenshot({
      path: test.info().outputPath("recent-entries-reference.png"),
    });
  for (const [id, date, type, amount] of existing) {
    const stored = (await db.doc(`entries/${owner.uid}-${id}`).get()).data();
    expect([stored.date, stored.type, stored.amount, stored.note]).toEqual([
      date,
      type,
      amount,
      "Preserve original",
    ]);
  }
  const member = await seed("tracking-member", false);
  await db.doc(`users/${member.uid}`).set({
    activeFamilyId: owner.familyId,
    role: "member",
    email: member.email,
  });
  await db.doc(`familyMembers/${owner.familyId}_${member.uid}`).set({
    familyId: owner.familyId,
    userId: member.uid,
    role: "member",
    status: "active",
    email: member.email,
  });
  const context = await invitationContext(browser);
  const regular = await context.newPage();
  try {
    await regular.clock.setFixedTime(new Date("2026-07-15T12:00:00"));
    await login(regular, member);
    await expect(regular.getByTestId("budget-overview-card")).toContainText(
      "-$500.00",
    );
    await expect(
      regular.getByRole("button", { name: "Edit start date", exact: true }),
    ).toHaveCount(0);
    await expect(
      regular.getByLabel("Budget tracking start date", { exact: true }),
    ).toHaveCount(0);
  } finally {
    await context.close();
  }
});
async function seed(tag, withFamily = true) {
  const uid = `invui-${run}-${tag}`,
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
async function invitationContext(browser) {
  const { viewport, userAgent, isMobile, hasTouch, deviceScaleFactor } =
    test.info().project.use;
  const context = await browser.newContext({
    viewport,
    userAgent,
    isMobile,
    hasTouch,
    deviceScaleFactor,
    ignoreHTTPSErrors: true,
  });
  context.on("page", (page) => {
    void dismissQuickStartAutomatically(page).catch(() => {});
  });
  return context;
}
async function fullyInView(page, locator) {
  await expect
    .poll(async () => {
      const box = await locator.boundingBox();
      const height = await page.evaluate(() => window.innerHeight);
      return Boolean(box && box.y >= 0 && box.y + box.height <= height);
    })
    .toBe(true);
}
async function emailInvitation(page, owner, recipient) {
  await login(page, owner);
  await page.goto("/settings", { waitUntil: "domcontentloaded" });
  await page
    .getByTestId("family-invitation-action")
    .getByRole("button", { name: "Invite family member", exact: true })
    .click();
  await page.getByLabel("Invitation email", { exact: true }).fill(recipient);
  const sent = page.waitForResponse(
    (response) =>
      response.url() === "http://localhost:8791/invitations" &&
      response.request().method() === "POST",
  );
  await page
    .getByRole("button", { name: "Send invitation email", exact: true })
    .click();
  const response = await sent;
  expect(response.status()).toBe(200);
  const invitation = await response.json();
  expect(invitation.status).toBe("accepted");
  await expect(page.getByText(invitation.code, { exact: true })).toBeVisible();
  const mailbox = await db
    .collection("invitationTestMail")
    .where("to", "==", recipient)
    .get();
  expect(mailbox.size).toBe(1);
  expect(mailbox.docs[0].data().text).toContain(invitation.code);
  expect(mailbox.docs[0].data().text).toContain(invitation.joinUrl);
  return invitation;
}
test("free-family receipt viewers expose Premium details without enabling checkout or changing entitlement", async ({
  page,
}) => {
  const owner = await seed("premium");
  await login(page, owner);
  await page.goto("/receipts", { waitUntil: "domcontentloaded" });
  await page
    .getByRole("button", { name: "Upgrade family to Premium", exact: true })
    .click();
  await expect(
    page.getByText("Family Premium", { exact: true }).last(),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Purchases coming soon", exact: true }),
  ).toBeDisabled();
  await expect(page.getByText(/30-day grace period/)).toBeVisible();
  await expect(page.getByText(/Budget entries remain/)).toBeVisible();
  const plan =
    (await db.doc(`receiptFamilyAccess/${owner.familyId}`).get()).data() || {};
  expect(plan.plan || "free").toBe("free");
  expect(plan.subscriptionStatus).not.toBe("active");
  expect(
    (await db.doc(`receiptAccess/${owner.uid}`).get()).data()?.administrator,
  ).not.toBe(true);
  await page
    .getByRole("button", { name: "Back to family receipts", exact: true })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Upgrade family to Premium",
      exact: true,
    }),
  ).toBeVisible();
});
test("SMTP authentication failure clearly reports unsent email and preserves a single shareable invitation on retry", async ({
  page,
}) => {
  const owner = await seed("smtp-failure");
  const recipient = `smtp-auth-failure-${run}@example.test`;
  await login(page, owner);
  await page.goto("/invite-family", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Invitation email", { exact: true }).fill(recipient);
  const send = async () => {
    const response = page.waitForResponse(
      (r) =>
        r.url() === "http://localhost:8791/invitations" &&
        r.request().method() === "POST",
    );
    await page
      .getByRole("button", { name: "Send invitation email", exact: true })
      .click();
    const result = await response;
    expect(result.status()).toBe(200);
    return result.json();
  };
  const first = await send();
  expect(first.status).toBe("failed");
  expect(first.failure).toBe("email-setup");
  await expect(page.getByRole("alert")).toContainText("Email was not sent.");
  await expect(page.getByText(first.code, { exact: true })).toBeVisible();
  await expect(page.getByText(/Invitation emailed to/)).toHaveCount(0);
  const retry = await send();
  expect(retry.code).toBe(first.code);
  expect(retry.status).toBe("failed");
  const jobs = await db
    .collection("invitationDeliveries")
    .where("familyId", "==", owner.familyId)
    .get();
  expect(jobs.size).toBe(1);
  expect(jobs.docs[0].data().failure).toBe("email-setup");
  expect(
    (
      await db
        .collection("invitationTestMail")
        .where("to", "==", recipient)
        .get()
    ).empty,
  ).toBe(true);
});

test("emailed code and link survive Google sign-in; joining is explicit and email-bound", async ({
  page,
  browser,
}) => {
  const owner = await seed("google-link"),
    recipient = `invitee-google-${run}@example.test`;
  const invitation = await emailInvitation(page, owner, recipient);
  // Retrying the same UI request does not email another code.
  await page
    .getByRole("button", { name: "Send invitation email", exact: true })
    .click();
  await expect(page.getByText(invitation.code, { exact: true })).toBeVisible();
  expect(
    (
      await db
        .collection("invitationTestMail")
        .where("to", "==", recipient)
        .get()
    ).size,
  ).toBe(1);
  const context = await invitationContext(browser);
  const invited = await context.newPage();
  try {
    await invited.goto(`/join-invitation?code=${invitation.code}`, {
      waitUntil: "domcontentloaded",
    });
    await invited
      .getByRole("button", { name: "Sign in to join", exact: true })
      .click();
    const google = invited.getByRole("button", {
      name: "Continue with Google",
      exact: true,
    });
    await expect(google).toBeEnabled({ timeout: 30000 });
    const opened = invited.waitForEvent("popup");
    await google.click();
    const popup = await opened;
    await expect(popup).toHaveURL(
      /^http:\/\/localhost:9099\/emulator\/auth\/handler/,
    );
    await popup.waitForLoadState("domcontentloaded");
    await popup.getByText("Add new account", { exact: true }).click();
    await popup.locator("#email-input").fill(recipient);
    await popup.locator("#display-name-input").fill("Invited Google User");
    await popup.getByRole("button", { name: /Sign in with/ }).click();
    await expect(
      invited
        .getByText(`Invitation code: ${invitation.code}`, { exact: true })
        .filter({ visible: true }),
    ).toBeVisible();
    const user = await auth.getUserByEmail(recipient);
    expect((await db.doc(`users/${user.uid}`).get()).exists).toBe(false);
    await invited
      .getByRole("button", { name: "Join this family", exact: true })
      .click();
    await expect(
      invited.getByText("Budget overview", { exact: true }),
    ).toBeVisible();
    const profile = (await db.doc(`users/${user.uid}`).get()).data();
    expect(profile.activeFamilyId).toBe(owner.familyId);
    expect(profile.role).toBe("member");
    const member = (
      await db.doc(`familyMembers/${owner.familyId}_${user.uid}`).get()
    ).data();
    expect(member.status).toBe("active");
  } finally {
    await context.close();
  }
});
test("password signup from an invitation grants no family access until email is verified", async ({
  page,
  browser,
}) => {
  const owner = await seed("password-link"),
    recipient = `invitee-password-${run}@example.test`;
  const invitation = await emailInvitation(page, owner, recipient);
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  const invited = await context.newPage();
  try {
    await invited.goto(`/join-invitation?code=${invitation.code}`, {
      waitUntil: "domcontentloaded",
    });
    await invited
      .getByRole("button", { name: "Create an account to join", exact: true })
      .click();
    await expect(
      invited.getByPlaceholder("Enter 8-digit invitation code"),
    ).toHaveValue(invitation.code);
    await invited
      .getByPlaceholder("Enter your email", { exact: true })
      .fill(recipient);
    await invited
      .getByPlaceholder("Create a password", { exact: true })
      .fill("EmulatorOnly123!");
    await invited
      .getByPlaceholder("Confirm your password", { exact: true })
      .fill("EmulatorOnly123!");
    await invited
      .getByRole("button", { name: "Create account", exact: true })
      .click();
    await expect(
      invited.getByRole("button", {
        name: "Email me a verification link",
        exact: true,
      }),
    ).toBeVisible();
    const user = await auth.getUserByEmail(recipient);
    expect(user.emailVerified).toBe(false);
    expect((await db.doc(`users/${user.uid}`).get()).exists).toBe(false);
    await expect(
      invited.getByRole("button", { name: "Join this family", exact: true }),
    ).toBeDisabled();
    await invited
      .getByRole("button", {
        name: "Email me a verification link",
        exact: true,
      })
      .click();
    await expect(invited.getByText(/Verification email sent/)).toBeVisible();
    const response = await fetch(
      "http://localhost:9099/emulator/v1/projects/demo-dailybudget-receipts/oobCodes",
    );
    const oob = (await response.json()).oobCodes.find(
      (item) => item.email === recipient && item.requestType === "VERIFY_EMAIL",
    );
    expect(oob).toBeTruthy();
    const applied = await fetch(
      "http://localhost:9099/identitytoolkit.googleapis.com/v1/accounts:update?key=demo-only-key",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ oobCode: oob.oobCode }),
      },
    );
    expect(applied.ok).toBe(true);
    await invited
      .getByRole("button", { name: "I verified my email", exact: true })
      .click();
    await expect(
      invited.getByRole("button", { name: "Join this family", exact: true }),
    ).toBeEnabled();
    await invited
      .getByRole("button", { name: "Join this family", exact: true })
      .click();
    await expect(
      invited.getByText("Budget overview", { exact: true }),
    ).toBeVisible();
    expect(
      (await db.doc(`users/${user.uid}`).get()).data().activeFamilyId,
    ).toBe(owner.familyId);
  } finally {
    await context.close();
  }
});
test("another verified account cannot use an invitation meant for someone else", async ({
  page,
}) => {
  const owner = await seed("wrong-owner"),
    wrong = await seed("wrong-recipient", false);
  const invitation = await emailInvitation(
    page,
    owner,
    `someone-else-${run}@example.test`,
  );
  await page.context().clearCookies();
  await page.evaluate(() => localStorage.clear());
  await login(page, wrong, invitation.code);
  await page
    .getByRole("button", { name: "Join this family", exact: true })
    .click();
  await expect(
    page.getByText(/invalid or has already been used/),
  ).toBeVisible();
  expect((await db.doc(`users/${wrong.uid}`).get()).exists).toBe(false);
});
test("new-family creation is atomic and a failed signup cannot delete an existing signed-in account", async ({
  page,
  browser,
}) => {
  const owner = await seed("signup-protection");
  await login(page, owner);
  await page.goto("/signup", { waitUntil: "load" });
  await page.getByText("Start family", { exact: true }).click();
  await page
    .getByPlaceholder("Example: Smith Family")
    .fill("Must not be created");
  await page
    .getByPlaceholder("Enter your email", { exact: true })
    .fill(owner.email);
  await page
    .getByPlaceholder("Create a password", { exact: true })
    .fill(owner.password);
  await page
    .getByPlaceholder("Confirm your password", { exact: true })
    .fill(owner.password);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(
    page.getByText(/already.*use|already.*registered/i),
  ).toBeVisible();
  expect((await auth.getUser(owner.uid)).email).toBe(owner.email);
  expect((await db.doc(`families/${owner.familyId}`).get()).exists).toBe(true);
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  const fresh = await context.newPage();
  try {
    const recipient = `new-family-${run}@example.test`;
    await fresh.goto("/signup", { waitUntil: "load" });
    await fresh.getByText("Start family", { exact: true }).click();
    await fresh
      .getByPlaceholder("Example: Smith Family")
      .fill("Atomic signup family");
    await fresh
      .getByPlaceholder("Enter your email", { exact: true })
      .fill(recipient);
    await fresh
      .getByPlaceholder("Create a password", { exact: true })
      .fill(owner.password);
    await fresh
      .getByPlaceholder("Confirm your password", { exact: true })
      .fill(owner.password);
    await fresh
      .getByRole("button", { name: "Create account", exact: true })
      .click();
    await expect(
      fresh.getByText("Set up your family", { exact: true }),
    ).toBeVisible();
    await fresh.getByRole("button", { name: "Continue", exact: true }).click();
    await fresh
      .getByRole("textbox", { name: "Daily family budget", exact: true })
      .fill("42.50");
    await fresh.getByRole("button", { name: "Continue", exact: true }).click();
    await fresh.getByRole("button", { name: "Continue", exact: true }).click();
    await fresh
      .getByRole("button", { name: "Save setup", exact: true })
      .click();
    await expect(
      fresh.getByText("Budget overview", { exact: true }),
    ).toBeVisible({ timeout: 30000 });
    const user = await auth.getUserByEmail(recipient);
    const profile = (await db.doc(`users/${user.uid}`).get()).data();
    const family = (
      await db.doc(`families/${profile.activeFamilyId}`).get()
    ).data();
    expect(family.dailyBudget).toBe(42.5);
    expect(family.setup.incomeSources).toEqual([]);
    expect(family.setup.useBusiness).toBe(false);
    expect(
      (
        await db
          .collection("budgetAreas")
          .where("familyId", "==", profile.activeFamilyId)
          .get()
      ).docs.map((area) => area.data().name),
    ).toEqual(["Daily Expenses"]);
    expect(
      (await db.doc(`families/${profile.activeFamilyId}`).get()).data()
        .createdBy,
    ).toBe(user.uid);
    expect(
      (
        await db
          .doc(`familyMembers/${profile.activeFamilyId}_${user.uid}`)
          .get()
      ).data().role,
    ).toBe("admin");
  } finally {
    await context.close();
  }
});

test("a signed-in account without a profile can create its initial family atomically", async ({
  page,
}) => {
  const account = await seed("family-setup", false);
  await page.goto("/login", { waitUntil: "domcontentloaded" });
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
  await expect(page.getByText("Family setup", { exact: true })).toBeVisible();
  await page.getByText("Start family", { exact: true }).click();
  await page
    .getByPlaceholder("Example: Smith Family")
    .fill("Atomic setup family");
  await page
    .getByRole("button", { name: "Create family", exact: true })
    .click();
  await expect(
    page.getByText("Set up your family", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Set up later", exact: true }).click();
  await expect(
    page.getByText("Budget overview", { exact: true }),
  ).toBeVisible();
  const profile = (await db.doc(`users/${account.uid}`).get()).data();
  expect(
    (await db.doc(`families/${profile.activeFamilyId}`).get()).data().createdBy,
  ).toBe(account.uid);
  expect(
    (
      await db
        .collection("families")
        .where("createdBy", "==", account.uid)
        .get()
    ).size,
  ).toBe(1);
  const areas = await db
    .collection("budgetAreas")
    .where("familyId", "==", profile.activeFamilyId)
    .get();
  expect(areas.docs.map((area) => area.data().name)).toEqual([
    "Daily Expenses",
  ]);
  expect(
    (
      await db
        .collection("categories")
        .where("familyId", "==", profile.activeFamilyId)
        .get()
    ).size,
  ).toBe(8);
});

test("new admins save a monthly income plan, daily budget and named business without transactions or duplicate categories", async ({
  page,
  context,
}) => {
  test.setTimeout(180000);
  const account = await seed("guided-admin", false);
  await page.setViewportSize({ width: 360, height: 800 });
  await login(page, account, undefined, "Family setup");
  await page.getByText("Start family", { exact: true }).click();
  await page.getByPlaceholder("Example: Smith Family").fill("Guided family");
  await page
    .getByRole("button", { name: "Create family", exact: true })
    .click();
  await expect(
    page.getByText("Set up your family", { exact: true }),
  ).toBeVisible();
  const familyId = (await db.doc(`users/${account.uid}`).get()).data()
    .activeFamilyId;
  await page.reload();
  await expect(
    page.getByText("Plan your income", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("switch", { name: "Add expected monthly income", exact: true })
    .check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("each income source");
  await page
    .getByRole("textbox", { name: "Income source 1 name", exact: true })
    .fill("Salary");
  await page
    .getByRole("textbox", {
      name: "Income source 1 monthly amount",
      exact: true,
    })
    .fill("4200.25");
  await page
    .getByRole("button", { name: "Add income source", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Income source 2 name", exact: true })
    .fill("Freelance");
  await page
    .getByRole("textbox", {
      name: "Income source 2 monthly amount",
      exact: true,
    })
    .fill("800.50");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const daily = page.getByRole("textbox", {
    name: "Daily family budget",
    exact: true,
  });
  await daily.fill("0");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("greater than zero");
  await daily.fill("65.75");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByRole("switch", { name: "Use for a business too", exact: true })
    .check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("name of your business");
  await page
    .getByRole("textbox", { name: "Business name", exact: true })
    .fill("Mia Studio");
  await expect(
    page.getByText(/Admins can add, rename, archive and choose icons/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByTestId("family-setup-review")).toContainText(
    "$5000.75",
  );
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Business name", exact: true }),
  ).toHaveValue("Mia Studio");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.screenshot({
    path: test.info().outputPath("admin-setup-review-360.png"),
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await context.setOffline(true);
  await page.getByRole("button", { name: "Save setup", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "answers are still here",
    { timeout: 45000 },
  );
  expect(
    (await db.doc(`families/${familyId}`).get()).data().setup.version,
  ).toBe(0);
  expect(
    (await db.collection("budgetAreas").where("familyId", "==", familyId).get())
      .size,
  ).toBe(0);
  await context.setOffline(false);
  await page.getByRole("button", { name: "Save setup", exact: true }).click();
  await expect(
    page.getByText("Budget overview", { exact: true }),
  ).toBeVisible();
  let family = (await db.doc(`families/${familyId}`).get()).data();
  expect(family.dailyBudget).toBe(65.75);
  expect(family.setup.incomeSources).toEqual([
    { name: "Salary", monthlyAmount: 4200.25 },
    { name: "Freelance", monthlyAmount: 800.5 },
  ]);
  const areaId = family.setup.businessAreaId;
  const areas = await db
    .collection("budgetAreas")
    .where("familyId", "==", familyId)
    .get();
  expect(areas.docs.map((area) => area.data().name).sort()).toEqual([
    "Daily Expenses",
    "Mia Studio",
  ]);
  const categories = await db
    .collection("categories")
    .where("familyId", "==", familyId)
    .get();
  expect(categories.size).toBe(15);
  expect(
    categories.docs
      .filter((category) => category.data().budgetAreaId === areaId)
      .map((category) => category.data().name)
      .sort(),
  ).toEqual([
    "Advertising",
    "Assets",
    "Commissions",
    "Other Expense",
    "Subscriptions",
    "Supplies",
    "Travel",
  ]);
  expect(
    (await db.collection("entries").where("familyId", "==", familyId).get())
      .size,
  ).toBe(0);
  const supplies = categories.docs.find(
    (category) => category.data().name === "Supplies",
  );
  await supplies.ref.update({ name: "Custom Supplies" });
  await db.doc(`budgetAreas/${areaId}`).update({ isArchived: true });
  await page.goto("/settings");
  await page
    .getByRole("button", { name: "Family setup and income plan", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Income source 1 name", exact: true }),
  ).toHaveValue("Salary");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Daily family budget", exact: true }),
  ).toHaveValue("65.75");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Business name", exact: true }),
  ).toHaveValue("Mia Studio");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Save setup", exact: true }).click();
  await expect(
    page.getByText("Budget overview", { exact: true }),
  ).toBeVisible();
  family = (await db.doc(`families/${familyId}`).get()).data();
  expect(family.setup.businessAreaId).toBe(areaId);
  expect(
    (await db.collection("budgetAreas").where("familyId", "==", familyId).get())
      .size,
  ).toBe(2);
  expect(
    (await db.collection("categories").where("familyId", "==", familyId).get())
      .size,
  ).toBe(15);
  expect((await supplies.ref.get()).data().name).toBe("Custom Supplies");
  expect((await db.doc(`budgetAreas/${areaId}`).get()).data().isArchived).toBe(
    true,
  );
  await page.reload();
  await expect(
    page.getByText("Budget overview", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Set up your family", { exact: true }),
  ).toHaveCount(0);
});

test("members can use searchable Help but cannot open admin setup or change family answers", async ({
  page,
}) => {
  const owner = await seed("help-owner");
  const member = await seed("help-member", false);
  await db.doc(`families/${owner.familyId}`).update({ setup: { version: 0 } });
  await db.doc(`users/${member.uid}`).set({
    activeFamilyId: owner.familyId,
    role: "member",
    email: member.email,
  });
  await db.doc(`familyMembers/${owner.familyId}_${member.uid}`).set({
    familyId: owner.familyId,
    userId: member.uid,
    role: "member",
    status: "active",
    email: member.email,
  });
  await page.setViewportSize({ width: 360, height: 800 });
  await login(page, member);
  await page.goto("/admin-setup");
  await expect(
    page.getByText("Budget overview", { exact: true }),
  ).toBeVisible();
  await page.goto("/settings");
  await expect(
    page.getByText("Family settings", { exact: true }).last(),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Family setup and income plan",
      exact: true,
    }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Help", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Search help", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: "Understand your allowance and status",
      exact: true,
    })
    .click();
  await expect(
    page.getByText(
      /Both month and year views show allowance earned through today, never before tracking began/,
    ),
  ).toBeVisible();
  await expect(
    page.getByText(/Other areas, income and cashback do not change allowance/),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Search help", exact: true })
    .fill("monthly income");
  await expect(
    page.getByText(/It creates no income transactions/),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Set up recurring expenses",
      exact: true,
    }),
  ).toHaveCount(0);
  await page
    .getByRole("textbox", { name: "Search help", exact: true })
    .fill("zzzz-no-topic");
  await expect(page.getByText(/No matching topics/)).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: test.info().outputPath("help-search-360.png"),
    fullPage: true,
  });
  expect(
    (await db.doc(`families/${owner.familyId}`).get()).data().dailyBudget,
  ).toBe(30);
  expect(
    (await db.doc(`families/${owner.familyId}`).get()).data().setup.version,
  ).toBe(0);
});

test("360px settings save and cancel the budget, preserve RTL names and validate nested category sheets", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const owner = await seed("polish-settings");
  await login(page, owner);
  await page.goto("/settings", { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("button", { name: "Edit daily budget", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Delete account", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Edit daily budget", exact: true })
    .click();
  await page.getByLabel("Daily budget amount", { exact: true }).fill("45");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(
    (await db.doc(`families/${owner.familyId}`).get()).data().dailyBudget,
  ).toBe(30);
  await page
    .getByRole("button", { name: "Edit daily budget", exact: true })
    .click();
  await page.getByLabel("Daily budget amount", { exact: true }).fill("45");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Budget updated", { exact: true })).toBeVisible();
  expect(
    (await db.doc(`families/${owner.familyId}`).get()).data().dailyBudget,
  ).toBe(45);
  await page.getByLabel("Your name", { exact: true }).fill("علی تهرانی");
  await page.getByRole("button", { name: "Save name", exact: true }).click();
  await expect(page.getByText("Name saved", { exact: true })).toBeVisible();
  expect((await auth.getUser(owner.uid)).displayName).toBe("علی تهرانی");
  await page
    .getByRole("button", {
      name: "Toggle budget area Daily Expenses",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("switch", {
      name: "Require receipt for Grocery",
      exact: true,
    }),
  ).toBeDisabled();
  await page.getByRole("button", { name: /Add category to / }).click();
  for (const type of ["Income", "Expense", "Refund", "Cashback"])
    await expect(
      page.getByRole("radio", { name: type, exact: true }),
    ).toHaveCount(0);
  await expect(
    page.getByRole("switch", {
      name: "Require recurring transactions",
      exact: true,
    }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Add category", exact: true }).click();
  await expect(
    page.getByText("Enter a category name.", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Category name", { exact: true }).fill("Grocery");
  await page.getByRole("button", { name: "Add category", exact: true }).click();
  await expect(
    page.getByText("A category with this name already exists in this area.", {
      exact: true,
    }),
  ).toBeVisible();
  await page.getByLabel("Category name", { exact: true }).fill("Memberships");
  await page
    .getByRole("switch", {
      name: "Require recurring transactions",
      exact: true,
    })
    .check();
  await expect(
    page.getByRole("switch", { name: "Require a receipt", exact: true }),
  ).toBeDisabled();
  await page.screenshot({
    path: test.info().outputPath("polish-category-sheet-360.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Add category", exact: true }).click();
  await expect(page.getByText("New category", { exact: true })).toHaveCount(0);
  const added = await db
    .collection("categories")
    .where("familyId", "==", owner.familyId)
    .where("name", "==", "Memberships")
    .get();
  expect(added.size).toBe(1);
  expect(added.docs[0].data().type).toBe("expense");
  expect(added.docs[0].data().requiresRecurrence).toBe(true);
  await page
    .getByRole("button", {
      name: "Category actions for Memberships",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "Set as default", exact: true })
    .click();
  await expect
    .poll(async () => (await added.docs[0].ref.get()).data().isDefault)
    .toBe(true);
  await page.getByRole("button", { name: "+ Add area", exact: true }).click();
  // A click waits for the opening sheet to settle before entering text.
  await page.getByLabel("Area name", { exact: true }).click();
  await page.getByLabel("Area name", { exact: true }).fill("Travel");
  await expect(page.getByLabel("Area name", { exact: true })).toHaveValue(
    "Travel",
  );
  await page.getByRole("button", { name: "Add area", exact: true }).click();
  await expect(
    page.getByRole("button", {
      name: "Toggle budget area Travel",
      exact: true,
    }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= 360),
  ).toBe(true);
  await expect(page.getByText("New budget area", { exact: true })).toHaveCount(
    0,
  );
  await page
    .getByRole("button", { name: "Edit daily budget", exact: true })
    .scrollIntoViewIfNeeded();
  await page.screenshot({
    path: test.info().outputPath("polish-settings-360.png"),
    fullPage: true,
  });
});
test("drawer links to the separate Account screen and preserves the last-administrator deletion guard", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const owner = await seed("polish-account"),
    member = await seed("polish-account-member", false);
  await db.doc(`familyMembers/${owner.familyId}_${member.uid}`).set({
    familyId: owner.familyId,
    userId: member.uid,
    email: member.email,
    status: "active",
    role: "member",
  });
  await db.doc(`users/${member.uid}`).set({
    activeFamilyId: owner.familyId,
    email: member.email,
    role: "member",
  });
  await login(page, owner);
  await page
    .getByRole("button", { name: "Show navigation menu", exact: true })
    .click();
  await expect(
    page.getByText("Invitation polish-account", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Switch User", exact: true }),
  ).toHaveCount(0);
  await page.screenshot({
    path: test.info().outputPath("polish-drawer-360.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Account", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Edit your name", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Delete account", exact: true })
    .click();
  await page.getByPlaceholder("DELETE", { exact: true }).fill("DELETE");
  await page
    .getByPlaceholder("Enter your password", { exact: true })
    .filter({ visible: true })
    .fill(owner.password);
  await expect(
    page.getByText(
      "You are the only administrator of a family that still has members. Invite one of them as an administrator before deleting your account.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Delete account permanently",
      exact: true,
    }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Cancel account deletion", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", {
      name: "Delete account confirmation",
      exact: true,
    }),
  ).toHaveCount(0);
  expect((await auth.getUser(owner.uid)).uid).toBe(owner.uid);
  expect((await db.doc(`families/${owner.familyId}`).get()).exists).toBe(true);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= 360),
  ).toBe(true);
  await page.screenshot({
    path: test.info().outputPath("polish-account-360.png"),
    fullPage: true,
  });
});
test("free receipts show the empty state and configurable plan proposals without activating paid access", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const owner = await seed("polish-receipts");
  await login(page, owner);
  await page.goto("/receipts", { waitUntil: "domcontentloaded" });
  await expect(
    page.getByText("No receipts yet", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Receipt storage", { exact: true })).toHaveCount(
    0,
  );
  await expect(
    page.getByText(/including pending cleanup|Payments are not enabled yet/),
  ).toHaveCount(0);
  await page.screenshot({
    path: test.info().outputPath("polish-receipts-360.png"),
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Upgrade family to Premium", exact: true })
    .click();
  await expect(page.getByText("Premium Plus", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Choose Premium Pro", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Yearly", exact: true }).click();
  await expect(
    page.getByText("Proposed: $50.90 USD / year", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Proposed: $91.70 USD / year", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Proposed: $152.90 USD / year", { exact: true }),
  ).toBeVisible();
  expect(
    (await db.doc(`familySubscriptions/${owner.familyId}`).get()).exists,
  ).toBe(false);
  expect(
    (await db.doc(`receiptFamilyAccess/${owner.familyId}`).get()).data().plan ||
      "free",
  ).toBe("free");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= 360),
  ).toBe(true);
  await page.screenshot({
    path: test.info().outputPath("polish-plans-360.png"),
    fullPage: true,
  });
});

test("branded verification requires confirmation, preserves joining and lets a member leave without losing shared data", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const owner = await seed("verify-and-leave"),
    recipient = await seed("verified-leaver", false);
  await auth.updateUser(recipient.uid, { emailVerified: false });
  const code = "86420135";
  await db.doc(`invites/${owner.familyId}-branded`).set({
    familyId: owner.familyId,
    email: recipient.email,
    role: "member",
    code,
    status: "pending",
    createdBy: owner.uid,
    expiresAt: new Date(Date.now() + 600000),
  });
  await db.doc(`entries/${owner.familyId}-kept`).set({
    familyId: owner.familyId,
    categoryId: `${owner.familyId}-category`,
    budgetAreaId: `${owner.familyId}-area`,
    userId: owner.uid,
    type: "expense",
    amount: 12.5,
    date: "2026-11-23",
    note: "Keep shared history",
  });
  const link = new URL(
    await auth.generateEmailVerificationLink(recipient.email, {
      url: `https://atashvibe.github.io/DailyBudgetApp/join-invitation?code=${code}`,
    }),
  );
  link.searchParams.set("apiKey", "untrusted-query-key");
  await page.goto(`/auth-action?${link.searchParams}`, {
    waitUntil: "domcontentloaded",
  });
  await expect(
    page.getByRole("button", { name: "Verify email", exact: true }),
  ).toBeVisible();
  expect((await auth.getUser(recipient.uid)).emailVerified).toBe(false);
  await expect(page.locator('meta[name="referrer"]').first()).toHaveAttribute(
    "content",
    "no-referrer",
  );
  await page.screenshot({
    path: test.info().outputPath("verify-email-360.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Verify email", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Email verified", exact: true }),
  ).toBeVisible();
  expect((await auth.getUser(recipient.uid)).emailVerified).toBe(true);
  expect(
    (await db.doc(`familyMembers/${owner.familyId}_${recipient.uid}`).get())
      .exists,
  ).toBe(false);
  await page
    .getByRole("button", { name: "Return to Family Budget", exact: true })
    .click();
  await expect(page).toHaveURL(new RegExp(`/join-invitation\\?code=${code}$`));
  await login(page, recipient, code);
  await page
    .getByRole("button", { name: "Join this family", exact: true })
    .click();
  await expect(
    page.getByText("Budget overview", { exact: true }),
  ).toBeVisible();
  await page.goto("/account", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Leave family", exact: true }).click();
  let dialog = page.getByRole("dialog", { name: "Leave family?", exact: true });
  await expect(
    dialog.getByRole("button", { name: "Leave family", exact: true }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(
    (
      await db.doc(`familyMembers/${owner.familyId}_${recipient.uid}`).get()
    ).data().status,
  ).toBe("active");
  await page.getByRole("button", { name: "Leave family", exact: true }).click();
  dialog = page.getByRole("dialog", { name: "Leave family?", exact: true });
  await expect(
    dialog.getByRole("button", { name: "Leave family", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: test.info().outputPath("leave-family-360.png"),
    fullPage: true,
  });
  await dialog
    .getByRole("button", { name: "Leave family", exact: true })
    .click();
  await expect(page.getByText("Family setup", { exact: true })).toBeVisible();
  expect(
    (await db.doc(`users/${recipient.uid}`).get()).data().activeFamilyId,
  ).toBe(null);
  expect(
    (
      await db.doc(`familyMembers/${owner.familyId}_${recipient.uid}`).get()
    ).data().status,
  ).toBe("inactive");
  expect(
    (await db.doc(`entries/${owner.familyId}-kept`).get()).data().amount,
  ).toBe(12.5);
  expect((await db.doc(`families/${owner.familyId}`).get()).data().status).toBe(
    "active",
  );
  expect((await auth.getUser(recipient.uid)).uid).toBe(recipient.uid);
  await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
  await expect(page.getByText("Family setup", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Account", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Delete account", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Edit your name", exact: true })
    .click();
  const nameDialog = page.getByRole("dialog", {
    name: "Your name",
    exact: true,
  });
  await nameDialog
    .getByLabel("Your name", { exact: true })
    .fill("Independent User");
  await nameDialog
    .getByRole("button", { name: "Save name", exact: true })
    .click();
  await expect
    .poll(async () => (await auth.getUser(recipient.uid)).displayName)
    .toBe("Independent User");
  await expect(
    nameDialog.getByRole("button", { name: "Save name", exact: true }),
  ).toHaveCount(0);
  expect(
    (await db.doc(`users/${recipient.uid}`).get()).data().activeFamilyId,
  ).toBe(null);
  await nameDialog.getByRole("button", { name: "Done", exact: true }).click();
  await expect(nameDialog).toHaveCount(0);
  await page
    .getByRole("button", { name: "Start or join a family", exact: true })
    .click();
  // The outgoing setup screen remains mounted during the stack transition.
  const startFamily = page
    .getByText("Start family", { exact: true })
    .filter({ visible: true });
  await expect(startFamily).toHaveCount(1);
  await startFamily.click();
  await page
    .getByPlaceholder("Example: Smith Family", { exact: true })
    .filter({ visible: true })
    .fill("My independent family");
  await page
    .getByRole("button", { name: "Create family", exact: true })
    .click();
  await expect(
    page.getByText("Set up your family", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Set up later", exact: true }).click();
  await expect(
    page.getByText("Budget overview", { exact: true }),
  ).toBeVisible();
  expect(
    (await db.doc(`users/${recipient.uid}`).get()).data().activeFamilyId,
  ).not.toBe(owner.familyId);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= 360),
  ).toBe(true);
});

test("leaving a family is blocked for the last administrator with shared standard controls", async ({
  page,
}) => {
  const owner = await seed("last-admin-leave");
  await login(page, owner);
  await page.goto("/join-family", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Leave family", exact: true }).click();
  const dialog = page.getByRole("dialog", {
    name: "Leave family?",
    exact: true,
  });
  await expect(dialog.getByRole("alert")).toContainText("only administrator");
  await expect(
    dialog.getByRole("button", { name: "Leave family", exact: true }),
  ).toHaveCount(0);
  await expect(
    dialog.getByRole("button", {
      name: "Invite another administrator",
      exact: true,
    }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(
    (await db.doc(`familyMembers/${owner.familyId}_${owner.uid}`).get()).data()
      .status,
  ).toBe("active");
});

test("branded password reset validates the form, updates only the intended account and rejects reused codes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const user = await seed("branded-password", false);
  const generated = new URL(
    await auth.generatePasswordResetLink(user.email, {
      url: "https://atashvibe.github.io/DailyBudgetApp/login",
    }),
  );
  generated.searchParams.set("apiKey", "untrusted-query-key");
  generated.searchParams.set(
    "continueUrl",
    "https://attacker.example.test/leave-this-site",
  );
  await page.goto(`/auth-action?${generated.searchParams}`, {
    waitUntil: "domcontentloaded",
  });
  await expect(page.getByLabel("New password", { exact: true })).toBeVisible();
  await page
    .getByLabel("New password", { exact: true })
    .fill("UpdatedPassword123!");
  await page
    .getByLabel("Confirm new password", { exact: true })
    .fill("DifferentPassword123!");
  await page
    .getByRole("button", { name: "Save new password", exact: true })
    .click();
  await expect(page.getByRole("alert")).toHaveText(
    "The passwords do not match.",
  );
  await page
    .getByLabel("Confirm new password", { exact: true })
    .fill("UpdatedPassword123!");
  await page.screenshot({
    path: test.info().outputPath("reset-password-360.png"),
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Save new password", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Password updated", exact: true }),
  ).toBeVisible();
  const signin = async (password) =>
    fetch(
      "http://localhost:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-only-key",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: user.email,
          password,
          returnSecureToken: true,
        }),
      },
    );
  expect((await signin(user.password)).status).toBe(400);
  const changed = await signin("UpdatedPassword123!");
  expect(changed.status).toBe(200);
  expect((await changed.json()).localId).toBe(user.uid);
  await page
    .getByRole("button", { name: "Return to Family Budget", exact: true })
    .click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto(`/auth-action?${generated.searchParams}`, {
    waitUntil: "domcontentloaded",
  });
  await expect(
    page.getByRole("heading", { name: "Link unavailable", exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("New password", { exact: true })).toHaveCount(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= 360),
  ).toBe(true);
});

test("invalid and wrong-mode email actions keep codes unconsumed and show branded errors", async ({
  page,
}) => {
  const user = await seed("wrong-email-mode", false);
  const generated = new URL(await auth.generatePasswordResetLink(user.email));
  const code = generated.searchParams.get("oobCode");
  generated.searchParams.set("mode", "verifyEmail");
  await page.goto(`/auth-action?${generated.searchParams}`, {
    waitUntil: "domcontentloaded",
  });
  await expect(
    page.getByRole("heading", { name: "Link unavailable", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Verify email", exact: true }),
  ).toHaveCount(0);
  const stillValid = await fetch(
    "http://localhost:9099/identitytoolkit.googleapis.com/v1/accounts:resetPassword?key=demo-only-key",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ oobCode: code }),
    },
  );
  expect(stillValid.status).toBe(200);
  await page.goto("/auth-action?mode=recoverEmail&oobCode=invalid-action", {
    waitUntil: "domcontentloaded",
  });
  await expect(
    page.getByRole("heading", { name: "Link unavailable", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("alert")).toContainText(
    "invalid, expired or already used",
  );
});

test("a temporary verification connection failure can be retried without consuming the email action", async ({
  page,
}) => {
  const user = await seed("retry-email-link", false);
  await auth.updateUser(user.uid, { emailVerified: false });
  const generated = new URL(
    await auth.generateEmailVerificationLink(user.email),
  );
  const block = (route) => route.abort();
  await page.route(
    "**/identitytoolkit.googleapis.com/v1/accounts:resetPassword**",
    block,
  );
  await page.goto(`/auth-action?${generated.searchParams}`, {
    waitUntil: "domcontentloaded",
  });
  await expect(
    page.getByRole("heading", { name: "Check your connection", exact: true }),
  ).toBeVisible();
  expect((await auth.getUser(user.uid)).emailVerified).toBe(false);
  await page.unroute(
    "**/identitytoolkit.googleapis.com/v1/accounts:resetPassword**",
    block,
  );
  await page
    .getByRole("button", { name: "Check link again", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Verify email", exact: true }),
  ).toBeVisible();
  expect((await auth.getUser(user.uid)).emailVerified).toBe(false);
});

test("an account without any family can still save its name and reach personal deletion", async ({
  page,
}) => {
  const user = await seed("personal-no-family", false);
  await login(page, user, undefined, "Family setup");
  await expect(page.getByText("Family setup", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Account", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Delete account", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Edit your name", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Your name", exact: true });
  await dialog
    .getByLabel("Your name", { exact: true })
    .fill("Personal Account");
  await dialog.getByRole("button", { name: "Save name", exact: true }).click();
  await expect
    .poll(
      async () => (await db.doc(`users/${user.uid}`).get()).data()?.displayName,
    )
    .toBe("Personal Account");
  await expect(
    dialog.getByRole("button", { name: "Save name", exact: true }),
  ).toHaveCount(0);
  const profile = (await db.doc(`users/${user.uid}`).get()).data();
  expect(profile.activeFamilyId).toBe(null);
  expect(profile.role).toBe(null);
  expect(profile.displayName).toBe("Personal Account");
});

test("Google account creation is available on signup and keeps a fresh invitation through cancellation and retry", async ({
  page,
  browser,
}) => {
  const owner = await seed("google-signup");
  const recipient = `google-signup-${run}@example.test`;
  const invitation = await emailInvitation(page, owner, recipient);
  const context = await invitationContext(browser);
  const invited = await context.newPage();
  await invited.setViewportSize({ width: 390, height: 640 });
  let providerRequests = 0;
  await invited.route(
    "**/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp**",
    async (route) => {
      providerRequests++;
      if (providerRequests > 1)
        return route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({
            error: { message: "EMULATOR_REDUNDANT_SIGN_IN_BLOCKED" },
          }),
        });
      return route.continue();
    },
  );
  try {
    await invited.goto(`/join-invitation?code=${invitation.code}`, {
      waitUntil: "domcontentloaded",
    });
    await invited
      .getByRole("button", { name: "Create an account to join", exact: true })
      .click();
    const google = invited.getByRole("button", {
      name: "Continue with Google",
      exact: true,
    });
    await expect(google).toBeEnabled({ timeout: 30000 });
    await fullyInView(invited, google);
    const firstPopup = invited.waitForEvent("popup");
    await google.click();
    const cancelled = await firstPopup;
    await expect(cancelled).toHaveURL(
      /^http:\/\/localhost:9099\/emulator\/auth\/handler/,
    );
    await cancelled.close();
    await expect(invited.getByRole("alert")).toContainText(
      "closed before it finished",
      { timeout: 15000 },
    );
    await fullyInView(invited, invited.getByRole("alert"));
    await expect(google).toBeEnabled();
    const opened = invited.waitForEvent("popup");
    await google.click();
    const popup = await opened;
    await expect(popup).toHaveURL(
      /^http:\/\/localhost:9099\/emulator\/auth\/handler/,
    );
    await popup.waitForLoadState("domcontentloaded");
    await popup.getByText("Add new account", { exact: true }).click();
    await popup.locator("#email-input").fill(recipient);
    await popup.locator("#display-name-input").fill("New Google invitee");
    await popup.getByRole("button", { name: /Sign in with/ }).click();
    await expect(
      invited
        .getByText(`Invitation code: ${invitation.code}`, { exact: true })
        .filter({ visible: true }),
    ).toBeVisible();
    const user = await auth.getUserByEmail(recipient);
    expect(providerRequests).toBe(1);
    await expect(
      invited.getByText(`Signed in as ${recipient}.`, { exact: true }),
    ).toBeVisible();
    await expect(
      invited.getByRole("button", { name: "Sign in to join", exact: true }),
    ).toHaveCount(0);
    // The app session survives a fresh page, before and after explicit joining.
    await invited.reload({ waitUntil: "domcontentloaded" });
    await expect(
      invited.getByRole("button", { name: "Join this family", exact: true }),
    ).toBeEnabled({ timeout: 30000 });
    await expect(
      invited.getByRole("button", { name: "Sign in to join", exact: true }),
    ).toHaveCount(0);

    expect(
      user.providerData.some(
        (provider) => provider.providerId === "google.com",
      ),
    ).toBe(true);
    expect((await db.doc(`users/${user.uid}`).get()).exists).toBe(false);
    await invited
      .getByRole("button", { name: "Join this family", exact: true })
      .click();
    await expect(
      invited.getByText("Budget overview", { exact: true }),
    ).toBeVisible();
    expect(
      (await db.doc(`users/${user.uid}`).get()).data().activeFamilyId,
    ).toBe(owner.familyId);
    await invited.reload({ waitUntil: "domcontentloaded" });
    await expect(
      invited.getByText("Budget overview", { exact: true }),
    ).toBeVisible({ timeout: 30000 });
    expect(providerRequests).toBe(1);
  } finally {
    await context.close();
  }
});

test("existing accounts receive invitation email and the explicit resend creates a fresh message without bypassing cooldown", async ({
  page,
}) => {
  const owner = await seed("registered-recipient");
  const recipient = await seed("already-registered", false);
  const first = await emailInvitation(page, owner, recipient.email);
  const messages = () =>
    db
      .collection("invitationTestMail")
      .where("to", "==", recipient.email)
      .get();
  expect((await messages()).size).toBe(1);
  await page
    .getByRole("button", { name: "Send invitation email", exact: true })
    .click();
  await expect(
    page.getByText("This invitation was sent earlier.", { exact: false }),
  ).toBeVisible();
  expect((await messages()).size).toBe(1);
  await page
    .getByRole("button", { name: "Send a new invitation", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("Wait one minute");
  expect((await messages()).size).toBe(1);
  const hash = createHash("sha256")
    .update(`${owner.familyId}:${recipient.email}`)
    .digest("hex");
  const { Timestamp } = backend("firebase-admin/firestore");
  await db
    .doc(`invitationMailLimits/recipient_${hash}`)
    .update({ sentAt: Timestamp.fromMillis(Date.now() - 60001) });
  await page
    .getByRole("button", { name: "Send invitation email", exact: true })
    .click();
  await expect.poll(async () => (await messages()).size).toBe(2);
  const mail = await messages();
  const codes = mail.docs.map(
    (doc) => doc.data().text.match(/Invitation code: (\d{8})/)[1],
  );
  expect(new Set(codes).size).toBe(2);
  expect(codes).toContain(first.code);
  expect((await auth.getUserByEmail(recipient.email)).uid).toBe(recipient.uid);
  expect((await db.doc(`users/${recipient.uid}`).get()).exists).toBe(false);
});

test("invitation signup resets scrolling and keeps Google completely visible on a short phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 640 });
  await page.goto("/join-invitation?code=12345678", {
    waitUntil: "domcontentloaded",
  });
  await page
    .getByRole("button", { name: "Create an account to join", exact: true })
    .click();
  const google = page.getByRole("button", {
    name: "Continue with Google",
    exact: true,
  });
  await expect(google).toBeEnabled({ timeout: 30000 });
  await fullyInView(page, google);
  await page.screenshot({
    path: test.info().outputPath("google-signup-phone.png"),
  });
  await expect(
    page.getByPlaceholder("Enter 8-digit invitation code"),
  ).toHaveValue("12345678");
  await page
    .getByPlaceholder("Confirm your password", { exact: true })
    .fill("EmulatorOnly123!");
  await page
    .getByRole("button", { name: "Back to sign in", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(google).toBeEnabled({ timeout: 30000 });
  await fullyInView(page, google);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
});

test("a blocked family join shows an immediate standard dialog and keeps the existing account and invitation", async ({
  page,
  browser,
}) => {
  const owner = await seed("join-notice-owner");
  const recipient = await seed("join-notice-admin");
  const invitation = await emailInvitation(page, owner, recipient.email);
  const context = await invitationContext(browser);
  const invited = await context.newPage();
  await invited.setViewportSize({ width: 390, height: 640 });
  try {
    await login(invited, recipient, invitation.code);
    await invited
      .getByRole("button", { name: "Join this family", exact: true })
      .click();
    const dialog = invited.getByRole("dialog", {
      name: "Invitation needs attention",
      exact: true,
    });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("alert")).toContainText("only administrator");
    await fullyInView(invited, dialog);
    await invited.screenshot({
      path: test.info().outputPath("join-notice-phone.png"),
    });
    await expect(
      dialog.getByText(
        "You can keep your account. Review your current family options before switching.",
        { exact: true },
      ),
    ).toBeVisible();
    expect(
      (await db.doc(`users/${recipient.uid}`).get()).data().activeFamilyId,
    ).toBe(recipient.familyId);
    expect(
      (await db.doc(`familyMembers/${owner.familyId}_${recipient.uid}`).get())
        .exists,
    ).toBe(false);
    expect((await auth.getUser(recipient.uid)).uid).toBe(recipient.uid);
    const pending = await db
      .collection("invites")
      .where("code", "==", invitation.code)
      .get();
    expect(pending.docs[0].data().status).toBe("pending");
    await dialog
      .getByRole("button", { name: "Stay on invitation", exact: true })
      .click();
    await expect(dialog).toHaveCount(0);
    await expect(
      invited.getByRole("button", { name: "Join this family", exact: true }),
    ).toBeEnabled();
  } finally {
    await context.close();
  }
});

test("first-use Family Budget guide has four steps, persists completion and can be reopened", async ({
  page,
}) => {
  await page.removeLocatorHandler(
    page.getByRole("dialog", { name: "Welcome to Family Budget", exact: true }),
  );
  const owner = await seed("quick-start");
  await page.goto("/login");
  await expect(page).toHaveTitle("Family Budget");
  await expect(
    page.getByRole("img", { name: "Family Budget app icon", exact: true }),
  ).toBeVisible();
  await login(page, owner);
  const guide = page.getByRole("dialog", {
    name: "Welcome to Family Budget",
    exact: true,
  });
  const titles = [
    "Set your family budget",
    "Add your entries",
    "Share with your family",
    "Attach receipts and repeat",
  ];
  for (let i = 0; i < 4; i++) {
    await expect(
      guide.getByText(`Step ${i + 1} of 4`, { exact: true }),
    ).toBeVisible();
    await expect(guide.getByText(titles[i], { exact: true })).toBeVisible();
    if (i < 3)
      await guide.getByRole("button", { name: "Next", exact: true }).click();
  }
  await page.screenshot({
    path: "test-results/family-budget-guide-phone.png",
    fullPage: true,
  });
  await guide.getByRole("button", { name: "Get started", exact: true }).click();
  await expect(guide).not.toBeVisible();
  await expect
    .poll(
      async () =>
        (await db.doc(`users/${owner.uid}`).get()).data().quickStartVersion,
    )
    .toBe(1);
  await page.reload();
  await expect(
    page.getByText("Budget overview", { exact: true }),
  ).toBeVisible();
  await expect(guide).not.toBeVisible();
  await page.goto("/settings");
  await page
    .getByRole("button", { name: "How Family Budget works", exact: true })
    .click();
  await expect(guide.getByText("Step 1 of 4", { exact: true })).toBeVisible();
  await guide.getByRole("button", { name: "Skip guide", exact: true }).click();
  await expect(guide).not.toBeVisible();
});

test("family members lists active members with Admin badges and budget areas start collapsed", async ({
  page,
  browser,
}) => {
  const owner = await seed("all-members");
  const member = {
    uid: `${owner.uid}-member`,
    email: `${owner.uid}-member@example.test`,
    password: "EmulatorOnly123!",
  };
  await auth.createUser({ ...member, emailVerified: true });
  await db.doc(`users/${member.uid}`).set({
    activeFamilyId: owner.familyId,
    role: "member",
    email: member.email,
  });
  for (const [id, name, role, status, familyId] of [
    [member.uid, "Alex Tester", "member", "active", owner.familyId],
    [`${owner.uid}-admin`, "Jamie Admin", "admin", "active", owner.familyId],
    [`${owner.uid}-left`, "Former Member", "member", "left", owner.familyId],
    [
      `${owner.uid}-other`,
      "Hidden Stranger",
      "member",
      "active",
      `${owner.familyId}-other`,
    ],
  ])
    await db
      .doc(`familyMembers/${familyId}_${id}`)
      .set({ userId: id, familyId, displayName: name, role, status });
  await login(page, owner);
  await page.goto("/settings");
  await expect(page.getByText("Family members", { exact: true })).toBeVisible();
  await expect(page.getByTestId(`family-member-${member.uid}`)).toContainText(
    "Alex Tester",
  );
  await expect(
    page
      .getByTestId(`family-member-${member.uid}`)
      .getByText("Admin", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page
      .getByTestId(`family-member-${owner.uid}-admin`)
      .getByText("Admin", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Former Member", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Hidden Stranger", { exact: true })).toHaveCount(
    0,
  );
  const area = page.getByRole("button", {
    name: "Toggle budget area Daily Expenses",
    exact: true,
  });
  await expect(area).toHaveAttribute("aria-expanded", "false");
  await expect(
    page.getByRole("button", {
      name: "Category actions for Grocery",
      exact: true,
    }),
  ).toHaveCount(0);
  await area.click();
  await expect(area).toHaveAttribute("aria-expanded", "true");
  await expect(
    page.getByRole("button", {
      name: "Category actions for Grocery",
      exact: true,
    }),
  ).toBeVisible();
  await page.goto("/dashboard");
  await page.goto("/settings");
  await expect(area).toHaveAttribute("aria-expanded", "false");
  await page.screenshot({
    path: "test-results/family-budget-members-phone.png",
    fullPage: true,
  });
  const regular = await browser.newPage({
    baseURL: "http://localhost:8093",
    ignoreHTTPSErrors: true,
    viewport: { width: 360, height: 800 },
  });
  try {
    await dismissQuickStartAutomatically(regular);
    await login(regular, member);
    await regular.goto("/settings");
    await expect(
      regular.getByText("Jamie Admin", { exact: true }),
    ).toBeVisible();
    await expect(
      regular
        .getByTestId(`family-member-${member.uid}`)
        .getByText("You", { exact: true }),
    ).toBeVisible();
    await expect(
      regular.getByRole("button", { name: "Edit daily budget", exact: true }),
    ).toHaveCount(0);
  } finally {
    await regular.close();
  }
});
