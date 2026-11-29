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
const hash = (v) => createHash("sha256").update(v).digest("hex");
const stamp = (v) => Timestamp.fromMillis(v);
const revision = (s) => `${s.updateTime.seconds}:${s.updateTime.nanoseconds}`;
const entryId = (id, seq) => `recurring_${id}_${seq}`;
const calendarIndex = (d) => d.calendarIndex ?? d.nextOrdinal;
const anchor = (d) => d.anchorDate || d.startDate;
const typeOf = (d) => d.type || "expense";
const tomorrow = (date) =>
  new Date(Date.parse(date) + DAY).toISOString().slice(0, 10);
function amountCents(value) {
  const cents = Math.round(value * 100);
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    cents <= 0 ||
    !Number.isSafeInteger(cents) ||
    Math.abs(value * 100 - cents) > 0.00001
  )
    throw new ReceiptError(
      400,
      "Enter an amount greater than zero with at most two decimals.",
    );
  return cents;
}
function frequency(value) {
  if (typeof value !== "string" || !Object.hasOwn(frequencies, value))
    throw new ReceiptError(400, "Choose a recurrence period.");
  return value;
}
function settings(input) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new ReceiptError(400, "Choose valid recurring transaction settings.");
  const type = input.type ?? "expense";
  if (!["expense", "income"].includes(type))
    throw new ReceiptError(400, "Only expenses and income can repeat.");
  const familyId = identifier(input.familyId),
    budgetAreaId = identifier(input.budgetAreaId);
  const categoryId = input.categoryId ? identifier(input.categoryId) : "";
  if (type === "expense" && !categoryId)
    throw new ReceiptError(400, "Choose an expense category.");
  if (
    typeof input.requestId !== "string" ||
    !/^[a-f0-9-]{36}$/i.test(input.requestId)
  )
    throw new ReceiptError(400, "Reopen the recurring form and try again.");
  const cents = amountCents(input.amount);
  if (typeof input.note !== "string" || input.note.length > 2000)
    throw new ReceiptError(400, "Keep the note within 2,000 characters.");
  if (!validDate(input.startDate))
    throw new ReceiptError(400, "Choose a valid start date.");
  frequency(input.frequency);
  if (!["never", "count", "date"].includes(input.endMode))
    throw new ReceiptError(400, "Choose how long the transaction repeats.");
  if (
    input.endMode === "count" &&
    (!Number.isInteger(input.count) || input.count < 1 || input.count > 9999)
  )
    throw new ReceiptError(
      400,
      "Choose between 1 and 9,999 scheduled transactions.",
    );
  if (
    input.endMode === "date" &&
    (!validDate(input.untilDate) || input.untilDate < input.startDate)
  )
    throw new ReceiptError(
      400,
      "The end date must be on or after the first transaction date.",
    );
  let zone;
  try {
    zone = timeZone(input.timeZone);
  } catch {
    throw new ReceiptError(400, "Choose a valid time zone.");
  }
  return {
    familyId,
    budgetAreaId,
    categoryId,
    type,
    amountCents: cents,
    note: input.note,
    startDate: input.startDate,
    frequency: input.frequency,
    endMode: input.endMode,
    count: input.endMode === "count" ? input.count : null,
    untilDate: input.endMode === "date" ? input.untilDate : null,
    timeZone: zone,
    awaitReceiptForFirst: input.awaitReceiptForFirst === true,
  };
}
// Calendar positions and unique entry sequence numbers are separate. A cadence
// edit can start a new calendar segment without ever reusing an old entry ID.
function nextFields(data, index, postedCount, sequence, generatedCount) {
  const date = occurrenceDate(anchor(data), data.frequency, index);
  const ended =
    !date ||
    (data.endMode === "count" && generatedCount >= data.count) ||
    (data.endMode === "date" && date > data.untilDate);
  return {
    nextOrdinal: sequence,
    calendarIndex: index,
    postedCount,
    generatedCount,
    state: ended ? "completed" : "active",
    nextDueDate: ended ? null : date,
    nextDueAt: ended ? null : stamp(startOfDay(date, data.timeZone)),
  };
}
function publicRule(s, now = Date.now()) {
  const d = s.data();
  return {
    id: s.id,
    revision: revision(s),
    familyId: d.familyId,
    budgetAreaId: d.budgetAreaId,
    categoryId: d.categoryId,
    categoryName: d.categoryName,
    type: typeOf(d),
    restartDate: occurrenceDate(
      anchor(d),
      d.frequency,
      indexOnOrAfter(
        anchor(d),
        d.frequency,
        tomorrow(localDate(now, d.timeZone)),
        calendarIndex(d),
      ),
    ),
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
    generatedCount: d.generatedCount ?? d.postedCount,
    nextDueDate: d.nextDueDate,
    reason: d.reason || null,
  };
}
function publicPending(s) {
  const d = s.data();
  return {
    id: s.id,
    ruleId: d.recurringRuleId,
    familyId: d.familyId,
    categoryName: d.categoryName,
    amount: d.amount,
    date: d.date,
    note: d.note,
    type: d.type,
  };
}
export function createRecurringExpenseService({
  db,
  auth,
  receipts,
  clock = Date.now,
}) {
  const collection = db.collection("recurringExpenses"),
    pendingCollection = db.collection("recurringPendingEntries");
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
  async function actor(uid, tx, expectedFamily, internal = false) {
    const get = (ref) => (tx ? tx.get(ref) : ref.get());
    const [profile, block] = await Promise.all([
      get(db.doc(`users/${uid}`)),
      get(blockRef(uid)),
    ]);
    const familyId = internal ? expectedFamily : profile.data()?.activeFamilyId;
    if (
      !profile.exists ||
      !familyId ||
      (expectedFamily && familyId !== expectedFamily)
    )
      throw new ReceiptError(
        409,
        "Your current family changed. Reopen recurring expenses.",
      );
    identifier(familyId);
    if (block.exists && millis(block.data().until) > clock())
      throw new ReceiptError(
        409,
        "Account deletion is finishing. Please return to Account before creating or resuming transactions.",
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
        "Only current family members can manage recurring transactions.",
      );
    return familyId;
  }
  async function category(tx, d) {
    const [cat, area] = await Promise.all([
      d.categoryId
        ? tx.get(db.doc(`categories/${d.categoryId}`))
        : Promise.resolve(null),
      tx.get(db.doc(`budgetAreas/${d.budgetAreaId}`)),
    ]);
    const income = typeOf(d) === "income";
    if (
      !area.exists ||
      area.data().familyId !== d.familyId ||
      area.data().isArchived === true ||
      (!income &&
        (!cat?.exists ||
          cat.data().familyId !== d.familyId ||
          cat.data().budgetAreaId !== d.budgetAreaId ||
          cat.data().isArchived === true ||
          cat.data().type !== "expense")) ||
      (income &&
        d.categoryId &&
        (!cat?.exists ||
          cat.data().familyId !== d.familyId ||
          cat.data().type !== "income" ||
          cat.data().budgetAreaId !== d.budgetAreaId ||
          cat.data().isArchived === true))
    )
      return {
        reason: "category-unavailable",
        name: income ? "Income" : "Expense",
      };
    return {
      reason: null,
      name: income ? "Income" : cat.data().name || "Expense",
      requiresReceipt: cat?.data()?.requiresReceipt === true,
    };
  }
  const entry = (id, d, uid, sequence, date, now) => ({
    familyId: d.familyId,
    userId: uid,
    amount: d.amountCents / 100,
    budgetAreaId: d.budgetAreaId,
    categoryId: d.categoryId || "",
    type: typeOf(d),
    note: d.note,
    date,
    createdAt: stamp(now),
    recurringRuleId: id,
    recurringOrdinal: sequence,
  });
  async function create(uid, input) {
    await currentUser(uid);
    const data = settings(input),
      id = hash(`${uid}:${input.requestId}`),
      ref = collection.doc(id),
      requestHash = hash(JSON.stringify(data));
    return db.runTransaction(async (tx) => {
      await actor(uid, tx, data.familyId);
      const [existing, selected, first, pending] = await Promise.all([
        tx.get(ref),
        category(tx, data),
        tx.get(db.doc(`entries/${entryId(id, 0)}`)),
        tx.get(pendingCollection.doc(entryId(id, 0))),
      ]);
      if (existing.exists) {
        const legacyHash = hash(
          JSON.stringify({
            familyId: data.familyId,
            categoryId: data.categoryId,
            budgetAreaId: data.budgetAreaId,
            amountCents: data.amountCents,
            note: data.note,
            startDate: data.startDate,
            frequency: data.frequency,
            endMode: data.endMode,
            count: data.count,
            untilDate: data.untilDate,
            timeZone: data.timeZone,
          }),
        );
        const legacyReplay =
          !existing.data().type &&
          data.type === "expense" &&
          !data.awaitReceiptForFirst &&
          existing.data().requestHash === legacyHash;
        if (
          (existing.data().requestHash !== requestHash && !legacyReplay) ||
          existing.data().createdByUid !== uid
        )
          throw new ReceiptError(
            409,
            "This request already belongs to another schedule. Check recurring expenses before starting again.",
          );
        return {
          ruleId: id,
          entryId: existing.data().initialEntryId || null,
          pendingId: existing.data().initialPendingId || null,
          posted: Boolean(existing.data().initialEntryId),
        };
      }
      const now = clock(),
        today = localDate(now, data.timeZone),
        due = data.startDate === today;
      if (data.startDate < today)
        throw new ReceiptError(
          400,
          "Start an automatic recurring transaction today or on a future date.",
        );
      if (data.awaitReceiptForFirst && !due)
        throw new ReceiptError(
          400,
          "Attach the receipt when the first scheduled transaction is due.",
        );
      if (selected.reason)
        throw new ReceiptError(
          409,
          "Choose an active category and budget area for this transaction type.",
        );
      if (first.exists || pending.exists)
        throw new ReceiptError(
          409,
          "An entry already uses this schedule request. Check your entries before trying again.",
        );
      const wait =
          due && (selected.requiresReceipt || data.awaitReceiptForFirst),
        firstId = due ? entryId(id, 0) : null;
      tx.create(ref, {
        ...data,
        ...nextFields(
          data,
          due ? 1 : 0,
          due && !wait ? 1 : 0,
          due ? 1 : 0,
          due ? 1 : 0,
        ),
        ownerUid: uid,
        createdByUid: uid,
        categoryName: String(selected.name),
        requestHash,
        initialEntryId: due && !wait ? firstId : null,
        initialPendingId: wait ? firstId : null,
        reason: null,
        createdAt: stamp(now),
        updatedAt: stamp(now),
      });
      if (due) {
        const fields = entry(id, data, uid, 0, data.startDate, now);
        if (wait)
          tx.create(pendingCollection.doc(firstId), {
            ...fields,
            categoryName: String(selected.name),
            status: "pending",
            receiptRequired: true,
            hasReceipt: false,
          });
        else tx.create(db.doc(`entries/${firstId}`), fields);
      }
      return {
        ruleId: id,
        entryId: due && !wait ? firstId : null,
        pendingId: wait ? firstId : null,
        posted: due && !wait,
      };
    });
  }
  async function list(uid, familyId) {
    await currentUser(uid);
    identifier(familyId);
    await actor(uid, null, familyId);
    const [docs, pending] = await Promise.all([
      collection.where("familyId", "==", familyId).get(),
      pendingCollection
        .where("familyId", "==", familyId)
        .where("status", "==", "pending")
        .get(),
    ]);
    return {
      familyId,
      rules: docs.docs
        .map((snapshot) => publicRule(snapshot, clock()))
        .sort(
          (a, b) =>
            Number(b.state === "active") - Number(a.state === "active") ||
            (a.nextDueDate || "9999").localeCompare(b.nextDueDate || "9999"),
        ),
      pending: pending.docs
        .map(publicPending)
        .sort((a, b) => a.date.localeCompare(b.date)),
    };
  }
  async function act(uid, input = {}) {
    await currentUser(uid);
    if (!input || typeof input !== "object" || Array.isArray(input))
      throw new ReceiptError(400, "Choose a valid recurring action.");
    const id = identifier(input.id),
      familyId = identifier(input.familyId);
    if (
      !["pause", "resume", "stop", "restart", "edit"].includes(input.action) ||
      typeof input.revision !== "string" ||
      input.revision.length > 64 ||
      !/^\d+:\d+$/.test(input.revision)
    )
      throw new ReceiptError(
        400,
        "Refresh recurring expenses and choose a valid action.",
      );
    if (
      ["restart", "edit"].includes(input.action) &&
      (typeof input.requestId !== "string" ||
        !/^[a-f0-9-]{36}$/i.test(input.requestId))
    )
      throw new ReceiptError(
        400,
        "Reopen the recurring transaction and try again.",
      );
    const mutation = input.requestId
      ? {
          key: hash(`${uid}:${input.requestId}`),
          signature: hash(
            JSON.stringify({
              action: input.action,
              amount: input.amount,
              frequency: input.frequency,
              nextDueDate: input.nextDueDate,
              note: input.note,
            }),
          ),
        }
      : null;
    const ref = collection.doc(id);
    await db.runTransaction(async (tx) => {
      await actor(uid, tx, familyId);
      const snap = await tx.get(ref),
        d = snap.data();
      if (!snap.exists || d.familyId !== familyId)
        throw new ReceiptError(
          404,
          "Recurring transaction not found in this family.",
        );
      if (mutation && d.lastMutation?.key === mutation.key) {
        if (d.lastMutation.signature !== mutation.signature)
          throw new ReceiptError(
            409,
            "This confirmation was already used with different settings. Refresh and review.",
          );
        return;
      }
      if (
        (input.action === "pause" && d.state === "paused") ||
        (input.action === "stop" &&
          ["stopped", "completed"].includes(d.state)) ||
        (input.action === "resume" && d.state === "active")
      )
        return;
      if (revision(snap) !== input.revision)
        throw new ReceiptError(
          409,
          "This recurring transaction changed. Refresh and try again.",
        );
      const now = clock(),
        today = localDate(now, d.timeZone);
      if (input.action === "stop" || input.action === "pause") {
        if (input.action === "pause" && d.state !== "active")
          throw new ReceiptError(
            409,
            "Only an active recurring transaction can be paused.",
          );
        tx.update(ref, {
          state: input.action === "stop" ? "stopped" : "paused",
          nextDueAt: null,
          ...(input.action === "stop" ? { nextDueDate: null } : {}),
          reason: null,
          updatedAt: stamp(now),
        });
        return;
      }
      const selected = await category(tx, d);
      if (selected.reason)
        throw new ReceiptError(
          409,
          "This category or budget area is unavailable. Restore it before restarting, or create a schedule with an active category.",
        );
      if (input.action === "resume") {
        if (d.state !== "paused")
          throw new ReceiptError(
            409,
            "Only a paused recurring transaction can be resumed.",
          );
        const index = indexOnOrAfter(
          anchor(d),
          d.frequency,
          today,
          calendarIndex(d),
        );
        tx.update(ref, {
          ...nextFields(
            d,
            index,
            d.postedCount,
            d.nextOrdinal,
            d.generatedCount ?? d.postedCount,
          ),
          ownerUid: uid,
          reason: null,
          updatedAt: stamp(now),
        });
        return;
      }
      if (input.action === "edit" && d.state !== "active")
        throw new ReceiptError(
          409,
          "Restart an ended recurring transaction before editing future transactions.",
        );
      if (input.action === "restart" && d.state === "active")
        throw new ReceiptError(
          409,
          "This recurring transaction is already active.",
        );
      if (input.action === "edit" && millis(d.nextDueAt) <= now)
        throw new ReceiptError(
          409,
          "A transaction is already due. Let the cloud update finish before changing future transactions.",
        );
      const cents =
          input.amount === undefined
            ? d.amountCents
            : amountCents(input.amount),
        period =
          input.frequency === undefined
            ? d.frequency
            : frequency(input.frequency);
      if (
        input.note !== undefined &&
        (typeof input.note !== "string" || input.note.length > 2000)
      )
        throw new ReceiptError(
          400,
          "Keep the description within 2,000 characters.",
        );
      let segment = {
        ...d,
        amountCents: cents,
        frequency: period,
        ...(input.note === undefined ? {} : { note: input.note }),
      };
      let index;
      if (
        (input.nextDueDate !== undefined &&
          input.nextDueDate !== d.nextDueDate) ||
        period !== d.frequency
      ) {
        const next = input.nextDueDate;
        if (!validDate(next) || next <= today)
          throw new ReceiptError(
            400,
            "Choose a future next date. Existing and inactive dates will not be added again.",
          );
        segment.anchorDate = next;
        index = 0;
      } else
        index = indexOnOrAfter(
          anchor(d),
          period,
          tomorrow(today),
          calendarIndex(d),
        );
      // Restart deliberately begins a new open-ended run, retaining its rule ID,
      // original start date, prior transactions and monotonically unique IDs.
      if (input.action === "restart")
        Object.assign(segment, {
          endMode: "never",
          count: null,
          untilDate: null,
        });
      if (
        input.action === "edit" &&
        segment.endMode === "date" &&
        occurrenceDate(anchor(segment), segment.frequency, index) >
          segment.untilDate
      )
        throw new ReceiptError(
          400,
          "The next date must be on or before this schedule's end date.",
        );
      const next = nextFields(
        segment,
        index,
        d.postedCount,
        d.nextOrdinal,
        d.generatedCount ?? d.postedCount,
      );
      tx.update(ref, {
        ...next,
        amountCents: cents,
        frequency: period,
        anchorDate: segment.anchorDate || d.startDate,
        note: segment.note,
        endMode: segment.endMode,
        count: segment.count,
        untilDate: segment.untilDate,
        ownerUid: uid,
        categoryName: String(selected.name),
        reason: null,
        lastMutation: mutation,
        updatedAt: stamp(now),
      });
    });
    return publicRule(await ref.get(), clock());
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
      } catch (err) {
        if (err.code !== "auth/user-not-found") throw err;
      }
    }
    return db.runTransaction(async (tx) => {
      const snap = await tx.get(ref),
        d = snap.data(),
        now = clock();
      if (
        !snap.exists ||
        d.state !== "active" ||
        d.ownerUid !== owner ||
        millis(d.nextDueAt) > now ||
        d.nextDueDate > localDate(now, d.timeZone)
      )
        return { created: 0, continue: false };
      const id = entryId(ref.id, d.nextOrdinal);
      const [family, member, profile, block, selected, existing, pending] =
        await Promise.all([
          tx.get(db.doc(`families/${d.familyId}`)),
          tx.get(db.doc(`familyMembers/${d.familyId}_${owner || "none"}`)),
          tx.get(db.doc(`users/${owner || "none"}`)),
          tx.get(blockRef(owner || "none")),
          category(tx, d),
          tx.get(db.doc(`entries/${id}`)),
          tx.get(pendingCollection.doc(id)),
        ]);
      if (!family.exists || family.data().status === "deleted") {
        tx.delete(ref);
        return { created: 0, continue: false };
      }
      const valid =
        enabled &&
        member.data()?.status === "active" &&
        member.data()?.userId === owner &&
        member.data()?.familyId === d.familyId &&
        profile.exists &&
        !(block.exists && millis(block.data().until) > now);
      if (!valid || selected.reason) {
        tx.update(ref, {
          state: "paused",
          nextDueAt: null,
          reason: !valid ? "owner-unavailable" : selected.reason,
          ...(!ownerExists
            ? {
                ownerUid: null,
                ...(d.createdByUid === owner ? { createdByUid: null } : {}),
              }
            : {}),
          updatedAt: stamp(now),
        });
        return { created: 0, continue: false };
      }
      const conflict = (doc) =>
        doc.exists &&
        (doc.data().recurringRuleId !== ref.id ||
          doc.data().recurringOrdinal !== d.nextOrdinal ||
          doc.data().familyId !== d.familyId);
      if (conflict(existing) || conflict(pending)) {
        tx.update(ref, {
          state: "paused",
          nextDueAt: null,
          reason: "entry-conflict",
          updatedAt: stamp(now),
        });
        return { created: 0, continue: false };
      }
      const wait =
        pending.exists ||
        (!existing.exists && selected.requiresReceipt === true);
      const fields = entry(ref.id, d, owner, d.nextOrdinal, d.nextDueDate, now);
      if (!existing.exists && !pending.exists) {
        if (wait)
          tx.create(pending.ref, {
            ...fields,
            categoryName: String(selected.name),
            status: "pending",
            receiptRequired: true,
            hasReceipt: false,
          });
        else tx.create(existing.ref, fields);
      }
      const next = nextFields(
        d,
        calendarIndex(d) + 1,
        d.postedCount + (wait ? 0 : 1),
        d.nextOrdinal + 1,
        (d.generatedCount ?? d.postedCount) + 1,
      );
      tx.update(ref, {
        ...next,
        ...(d.nextOrdinal === 0
          ? {
              initialEntryId: wait ? null : id,
              initialPendingId: wait ? id : null,
            }
          : {}),
        categoryName: String(selected.name),
        reason: null,
        updatedAt: stamp(now),
      });
      return {
        created: existing.exists || wait ? 0 : 1,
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
      processed = 0,
      failed = 0;
    for (const rule of due.docs) {
      for (let count = 0; count < 12 && processed < 100; count++) {
        processed++;
        try {
          const result = await postDue(rule.ref);
          created += result.created;
          if (!result.continue) break;
        } catch {
          failed++;
          break;
        }
      }
      if (processed >= 100) break;
    }
    if (failed)
      throw new Error("Some recurring transactions need a maintenance retry.");
    return { created, processed };
  }
  async function finalizePending(uid, input = {}, internal = false) {
    await currentUser(uid);
    const id = identifier(input.id),
      familyId = identifier(input.familyId);
    if (!receipts)
      throw new ReceiptError(
        503,
        "Receipt confirmation is unavailable. Please retry.",
      );
    return receipts.withFamilyLock(familyId, async (fence) => {
      const access = await receipts.getAccess(uid, familyId);
      if (!access.canRead)
        throw new ReceiptError(
          403,
          "Your family needs receipt access to complete this pending transaction.",
        );
      return db.runTransaction(async (tx) => {
        await fence(tx);
        await actor(uid, tx, familyId, internal);
        const [pending, existing, files] = await Promise.all([
          tx.get(pendingCollection.doc(id)),
          tx.get(db.doc(`entries/${id}`)),
          tx.get(db.collection("receipts").where("transactionId", "==", id)),
        ]);
        const d = pending.data();
        if (!pending.exists || d.familyId !== familyId)
          throw new ReceiptError(
            404,
            "Pending transaction not found in this family.",
          );
        if (existing.exists) {
          if (
            existing.data().familyId !== familyId ||
            existing.data().recurringRuleId !== d.recurringRuleId
          )
            throw new ReceiptError(409, "An entry conflict needs review.");
          return { entryId: id };
        }
        if (d.status !== "pending")
          throw new ReceiptError(
            409,
            "Refresh the pending transaction before retrying.",
          );
        const rule = await tx.get(collection.doc(d.recurringRuleId));
        const ready = files.docs.filter(
          (f) => f.data().familyId === familyId && f.data().status === "ready",
        );
        if (!ready.length)
          throw new ReceiptError(
            409,
            "Attach a receipt before this transaction is added.",
          );
        const { status, receiptRequired, categoryName, hasReceipt, ...fields } =
          d;
        tx.create(existing.ref, {
          ...fields,
          userId: uid,
          createdAt: stamp(clock()),
          receiptId: ready[0].id,
        });
        ready.forEach((file) =>
          tx.update(file.ref, { draft: false, transactionDate: d.date }),
        );
        tx.update(pending.ref, {
          status: "posted",
          completedByUid: uid,
          postedAt: stamp(clock()),
          hasReceipt: false,
        });
        if (rule.exists)
          tx.update(rule.ref, {
            postedCount: (rule.data().postedCount || 0) + 1,
            ...(d.recurringOrdinal === 0 ? { initialEntryId: id } : {}),
            updatedAt: stamp(clock()),
          });
        return { entryId: id };
      });
    });
  }
  async function completeReadyPending() {
    const checkpoint = db.doc(
        "receiptMaintenance/recurring-receipt-confirmations",
      ),
      saved = (await checkpoint.get()).data()?.after;
    let query = pendingCollection
      .where("status", "==", "pending")
      .where("hasReceipt", "==", true)
      .orderBy(FieldPath.documentId())
      .limit(100);
    let docs = await (saved ? query.startAfter(saved) : query).get();
    if (docs.empty && saved) docs = await query.get();
    for (const item of docs.docs) {
      const files = await db
        .collection("receipts")
        .where("transactionId", "==", item.id)
        .where("status", "==", "ready")
        .get();
      const candidates = [
        ...new Set(
          files.docs
            .filter((f) => f.data().familyId === item.data().familyId)
            .map((f) => f.data().updatedBy)
            .filter((uid) => typeof uid === "string"),
        ),
      ];
      if (!files.size) {
        await db.runTransaction(async (tx) => {
          const [pending, currentFiles] = await Promise.all([
            tx.get(item.ref),
            tx.get(
              db
                .collection("receipts")
                .where("transactionId", "==", item.id)
                .where("status", "==", "ready"),
            ),
          ]);
          if (
            pending.exists &&
            pending.data().status === "pending" &&
            currentFiles.empty
          )
            tx.update(item.ref, { hasReceipt: false });
        });
      }
      for (const uid of candidates) {
        try {
          await finalizePending(
            uid,
            { id: item.id, familyId: item.data().familyId },
            true,
          );
          break;
        } catch (e) {
          if (![403, 404, 409].includes(e.status)) throw e;
        }
      }
    }
    await checkpoint.set({
      after: docs.docs.at(-1)?.id || null,
      updatedAt: stamp(clock()),
    });
  }
  async function forecast(uid, familyId, month) {
    await currentUser(uid);
    identifier(familyId);
    await actor(uid, null, familyId);
    if (
      typeof month !== "string" ||
      !/^\d{4}-\d{2}$/.test(month) ||
      !validDate(`${month}-01`)
    )
      throw new ReceiptError(400, "Choose a valid forecast month.");
    const start = `${month}-01`,
      end = new Date(
        Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0),
      )
        .toISOString()
        .slice(0, 10);
    const rules = await collection
      .where("familyId", "==", familyId)
      .where("state", "==", "active")
      .get();
    let expenseCents = 0,
      incomeCents = 0,
      count = 0;
    for (const item of rules.docs) {
      const d = item.data(),
        today = localDate(clock(), d.timeZone);
      let index = indexOnOrAfter(
        anchor(d),
        d.frequency,
        start > today ? start : today,
        calendarIndex(d),
      );
      let used = Math.max(0, index - calendarIndex(d));
      for (let n = 0; n < 32; n++, index++, used++) {
        const date = occurrenceDate(anchor(d), d.frequency, index);
        if (
          !date ||
          date > end ||
          (d.endMode === "date" && date > d.untilDate) ||
          (d.endMode === "count" &&
            (d.generatedCount ?? d.postedCount) + used >= d.count)
        )
          break;
        if (typeOf(d) === "income") incomeCents += d.amountCents;
        else expenseCents += d.amountCents;
        count++;
      }
    }
    return {
      familyId,
      month,
      expenses: expenseCents / 100,
      income: incomeCents / 100,
      count,
    };
  }
  async function purgeAccount(uid) {
    identifier(uid);
    await blockRef(uid).set({ until: stamp(clock() + DAY) });
    for (const [target, fields] of [
      [collection, ["ownerUid", "createdByUid"]],
      [pendingCollection, ["userId", "completedByUid"]],
    ]) {
      for (const field of fields)
        for (let page = 0; page < 20; page++) {
          const docs = await target.where(field, "==", uid).limit(200).get();
          if (docs.empty) break;
          for (const record of docs.docs)
            await db.runTransaction(async (tx) => {
              const current = await tx.get(record.ref);
              if (!current.exists) return;
              const d = current.data(),
                patch = { updatedAt: stamp(clock()) };
              if (d[field] === uid) patch[field] = null;
              if (d.ownerUid === uid)
                Object.assign(patch, {
                  ownerUid: null,
                  state: ["completed", "stopped"].includes(d.state)
                    ? d.state
                    : "paused",
                  nextDueAt: null,
                  reason: "owner-unavailable",
                });
              if (d.createdByUid === uid) patch.createdByUid = null;
              tx.update(record.ref, patch);
            });
          if (page === 19)
            throw new Error("Recurring account cleanup needs another retry.");
        }
    }
  }
  async function cleanup() {
    for (const [target, name] of [
      [collection, "recurring-orphans"],
      [pendingCollection, "recurring-pending-orphans"],
    ]) {
      const checkpoint = db.doc(`receiptMaintenance/${name}`),
        saved = (await checkpoint.get()).data()?.after;
      let query = target.orderBy(FieldPath.documentId()).limit(100);
      if (saved) query = query.startAfter(saved);
      let docs = await query.get();
      if (docs.empty && saved)
        docs = await target.orderBy(FieldPath.documentId()).limit(100).get();
      for (const record of docs.docs)
        await db.runTransaction(async (tx) => {
          const current = await tx.get(record.ref);
          if (!current.exists) return;
          const family = await tx.get(
            db.doc(`families/${current.data().familyId}`),
          );
          if (!family.exists || family.data().status === "deleted")
            tx.delete(record.ref);
        });
      await checkpoint.set({
        after: docs.docs.at(-1)?.id || null,
        updatedAt: stamp(clock()),
      });
    }
    const expired = await db
      .collection("recurringAccountBlocks")
      .where("until", "<=", stamp(clock()))
      .limit(200)
      .get();
    if (!expired.empty) {
      const batch = db.batch();
      expired.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  }
  async function maintain() {
    const results = await Promise.allSettled([
      processDue(),
      cleanup(),
      completeReadyPending(),
    ]);
    if (results.some((r) => r.status === "rejected"))
      throw new Error("Recurring maintenance needs a retry.");
  }
  return {
    create,
    list,
    act,
    processDue,
    finalizePending,
    forecast,
    purgeAccount,
    maintain,
  };
}
