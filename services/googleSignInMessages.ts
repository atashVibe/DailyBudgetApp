// Static app messages only: do not show/log OAuth credentials or provider payloads.
export function googleSignInMessage(error: unknown) {
  switch ((error as { code?: string })?.code) {
    case "app/google-sign-in-cancelled":
      return "Google sign-in was cancelled. Tap Continue with Google to try again.";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "Google sign-in was closed before it finished. Tap Continue with Google to try again.";
    case "auth/popup-blocked":
      return "Your browser blocked Google sign-in. Allow pop-ups, or open this page in Safari or Chrome and try again.";
    case "auth/web-storage-unsupported":
      return "Your browser prevented Google sign-in. Open this page in Safari or Chrome and try again.";
    case "auth/network-request-failed":
      return "Check your connection, then try Google sign-in again.";
    case "auth/unauthorized-domain":
      return "Google sign-in is not allowed on this website yet.";
    case "auth/operation-not-allowed":
      return "Google sign-in is not enabled yet.";
    case "auth/account-exists-with-different-credential":
      return "An account already exists with this email. Use its original sign-in method, or reset its password.";
    default:
      return "Google sign-in did not finish. Try again, or open this page in Safari or Chrome.";
  }
}
