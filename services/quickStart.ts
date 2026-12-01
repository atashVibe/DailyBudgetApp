import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, runTransaction } from "firebase/firestore";
import { auth, db } from "./auth";
import { withTimeout } from "./loading";
export const QUICK_START_VERSION = 1;
const key = (uid: string) =>
  `family-budget:quick-start:${QUICK_START_VERSION}:${uid}`;
export async function hasSeenQuickStart(uid: string) {
  try {
    return (await withTimeout(AsyncStorage.getItem(key(uid)), 1500)) === "seen";
  } catch {
    return false;
  }
}
export async function completeQuickStart(uid: string) {
  // Closing help must never block entry creation or sign-in on a slow network.
  try {
    await withTimeout(AsyncStorage.setItem(key(uid), "seen"), 1500);
  } catch {
    /* Cloud preference can still be saved. */
  }
  if (auth.currentUser?.uid !== uid) return;
  try {
    await withTimeout(
      runTransaction(db, async (tx) => {
        if (auth.currentUser?.uid !== uid) return;
        const ref = doc(db, "users", uid),
          profile = await tx.get(ref);
        if (auth.currentUser?.uid !== uid || !profile.exists()) return;
        if ((profile.data().quickStartVersion || 0) < QUICK_START_VERSION)
          tx.update(ref, { quickStartVersion: QUICK_START_VERSION });
      }),
      10000,
    );
  } catch {
    /* The local preference still keeps help dismissed on this device. */
  }
}
