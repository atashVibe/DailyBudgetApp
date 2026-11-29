import { useFocusEffect } from "@react-navigation/native";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  onAuthStateChanged,
  sendEmailVerification,
  signOut,
  type User,
} from "firebase/auth";
import { useCallback, useRef, useState } from "react";
import { Platform, View } from "react-native";
import Text from "./components/common/AppText";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import { auth } from "../services/auth";
import { FamilyActionError, joinFamilyWithCode } from "../services/families";
import { validInvitationCode } from "../services/invitations";
import { emailActionSettings } from "../services/appLinks";
import AuthCard from "./components/common/AuthCard";
import PrimaryButton from "./components/common/PrimaryButton";
import SettingsSheet from "./components/common/SettingsSheet";
import { uiStyles, uiTokens } from "./components/common/dashboardStyles";

export default function JoinInvitationScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ code?: string }>();
  const code = validInvitationCode(params.code) ? params.code : "";
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [ready, setReady] = useState(Boolean(auth.currentUser));
  const lock = useRef(false);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  const [verified, setVerified] = useState(
    auth.currentUser?.emailVerified === true,
  );
  const [joinError, setJoinError] = useState("");
  useFocusEffect(
    useCallback(() => {
      let active = true;
      setReady(Boolean(auth.currentUser));
      setJoinError("");
      setMessage("");
      const sync = (current: User | null) => {
        if (!active) return;
        setUser(current);
        setVerified(current?.emailVerified === true);
        setReady(true);
      };
      if (auth.currentUser) sync(auth.currentUser);
      const unsubscribe = onAuthStateChanged(auth, sync);
      return () => {
        active = false;
        unsubscribe();
      };
    }, []),
  );
  const run = async (action: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setWorking(true);
    setMessage("");
    setJoinError("");
    try {
      await action();
    } catch (error) {
      setJoinError(
        error instanceof FamilyActionError
          ? error.message
          : "We could not finish this invitation step. Check your connection and try again.",
      );
    } finally {
      lock.current = false;
      setWorking(false);
    }
  };
  const join = () =>
    run(async () => {
      const current = auth.currentUser;
      if (!current?.email || !code) return;
      await current.reload();
      await current.getIdToken(true);
      if (!current.emailVerified) {
        setVerified(false);
        setJoinError("Verify your email before joining this family.");
        return;
      }
      await joinFamilyWithCode(
        current.uid,
        current.email,
        code,
        current.displayName,
      );
      router.replace("/(drawer)/dashboard");
    });
  return (
    <AuthCard title="Join a family">
      <View style={{ gap: 16 }}>
        {!ready ? (
          <Text>Loading invitation…</Text>
        ) : !code ? (
          <Text>
            This invitation link is invalid. Ask the family administrator for a
            new invitation.
          </Text>
        ) : (
          <>
            <Text style={{ lineHeight: 24 }}>
              {user
                ? `Signed in as ${user.email || "your current account"}.`
                : "Sign in or create an account with the email address that received this invitation."}
            </Text>
            <Text selectable style={{ fontSize: 18, fontWeight: "600" }}>
              Invitation code: {code}
            </Text>
            <Text style={{ lineHeight: 24 }}>
              Joining shares the family budget and permitted receipts with you.
              If you already belong to another family, joining switches your
              active family. Opening this link does not join automatically.
            </Text>
            {!ready ? (
              <Text>Checking your sign-in…</Text>
            ) : !user ? (
              <>
                <PrimaryButton
                  title="Sign in to join"
                  onPress={() =>
                    router.push({
                      pathname: "/login",
                      params: { inviteCode: code },
                    })
                  }
                />
                <PrimaryButton
                  title="Create an account to join"
                  variant="outline"
                  onPress={() =>
                    router.push({
                      pathname: "/signup",
                      params: { inviteCode: code },
                    })
                  }
                />
              </>
            ) : (
              <>
                {!verified && (
                  <>
                    <Text style={{ lineHeight: 24 }}>
                      Verify your email before joining. This keeps invitations
                      private to the intended recipient.
                    </Text>
                    <PrimaryButton
                      title="Email me a verification link"
                      disabled={working}
                      onPress={() =>
                        void run(async () => {
                          const current = auth.currentUser;
                          if (!current) return;
                          await sendEmailVerification(
                            current,
                            emailActionSettings(code),
                          );
                          setMessage(
                            "Verification email sent. Open it, then return and check verification. If the invitation expires, ask for a new one.",
                          );
                        })
                      }
                    />
                    <PrimaryButton
                      title="I verified my email"
                      variant="outline"
                      disabled={working}
                      onPress={() =>
                        void run(async () => {
                          const current = auth.currentUser;
                          if (!current) return;
                          await current.reload();
                          await current.getIdToken(true);
                          setVerified(current.emailVerified);
                          setMessage(
                            current.emailVerified
                              ? "Email verified. You can join the family now."
                              : "Your email is not verified yet. Open the verification email first.",
                          );
                        })
                      }
                    />
                  </>
                )}
                <PrimaryButton
                  title="Join this family"
                  disabled={working || !verified}
                  loading={working && verified}
                  onPress={() => void join()}
                />
                <PrimaryButton
                  title="Use a different account"
                  variant="text"
                  disabled={working}
                  onPress={() =>
                    void run(async () => {
                      if (Platform.OS !== "web") {
                        try {
                          await GoogleSignin.signOut();
                        } catch {
                          /* No native Google session to clear. */
                        }
                      }
                      await signOut(auth);
                    })
                  }
                />
              </>
            )}
          </>
        )}
        {message ? (
          <Text accessibilityLiveRegion="polite" style={uiStyles.helper}>
            {message}
          </Text>
        ) : null}
      </View>
      <SettingsSheet
        visible={Boolean(joinError)}
        title="Invitation needs attention"
        onClose={() => setJoinError("")}
      >
        <Text
          accessibilityRole="alert"
          style={[uiStyles.body, { color: uiTokens.dangerText }]}
        >
          {joinError}
        </Text>
        {joinError.includes("only administrator") ? (
          <>
            <Text style={uiStyles.helper}>
              You can keep your account. Review your current family options
              before switching.
            </Text>
            <PrimaryButton
              title="Review current family options"
              onPress={() => {
                setJoinError("");
                router.push("/(drawer)/join-family");
              }}
            />
            <PrimaryButton
              title="Stay on invitation"
              variant="text"
              onPress={() => setJoinError("")}
            />
          </>
        ) : (
          <PrimaryButton title="OK" onPress={() => setJoinError("")} />
        )}
      </SettingsSheet>
    </AuthCard>
  );
}
