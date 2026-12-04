import { FieldValue } from "firebase-admin/firestore";
import { identifier } from "./policy.mjs";

const ownershipFields = [
  ["families", "createdBy"],
  ["families", "deletedBy"],
  ["entries", "userId"],
  ["budgetAreas", "createdBy"],
  ["categories", "createdBy"],
  ["invites", "createdBy"],
  ["invites", "acceptedBy"],
];

// The existing authenticated deletion flow supplies the UID and verified email
// from Firebase Admin Auth, never from request input. This reaches former families
// without giving the departing user read/write access to those families.
export async function scrubPersonalAttribution({ db, uid, verifiedEmail }) {
  identifier(uid);
  const targets = new Map();
  const target = (ref) => {
    if (!targets.has(ref.path))
      targets.set(ref.path, { ref, fields: new Set(), recipient: false });
    return targets.get(ref.path);
  };
  await Promise.all(
    ownershipFields.map(async ([collection, field]) => {
      const snapshot = await db
        .collection(collection)
        .where(field, "==", uid)
        .get();
      for (const item of snapshot.docs) target(item.ref).fields.add(field);
    }),
  );
  const email =
    typeof verifiedEmail === "string"
      ? verifiedEmail.trim().toLowerCase()
      : null;
  if (email) {
    const invitations = await db
      .collection("invites")
      .where("email", "==", email)
      .get();
    for (const item of invitations.docs) target(item.ref).recipient = true;
  }
  const pending = [...targets.values()];
  let updated = 0,
    deleted = 0;
  for (let offset = 0; offset < pending.length; offset += 100) {
    const chunk = pending.slice(offset, offset + 100);
    // Read current values inside the transaction: a changed owner must never be
    // scrubbed merely because an earlier query matched the deleting account.
    const counts = await db.runTransaction(async (tx) => {
      const snapshots = await Promise.all(chunk.map(({ ref }) => tx.get(ref)));
      let changed = 0,
        removed = 0;
      for (let i = 0; i < snapshots.length; i++) {
        const current = snapshots[i];
        if (!current.exists) continue;
        const data = current.data(),
          candidate = chunk[i];
        if (candidate.recipient && email && data.email === email) {
          tx.delete(current.ref);
          removed++;
          continue;
        }
        const fields = Object.fromEntries(
          [...candidate.fields]
            .filter((field) => data[field] === uid)
            .map((field) => [field, FieldValue.delete()]),
        );
        if (Object.keys(fields).length) {
          tx.update(current.ref, fields);
          changed++;
        }
      }
      return { updated: changed, deleted: removed };
    });
    updated += counts.updated;
    deleted += counts.deleted;
  }
  return { updated, deleted };
}
