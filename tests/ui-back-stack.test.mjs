import { test } from "node:test";
import assert from "node:assert/strict";
import { UiBackStack } from "../components/uiBackStack.ts";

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
