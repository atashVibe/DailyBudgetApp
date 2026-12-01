# Family Budget identity and first-use help

Owner request: replace the visible DailyBudget name with Family Budget, use the supplied wallet icon, introduce the app in fewer than five steps, list every current family member with administrators marked, and start budget areas collapsed.

## Delivered behavior

- Family Budget appears on sign-in, shared recovery/verification cards, public information, confirmation messages, share text and browser metadata. New invitation/export/store-support text is prepared with the same name.
- The wallet artwork is prepared with a full teal background for platform masks. `assets/images/family-budget-source.png` is the replaceable source. Run `node scripts/prepare-brand-icons.cjs` after replacing it; this uses the existing Functions Sharp dependency and creates the native icon, Android foreground with safe padding, splash, small in-app logo, favicon, home-screen icons and Apple touch icon. `public/manifest.webmanifest` sets the installable web name and relative paths for the existing deployment base.
- A four-step shared guide opens on the first signed-in dashboard visit: family budget, entries, family sharing, receipts/repeats. Next/Back, Skip and Get started use existing controls. Family settings offers **How Family Budget works** to reopen it.
- Completion is scoped to the signed-in account: an optional `users/{uid}.quickStartVersion` and a versioned local preference. Closing help is immediate and never waits for the network. A cloud preference avoids repeating help on another device; local fallback keeps it dismissed when offline. Older profiles need no migration, and financial data is unaffected.
- Family settings lists every active member from the current family. Administrators get an Admin badge; the current member gets You. Removed/inactive and other-family records are excluded. It retains name/email fallbacks and Apple relay privacy, with a retry message when loading fails. This adds no role-management powers.
- Every budget area starts collapsed, including when returning to the settings screen. Opening an area and managing categories/defaults/icons still works normally.

## Identity and release boundaries

The visible name changes; existing Firebase project IDs, Android/iOS package identifiers, Expo project/slug, login scheme, repository and published path remain the existing app's identity. Existing installations, data, OAuth allowlists and invitation links continue to refer to the same app. Do not create a new Firebase project, rename identifiers, or move the Pages repository as part of this display-name update.

The frontend and guide use existing rules and API contracts. No Firestore rule/index deployment, payment activation, subscription migration or data rewrite is required. The optional guide preference is an ordinary own-profile field under the existing access rules.

Publish the tested frontend through the normal Pages workflow. Updating installed native launcher icons/display names requires a new native build; the web favicon and newly added home-screen shortcuts use the published web assets. A previously pinned shortcut may need to be added again to refresh its cached name/icon.

The owner must deploy the reviewed Functions code from their authenticated Cloud Shell for invitation sender/subject and server-generated export/support text to use Family Budget:

```bash
cd ~/DailyBudgetApp-receipts
git fetch origin codex/family-budget-branding
git switch --detach REVIEWED_COMMIT_SHA
nvm install 24
npm ci --prefix functions --engine-strict
npx --yes firebase-tools@15.36.0 deploy --project dailybudget-35c26 --only functions:receipts
```

The final PR handoff supplies the actual reviewed hash. Existing SMTP settings and password secret are reused. Do not reset them.

Firebase/Google-hosted labels are external settings, separate from the code: review Firebase Project settings → General → Public settings/public-facing name, Authentication → Templates sender names/subjects, and Google Auth Platform → Branding → App name. Use Family Budget where the old display name appears; preserve the support email, authorized domains, OAuth clients, callback/action URLs and existing identifiers. Store listing display names should be Family Budget when preparing the native releases. The task does not claim those external console settings or physical-device installation were changed by a web publication.

## Validation

Focused browser tests verify all four guide steps, cloud completion, reload persistence, manual reopening, active-member/admin badges for both roles, cross-family/removed-member exclusion, collapsed defaults and reopening areas. Existing browser regressions skip help through its actual Skip action and explicitly open collapsed categories before editing them. The final PR records full CI, browser engines, export and publication evidence. The existing financial, receipt, invitation, recurring and account-deletion checks remain required.

## Static invitation-startup follow-up

The first live release check found a recoverable React startup mismatch only when opening signup directly with invitation context. The static server exports generic signup HTML; query-dependent state and descriptions must therefore be applied after the initial matching client render. The existing invitation effect still selects Join and fills the code automatically. No extra sign-in/join step or authorization change is introduced.

`tests/run-static-auth-ui.mjs` now exports the app with isolated demo configuration, serves the real static files, and checks login, signup and invitation signup/reload for browser errors. It runs after the existing browser suites. Dev SSR alone can hide this issue by rendering the request query itself. The final follow-up PR records production re-publication and live verification.
