import { GoogleSignin } from "@react-native-google-signin/google-signin";
import * as AppleAuthentication from "expo-apple-authentication";
import * as Crypto from "expo-crypto";
import { getApps, initializeApp } from "firebase/app";
import {
  browserPopupRedirectResolver,
  connectAuthEmulator,
  GoogleAuthProvider,
  initializeAuth,
  inMemoryPersistence,
  OAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  signInWithCredential,
  signInWithPopup,
  signOut,
  updateProfile,
  updateCurrentUser,
  type Auth,
  type User,
} from "firebase/auth";
import { Platform } from "react-native";
import { auth } from "./auth";
import { app } from "../firebaseConfig";
import { withTimeout } from "./loading";
import { requestNativeGoogleIdToken, signOutAppSession } from "./googleSession";

let googlePopupAuth: Auth | undefined;
function getGooglePopupAuth() {
  if (!googlePopupAuth) {
    // Prepare Firebase's Safari/mobile popup support before the user's tap.
    // Keep it separate so its iframe never blocks restoring the app session.
    const name = "google-popup";
    const popupApp =
      getApps().find((candidate) => candidate.name === name) ||
      initializeApp(app.options, name);
    googlePopupAuth = initializeAuth(popupApp, {
      persistence: inMemoryPersistence,
      popupRedirectResolver: browserPopupRedirectResolver,
    });
    if (
      __DEV__ &&
      process.env.EXPO_PUBLIC_FIREBASE_EMULATORS === "1" &&
      !googlePopupAuth.emulatorConfig
    )
      connectAuthEmulator(googlePopupAuth, "http://localhost:9099", {
        disableWarnings: true,
      });
  }
  return googlePopupAuth;
}

export async function prepareGoogleSignIn() {
  if (Platform.OS === "web")
    await withTimeout(
      Promise.all([
        auth.authStateReady(),
        getGooglePopupAuth().authStateReady(),
      ]),
      20000,
    );
}

export async function prepareGoogleReauthentication(user: User) {
  if (Platform.OS !== "web") return;
  await prepareGoogleSignIn();
  // Clone this existing Firebase user into the temporary, in-memory instance.
  // Real reauthentication verifies the same UID without replacing the main
  // application session when someone chooses a different Google account.
  await withTimeout(updateCurrentUser(getGooglePopupAuth(), user));
}

export async function reauthenticateWithGoogle(user: User) {
  if (Platform.OS !== "web") {
    await reauthenticateWithCredential(
      user,
      await requestGoogleCredential(user.email),
    );
    return;
  }
  const popupAuth = getGooglePopupAuth();
  const confirmationUser = popupAuth.currentUser;
  if (!confirmationUser || confirmationUser.uid !== user.uid)
    throw Object.assign(
      new Error(
        "Google confirmation needs to be prepared again. Please retry.",
      ),
      { code: "CONFIRMATION_NOT_READY" },
    );
  const provider = new GoogleAuthProvider();
  if (user.email)
    provider.setCustomParameters({
      login_hint: user.email,
      prompt: "select_account",
    });
  try {
    const result = await reauthenticateWithPopup(
      confirmationUser,
      provider,
      browserPopupRedirectResolver,
    );
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential)
      throw new Error("Google did not return a confirmation credential.");
    if (auth.currentUser?.uid !== user.uid)
      throw Object.assign(
        new Error(
          "Your signed-in account changed. Return to the original account before retrying.",
        ),
        { code: "ACCOUNT_CHANGED" },
      );
    await reauthenticateWithCredential(user, credential);
  } finally {
    await signOut(popupAuth);
  }
}

if (Platform.OS !== "web") {
  GoogleSignin.configure({
    webClientId:
      "420817333542-n030vokg3pavpn571m584neqqrqo4qef.apps.googleusercontent.com",
  });
}

