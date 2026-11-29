import { createHash } from "node:crypto";
import { FieldPath, Timestamp } from "firebase-admin/firestore";
import { ReceiptError, identifier, millis, DAY } from "./policy.mjs";
import {
  frequencies,
  validDate,
  timeZone,
  localDate,
  occurrenceDate,
  indexOnOrAfter,
  startOfDay,
} from "./recurrence-calendar.mjs";

const hash = (value) => createHash("sha256").update(value).digest("hex");
const stamp = (value) => Timestamp.fromMillis(value);
const revision = (snap) =>
  `${snap.updateTime.seconds}:${snap.updateTime.nanoseconds}`;
const entryId = (id, index) => `recurring_${id}_${index}`;
function settings(input) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new ReceiptError(400, "Choose valid recurring expense settings.");
  const familyId = identifier(input.familyId),
    categoryId = identifier(input.categoryId),
    budgetAreaId = identifier(input.budgetAreaId);
  if (
    typeof input.requestId !== "string" ||
    !/^[a-f0-9-]{36}$/i.test(input.requestId)
  )
    throw new ReceiptError(
      400,
      "Reopen the recurring expense form and try again.",
    );
  const cents = Math.round(input.amount * 100);
  if (
    typeof input.amount !== "number" ||
    !Number.isFinite(input.amount) ||
    cents <= 0 ||
    !Number.isSafeInteger(cents) ||
    Math.abs(input.amount * 100 - cents) > 0.00001
  )
    throw new ReceiptError(
      400,
      "Enter an amount greater than zero with at most two decimals.",
    );
  if (typeof input.note !== "string" || input.note.length > 2000)
    throw new ReceiptError(400, "Keep the note within 2,000 characters.");
  if (
    !validDate(input.startDate) ||
    typeof input.frequency !== "string" ||
    !Object.hasOwn(frequencies, input.frequency)
  )
    throw new ReceiptError(400, "Choose a valid start date and frequency.");
  if (!["never", "count", "date"].includes(input.endMode))
    throw new ReceiptError(400, "Choose how long the expense repeats.");
  if (
    input.endMode === "count" &&
    (!Number.isInteger(input.count) || input.count < 1 || input.count > 9999)
  )
    throw new ReceiptError(400, "Choose between 1 and 9,999 total entries.");
  if (
    input.endMode === "date" &&
    (!validDate(input.untilDate) || input.untilDate < input.startDate)
  )
    throw new ReceiptError(
      400,
      "The end date must be on or after the first expense date.",
    );
  let zone;
  try {
    zone = timeZone(input.timeZone);
  } catch {
    throw new ReceiptError(400, "Choose a valid time zone.");
  }
  return {
    familyId,
    categoryId,
    budgetAreaId,
    amountCents: cents,
    note: input.note,
    startDate: input.startDate,
    frequency: input.frequency,
    endMode: input.endMode,
    count: input.endMode === "count" ? input.count : null,
    untilDate: input.endMode === "date" ? input.untilDate : null,
    timeZone: zone,
  };
}
function nextFields(data, index, postedCount) {
  const date = occurrenceDate(data.startDate, data.frequency, index);
  const ended =
    !date ||
    (data.endMode === "count" && postedCount >= data.count) ||
    (data.endMode === "date" && date > data.untilDate);
  return {
    nextOrdinal: index,
    postedCount,
    state: ended ? "completed" : "active",
    nextDueDate: ended ? null : date,
    nextDueAt: ended ? null : stamp(startOfDay(date, data.timeZone)),
  };
}
function publicRule(snap) {
  const d = snap.data();
  return {
    id: snap.id,
    revision: revision(snap),
    familyId: d.familyId,
    categoryId: d.categoryId,
    budgetAreaId: d.budgetAreaId,
    categoryName: d.categoryName,
    amount: d.amountCents / 100,
    note: d.note,
    startDate: d.startDate,
    frequency: d.frequency,
    endMode: d.endMode,
    count: d.count,
    untilDate: d.untilDate,
    timeZone: d.timeZone,
    state: d.state,
    postedCount: d.postedCount,
    nextDueDate: d.nextDueDate,
    reason: d.reason || null,
  };
}
export function createRecurringExpenseService({ db, auth, clock = Date.now }) {
  const collection = db.collection("recurringExpenses");
  const blockRef = (uid) => db.doc(`recurringAccountBlocks/${hash(uid)}`);
  async function currentUser(uid) {
    identifier(uid);
    try {
      const user = await auth.getUser(uid);
      if (user.disabled) throw new Error("disabled");
      return user;
    } catch {
      throw new ReceiptError(403, "Please sign in with an active account.");
    }
  }
  async function actor(uid, tx, expectedFamily) {
    const get = (ref) => (tx ? tx.get(ref) : ref.get());
    const [profile, block] = await Promise.all([
      get(db.doc(`users/${uid}`)),
      get(blockRef(uid)),
    ]);
    const familyId = profile.data()?.activeFamilyId;
    if (!familyId || (expectedFamily && familyId !== expectedFamily))
      throw new ReceiptError(
        409,
        "Your current family changed. Reopen recurring expenses.",
      );
    identifier(familyId);
    if (block.exists && millis(block.data().until) > clock())
      throw new ReceiptError(
        409,
        "Account deletion is finishing. Please return to Account before creating or resuming expenses.",
      );
    const [family, member] = await Promise.all([
      get(db.doc(`families/${familyId}`)),
      get(db.doc(`familyMembers/${familyId}_${uid}`)),
    ]);
    if (
      !family.exists ||
      family.data().status === "deleted" ||
      member.data()?.status !== "active" ||
      member.data()?.userId !== uid ||
      member.data()?.familyId !== familyId
    )
      throw new ReceiptError(
        403,
        "Only current family members can manage recurring expenses.",
      );
    return familyId;
  }
  async function category(tx, data) {
    const [cat, area] = await Promise.all([
      tx.get(db.doc(`categories/${data.categoryId}`)),
      tx.get(db.doc(`budgetAreas/${data.budgetAreaId}`)),
    ]);
    if (
      !cat.exists ||
      !area.exists ||
      cat.data().familyId !== data.familyId ||
      area.data().familyId !== data.familyId ||
      cat.data().budgetAreaId !== data.budgetAreaId ||
      cat.data().isArchived === true ||
      area.data().isArchived === true ||
      cat.data().type !== "expense"
    )
      return { reason: "category-unavailable", name: "Expense" };
    if (cat.data().requiresReceipt === true)
      return { reason: "receipt-required", name: cat.data().name || "Expense" };
    return { reason: null, name: cat.data().name || "Expense" };
  }
  const entry = (id, data, uid, index, now) => ({
    familyId: data.familyId,
    userId: uid,
    amount: data.amountCents / 100,
    budgetAreaId: data.budgetAreaId,
    categoryId: data.categoryId,
    type: "expense",
    note: data.note,
    date: occurrenceDate(data.startDate, data.frequency, index),
    createdAt: stamp(now),
    recurringRuleId: id,
    recurringOrdinal: index,
  });
  async function create(uid, input) {
    await currentUser(uid);
    const data = settings(input),
      id = hash(`${uid}:${input.requestId}`),
      ref = collection.doc(id),
      requestHash = hash(JSON.stringify(data));
    return db.runTransaction(async (tx) => {
      await actor(uid, tx, data.familyId);
      const [existing, selection, first] = await Promise.all([
        tx.get(ref),
        category(tx, data),
        tx.get(db.doc(`entries/${entryId(id, 0)}`)),
      ]);
      if (existing.exists) {
        if (
          existing.data().requestHash !== requestHash ||
          existing.data().createdByUid !== uid
        )
          throw new ReceiptError(
            409,
            "This request already belongs to another schedule. Check recurring expenses before starting again.",
          );
        return {
          ruleId: id,
          entryId: existing.data().initialEntryId || null,
          posted: Boolean(existing.data().initialEntryId),
        };
      }
      const now = clock(),
        today = localDate(now, data.timeZone);
      if (data.startDate < today)
        throw new ReceiptError(
          400,
          "Start an automatic recurring expense today or on a future date.",
        );
      if (selection.reason)
        throw new ReceiptError(
          409,
          selection.reason === "receipt-required"
            ? "This category requires a new receipt for each entry. Add these expenses individually."
            : "Choose an active expense category and budget area.",
        );
      if (first.exists)
        throw new ReceiptError(
          409,
          "An entry already uses this schedule request. Check your entries before trying again.",
        );
      const posted = data.startDate === today,
        firstId = posted ? entryId(id, 0) : null;
      const next = nextFields(data, posted ? 1 : 0, posted ? 1 : 0);
      tx.create(ref, {
        ...data,
        ...next,
        ownerUid: uid,
        createdByUid: uid,
        categoryName: String(selection.name),
        requestHash,
        initialEntryId: firstId,
        reason: null,
        createdAt: stamp(now),
        updatedAt: stamp(now),
      });
      if (posted)
        tx.create(db.doc(`entries/${firstId}`), entry(id, data, uid, 0, now));
      return { ruleId: id, entryId: firstId, posted };
    });
  }
  async function list(uid, familyId) {
    await currentUser(uid);
    identifier(familyId);
    await actor(uid, null, familyId);
    const docs = await collection
      .where("familyId", "==", familyId)
      .where("state", "in", ["active", "paused"])
      .get();
    const rules = docs.docs
      .map(publicRule)
      .sort(
        (a, b) =>
          Number(b.state === "active") - Number(a.state === "active") ||
          (a.nextDueDate || "9999").localeCompare(b.nextDueDate || "9999"),
      );
    return { familyId, rules };
  }
  async function act(uid, input = {}) {
    await currentUser(uid);
    if (!input || typeof input !== "object" || Array.isArray(input))
      throw new ReceiptError(400, "Choose a valid recurring expense action.");
    const id = identifier(input.id),
      familyId = identifier(input.familyId);
    if (
      !["pause", "resume", "stop"].includes(input.action) ||
      typeof input.revision !== "string" ||
      input.revision.length > 64 ||
      !/^\d+:\d+$/.test(input.revision)
    )
      throw new ReceiptError(
        400,
        "Refresh recurring expenses and choose a valid action.",
      );
    const ref = collection.doc(id);
    await db.runTransaction(async (tx) => {
      await actor(uid, tx, familyId);
      const snap = await tx.get(ref),
        data = snap.data();
      if (!snap.exists || data.familyId !== familyId)
        throw new ReceiptError(
          404,
          "Recurring expense not found in this family.",
        );
      if (
        (input.action === "pause" && data.state === "paused") ||
        (input.action === "stop" &&
          ["stopped", "completed"].includes(data.state)) ||
        (input.action === "resume" && data.state === "active")
      )
        return;
      if (revision(snap) !== input.revision)
        throw new ReceiptError(
          409,
          "This recurring expense changed. Refresh and try again.",
        );
      const now = clock();
      if (input.action === "stop") {
        tx.update(ref, {
          state: "stopped",
          nextDueDate: null,
          nextDueAt: null,
          reason: null,
          updatedAt: stamp(now),
        });
        return;
      }
      if (input.action === "pause") {
        if (data.state !== "active")
          throw new ReceiptError(
            409,
            "Only an active recurring expense can be paused.",
          );
        tx.update(ref, {
          state: "paused",
          nextDueAt: null,
          reason: "paused",
          updatedAt: stamp(now),
        });
        return;
      }
      if (data.state !== "paused")
        throw new ReceiptError(
          409,
          "Only a paused recurring expense can be resumed.",
        );
      const selection = await category(tx, data);
      if (selection.reason)
        throw new ReceiptError(
          409,
          selection.reason === "receipt-required"
            ? "This category requires individual receipts. It cannot repeat automatically."
            : "This expense category or budget area is no longer available.",
        );
      const index = indexOnOrAfter(
        data.startDate,
        data.frequency,
        localDate(now, data.timeZone),
        data.nextOrdinal,
      );
      tx.update(ref, {
        ...nextFields(data, index, data.postedCount),
        ownerUid: uid,
        categoryName: String(selection.name),
        reason: null,
        updatedAt: stamp(now),
      });
    });
    return publicRule(await ref.get());
  }
  async function postDue(ref) {
    const initial = await ref.get();
    if (!initial.exists || initial.data().state !== "active")
      return { created: 0, continue: false };
    const owner = initial.data().ownerUid;
    let ownerExists = false,
      enabled = false;
    if (owner) {
      try {
        const user = await auth.getUser(owner);
        ownerExists = true;
        enabled = !user.disabled;
      } catch (error) {
        if (error.code !== "auth/user-not-found") throw error;
      }
    }
    return db.runTransaction(async (tx) => {
      const snap = await tx.get(ref),
        data = snap.data(),
        now = clock();
      if (
        !snap.exists ||
        data.state !== "active" ||
        data.ownerUid !== owner ||
        millis(data.nextDueAt) > now
      )
        return { created: 0, continue: false };
      if (data.nextDueDate > localDate(now, data.timeZone))
        return { created: 0, continue: false };
      const [family, member, profile, block, selection, target] =
        await Promise.all([
          tx.get(db.doc(`families/${data.familyId}`)),
          tx.get(db.doc(`familyMembers/${data.familyId}_${owner || "none"}`)),
          tx.get(db.doc(`users/${owner || "none"}`)),
          tx.get(blockRef(owner || "none")),
          category(tx, data),
          tx.get(db.doc(`entries/${entryId(ref.id, data.nextOrdinal)}`)),
        ]);
      if (!family.exists || family.data().status === "deleted") {
        tx.delete(ref);
        return { created: 0, continue: false };
      }
      const ownerValid =
        enabled &&
        member.data()?.status === "active" &&
        member.data()?.userId === owner &&
        member.data()?.familyId === data.familyId &&
        profile.exists &&
        !(block.exists && millis(block.data().until) > now);
      if (!ownerValid || selection.reason) {
        tx.update(ref, {
          state: "paused",
          nextDueAt: null,
          reason: !ownerValid ? "owner-unavailable" : selection.reason,
          ...(!ownerExists
            ? {
                ownerUid: null,
                ...(data.createdByUid === owner ? { createdByUid: null } : {}),
              }
            : {}),
          updatedAt: stamp(now),
        });
        return { created: 0, continue: false };
      }
      const index = data.nextOrdinal;
      if (
        target.exists &&
        (target.data().recurringRuleId !== ref.id ||
          target.data().recurringOrdinal !== index ||
          target.data().familyId !== data.familyId)
      ) {
        tx.update(ref, {
          state: "paused",
          nextDueAt: null,
          reason: "entry-conflict",
          updatedAt: stamp(now),
        });
        return { created: 0, continue: false };
      }
      if (!target.exists)
        tx.create(target.ref, entry(ref.id, data, owner, index, now));
      const next = nextFields(data, index + 1, data.postedCount + 1);
      tx.update(ref, {
        ...next,
        ...(index === 0 ? { initialEntryId: target.id } : {}),
        categoryName: String(selection.name),
        reason: null,
        updatedAt: stamp(now),
      });
      return {
        created: target.exists ? 0 : 1,
        continue: next.state === "active" && millis(next.nextDueAt) <= now,
      };
    });
  }
  async function processDue() {
    const due = await collection
      .where("state", "==", "active")
      .where("nextDueAt", "<=", stamp(clock()))
      .orderBy("nextDueAt")
      .limit(100)
      .get();
    let created = 0,
      steps = 0,
      failed = 0;
    for (const rule of due.docs) {
      for (let count = 0; count < 12 && steps < 100; count++) {
        steps++;
        try {
          const result = await postDue(rule.ref);
          created += result.created;
          if (!result.continue) break;
        } catch {
          failed++;
          break;
        }
      }
      if (steps >= 100) break;
    }
    if (failed)
      throw new Error("Some recurring expenses need a maintenance retry.");
    return { created, processed: steps };
  }
  async function purgeAccount(uid) {
    identifier(uid);
    // A short-lived hashed fence prevents another tab creating a new schedule
    // between the account's server cleanup and final Firebase Auth deletion.
    await blockRef(uid).set({ until: stamp(clock() + DAY) });
    for (const field of ["ownerUid", "createdByUid"]) {
      for (let page = 0; page < 20; page++) {
        const docs = await collection.where(field, "==", uid).limit(200).get();
        if (docs.empty) break;
        for (const doc of docs.docs)
          await db.runTransaction(async (tx) => {
            const current = await tx.get(doc.ref);
            if (!current.exists) return;
            const d = current.data(),
              fields = { updatedAt: stamp(clock()) };
            if (d.ownerUid === uid)
              Object.assign(fields, {
                ownerUid: null,
                state: ["completed", "stopped"].includes(d.state)
                  ? d.state
                  : "paused",
                nextDueAt: null,
                reason: "owner-unavailable",
              });
            if (d.createdByUid === uid) fields.createdByUid = null;
            tx.update(doc.ref, fields);
          });
        if (page === 19)
          throw new Error("Recurring account cleanup needs another retry.");
      }
    }
  }
  async function cleanup() {
    const checkpoint = db.doc("receiptMaintenance/recurring-orphans"),
      saved = (await checkpoint.get()).data()?.after;
    let query = collection.orderBy(FieldPath.documentId()).limit(100);
    if (saved) query = query.startAfter(saved);
    let docs = await query.get();
    if (docs.empty && saved)
      docs = await collection.orderBy(FieldPath.documentId()).limit(100).get();
    for (const record of docs.docs)
      await db.runTransaction(async (tx) => {
        const rule = await tx.get(record.ref);
        if (!rule.exists) return;
        const family = await tx.get(db.doc(`families/${rule.data().familyId}`));
        if (!family.exists || family.data().status === "deleted")
          tx.delete(record.ref);
      });
    await checkpoint.set({
      after: docs.docs.at(-1)?.id || null,
      updatedAt: stamp(clock()),
    });
    const expired = await db
      .collection("recurringAccountBlocks")
      .where("until", "<=", stamp(clock()))
      .limit(200)
      .get();
    if (!expired.empty) {
      const batch = db.batch();
      expired.docs.forEach((doc) => batch.delete(doc.ref));
      await batch.commit();
    }
  }
  async function maintain() {
    const results = await Promise.allSettled([processDue(), cleanup()]);
    if (results.some((result) => result.status === "rejected"))
      throw new Error("Recurring expense maintenance needs a retry.");
  }
  return { create, list, act, processDue, purgeAccount, maintain };
}
