import assert from "node:assert/strict";
import { before, beforeEach, after, test } from "node:test";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import { doc, setDoc, getDoc, updateDoc } from "firebase/firestore";
import {
  initializeApp as clientApp,
  deleteApp as deleteClientApp,
} from "firebase/app";
import {
  getAuth as clientAuth,
  connectAuthEmulator,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { createRecurringExpenseService } from "../functions/src/recurring-expenses.mjs";
import { createReceiptApi } from "../functions/src/api.mjs";
const require = createRequire(
  new URL("../functions/package.json", import.meta.url),
);
const { initializeApp, deleteApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");
const projectId = "demo-dailybudget-receipts",
  familyId = "recurring-family",
  otherFamily = "recurring-other",
  owner = "recurring-owner",
  member = "recurring-member",
  outsider = "recurring-outsider";
let app, db, auth, env, service, now;
const payload = (extra = {}) => ({
  requestId: randomUUID(),
  familyId,
  amount: 10.01,
  note: "Monthly rent",
  budgetAreaId: "recurring-area",
  categoryId: "recurring-expense",
  startDate: "2027-01-31",
  timeZone: "UTC",
  frequency: "monthly",
  endMode: "count",
  count: 3,
  ...extra,
});
const rules = () => db.collection("recurringExpenses").get();
const entries = () =>
  db.collection("entries").where("familyId", "==", familyId).get();
const rule = (id) => db.doc(`recurringExpenses/${id}`).get();
async function action(uid, id, command) {
  const r = (await service.list(uid, familyId)).rules.find(
    (item) => item.id === id,
  );
  return service.act(uid, {
    id,
    familyId,
    revision: r.revision,
    action: command,
  });
}
before(async () => {
  assert.equal(process.env.GCLOUD_PROJECT, projectId);
  assert.match(
    process.env.FIRESTORE_EMULATOR_HOST || "",
    /^(localhost|127\.0\.0\.1):8080$/,
  );
  assert.match(
    process.env.FIREBASE_AUTH_EMULATOR_HOST || "",
    /^(localhost|127\.0\.0\.1):9099$/,
  );
  app = initializeApp({ projectId }, "recurring-tests");
  db = getFirestore(app);
  auth = getAuth(app);
  for (const uid of [owner, member, outsider])
    await auth.createUser({
      uid,
      email: `${uid}@example.test`,
      password: "EmulatorOnly123!",
      emailVerified: true,
    });
  env = await initializeTestEnvironment({
    projectId,
    firestore: {
      rules: await readFile(
        new URL("../firestore.rules", import.meta.url),
        "utf8",
      ),
    },
  });
});
beforeEach(async () => {
  await env.clearFirestore();
  now = Date.UTC(2027, 0, 31, 12);
  for (const uid of [owner, member, outsider])
    await auth.updateUser(uid, { disabled: false });
  const batch = db.batch();
  for (const [uid, fid, role] of [
    [owner, familyId, "admin"],
    [member, familyId, "member"],
    [outsider, otherFamily, "admin"],
  ]) {
    batch.set(db.doc(`users/${uid}`), {
      email: `${uid}@example.test`,
      activeFamilyId: fid,
      role,
    });
    batch.set(db.doc(`familyMembers/${fid}_${uid}`), {
      familyId: fid,
      userId: uid,
      email: `${uid}@example.test`,
      role,
      status: "active",
    });
  }
  for (const fid of [familyId, otherFamily])
    batch.set(db.doc(`families/${fid}`), {
      name: fid,
      status: "active",
      dailyBudget: 30,
      createdBy: fid === familyId ? owner : outsider,
    });
  batch.set(db.doc("budgetAreas/recurring-area"), {
    familyId,
    name: "Daily Life",
    isArchived: false,
  });
  batch.set(db.doc("categories/recurring-expense"), {
    familyId,
    budgetAreaId: "recurring-area",
    name: "Rent",
    type: "expense",
    isArchived: false,
    requiresReceipt: false,
  });
  await batch.commit();
  service = createRecurringExpenseService({ db, auth, clock: () => now });
});
after(async () => {
  await env?.cleanup();
  if (app) await deleteApp(app);
});
test("creating a schedule and today's first entry is atomic and concurrent retries are idempotent", async () => {
  const input = payload({ userId: outsider, type: "income" });
  const results = await Promise.all(
    Array.from({ length: 4 }, () => service.create(owner, input)),
  );
  assert.equal(new Set(results.map((r) => r.ruleId)).size, 1);
  assert.equal((await rules()).size, 1);
  assert.equal((await entries()).size, 1);
  const saved = (await entries()).docs[0].data();
  assert.equal(saved.amount, 10.01);
  assert.equal(saved.type, "expense");
  assert.equal(saved.userId, owner);
  assert.equal(saved.date, "2027-01-31");
  const listed = (await service.list(member, familyId)).rules[0];
  assert.equal(listed.postedCount, 1);
  assert.equal(listed.nextDueDate, "2027-02-28");
  assert.equal("ownerUid" in listed, false);
  await assert.rejects(
    service.create(owner, { ...input, amount: 12 }),
    (error) => error.status === 409,
  );
});
test("future starts do not change spending before their due date", async () => {
  const created = await service.create(
    owner,
    payload({ startDate: "2027-02-01" }),
  );
  assert.equal(created.posted, false);
  assert.equal((await entries()).size, 0);
  await service.processDue();
  assert.equal((await entries()).size, 0);
  now = Date.UTC(2027, 1, 1);
  await service.processDue();
  assert.equal((await entries()).size, 1);
  assert.equal((await entries()).docs[0].data().date, "2027-02-01");
});
test("month-end repeats recover the original day and stop after the selected total", async () => {
  const created = await service.create(owner, payload());
  now = Date.UTC(2027, 1, 27, 23, 59);
  await service.processDue();
  assert.equal((await entries()).size, 1);
  now = Date.UTC(2027, 1, 28);
  await service.processDue();
  assert.equal((await rule(created.ruleId)).data().nextDueDate, "2027-03-31");
  now = Date.UTC(2027, 2, 31);
  await service.processDue();
  assert.equal((await entries()).size, 3);
  assert.equal((await rule(created.ruleId)).data().state, "completed");
  now = Date.UTC(2028, 0, 1);
  await service.processDue();
  assert.equal((await entries()).size, 3);
  assert.deepEqual((await entries()).docs.map((d) => d.data().date).sort(), [
    "2027-01-31",
    "2027-02-28",
    "2027-03-31",
  ]);
});
test("overlapping cloud invocations cannot double-post a due expense", async () => {
  await service.create(owner, payload());
  now = Date.UTC(2027, 1, 28, 12);
  const outcomes = await Promise.all(
    Array.from({ length: 4 }, () => service.processDue()),
  );
  assert.equal(
    outcomes.reduce((sum, r) => sum + r.created, 0),
    1,
  );
  assert.equal((await entries()).size, 2);
});
test("deleting an old occurrence does not recreate it or cancel later due entries", async () => {
  const created = await service.create(owner, payload());
  await db.doc(`entries/${created.entryId}`).delete();
  await service.processDue();
  assert.equal((await entries()).size, 0);
  now = Date.UTC(2027, 1, 28);
  await service.processDue();
  assert.equal((await entries()).size, 1);
  assert.equal(
    (await db.doc(`entries/${created.entryId}`).get()).exists,
    false,
  );
});
test("late maintenance catches up only due entries through an inclusive end date", async () => {
  const created = await service.create(
    owner,
    payload({ frequency: "daily", endMode: "date", untilDate: "2027-02-02" }),
  );
  now = Date.UTC(2027, 1, 5);
  await service.processDue();
  assert.equal((await entries()).size, 3);
  assert.equal((await rule(created.ruleId)).data().state, "completed");
  assert.deepEqual((await entries()).docs.map((d) => d.data().date).sort(), [
    "2027-01-31",
    "2027-02-01",
    "2027-02-02",
  ]);
});
test("a local due day waits for that zone's midnight even while the app is closed", async () => {
  now = Date.UTC(2027, 0, 31);
  const created = await service.create(
    owner,
    payload({ timeZone: "America/Los_Angeles" }),
  );
  assert.equal(created.posted, false);
  now = Date.UTC(2027, 0, 31, 7, 59);
  await service.processDue();
  assert.equal((await entries()).size, 0);
  now = Date.UTC(2027, 0, 31, 8);
  await service.processDue();
  assert.equal((await entries()).size, 1);
});
test("pause, shared-member resume and stop preserve history and skip paused dates", async () => {
  const created = await service.create(owner, payload());
  await action(member, created.ruleId, "pause");
  now = Date.UTC(2027, 3, 1);
  await service.processDue();
  assert.equal((await entries()).size, 1);
  const resumed = await action(member, created.ruleId, "resume");
  assert.equal(resumed.nextDueDate, "2027-04-30");
  assert.equal(resumed.postedCount, 1);
  now = Date.UTC(2027, 3, 30);
  await service.processDue();
  assert.equal((await entries()).size, 2);
  assert.equal(
    (await entries()).docs.find((d) => d.data().date === "2027-04-30").data()
      .userId,
    member,
  );
  await action(member, created.ruleId, "stop");
  now = Date.UTC(2028, 0, 1);
  await service.processDue();
  assert.equal((await entries()).size, 2);
  assert.equal((await service.list(member, familyId)).rules.length, 0);
});
test("required-receipt categories cannot bypass attachment rules at creation or on later occurrences", async () => {
  await db
    .doc("categories/recurring-expense")
    .update({ requiresReceipt: true });
  await assert.rejects(
    service.create(owner, payload()),
    (error) => error.status === 409,
  );
  assert.equal((await entries()).size, 0);
  assert.equal((await rules()).size, 0);
  await db
    .doc("categories/recurring-expense")
    .update({ requiresReceipt: false });
  const created = await service.create(owner, payload());
  await db
    .doc("categories/recurring-expense")
    .update({ requiresReceipt: true });
  now = Date.UTC(2027, 1, 28);
  await service.processDue();
  assert.equal((await entries()).size, 1);
  assert.equal((await rule(created.ruleId)).data().reason, "receipt-required");
  await assert.rejects(
    action(member, created.ruleId, "resume"),
    (error) => error.status === 409,
  );
});
for (const [name, change] of [
  [
    "a creator leaving the family",
    () =>
      db
        .doc(`familyMembers/${familyId}_${owner}`)
        .update({ status: "inactive" }),
  ],
  ["a disabled creator", () => auth.updateUser(owner, { disabled: true })],
  [
    "an archived category",
    () => db.doc("categories/recurring-expense").update({ isArchived: true }),
  ],
  [
    "a category changed to income",
    () => db.doc("categories/recurring-expense").update({ type: "income" }),
  ],
])
  test(`${name} pauses future entries`, async () => {
    const created = await service.create(owner, payload());
    await change();
    now = Date.UTC(2027, 1, 28);
    await service.processDue();
    assert.equal((await entries()).size, 1);
    assert.equal((await rule(created.ruleId)).data().state, "paused");
  });
test("viewing another family does not stop a schedule while the creator remains an active member", async () => {
  const created = await service.create(owner, payload());
  await db.doc(`users/${owner}`).update({ activeFamilyId: otherFamily });
  now = Date.UTC(2027, 1, 28);
  await service.processDue();
  assert.equal((await entries()).size, 2);
  assert.equal((await rule(created.ruleId)).data().state, "active");
});

test("invalid financial and recurrence settings are rejected before any write", async () => {
  for (const extra of [
    { amount: -1 },
    { amount: 1.001 },
    { count: 0 },
    { count: 1.5 },
    { frequency: "toString" },
    { frequency: {} },
    { startDate: "2027-01-30" },
    { timeZone: "Invalid/Zone" },
    { endMode: "date", untilDate: "2027-01-30" },
  ])
    await assert.rejects(
      service.create(owner, payload(extra)),
      (error) => error.status === 400,
    );
  assert.equal((await entries()).size, 0);
  assert.equal((await rules()).size, 0);
  await assert.rejects(
    service.act(owner, null),
    (error) => error.status === 400,
  );
});

test("resuming after an inclusive end date completes the rule without adding paused expenses", async () => {
  const created = await service.create(
    owner,
    payload({ frequency: "daily", endMode: "date", untilDate: "2027-02-01" }),
  );
  await action(owner, created.ruleId, "pause");
  now = Date.UTC(2027, 1, 2);
  const resumed = await action(member, created.ruleId, "resume");
  assert.equal(resumed.state, "completed");
  await service.processDue();
  assert.equal((await entries()).size, 1);
});

test("other families, inactive members and stale confirmations cannot manage a schedule", async () => {
  const created = await service.create(owner, payload());
  await assert.rejects(service.list(outsider, familyId), (error) =>
    [403, 409].includes(error.status),
  );
  const before = (await service.list(owner, familyId)).rules[0];
  await assert.rejects(
    service.act(outsider, {
      id: created.ruleId,
      familyId: otherFamily,
      revision: before.revision,
      action: "stop",
    }),
    (error) => error.status === 404,
  );
  now = Date.UTC(2027, 1, 28);
  await service.processDue();
  await assert.rejects(
    service.act(member, {
      id: created.ruleId,
      familyId,
      revision: before.revision,
      action: "pause",
    }),
    (error) => error.status === 409,
  );
  await db
    .doc(`familyMembers/${familyId}_${member}`)
    .update({ status: "inactive" });
  await assert.rejects(
    service.list(member, familyId),
    (error) => error.status === 403,
  );
});
test("account cleanup pauses owned schedules, scrubs attribution and fences new work without stopping another adopter", async () => {
  const first = await service.create(owner, payload());
  const second = await service.create(owner, payload({ amount: 20 }));
  await action(member, second.ruleId, "pause");
  await action(member, second.ruleId, "resume");
  await service.purgeAccount(owner);
  const a = (await rule(first.ruleId)).data(),
    b = (await rule(second.ruleId)).data();
  assert.equal(a.ownerUid, null);
  assert.equal(a.createdByUid, null);
  assert.equal(a.state, "paused");
  assert.equal(b.ownerUid, member);
  assert.equal(b.createdByUid, null);
  assert.equal(b.state, "active");
  await assert.rejects(
    service.create(owner, payload()),
    (error) => error.status === 409,
  );
  now = Date.UTC(2027, 1, 28);
  await service.processDue();
  assert.equal((await entries()).size, 3);
});
test("orphan cleanup removes private schedules after a family is deleted and expires the hashed account fence", async () => {
  await service.create(owner, payload());
  await service.purgeAccount(owner);
  await db.doc(`families/${familyId}`).delete();
  now += 2 * 86400000;
  await service.maintain();
  assert.equal((await rules()).size, 0);
  assert.equal((await db.collection("recurringAccountBlocks").get()).size, 0);
});
test("Firestore clients cannot forge schedules, generated IDs or occurrence metadata, but can edit a posted amount", async () => {
  const created = await service.create(owner, payload());
  const client = env
    .authenticatedContext(owner, {
      email: `${owner}@example.test`,
      email_verified: true,
    })
    .firestore();
  await assertFails(getDoc(doc(client, "recurringExpenses", created.ruleId)));
  await assertFails(
    setDoc(doc(client, "recurringExpenses", "forged"), {
      familyId,
      ownerUid: owner,
    }),
  );
  await assertFails(
    setDoc(doc(client, "recurringAccountBlocks", "forged"), {
      until: new Date(),
    }),
  );
  const data = {
    familyId,
    userId: owner,
    amount: 10,
    type: "expense",
    categoryId: "recurring-expense",
    budgetAreaId: "recurring-area",
    note: "",
    date: "2027-01-31",
  };
  await assertFails(setDoc(doc(client, "entries", "recurring_forged"), data));
  await assertFails(
    setDoc(doc(client, "entries", "forged-metadata"), {
      ...data,
      recurringRuleId: created.ruleId,
    }),
  );
  await assertSucceeds(
    updateDoc(doc(client, "entries", created.entryId), { amount: 11 }),
  );
  await assertFails(
    updateDoc(doc(client, "entries", created.entryId), {
      recurringOrdinal: 100,
    }),
  );
});
test("HTTP endpoints require Firebase authentication and use the caller rather than a supplied UID", async () => {
  const server = createReceiptApi(
    { purgeAccount: async () => ({ accepted: true }) },
    auth,
    null,
    null,
    service,
  ).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const client = clientApp(
    { projectId, apiKey: "demo-only-key" },
    `recurring-http-${Date.now()}`,
  );
  connectAuthEmulator(clientAuth(client), "http://localhost:9099", {
    disableWarnings: true,
  });
  try {
    assert.equal(
      (await fetch(`${base}/recurring?familyId=${familyId}`)).status,
      401,
    );
    await signInWithEmailAndPassword(
      clientAuth(client),
      `${owner}@example.test`,
      "EmulatorOnly123!",
    );
    const token = await clientAuth(client).currentUser.getIdToken();
    const response = await fetch(`${base}/recurring`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload({ userId: outsider })),
    });
    assert.equal(response.status, 200);
    const created = await response.json();
    assert.equal(
      (await db.doc(`entries/${created.entryId}`).get()).data().userId,
      owner,
    );
    assert.equal(
      (
        await fetch(`${base}/recurring?familyId=${otherFamily}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
      ).status,
      409,
    );
  } finally {
    await deleteClientApp(client);
    await new Promise((resolve) => server.close(resolve));
  }
});
