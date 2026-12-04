type NativeGoogleClient = {
  hasPlayServices: () => Promise<boolean>;
  signOut: () => Promise<unknown>;
  signIn: () => Promise<
    | { type: "success"; data: { idToken: string | null } }
    | { type: "cancelled"; data: null }
  >;
};

export async function requestNativeGoogleIdToken(
  client: NativeGoogleClient,
  chooseAccount: boolean,
) {
  await client.hasPlayServices();
  // Clearing Google's selected account does not sign out Firebase. Do this only
  // for an explicit login; restoring the saved app session never calls here.
  if (chooseAccount) await client.signOut();
  const response = await client.signIn();
  if (response.type === "cancelled")
    throw Object.assign(new Error("Google sign-in was cancelled."), {
      code: "app/google-sign-in-cancelled",
    });
  if (!response.data.idToken)
    throw new Error("Google did not return a sign-in credential.");
  return response.data.idToken;
}

export async function signOutAppSession(
  signOutFirebase: () => Promise<void>,
  clearGoogleSelection?: () => Promise<unknown>,
) {
  try {
    await clearGoogleSelection?.();
  } catch {
    // Firebase must still sign out if Google cleanup is unavailable. A fresh
    // native login also clears the selection and refuses a cached fallback.
  }
  await signOutFirebase();
}
