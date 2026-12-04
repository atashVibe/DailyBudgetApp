import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";

// Exercise the actual persistence services against an isolated transaction store.
// This never initializes Firebase, loads credentials or connects to a backend.
const stubUrl = (source) =>
  `data:text/javascript,${encodeURIComponent(source)}`;
const firestore = stubUrl(
  [
    "collection",
    "doc",
    "getDoc",
    "getDocs",
    "query",
    "where",
    "runTransaction",
    "serverTimestamp",
    "addDoc",
    "updateDoc",
    "writeBatch",
  ]
    .map(
      (name) =>
        `export const ${name} = (...args) => globalThis.__financeStore.${name}(...args);`,
    )
    .join("\n"),
);
const auth = stubUrl(
  "export const db = {}; export const auth = { get currentUser() { return globalThis.__financeStore.user; } };",
);
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "firebase/firestore")
      return { url: firestore, shortCircuit: true };
    if (specifier === "./auth" && context.parentURL?.includes("/services/"))
      return { url: auth, shortCircuit: true };
    if (
      specifier === "./quickStart" &&
      context.parentURL?.includes("/services/")
    )
      return {
        url: stubUrl("export const QUICK_START_VERSION = 1;"),
        shortCircuit: true,
      };
    if (specifier.startsWith(".") && !/\.[a-z]+$/i.test(specifier))
      return next(`${specifier}.ts`, context);
    return next(specifier, context);
  },
});
const {
  ensureDailyExpensesArea,
  getBudgetAreas,
  archiveBudgetArea,
  updateBudgetAreaName,
} = await import("../services/budgetAreas.ts");
const { saveFamilySetup, deferFamilySetup, saveBudgetTrackingStart } =
  await import("../services/familySetup.ts");
hooks.deregister();

function fixture({ role = "admin", setup, areas = [], categories = [] } = {}) {
  const records = new Map([
    [
      "families/family",
      { status: "active", dailyBudget: 30, ...(setup ? { setup } : {}) },
    ],
    ["users/user", { activeFamilyId: "family" }],
    ["familyMembers/family_user", { status: "active", role }],
    [
      "entries/existing",
      { budgetAreaId: "legacy-id", amount: 12, note: "Keep this entry" },
    ],
    ...areas.map((area) => [
      `budgetAreas/${area.id}`,
      { familyId: "family", isArchived: false, ...area },
    ]),
    ...categories.map((category) => [`categories/${category.id}`, category]),
  ]);
  const ref = (path) => ({ path, id: path.split("/").at(-1) });
  const snapshot = (item) => ({
    ...item,
    ref: item,
    exists: () => records.has(item.path),
    data: () => structuredClone(records.get(item.path)),
  });
  let nextId = 0;
  const apply = (path, fields, replace = false) => {
    const value = replace ? {} : structuredClone(records.get(path) || {});
    for (const [key, field] of Object.entries(fields)) {
      const parts = key.split(".");
      let target = value;
      for (const part of parts.slice(0, -1)) target = target[part] ||= {};
      target[parts.at(-1)] = structuredClone(field);
    }
    records.set(path, value);
  };
  const store = {
    user: { uid: "user" },
    records,
    writes: 0,
    retryOnce: false,
    collection: (_db, path) => ref(path),
    doc: (base, ...parts) =>
      ref(parts.length ? parts.join("/") : `${base.path}/auto-${++nextId}`),
    where: (field, op, value) => ({ field, op, value }),
    query: (base, ...filters) => ({ ...base, filters }),
    getDoc: async (item) => snapshot(item),
    afterAreaQuery: null,
    getDocs: async (q) => {
      const docs = [...records]
        .filter(
          ([path, data]) =>
            path.startsWith(`${q.path}/`) &&
            q.filters.every(({ field, value }) => data[field] === value),
        )
        .map(([path]) => snapshot(ref(path)));
      if (store.afterAreaQuery) {
        const afterQuery = store.afterAreaQuery;
        store.afterAreaQuery = null;
        afterQuery();
      }
      return { docs };
    },
    serverTimestamp: () => "server-timestamp",
    updateDoc: async (item, value) => {
      store.writes++;
      apply(item.path, value);
    },
    runTransaction: async (_db, operation) => {
      const attempt = async (commit) => {
        const writes = [];
        let hasWrites = false;
        const result = await operation({
          get: async (item) => {
            assert.equal(
              hasWrites,
              false,
              "Firestore transactions must finish reads before writes",
            );
            // Existing rules authorize reads using resource.data.familyId, so
            // a direct get of an absent budget-area document is denied.
            if (item.path.startsWith("budgetAreas/") && !records.has(item.path))
              throw new Error("permission-denied: missing budget area");
            return snapshot(item);
          },
          set: (item, value) => {
            if (
              item.path.startsWith("budgetAreas/") &&
              records.has(item.path) &&
              records.get(item.path).familyId !== value.familyId
            )
              throw new Error("permission-denied: foreign budget area");
            hasWrites = true;
            writes.push([item.path, value, true]);
          },
          update: (item, value) => {
            hasWrites = true;
            writes.push([item.path, value]);
          },
        });
        if (commit)
          for (const args of writes) {
            store.writes++;
            apply(...args);
          }
        return result;
      };
      if (store.retryOnce) {
        store.retryOnce = false;
        await attempt(false);
      }
      return attempt(true);
    },
  };
  globalThis.__financeStore = store;
  return store;
}
const areaRecords = (store) =>
  [...store.records].filter(([path]) => path.startsWith("budgetAreas/"));
