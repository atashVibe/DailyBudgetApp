import test from "node:test";
import assert from "node:assert/strict";
import {
  requestNativeGoogleIdToken,
  signOutAppSession,
} from "../services/googleSession.ts";
import { googleSignInMessage } from "../services/googleSignInMessages.ts";

// Model the SDK's remembered account: signIn reuses it unless explicitly cleared.
function provider() {
  const state = {
    selected: "previous",
    nextChoice: "chosen",
    prompts: 0,
    cancel: false,
  };
  return {
    state,
    async hasPlayServices() {
      return true;
    },
    async signOut() {
      state.selected = null;
    },
    async signIn() {
      if (!state.selected) {
        state.prompts++;
        if (state.cancel) return { type: "cancelled", data: null };
        state.selected = state.nextChoice;
      }
      return {
        type: "success",
        data: { idToken: `test-only-${state.selected}` },
      };
    },
  };
}

test("explicit native login offers another account despite a cached previous login", async () => {
  const google = provider();
  assert.equal(
    await requestNativeGoogleIdToken(google, true),
    "test-only-chosen",
  );
  google.state.nextChoice = "third";
  assert.equal(
    await requestNativeGoogleIdToken(google, true),
    "test-only-third",
  );
  assert.equal(google.state.prompts, 2);
});

test("sign-out clears both app and Google selection before the next account login", async () => {
  const google = provider();
  let appUser = "previous";
  await signOutAppSession(
    async () => {
      appUser = null;
    },
    () => google.signOut(),
  );
  assert.equal(appUser, null);
  assert.equal(google.state.selected, null);
  assert.equal(
    await requestNativeGoogleIdToken(google, true),
    "test-only-chosen",
  );
});

test("Google cleanup failure still signs Firebase out, but next login cannot silently reuse the cache", async () => {
  const google = provider();
  let appUser = "previous";
  google.signOut = async () => {
    throw new Error("test provider unavailable");
  };
  await signOutAppSession(
    async () => {
      appUser = null;
    },
    () => google.signOut(),
  );
  assert.equal(appUser, null);
  await assert.rejects(requestNativeGoogleIdToken(google, true));
  assert.equal(google.state.prompts, 0);
  assert.equal(appUser, null);
});

test("cancelling account selection leaves the app signed out and can be retried", async () => {
  const google = provider();
  google.state.cancel = true;
  let appUser = null;
  let cancelled;
  try {
    appUser = await requestNativeGoogleIdToken(google, true);
  } catch (error) {
    cancelled = error;
  }
  assert.equal(appUser, null);
  assert.equal(cancelled.code, "app/google-sign-in-cancelled");
  assert.match(googleSignInMessage(cancelled), /cancelled.*try again/);
  google.state.cancel = false;
  assert.equal(
    await requestNativeGoogleIdToken(google, true),
    "test-only-chosen",
  );
});

test("same-user reauthentication retains its selected identity without changing the app session", async () => {
  const google = provider();
  const appUser = "previous";
  assert.equal(
    await requestNativeGoogleIdToken(google, false),
    "test-only-previous",
  );
  assert.equal(google.state.prompts, 0);
  assert.equal(appUser, "previous");
});

test("a missing credential cannot authenticate an account", async () => {
  const google = provider();
  google.signIn = async () => ({ type: "success", data: { idToken: null } });
  await assert.rejects(
    requestNativeGoogleIdToken(google, true),
    /did not return/,
  );
});

test("web sign-out needs no native provider and reports a real Firebase sign-out failure", async () => {
  let signedOut = false;
  await signOutAppSession(async () => {
    signedOut = true;
  });
  assert.equal(signedOut, true);
  await assert.rejects(
    signOutAppSession(async () => {
      throw new Error("test Firebase failure");
    }),
    /test Firebase failure/,
  );
});
