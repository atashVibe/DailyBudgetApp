import { useFocusEffect } from "@react-navigation/native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { createUserWithEmailAndPassword } from "firebase/auth";
import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import { useCallback, useEffect, useRef, useState } from "react";
import { Platform, View } from "react-native";
import Text from "./components/common/AppText";
import { auth, db } from "../services/auth";
import PolicyLinks from "../components/PolicyLinks";
import { validInvitationCode } from "../services/invitations";
import { seedFinanceData } from "../services/seedFinanceData";
import AuthCard from "./components/common/AuthCard";
import FormLabel from "./components/common/FormLabel";
import AppTextInput from "./components/common/AppTextInput";
import ModeToggle from "./components/common/ModeToggle";
import PrimaryButton from "./components/common/PrimaryButton";
import SocialLoginButton from "./components/common/SocialLoginButton";
import { prepareGoogleSignIn, signInWithGoogle } from "../services/googleAuth";
import { googleSignInMessage } from "../services/googleSignInMessages";
import { uiStyles, uiTokens } from "./components/common/dashboardStyles";

export default function SignupScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ inviteCode?: string }>();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [googleMessage, setGoogleMessage] = useState("");
  // A static export has no request query. Match its initial markup, then use
  // the existing effect below to apply invitation context after hydration.
  const [mode, setMode] = useState<"start" | "join" | null>(null);
  const [familyName, setFamilyName] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);
  const [googleReady, setGoogleReady] = useState(Platform.OS !== "web");
  const [googlePreparation, setGooglePreparation] = useState(0);
  const [googleSetupFailed, setGoogleSetupFailed] = useState(false);
  useEffect(() => {
    let active = true;
    setGoogleSetupFailed(false);
    void prepareGoogleSignIn()
      .then(() => {
        if (active) setGoogleReady(true);
      })
      .catch(() => {
        if (active) setGoogleSetupFailed(true);
      });
    return () => {
      active = false;
    };
  }, [googlePreparation]);
  const handleGoogleSignup = async () => {
    if (submitting.current || !googleReady) return;
    if (mode === "join" && !validInvitationCode(inviteCode)) {
      setGoogleMessage("Enter a valid invitation code.");
      return;
    }
    submitting.current = true;
    setLoading(true);
    setMessage("");
    setGoogleMessage("");
    try {
      const code = validInvitationCode(inviteCode)
        ? inviteCode
        : validInvitationCode(params.inviteCode)
          ? params.inviteCode
          : "";
      // Firebase creates a missing Google identity or returns the existing UID.
      // No family membership is created until the recipient explicitly joins.
      await signInWithGoogle(Boolean(code));
      if (code)
        router.replace({ pathname: "/join-invitation", params: { code } });
      else router.replace("/");
    } catch (error) {
      setGoogleMessage(googleSignInMessage(error));
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };
  useEffect(() => {
    if (validInvitationCode(params.inviteCode)) {
      setMode("join");
      setInviteCode(params.inviteCode);
    }
  }, [params.inviteCode]);

  const joiningFromLink =
    mode === "join" && validInvitationCode(params.inviteCode);

  const clearForm = () => {
    setEmail("");
    setPassword("");
    setConfirmPassword("");
    setFamilyName("");
    setInviteCode("");
  };
  useFocusEffect(
    useCallback(() => {
      if (validInvitationCode(params.inviteCode)) {
        setMode("join");
        setInviteCode(params.inviteCode);
      }
      return () => {
        clearForm();
        setMessage("");
        setMode(null);
        setGoogleMessage("");
      };
    }, [params.inviteCode]),
  );

  const handleSignup = async () => {
    if (submitting.current) return;
    submitting.current = true;
    setLoading(true);
    setGoogleMessage("");
    setMessage("");
    let newAccountCreated = false;
    let pendingFamily: { ref: ReturnType<typeof doc>; name: string } | null =
      null;
    let setupFinished = false;

    try {
      const normalizedEmail = email.trim().toLowerCase();

      if (!normalizedEmail) {
        setMessage("Please enter your email.");
        return;
      }
      if (!password) {
        setMessage("Please enter a password.");
        return;
      }
      if (password !== confirmPassword) {
        setMessage("Passwords do not match");
        return;
      }
      if (!mode) {
        setMessage("Choose whether to start or join a family budget.");
        return;
      }
      if (mode === "start" && !familyName.trim()) {
        setMessage("Please enter a family name.");
        return;
      }
      if (mode === "join" && inviteCode.length !== 8) {
        setMessage("Enter a valid invitation code.");
        return;
      }

      const userCredential = await createUserWithEmailAndPassword(
        auth,
        normalizedEmail,
        password,
      );
      const user = userCredential.user;
      newAccountCreated = true;
      if (mode === "join" && !user.emailVerified) {
        // Keep the newly created sign-in while the recipient proves email ownership.
        // No membership or access to family data is granted here.
        setupFinished = true;
        router.replace({
          pathname: "/join-invitation",
          params: { code: inviteCode },
        });
        return;
      }

      let finalFamilyId = "";
      let userRole = "admin";
      let acceptedInviteId = "";

      if (mode === "join") {
        const q = query(
          collection(db, "invites"),
          where("code", "==", inviteCode),
          where("status", "==", "pending"),
          where("email", "==", normalizedEmail),
        );

        const snapshot = await getDocs(q);

        if (snapshot.empty) {
          throw new Error("INVALID_INVITE");
        }

        const inviteDoc = snapshot.docs[0];
        const inviteData = inviteDoc.data();

        const inviteEmail = inviteData.email?.trim().toLowerCase();

        if (inviteEmail !== normalizedEmail) {
          throw new Error("INVITE_EMAIL_MISMATCH");
        }

        const expiresAt = inviteData.expiresAt?.toDate
          ? inviteData.expiresAt.toDate()
          : new Date(inviteData.expiresAt);

        if (expiresAt < new Date()) {
          throw new Error("INVITE_EXPIRED");
        }

        finalFamilyId = inviteData.familyId;
        userRole = inviteData.role === "admin" ? "admin" : "member";
        acceptedInviteId = inviteDoc.id;
      }

      if (mode === "start") {
        const newFamilyRef = doc(collection(db, "families"));
        pendingFamily = { ref: newFamilyRef, name: familyName.trim() };
        finalFamilyId = newFamilyRef.id;
        userRole = "admin";
      }

      const batch = writeBatch(db);
      if (pendingFamily)
        batch.set(pendingFamily.ref, {
          name: pendingFamily.name,
          dailyBudget: 30,
          status: "active",
          createdBy: user.uid,
          createdAt: serverTimestamp(),
        });
      batch.set(doc(db, "users", user.uid), {
        activeFamilyId: finalFamilyId,
        role: userRole,
        email: normalizedEmail,
      });
      batch.set(doc(db, "familyMembers", `${finalFamilyId}_${user.uid}`), {
        familyId: finalFamilyId,
        userId: user.uid,
        email: normalizedEmail,
        role: userRole,
        status: "active",
        joinedAt: serverTimestamp(),
        ...(acceptedInviteId ? { inviteId: acceptedInviteId } : {}),
      });

      if (acceptedInviteId) {
        batch.update(doc(db, "invites", acceptedInviteId), {
          status: "accepted",
          acceptedBy: user.uid,
          acceptedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      setupFinished = true;

      if (mode === "start") {
        await seedFinanceData(finalFamilyId, user.uid);
      }

      setMessage(`Account created successfully!`);

      clearForm();

      // redirect
      router.replace("/");
    } catch (error: any) {
      // Never delete auth.currentUser here: account creation may have failed
      // while a different existing user was signed in, or the batch may have
      // committed before its network acknowledgement was lost.
      if (newAccountCreated && !setupFinished) {
        setMessage(
          "Your sign-in was created, but family setup could not finish. Sign in with this email and password to continue setup.",
        );
        return;
      }
      if (error.code === "auth/email-already-in-use") {
        setMessage(
          "This email already has an account. Please sign in instead.",
        );
      } else if (error.code === "auth/invalid-email") {
        setMessage("Please enter a valid email.");
      } else if (error.code === "auth/weak-password") {
        setMessage("Password should be at least 6 characters.");
      } else if (error.message === "INVITE_EXPIRED") {
        setMessage("This invitation code has expired.");
      } else if (
        error.message === "INVALID_INVITE" ||
        error.message === "INVITE_EMAIL_MISMATCH"
      ) {
        setMessage("This invitation code is invalid for this email address.");
      } else {
        setMessage("Account creation failed. Please try again.");
      }
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  return (
    <AuthCard title="Create account">
      <Text style={uiStyles.helper}>
        {joiningFromLink
          ? "Create your account to join the invited family."
          : "Use Google, or choose a family option and create an account with email."}
      </Text>
      <View style={{ marginBottom: 16 }}>
        <SocialLoginButton
          provider="google"
          title="Continue with Google"
          disabled={loading || !googleReady}
          onPress={() => void handleGoogleSignup()}
        />
        {googleMessage ? (
          <Text
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            style={[
              uiStyles.helper,
              { color: uiTokens.dangerText, marginBottom: 8 },
            ]}
          >
            {googleMessage}
          </Text>
        ) : null}
        <Text style={[uiStyles.helper, { textAlign: "center" }]}>
          Use Google to create an account or sign in. No app password is needed.
        </Text>
        {googleSetupFailed ? (
          <PrimaryButton
            variant="text"
            title="Retry Google sign-in preparation"
            onPress={() => setGooglePreparation((value) => value + 1)}
          />
        ) : !googleReady ? (
          <Text style={{ textAlign: "center", fontSize: 13 }}>
            Preparing Google sign-in…
          </Text>
        ) : null}
      </View>
      {!joiningFromLink ? <ModeToggle mode={mode} onSelect={setMode} /> : null}
      {mode && (
        <>
          {mode === "start" && (
            <>
              <FormLabel>Family name</FormLabel>
              <AppTextInput
                placeholder="Example: Smith Family"
                value={familyName}
                onChangeText={setFamilyName}
              />
            </>
          )}

          {mode === "join" && (
            <>
              <FormLabel>Invite code</FormLabel>
              <AppTextInput
                placeholder="Enter 8-digit invitation code"
                value={inviteCode}
                onChangeText={(text) =>
                  setInviteCode(text.replace(/[^0-9]/g, "").slice(0, 8))
                }
                keyboardType="number-pad"
                maxLength={8}
              />
            </>
          )}

          <FormLabel>Email</FormLabel>
          <AppTextInput
            placeholder="Enter your email"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />

          <FormLabel>Password</FormLabel>
          <AppTextInput
            placeholder="Create a password"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />

          <FormLabel>Confirm password</FormLabel>
          <AppTextInput
            placeholder="Confirm your password"
            secureTextEntry
            value={confirmPassword}
            onChangeText={setConfirmPassword}
          />

          <PrimaryButton
            title="Create account"
            onPress={handleSignup}
            loading={loading}
          />

          <PrimaryButton
            title="Back to sign in"
            variant="text"
            disabled={loading}
            onPress={() =>
              router.replace(
                validInvitationCode(inviteCode)
                  ? { pathname: "/login", params: { inviteCode } }
                  : "/login",
              )
            }
          />
        </>
      )}
      {message ? (
        <Text
          accessibilityRole="alert"
          style={{
            color: uiTokens.danger,
            fontSize: 15,
            marginTop: 12,
            textAlign: "center",
          }}
        >
          {message}
        </Text>
      ) : null}
      <PolicyLinks />
    </AuthCard>
  );
}
