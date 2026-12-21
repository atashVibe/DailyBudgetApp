import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createBusinessReportService } from "../functions/src/business-tax-summary.mjs";
import { createReceiptApi } from "../functions/src/api.mjs";
const requireBackend = createRequire(
  new URL("../functions/package.json", import.meta.url),
);
const { initializeApp, deleteApp } = requireBackend("firebase-admin/app");
const { getFirestore } = requireBackend("firebase-admin/firestore");
const { getAuth } = requireBackend("firebase-admin/auth");
const { PDFDocument } = requireBackend("pdf-lib");
let app, db, auth, service, server, base;
const run = Date.now().toString(36);
let serial = 0;
before(async () => {
  assert.equal(process.env.GCLOUD_PROJECT, "demo-dailybudget-receipts");
  assert.ok(process.env.FIRESTORE_EMULATOR_HOST);
  assert.ok(process.env.FIREBASE_AUTH_EMULATOR_HOST);
  app = initializeApp(
    { projectId: "demo-dailybudget-receipts" },
    `business-reports-${run}`,
  );
  db = getFirestore(app);
  auth = getAuth(app);
  service = createBusinessReportService({ db, auth });
  const api = createReceiptApi(
    {},
    auth,
    undefined,
    undefined,
    undefined,
    service,
  );
  server = api.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  if (server) await new Promise((r) => server.close(r));
  if (app) await deleteApp(app);
});
async function seed() {
  const uid = `biz-${run}-${serial++}`,
    familyId = `${uid}-family`,
    areaId = `${uid}-business`,
    email = `${uid}@example.test`,
    password = "EmulatorOnly123!";
  await auth.createUser({ uid, email, password, emailVerified: true });
  const batch = db.batch();
  batch.set(db.doc(`users/${uid}`), {
    email,
    role: "member",
    activeFamilyId: familyId,
  });
  batch.set(db.doc(`families/${familyId}`), {
    status: "active",
    name: "Business report fixture",
    createdBy: `${uid}-owner`,
    setup: { incomeSources: [{ monthlyAmount: 99999 }] },
  });
  batch.set(db.doc(`familyMembers/${familyId}_${uid}`), {
    familyId,
    userId: uid,
    status: "active",
    role: "member",
  });
  batch.set(db.doc(`budgetAreas/${areaId}`), {
    familyId,
    name: "Business شرکت 123",
    isArchived: true,
  });
  batch.set(db.doc(`budgetAreas/${uid}-personal`), {
    familyId,
    name: "Personal",
  });
  batch.set(db.doc(`categories/${uid}-office`), {
    familyId,
    budgetAreaId: areaId,
    name: "Office supplies",
    isArchived: true,
  });
  const e = (id, amount, fields = {}) =>
    batch.set(db.doc(`entries/${uid}-${id}`), {
      familyId,
      budgetAreaId: areaId,
      categoryId: `${uid}-office`,
      type: "expense",
      date: "2026-01-01",
      amount,
      ...fields,
    });
  e("one", 600);
  e("refund", 100, { type: "refund" });
  e("income", 10000, { type: "income" });
  e("cashback", 25, { type: "cashback" });
  e("personal", 99999, { budgetAreaId: `${uid}-personal` });
  e("prior", 999, { date: "2025-12-31" });
  e("foreign", 99999, { familyId: `${uid}-other` });
  await batch.commit();
  const response = await fetch(
    `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-only-key`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  );
  assert.equal(response.status, 200);
  const token = (await response.json()).idToken;
  return {
    uid,
    familyId,
    areaId,
    token,
    input: { familyId, areaId, year: "2026" },
  };
}
test("ordinary free member gets a private PDF; export makes no ledger or receipt-entitlement writes", async () => {
  const s = await seed();
  const entryRef = db.doc(`entries/${s.uid}-one`),
    before = (await entryRef.get()).data();
  const response = await fetch(
    `${base}/reports/business-tax-summary?${new URLSearchParams(s.input)}`,
    { headers: { Authorization: `Bearer ${s.token}` } },
  );
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /application\/pdf/);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.match(response.headers.get("content-disposition"), /2026\.pdf/);
  const pdf = await PDFDocument.load(await response.arrayBuffer());
  assert.equal(pdf.getTitle(), "Business Tax Summary - 2026");
  assert.equal(pdf.getPageCount(), 1);
  assert.deepEqual((await entryRef.get()).data(), before);
  assert.equal(
    (await db.doc(`receiptFamilyAccess/${s.familyId}`).get()).exists,
    false,
  );
  const checked = createBusinessReportService({
    db,
    auth,
    render: async (summary) => {
      assert.deepEqual(
        [
          summary.recordedIncome,
          summary.cashback,
          summary.grossExpenses,
          summary.refunds,
          summary.netExpenses,
        ],
        [10000, 25, 600, 100, 500],
      );
      return new Uint8Array([1]);
    },
  });
  await checked.pdf(s.uid, s.input);
});
test("unauthenticated requests, foreign area/family selection and invalid years are rejected", async () => {
  const s = await seed();
  assert.equal(
    (
      await fetch(
        `${base}/reports/business-tax-summary?${new URLSearchParams(s.input)}`,
      )
    ).status,
    401,
  );
  const other = await seed();
  for (const [changes, status] of [
    [{ areaId: other.areaId }, 403],
    [{ familyId: other.familyId, areaId: other.areaId }, 409],
    [{ year: "2026.5" }, 400],
    [{ year: "0000" }, 400],
  ]) {
    const response = await fetch(
      `${base}/reports/business-tax-summary?${new URLSearchParams({ ...s.input, ...changes })}`,
      { headers: { Authorization: `Bearer ${s.token}` } },
    );
    assert.equal(response.status, status);
  }
});
test("switching family or losing membership while a PDF is prepared prevents its delivery", async () => {
  for (const kind of ["family", "membership"]) {
    const s = await seed();
    const changed = createBusinessReportService({
      db,
      auth,
      render: async () => {
        if (kind === "family")
          await db
            .doc(`users/${s.uid}`)
            .update({ activeFamilyId: "another-family" });
        else
          await db
            .doc(`familyMembers/${s.familyId}_${s.uid}`)
            .update({ status: "left" });
        return new Uint8Array([1]);
      },
    });
    await assert.rejects(
      () => changed.pdf(s.uid, s.input),
      (error) => error.status === (kind === "family" ? 409 : 403),
    );
  }
});
test("invalid recorded amounts fail closed and internal render errors use a safe report message", async () => {
  const s = await seed();
  await db.doc(`entries/${s.uid}-one`).update({ amount: -1 });
  await assert.rejects(
    () => service.pdf(s.uid, s.input),
    (error) => error.status === 422,
  );
  const failing = createReceiptApi({}, auth, undefined, undefined, undefined, {
    pdf: async () => {
      throw new Error("private internal renderer detail");
    },
  });
  const temporary = failing.listen(0, "127.0.0.1");
  await new Promise((r) => temporary.once("listening", r));
  try {
    const response = await fetch(
      `http://127.0.0.1:${temporary.address().port}/reports/business-tax-summary`,
      { headers: { Authorization: `Bearer ${s.token}` } },
    );
    assert.equal(response.status, 503);
    const body = await response.json();
    assert.equal(body.message, "The report is unavailable. Please retry.");
    assert.ok(!JSON.stringify(body).includes("private internal"));
  } finally {
    await new Promise((r) => temporary.close(r));
  }
});
