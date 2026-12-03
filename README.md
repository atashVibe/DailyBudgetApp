# Family Budget

A shared family budgeting app built with Expo and Firebase. [Open the web app](https://atashvibe.github.io/DailyBudgetApp/).

Track expenses, income, refunds and cashback; organize expense categories; share a family budget and Premium receipt storage; and manage automatic recurring transactions. A four-step first-use guide introduces the app, and Family settings lists active members with administrators marked.

The visible name is **Family Budget**. Existing repository paths, app identifiers and Firebase project references retain their original names so existing accounts, installations and invitation links keep working.

## Development

Use Node 24. Install the app and Functions dependencies:

```bash
npm ci
npm ci --prefix functions --engine-strict
npx expo start --web
```

The app uses the configured Firebase backend. The automated browser and integration commands below use an isolated demo project, test accounts and files.

## Checks

```bash
npm run lint
npx tsc --noEmit
npm run test:finance
npm run test:finance:browser
npm --prefix functions test
npm run test:receipts:emulator
npm run test:accounts:browser
```

The finance browser check uses synthetic component props and no Firebase connection.
It checks the independent Daily Expenses allowance, optional income, overall warnings,
keyboard operation, and 320/390/1280px layouts. On Windows it uses installed Chrome;
set `PLAYWRIGHT_CHANNEL` to select a different installed Playwright browser channel.
See [Daily Expenses calculation fix](docs/DAILY_EXPENSES_FIX.md) for accounting and migration details.

## App icon

Replace `assets/images/family-budget-source.png`, then run:

```bash
node scripts/prepare-brand-icons.cjs
```

This creates the native, splash, web and home-screen icon sizes. Native launcher name/icon updates require a new native build.

## Project guides

- [Current roadmap](docs/ROADMAP.md)
- [Family Budget branding and welcome guide](docs/FAMILY_BUDGET_BRANDING.md)
- [Family categories and recurring transactions](docs/CATEGORIES_RECURRING_UPGRADE.md)
- [Receipt setup](docs/RECEIPTS_SETUP.md)
- [Subscriptions and owner controls](docs/SUBSCRIPTIONS_ADMIN.md)
- [Next-session handoff](docs/NEXT_SESSION_PROMPT.md)

Use the shared app components and styles described in [AGENTS.md](AGENTS.md).
