import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { onAuthStateChanged } from "firebase/auth";
import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { auth, db } from "../services/auth";
import type { SpendingData } from "../services/categorySpending";

type State = {
  status: "loading" | "ready" | "error";
  data?: SpendingData;
  error?: string;
};

// This report only subscribes to the current family's existing records. In
// particular, viewing it must not seed areas or update a member's profile.
export function useCategorySpendingData() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  useFocusEffect(
    useCallback(() => {
      let disposed = false,
        generation = 0;
      let unsubscribeProfile = () => {};
      let unsubscribeFamily = () => {};
      let watchdog: ReturnType<typeof setTimeout> | undefined;
      const clearWatchdog = () => {
        clearTimeout(watchdog);
        watchdog = undefined;
      };
      const loading = () => {
        setState({ status: "loading" });
        clearWatchdog();
        watchdog = setTimeout(() => {
          if (!disposed) {
            unsubscribeFamily();
            setState({
              status: "error",
              error:
                "Could not load the report. Check your connection and retry.",
            });
          }
        }, 15000);
      };
      const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
        generation++;
        unsubscribeProfile();
        unsubscribeFamily();
        clearWatchdog();
        if (disposed) return;
        if (!user) {
          setState({
            status: "error",
            error: "Sign in to view your family report.",
          });
          return;
        }
        loading();
        let currentFamily = "";
        unsubscribeProfile = onSnapshot(
          doc(db, "users", user.uid),
          (snapshot) => {
            if (disposed || auth.currentUser?.uid !== user.uid) return;
            const familyId = snapshot.data()?.activeFamilyId;
            if (typeof familyId !== "string" || !familyId) {
              generation++;
              currentFamily = "";
              unsubscribeFamily();
              clearWatchdog();
              setState({
                status: "error",
                error:
                  "Select an active family on Dashboard to view its report.",
              });
              return;
            }
            if (familyId === currentFamily) return;
            currentFamily = familyId;
            unsubscribeFamily();
            const token = ++generation;
            const stale = () =>
              disposed ||
              generation !== token ||
              auth.currentUser?.uid !== user.uid;
            loading();
            let familyActive = false,
              memberActive = false,
              started = false,
              blocked = false;
            let dataStops: (() => void)[] = [];
            let current: SpendingData = {
              familyId,
              entries: [],
              categories: [],
              areas: [],
              members: [],
            };
            const loaded = new Set<string>();
            const stopData = () => {
              dataStops.forEach((stop) => stop());
              dataStops = [];
              loaded.clear();
              started = false;
            };
            const fail = (message: string) => {
              if (stale()) return;
              stopData();
              clearWatchdog();
              setState({ status: "error", error: message });
            };
            const queryFailure = () => {
              blocked = true;
              fail(
                "Could not load the report. Check your connection and family access, then retry.",
              );
            };
            const startData = () => {
              if (
                stale() ||
                !familyActive ||
                !memberActive ||
                started ||
                blocked
              )
                return;
              started = true;
              current = {
                familyId,
                entries: [],
                categories: [],
                areas: [],
                members: [],
              };
              loading();
              function watch<
                K extends "entries" | "categories" | "areas" | "members",
              >(
                key: K,
                path: string,
                read: (item: QueryDocumentSnapshot) => SpendingData[K][number],
              ) {
                dataStops.push(
                  onSnapshot(
                    query(
                      collection(db, path),
                      where("familyId", "==", familyId),
                    ),
                    (snapshot) => {
                      if (stale() || !familyActive || !memberActive || blocked)
                        return;
                      current = { ...current, [key]: snapshot.docs.map(read) };
                      loaded.add(key);
                      if (loaded.size === 4) {
                        clearWatchdog();
                        setState({ status: "ready", data: current });
                      }
                    },
                    queryFailure,
                  ),
                );
              }
              watch("entries", "entries", (item) => {
                const e = item.data();
                return {
                  id: item.id,
                  familyId,
                  amount: typeof e.amount === "number" ? e.amount : Number.NaN,
                  type: String(e.type || "expense").toLowerCase(),
                  date: typeof e.date === "string" ? e.date : undefined,
                  userId: typeof e.userId === "string" ? e.userId : undefined,
                  budgetAreaId:
                    typeof e.budgetAreaId === "string"
                      ? e.budgetAreaId
                      : undefined,
                  categoryId:
                    typeof e.categoryId === "string" ? e.categoryId : undefined,
                  category:
                    typeof e.category === "string" ? e.category : undefined,
                };
              });
              watch("categories", "categories", (item) => ({
                id: item.id,
                name: String(item.data().name || "Uncategorized"),
                budgetAreaId: item.data().budgetAreaId,
                isArchived: item.data().isArchived === true,
              }));
              watch("areas", "budgetAreas", (item) => ({
                id: item.id,
                name: String(item.data().name || "Unnamed budget area"),
                isArchived: item.data().isArchived === true,
              }));
              // No invitation lookup or identity reconstruction for deleted members.
              watch("members", "familyMembers", (item) => {
                const member = item.data();
                const email =
                  typeof member.email === "string" &&
                  !member.email.endsWith("@privaterelay.appleid.com")
                    ? member.email
                    : "";
                return {
                  userId:
                    member.status === "active" &&
                    typeof member.userId === "string"
                      ? member.userId
                      : "",
                  name:
                    String(member.displayName || email || "Family member") +
                    (member.userId === user.uid ? " (You)" : ""),
                };
              });
            };
            const familyStop = onSnapshot(
              doc(db, "families", familyId),
              { includeMetadataChanges: true },
              (snapshot) => {
                if (stale()) return;
                if (snapshot.metadata.fromCache) return;
                familyActive =
                  !snapshot.metadata.fromCache &&
                  snapshot.exists() &&
                  snapshot.data().status === "active";
                if (!snapshot.metadata.fromCache && !familyActive)
                  fail(
                    "This family is no longer available. Open Dashboard to select your family.",
                  );
                else startData();
              },
              queryFailure,
            );
            const memberStop = onSnapshot(
              doc(db, "familyMembers", `${familyId}_${user.uid}`),
              { includeMetadataChanges: true },
              (snapshot) => {
                if (stale()) return;
                if (snapshot.metadata.fromCache) return;
                memberActive =
                  !snapshot.metadata.fromCache &&
                  snapshot.data()?.status === "active" &&
                  snapshot.data()?.familyId === familyId &&
                  snapshot.data()?.userId === user.uid;
                if (!snapshot.metadata.fromCache && !memberActive)
                  fail(
                    "Your family access changed. Open Dashboard to select your family.",
                  );
                else startData();
              },
              queryFailure,
            );
            unsubscribeFamily = () => {
              generation++;
              stopData();
              familyStop();
              memberStop();
            };
          },
          () => {
            generation++;
            unsubscribeFamily();
            clearWatchdog();
            if (!disposed)
              setState({
                status: "error",
                error:
                  "Could not load your family. Check your connection and retry.",
              });
          },
        );
      });
      return () => {
        disposed = true;
        generation++;
        clearWatchdog();
        unsubscribeAuth();
        unsubscribeProfile();
        unsubscribeFamily();
        // Drawer screens can remain mounted while hidden. Do not retain a
        // family's report for the first render of a later focused session.
        setState({ status: "loading" });
      };
    }, [attempt]),
  );
  return { ...state, retry: () => setAttempt((value) => value + 1) };
}
