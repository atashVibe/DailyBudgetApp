# Google signup and invitation resend

The owner reports that Google did not finish from an iPhone invitation (no visible error), that Create account offered no Google option, and suspects registered email addresses are not receiving invitations.

## Findings and changes

- Firebase Google sign-in already creates a missing Auth identity and reuses an existing Google identity. The signup screen had no Google action. It now uses the same shared SocialLoginButton and credential flow as Login. Invitation context survives; Google recipients still explicitly join and receive no family membership merely by authenticating. General signup returns through the existing family setup/dashboard routing.
- Google cancellation, popup/storage blocking and other failures now produce safe visible feedback rather than an empty message. An unrelated existing main session is not treated as proof that the Google account choice succeeded. The existing provider setup and prepared popup/in-memory confirmation mechanism remain unchanged.
- The invitation server does not query or exclude recipient Auth accounts. It binds the email/code to the intended recipient regardless of registration. Repeating the same request intentionally does not send another email. The drawer keeps its invitation screen mounted, so reopening it could retain that old request. The UI now distinguishes checking an earlier send from explicitly **Send a new invitation**. Fresh requests still respect the existing one-minute recipient cooldown and sender limits. Unknown-delivery retries keep the same request ID; no automatic duplicate send is introduced.

## Subsequent iPhone polish

The owner confirmed real existing-recipient delivery and Google account creation/join, then requested immediate join feedback, better signup visibility and automatic signed-in continuation. The follow-up is documented in `INVITATION_JOIN_POLISH.md`: shared dialog, focus-only scroll reset, current-session copy and removal of a second Google provider exchange. Preserve explicit joining and last-administrator protection. This frontend-only follow-up does not require another SMTP or Firebase configuration change.

## Checks and boundaries

The isolated Firebase tests exercise new Google signup, cancellation/retry, preserved invitation code, explicit joining, registered-recipient delivery, fresh-message resend and cooldown protection in Chromium and iPhone-configured WebKit. The real SMTP transport/provider settings are unchanged. Browser emulators do not prove real Google OAuth or inbox delivery on the owner's physical iPhone. The owner supplied no error text or browser name; the new visible feedback makes an interrupted real-device attempt diagnosable. No raw OAuth/SMTP payload is displayed or logged by the new Google error handler.

This is a frontend change plus test coverage, with no required Firebase deployment, secret rotation, provider reconfiguration or email-template change. The recurring-expense feature is separate and requires a reviewed cloud deployment; the owner chose automatic due-date posting.

## Published checkpoint

PR #24 merged at `b6235bba9eecaec6cca7bc37666545f0128c35c3`. Full CI `46219604027` and Pages `46220132237` succeeded; the live signup route and bundle were verified. The owner can refresh the existing app URL and retry a fresh invitation in a full iPhone browser. No backend deployment is needed for this part.