const categoryRecords = (store) =>
  [...store.records].filter(([path]) => path.startsWith("categories/"));

test("tracking start is explicitly saved once, preserves unrelated records and supports an earlier confirmed date", async () => {
  const store = fixture();
  const original = structuredClone(store.records.get("entries/existing"));
  assert.equal(
    store.records.get("families/family").budgetTrackingStartDate,
    undefined,
  );
  await saveBudgetTrackingStart("family", "2026-07-10", null);
  await saveBudgetTrackingStart("family", "2026-07-10", null);
  assert.equal(
    store.records.get("families/family").budgetTrackingStartDate,
    "2026-07-10",
  );
  await saveBudgetTrackingStart("family", "2025-11-01", "2026-07-10");
  assert.equal(
    store.records.get("families/family").budgetTrackingStartDate,
    "2025-11-01",
  );
  assert.equal(store.records.get("families/family").dailyBudget, 30);
  assert.deepEqual(store.records.get("entries/existing"), original);
});
test("members, stale edits, inactive membership and a changed active family cannot change tracking start", async () => {
  for (const change of [
    (store) => {
      store.records.get("familyMembers/family_user").role = "member";
    },
    (store) => {
      store.records.get("familyMembers/family_user").status = "left";
    },
    (store) => {
      store.records.get("users/user").activeFamilyId = "other";
    },
    (store) => {
      store.records.get("families/family").budgetTrackingStartDate =
        "2026-06-01";
    },
  ]) {
    const store = fixture();
    change(store);
    const before = structuredClone([...store.records]);
    await assert.rejects(saveBudgetTrackingStart("family", "2026-07-10", null));
    assert.deepEqual([...store.records], before);
    assert.equal(store.writes, 0);
  }
});
test("invalid/future tracking starts do not write or infer a date", async () => {
  for (const value of ["2026-02-30", "invalid", "9999-01-01"]) {
    const store = fixture();
    await assert.rejects(saveBudgetTrackingStart("family", value, null));
    assert.equal(store.writes, 0);
    assert.equal(
      store.records.get("families/family").budgetTrackingStartDate,
      undefined,
    );
  }
});

