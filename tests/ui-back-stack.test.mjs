import { test } from "node:test";
import assert from "node:assert/strict";
import { UiBackStack } from "../components/uiBackStack.ts";
import {
  handleNativeBack,
  hasDrawerBackHistory,
} from "../components/nativeBack.ts";

test("only drawer route history or an open drawer may count as native Back history", () => {
  assert.equal(hasDrawerBackHistory(undefined), false);
  assert.equal(
    hasDrawerBackHistory([{ type: "route", key: "settings" }]),
    false,
  );
  assert.equal(
    hasDrawerBackHistory([
      { type: "route", key: "dashboard" },
      { type: "route", key: "settings" },
    ]),
    true,
  );
  assert.equal(
    hasDrawerBackHistory([
      { type: "route", key: "dashboard" },
      { type: "drawer", status: "open" },
    ]),
    true,
  );
});

test("Android Back stays at Dashboard even when authentication history exists", () => {
  const actions = [];
  const handled = handleNativeBack({
    dismissUi: () => false,
    atDashboard: () => true,
    inDrawer: () => true,
    canGoBack: () => true,
    goBack: () => actions.push("auth history"),
    goToDashboard: () => actions.push("dashboard"),
  });
  assert.equal(handled, true);
  assert.deepEqual(actions, []);
});

test("Android Back owns drawer navigation and cannot fall through to an exit listener", () => {
  const actions = [];
  const options = {
    dismissUi: () => false,
    atDashboard: () => false,
    inDrawer: () => true,
    canGoBack: () => true,
    goBack: () => actions.push("previous"),
    goToDashboard: () => actions.push("dashboard"),
  };
  assert.equal(handleNativeBack(options), true);
  assert.equal(handleNativeBack({ ...options, canGoBack: () => false }), true);
  assert.deepEqual(actions, ["previous", "dashboard"]);
});

test("Android Back closes temporary UI before navigating and leaves public screens to the system", () => {
  let navigated = false;
  const options = {
    dismissUi: () => true,
    atDashboard: () => false,
    inDrawer: () => true,
    canGoBack: () => true,
    goBack: () => {
      navigated = true;
    },
    goToDashboard: () => {
      navigated = true;
    },
  };
  assert.equal(handleNativeBack(options), true);
  assert.equal(navigated, false);
  assert.equal(
    handleNativeBack({
      ...options,
      dismissUi: () => false,
      inDrawer: () => false,
    }),
    false,
  );
});

test("Back closes the top popup before drawers and expanded sections", () => {
  const stack = new UiBackStack(),
    closed = [];
  stack.add(() => {
    closed.push("section");
  }, 10);
  stack.add(() => {
    closed.push("drawer");
  }, 80);
  stack.add(() => {
    closed.push("sheet");
  }, 100);
  stack.add(() => {
    closed.push("nested info");
  }, 100);
  while (stack.dismissTop()) {}
  assert.deepEqual(closed, ["nested info", "sheet", "drawer", "section"]);
});

test("busy dialogs consume Back until their existing close guard allows it", () => {
  const stack = new UiBackStack();
  let busy = true,
    closed = 0;
  stack.add(() => {
    if (busy) return false;
    closed++;
  }, 100);
  assert.equal(stack.dismissTop(), true);
  assert.equal(closed, 0);
  busy = false;
  assert.equal(stack.dismissTop(), true);
  assert.equal(closed, 1);
  assert.equal(stack.dismissTop(), false);
});

test("returning to Dashboard collapses sections without confirming dialogs", () => {
  const stack = new UiBackStack(),
    closed = [];
  const remove = stack.add(() => {
    closed.push("unmounted");
  });
  remove();
  stack.add(() => {
    closed.push("area");
  }, 10);
  stack.add(() => {
    closed.push("period");
  }, 40);
  stack.add(() => {
    closed.push("dialog");
  }, 100);
  stack.collapseSections();
  assert.deepEqual(closed, ["period", "area"]);
  stack.dismissTop();
  assert.deepEqual(closed, ["period", "area", "dialog"]);
});
