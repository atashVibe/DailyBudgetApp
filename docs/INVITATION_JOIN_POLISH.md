# iPhone invitation and signup polish

The owner confirmed that a real iPhone received an invitation for an existing account and that Google could create an account and join after deleting the older account. They reported three remaining issues: a blocked-join explanation was below the visible page, Google signup was partly off-screen, and the flow appeared to require another sign-in after account creation.

## Changes

- Join failures use the existing `SettingsSheet` dialog, shared text/buttons and approved green palette. The last-administrator warning offers the existing family-options page and explains that the account can be kept. Dismissing the notice preserves the invitation and current account. Family authorization and last-administrator protection are unchanged.
- Signup uses `AuthCard` and shared form labels/buttons. It removes the fixed-height, vertically centered content that can overflow above a small phone viewport. An invitation selects Join immediately, while general signup retains the family choice. Shared `AppScreen.resetScrollOnFocus` resets authentication pages at route entry, including the scroll container and browser document, without moving a page on every field edit. Dashboard scrolling keeps its existing forwarded ref and opts out of this reset.
- A successful web Google popup already returns an authenticated Firebase user from the same project. The app now transfers that verified session to its durable Auth instance with Firebase's public `updateCurrentUser` API, checks the UID, and clears only the separate temporary session. This removes the redundant second provider sign-in request that could fail after an account was already created. Google preparation waits for both Auth instances before enabling the action. Native credential sign-in and destructive same-user reauthentication remain separate.
- The invitation screen reads the current session on focus and displays the signed-in email near the top. It no longer tells an authenticated person to sign in or create an account. Joining remains an explicit action; authentication alone creates no family membership.

## Validation and release

Focused browser coverage includes the standard notice fitting a short viewport, unchanged account/invitation after a blocked join, Google fully visible on first entry and after returning from a scrolled page, cancelled popup/retry, one provider request with a deliberately blocked second request, and durable sign-in after reload both before and after joining. Existing password verification and wrong-recipient checks are included. Google tests' second browser contexts explicitly inherit the configured phone viewport/user agent/touch settings rather than falling back to a desktop context. Physical iPhone retesting remains separate from emulator/WebKit checks.

Publish this frontend independently through the normal checked GitHub Pages workflow. No backend, Firebase provider, SMTP or email-template change is needed for these changes. Recurring expenses remain in PR #25 awaiting the owner's deployment of the reviewed backend; do not publish them merely as part of this invitation polish. The Milestone 2 tag stays unchanged.
