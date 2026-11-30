# SubTrack

**Every subscription. Under control.**

An iPhone app for tracking recurring payments: what you pay, in which currency, and
when it renews. Everything is stored on the phone. There is no account, server or
cloud service.

Built with Expo SDK 58, React Native, TypeScript and Expo Router.

## Run it on your iPhone

You need Node.js 22.13+, 24.3+ or 26+, and an iPhone on the same Wi-Fi network as
this computer.

1. Install **Expo Go** from the App Store. It must support **SDK 58**.
2. Sign in to Expo Go with a free Expo account.
3. In this folder:

   ```bash
   npm install
   npx expo login     # the same account as in Expo Go
   npx expo start
   ```

4. Scan the QR code with the iPhone Camera app and open it in Expo Go.
5. Allow Expo Go to access the local network if iOS asks.

### If it doesn't connect

| Symptom | Fix |
| --- | --- |
| Phone can't reach the computer | Allow Node.js through Windows Firewall on private networks, or run `npx expo start --tunnel` |
| "Project is incompatible with this version of Expo Go" | Update Expo Go. If the App Store build doesn't run SDK 58, build your own with `npx eas-cli@latest go` (needs an Apple Developer Program membership) |
| Project doesn't appear or won't open | Check that `npx expo whoami` matches the account in Expo Go |

Expo Go prints a warning that `expo-notifications` isn't fully supported there.
SubTrack uses local notifications only. Check them on your phone with
**Settings → Send a test reminder**.

## Check on a real device

Automated tests can't exercise the native layer, so confirm these on the phone:

- [ ] Tab bar, large titles and sheets look right in Light and Dark appearance
- [ ] Date and time pickers set the value you choose
- [ ] The test reminder arrives, and tapping a renewal reminder opens that subscription
- [ ] Export opens the share sheet; Import can pick that file from Files
- [ ] Data is still there after force-quitting and reopening
- [ ] The decimal keyboard has a **Done** button and never hides the field being edited
- [ ] Swiping down on a half-filled form asks before discarding
- [ ] Larger text sizes (iOS Settings → Display & Brightness → Text Size) stay readable

## Commands

| Command | Does |
| --- | --- |
| `npm start` | Start the development server |
| `npm test` | Unit and screen tests (Jest, iOS preset) |
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint |
| `npm run check` | All three |

## How it behaves

**Currencies.** USD, LKR, GBP, EUR, INR, AUD, CAD and AED. Each subscription keeps
its own, and totals are shown per currency. Nothing is converted. The default
currency is listed first and preselected for new entries.

**Renewal dates.** Dates are calendar days. Every renewal is counted from an anchor
date, so a plan billed on 31 January goes to 28 February and back to 31 March. A
renewal due today stays "upcoming" until tomorrow, when it is logged and the next
date moves forward. This happens when the app opens, returns to the foreground, or
passes midnight while open.

**Totals.** Monthly and yearly figures are averages (weekly × 52, yearly ÷ 12).
Paused, cancelled and still-in-trial subscriptions are left out; trials are shown
separately.

**Billing history.** Payments that pass while a subscription is tracked are
*recorded*. When you add one with an earlier start date, past payments are worked
out at the entered price and labelled *estimated*.

**Duplicates.** Two active or paused subscriptions can't share a name. A cancelled
one doesn't block adding it again.

**Reminders.** On the renewal day, or 1, 3 or 7 days before, at a time you choose.
iOS limits each app to 64 pending notifications, so SubTrack queues the soonest 60
and tops them up whenever you open it.

**Sample data.** Added only when you ask. "Remove sample data" deletes the samples
and keeps anything you added or edited.

**Backups.** Export writes a JSON file to share or save. Import can **merge** (adds
new entries, takes newer copies, keeps your settings) or **replace** everything.
If stored data is ever unreadable, the app keeps a recovery copy instead of
overwriting it.

## Project layout

```
src/
  app/          Screens (Expo Router: every file is a route)
  navigation/   Tab bar, stacks and header options
  components/   Reusable UI, charts, calendar, subscription pieces
  providers/    App state and the actions that change it
  hooks/        Form, backup, sample-data and status-change flows
  storage/      AsyncStorage service: subscriptions, settings, backup
  services/     Notifications, files, dialogs, haptics, ids
  utils/        Pure logic: dates, billing, validation, analytics, reminders
  constants/    Currencies, service presets, defaults, sample data
  theme/        Colour, type and spacing tokens
  types/        Shared TypeScript types
__tests__/      Logic, storage and screen tests
```

Screens call the provider, the provider calls `storage/`, and the rules live in
`utils/` with no React or native dependencies.

## Stored record

```json
{
  "id": "unique-id",
  "name": "Netflix",
  "category": "Entertainment",
  "icon": { "glyph": "monogram", "color": "#C40812" },
  "price": 15.99,
  "currency": "USD",
  "billingCycle": "monthly",
  "customInterval": null,
  "startDate": "2026-11-30",
  "nextBillingDate": "2026-12-30",
  "billingAnchorDate": "2026-11-30",
  "trialEndDate": null,
  "status": "active",
  "statusChangedDate": null,
  "reminderEnabled": true,
  "reminderDaysBefore": 3,
  "notes": "",
  "history": [],
  "isDemo": false,
  "createdAt": "2026-11-30T08:00:00.000Z",
  "updatedAt": "2026-11-30T08:00:00.000Z"
}
```

## Not in this version

- Exchange-rate conversion between currencies
- iCloud or cross-device sync (use backups)
- Third-party service logos: tiles use original icons in familiar colours
- Price-change history for a subscription

## Before an App Store release

Change `ios.bundleIdentifier` in `app.json` from the placeholder `com.subtrack.app`
to one you own, then build with [EAS Build](https://docs.expo.dev/build/introduction/).