test("legacy adoption preserves IDs, entries, categories, custom defaults and unrelated setup", async () => {
  const store = fixture({
    setup: {
      businessAreaId: "custom-id",
      incomeSources: [{ name: "Salary", monthlyAmount: 5000 }],
    },
    areas: [
      { id: "legacy-id", name: "Daily Life", isDefault: false },
      { id: "custom-id", name: "My own area", isDefault: true },
    ],
    categories: [
      {
        id: "custom-category",
        name: "Customized",
        icon: "star",
        budgetAreaId: "legacy-id",
      },
    ],
  });
  const before = structuredClone(store.records);
  assert.equal(await ensureDailyExpensesArea("family"), "legacy-id");
  assert.equal(
    store.records.get("budgetAreas/legacy-id").name,
    "Daily Expenses",
  );
  assert.equal(
    store.records.get("families/family").setup.dailyAreaId,
    "legacy-id",
  );
  for (const path of [
    "budgetAreas/custom-id",
    "categories/custom-category",
    "entries/existing",
  ])
    assert.deepEqual(store.records.get(path), before.get(path));
  assert.deepEqual(
    store.records.get("families/family").setup.incomeSources,
    before.get("families/family").setup.incomeSources,
  );
  assert.equal(store.records.get("budgetAreas/legacy-id").isDefault, false);
  const after = structuredClone(store.records),
    writes = store.writes;
  await ensureDailyExpensesArea("family");
  assert.deepEqual(store.records, after);
  assert.equal(
    store.writes,
    writes,
    "reopening an adopted family performs no data writes",
  );
});

test("reserved daily IDs seed once across retries without creating additional named areas", async () => {
  const store = fixture({ setup: { version: 0, dailyAreaId: "reserved-id" } });
  store.retryOnce = true;
  assert.equal(await ensureDailyExpensesArea("family"), "reserved-id");
  assert.equal(areaRecords(store).length, 1);
  assert.equal(categoryRecords(store).length, 8);
  assert.equal(
    store.records.get("budgetAreas/reserved-id").name,
    "Daily Expenses",
  );
  const after = structuredClone(store.records);
  await ensureDailyExpensesArea("family");
  assert.deepEqual(store.records, after);
});

test("families with only custom areas get a daily area without replacing their default", async () => {
  const store = fixture({
    areas: [{ id: "custom-id", name: "Client-chosen name", isDefault: true }],
  });
  const id = await ensureDailyExpensesArea("family");
  assert.equal(id, "family_daily_expenses");
  assert.equal(areaRecords(store).length, 2);
  assert.equal(store.records.get(`budgetAreas/${id}`).isDefault, false);
  assert.equal(store.records.get("budgetAreas/custom-id").isDefault, true);
});

test("saved daily IDs survive display-name changes without selecting another same-named area", async () => {
  const store = fixture({
    setup: { dailyAreaId: "real-id", dailyAreaSeeded: true },
    areas: [
      { id: "real-id", name: "Renamed", isDefault: false },
      { id: "other", name: "Daily Expenses", isDefault: true },
    ],
  });
  assert.equal(await ensureDailyExpensesArea("family"), "real-id");
  assert.equal(store.records.get("budgetAreas/real-id").isDailyExpenses, true);
  assert.equal(
    store.records.get("budgetAreas/other").isDailyExpenses,
    undefined,
  );
});

test("members resolve and see the legacy daily area without gaining write permissions", async () => {
  const store = fixture({
    role: "member",
    areas: [{ id: "legacy-id", name: "Daily Life", isDefault: true }],
  });
  const before = structuredClone(store.records);
  assert.equal(await ensureDailyExpensesArea("family"), "legacy-id");
  assert.equal((await getBudgetAreas("family"))[0].name, "Daily Expenses");
  assert.deepEqual(store.records, before);
  assert.equal(store.writes, 0);
});

test("daily area is protected while custom renaming and archiving still work", async () => {
  const store = fixture({
    areas: [
      { id: "legacy-id", name: "Daily Life", isDefault: true },
      { id: "custom-id", name: "Custom", isDefault: false },
    ],
  });
  await ensureDailyExpensesArea("family");
  await assert.rejects(archiveBudgetArea("family", "legacy-id"), /required/);
  await assert.rejects(
    updateBudgetAreaName("legacy-id", "Other"),
    /keeps its name/,
  );
  await updateBudgetAreaName("custom-id", "New custom name");
  await archiveBudgetArea("family", "custom-id");
  assert.equal(
    store.records.get("budgetAreas/custom-id").name,
    "New custom name",
  );
  assert.equal(store.records.get("budgetAreas/custom-id").isArchived, true);
});