// Request an OAuth credential without changing the durable application session.
// Reauthentication must use this instead of signing another Google user in.
export const requestGoogleCredential = async (
  email?: string | null,
  chooseAccount = false,
) => {
  if (Platform.OS === "web") {
    const provider = new GoogleAuthProvider();
    if (email || chooseAccount)
      provider.setCustomParameters({
        ...(email ? { login_hint: email } : {}),
        prompt: "select_account",
      });

    const popupAuth = getGooglePopupAuth();
    const result = await signInWithPopup(
      popupAuth,
      provider,
      browserPopupRedirectResolver,
    );
    try {
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (!credential)
        throw new Error("Google did not return a sign-in credential.");
      return credential;
    } finally {
      await signOut(popupAuth);
    }
  }

  const idToken = await requestNativeGoogleIdToken(GoogleSignin, chooseAccount);
  return GoogleAuthProvider.credential(idToken);
};

export const signOutFromApp = () =>
  signOutAppSession(
    () => signOut(auth),
    Platform.OS === "web" ? undefined : () => GoogleSignin.signOut(),
  );

export const signInWithGoogle = async (chooseAccount = false) => {
  if (Platform.OS !== "web") {
    // Every tap on native Google login offers account selection, including an
    // upgrade from an older build that left Google's selected account cached.
    // Reauthentication uses its separate same-user credential path above.
    const credential = await requestGoogleCredential(undefined, true);
    return (await signInWithCredential(auth, credential)).user;
  }
  const popupAuth = getGooglePopupAuth();
  const provider = new GoogleAuthProvider();
  if (chooseAccount) provider.setCustomParameters({ prompt: "select_account" });
  try {
    const result = await signInWithPopup(
      popupAuth,
      provider,
      browserPopupRedirectResolver,
    );
    // The popup already authenticated this user in the same Firebase project.
    // Copy that verified session into durable app persistence through Firebase's
    // public API, instead of making a second sign-in request which can fail
    // after Google has already created the account.
    await updateCurrentUser(auth, result.user);
    if (auth.currentUser?.uid !== result.user.uid)
      throw Object.assign(
        new Error("Your account changed. Please retry sign-in."),
        { code: "ACCOUNT_CHANGED" },
      );
    return auth.currentUser;
  } finally {
    // This temporary, in-memory instance is separate from the durable session.
    await signOut(popupAuth).catch(() => {});
  }
};
export const signInWithApple = async () => {
  // Apple Login does not work on Android.
  if (Platform.OS === "android") {
    throw new Error("Apple Sign-In is only available on iOS and web.");
  }

  // WEB LOGIN
  if (Platform.OS === "web") {
    const provider = new OAuthProvider("apple.com");
    provider.addScope("email");
    provider.addScope("name");

    const result = await signInWithPopup(
      auth,
      provider,
      browserPopupRedirectResolver,
    );

    return result.user;
  }

  // iPHONE LOGIN
  const isAvailable = await AppleAuthentication.isAvailableAsync();

  if (!isAvailable) {
    throw new Error("Apple Sign-In is not available on this device.");
  }

  // Firebase verifies this one-time nonce to prevent replay attacks.
  const rawNonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    rawNonce,
  );

  const credential = await AppleAuthentication.signInAsync({
    nonce: hashedNonce,
    requestedScopes: [
      AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
      AppleAuthentication.AppleAuthenticationScope.EMAIL,
    ],
  });

  if (!credential.identityToken) {
    throw new Error("No Apple identity token found.");
  }

  const provider = new OAuthProvider("apple.com");

  const appleCredential = provider.credential({
    idToken: credential.identityToken,
    rawNonce,
  });

  const userCredential = await signInWithCredential(auth, appleCredential);

  // Apple only returns the user's name on the first authorization.
  // Preserve it in Firebase while it is available.
  if (!userCredential.user.displayName && credential.fullName) {
    const displayName = AppleAuthentication.formatFullName(
      credential.fullName,
    ).trim();

    if (displayName) {
      await updateProfile(userCredential.user, { displayName });
    }
  }

  return userCredential.user;
};