test("setup can save missing income, explicit zero, positive income and removal without reseeding", async () => {
  const store = fixture({ setup: { version: 0, dailyAreaId: "reserved-id" } });
  for (const sources of [
    [],
    [{ name: "No income", monthlyAmount: 0 }],
    [{ name: "Salary", monthlyAmount: 5000 }],
    [],
  ]) {
    await saveFamilySetup("family", {
      dailyBudget: 30,
      incomeSources: sources,
      businessName: null,
    });
    assert.deepEqual(
      store.records.get("families/family").setup.incomeSources,
      sources,
    );
    assert.equal(areaRecords(store).length, 1);
    assert.equal(categoryRecords(store).length, 8);
  }
});

test("deferring setup never requires income and preserves existing setup answers", async () => {
  const store = fixture({
    setup: { version: 0, dailyAreaId: "reserved-id", otherSetting: "keep" },
  });
  await deferFamilySetup("family");
  const setup = store.records.get("families/family").setup;
  assert.equal(setup.deferred, true);
  assert.equal(setup.otherSetting, "keep");
  assert.equal(setup.incomeSources, undefined);
  assert.equal(areaRecords(store).length, 1);
});

test("members and inactive/current-family mismatches cannot save setup or mutate defaults", async () => {
  const store = fixture({
    role: "member",
    areas: [{ id: "legacy-id", name: "Daily Life", isDefault: true }],
  });
  await assert.rejects(
    saveFamilySetup("family", {
      dailyBudget: 30,
      incomeSources: [],
      businessName: null,
    }),
    /admin/,
  );
  assert.equal(store.writes, 0);
  store.records.get("familyMembers/family_user").role = "admin";
  store.records.get("users/user").activeFamilyId = "different-family";
  await assert.rejects(ensureDailyExpensesArea("family"), /current family/);
  assert.equal(store.writes, 0);
});

test("a stored daily ID cannot adopt or overwrite another family's budget area", async () => {
  const store = fixture({ setup: { dailyAreaId: "foreign" } });
  store.records.set("budgetAreas/foreign", {
    familyId: "another-family",
    name: "Keep private",
  });
  await assert.rejects(ensureDailyExpensesArea("family"), /permission-denied/);
  assert.equal(store.records.get("budgetAreas/foreign").name, "Keep private");
  assert.equal(store.writes, 0);
});

test("initialization reloads a stale empty query after a concurrent seed without replacing categories", async () => {
  const store = fixture({
    setup: { dailyAreaId: "reserved-id", dailyAreaRevision: 0 },
  });
  store.afterAreaQuery = () => {
    Object.assign(store.records.get("families/family").setup, {
      dailyAreaSeeded: true,
      dailyAreaRevision: 1,
    });
    store.records.set("budgetAreas/reserved-id", {
      familyId: "family",
      name: "Daily Expenses",
      isDailyExpenses: true,
      isDefault: true,
      isArchived: false,
    });
    store.records.set("categories/concurrently-customized", {
      familyId: "family",
      budgetAreaId: "reserved-id",
      name: "Keep custom category",
    });
  };
  assert.equal(await ensureDailyExpensesArea("family"), "reserved-id");
  assert.equal(areaRecords(store).length, 1);
  assert.equal(categoryRecords(store).length, 1);
  assert.equal(store.writes, 0);
});

test("a missing previously seeded daily area can be restored without a forbidden missing-document read", async () => {
  const store = fixture({
    setup: {
      dailyAreaId: "reserved-id",
      dailyAreaSeeded: true,
      dailyAreaRevision: 2,
    },
  });
  assert.equal(await ensureDailyExpensesArea("family"), "reserved-id");
  assert.equal(areaRecords(store).length, 1);
  assert.equal(categoryRecords(store).length, 8);
  assert.equal(store.records.get("families/family").setup.dailyAreaRevision, 3);
});
