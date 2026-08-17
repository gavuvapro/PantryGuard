# PantryGuard

**Smart Pantry & Expiry Manager** — a production-quality, offline-first mobile app built with Expo + React Native + TypeScript.

Track what you have, where it is, and when it expires. Scan barcodes and receipts to add products in seconds, get local reminders before food expires, and see exactly how much you save (or waste) over time.

---

## Features

### Pantry management
- Full product CRUD: name, brand, barcode, image, category, location, quantity + unit, price, purchase/expiry dates, notes, tags
- Automatic status calculation — **Fresh** (> 7 days), **Expiring Soon** (≤ 7 days), **Expired**, **Consumed**, **Wasted** — computed at read time so it can never go stale
- Locations: Fridge · Freezer · Pantry · Other
- 10 default categories (Dairy, Meat, Vegetables, Fruits, Drinks, Snacks, Grains, Frozen, Household, Other); unknown ones are created on import
- Free-form tags with search integration
- Duplicate-barcode detection on scan with *Add quantity / Create separate / Cancel*
- Partial-and-full consume/waste flows with reasons and financial values
- Undo after delete

### Home dashboard
- Live stats: total items, expiring soon, expired, fresh, **estimated value at risk**, total pantry value
- Most-urgent expiring products, quick actions, recent activity feed (added/consumed/wasted)

### Barcode scanning
- EAN-13, EAN-8, UPC-A, UPC-E, Code 128 via `expo-camera`
- Torch toggle, scan frame haptic confirmation, duplicate-scan debounce
- Manual barcode entry with checksum validation
- Unknown barcode → manual creation with the barcode attached

### Open Food Facts integration
- Cache-first provider behind a `ProductDataProvider` abstraction
- Timeout, HTTP-error, offline and malformed-response handling (factory-tested)
- Normalized internal product model (raw OFF JSON never leaks into the app)
- Successful lookups cached in SQLite → previously seen barcodes work **offline**
- Name, brand, image, categories, ingredients, serving size, packaging and nutrition (when available)

### Receipt scanning
- Camera capture → OCR provider abstraction (`OcrProvider`) → tolerant text parser → **review screen**
- Nothing is auto-saved: every row is editable (name/quantity/price/expiry/location), rows can be added/removed/unchecked
- Graceful fallback to fully manual entry when no on-device OCR engine is available (Expo Go)

### Smart notifications
- Local, OS-scheduled notifications: configurable reminders (7/3/1 days before + on expiry day)
- Editing an expiry date cancels old reminders and schedules new ones
- Consuming/wasting/deleting a product cancels its reminders
- Startup reconciliation repairs missing/stale schedules after restarts, updates, permission or clock changes
- Permission flows explain *why* and never nag when permanently denied (deep-link to system settings)

### Analytics (all computed from local records — no hardcoded numbers)
- Money saved · money wasted · items consumed/wasted · waste rate
- Monthly saved-vs-wasted grouped bar chart (last 6–12 months)
- Waste by category, most wasted products, expiry-performance donut
- Transparent, in-app documentation of the money model (estimates, not guarantees)

### Settings
- Notifications on/off + reminder timing · light/dark/system theme · currency (10 common) · default location
- **Export** pantry data as JSON or CSV (share sheet) · **Import** with schema validation, summary preview and duplicate skipping
- Clear-all-data with double confirmation (cancels every scheduled notification first)
- Dev-only demo seeding visible only in `__DEV__` builds — **no fake products ever ship**

---

## Tech Stack

| Area              | Choice |
| ----------------- | ------ |
| Framework         | Expo SDK 57, React Native 0.86, React 19 |
| Language          | TypeScript (strict) |
| Navigation        | Expo Router (file-based, typed routes) |
| Local database    | expo-sqlite with versioned migrations |
| Styling           | Centralized token theme (`src/theme`) + StyleSheet |
| Charts            | Custom SVG charts on `react-native-svg` |
| Product API       | Open Food Facts REST API |
| Notifications     | expo-notifications (local scheduled) |
| Camera            | expo-camera (`CameraView`) |
| Images            | expo-image (disk caching) |
| State             | React hooks + context; SQLite is the single source of truth |
| Testing           | Jest + sql.js (real SQLite in tests) |

## Architecture

UI → Hooks → Services → Repositories → SQLite. External data flows through a provider/adapter; notifications flow product repository → notification service → OS.

```
src/
├── app/                      # Expo Router screens
│   ├── (tabs)/               # Home · Pantry · Scan · Analytics · Settings
│   ├── product/              # add / edit / [id] details / lookup
│   ├── scanner/              # barcode + receipt capture
│   ├── receipt/review.tsx    # editable receipt review
│   ├── settings/about.tsx
│   └── onboarding.tsx
├── components/
│   ├── ui/                   # AppButton, AppInput, SearchBar, StatusBadge, Chip,
│   │                         # StatCard, EmptyState, LoadingState, ErrorState,
│   │                         # ConfirmDialog, Sheet, DateField, ProductImage,
│   │                         # ExpiryIndicator, SectionHeader
│   ├── forms/ProductForm.tsx
│   ├── sheets/               # Consume · Waste · Duplicate
│   ├── charts/               # MonthlyBars · CategoryBars · DonutGauge (SVG)
│   ├── ProductCard.tsx
│   └── OfflineBanner.tsx
├── constants/                # categories, taxonomy, config
├── database/
│   ├── types.ts              # Db interface (no expo imports → testable)
│   ├── client.ts             # expo-sqlite adapter + singleton init
│   ├── migrations/           # versioned, non-destructive
│   ├── repositories/         # product, category, tag, consumption/waste,
│   │                         # notifications, settings, cache, analytics, export
│   ├── events.ts             # tiny invalidation bus (hooks refetch)
│   └── devSeed.ts            # __DEV__-only demo data
├── hooks/                    # useProducts/useProduct/useDashboard/useAnalytics/
│                             # useTaxonomy/useSettings/useNetworkStatus/useToast
├── services/
│   ├── openFoodFacts/        # raw types → mapper → provider (cache-first)
│   ├── notifications/        # pure schedule calc + expo-notifications service
│   ├── receipts/  (receipt/) # OCR provider abstraction + parser + orchestrator
│   ├── barcode/validate.ts
│   ├── network/
│   └── export/               # serializer · validation · import · file services
├── theme/                    # design tokens + ThemeProvider
├── types/                    # product · api · receipt · settings · dashboard
└── utils/                    # dates · status · money · validation
tests/                        # 99 tests: unit + repository + integration
```

**Data flow example (one source of truth):** Add product → `products` table → `dbEvents.emit()` → pantry/home/details refetch → status recomputed → notifications scheduled → consume/waste records → analytics queries. Editing an expiry date automatically re-renders every screen, cancels old reminders and schedules new ones.

## Database

Relational SQLite (`pantryguard.db`) with foreign keys + indices on status/expiry/name/barcode/category:

- `products` (incl. denormalized `unitValue` for exact value math)
- `categories`, `tags`, `product_tags` (many-to-many)
- `consumption`, `waste` (immutable history with denormalized `productName`, so analytics survives product deletion)
- `notifications` (scheduling ledger with OS identifiers)
- `settings` (key/value)
- `product_cache` (normalized OFF lookups for offline barcode support)

**Migrations:** `PRAGMA user_version`-tracked, applied in order inside transactions, never destructive. Tests cover fresh install, idempotent re-runs and v1→v2 upgrade preservation.

**Status is computed, not stored:** `computeStatus(storedStatus, expiryDate, today)` — `expired`/`expiring-soon`/`fresh` derive from the calendar date; `consumed`/`wasted` are stored terminal states.

**Dates:** expiry/purchase dates are calendar dates stored as `YYYY-MM-DD` in local time; arithmetic uses local-noon `Date`s, so midnight/DST/timezone edges can't shift a day. Event timestamps use full ISO strings.

## Open Food Facts integration

`ProductDataProvider.getProductByBarcode(barcode)` with an `OpenFoodFactsProvider` implementation:

1. Local cache hit → return immediately (works offline)
2. Offline (expo-network) → friendly offline result
3. Live request with 10s `AbortController` timeout
4. 404/status:0 → not-found; other HTTP → readable error; bad JSON → readable error
5. `mapOffProduct` defensively normalizes raw JSON → `NormalizedProduct` → cached

## Barcode scanning

`CameraView` with `barcodeScannerSettings` for EAN/UPC/Code 128. Scanned codes are validated (GS1 mod-10 checksums) before lookup; the cartesian frame + haptic confirm + debounce make repeated scans impossible. Permission screens explain usage and the app stays fully usable with manual entry when denied.

## Receipt scanning

```
ReceiptScanner (camera) → OcrProvider → ReceiptParser → NormalizedReceiptItem[] → Review screen → save
```

The parser is a pure function over OCR text (price-at-end heuristics, quantity prefixes `2x`, totals/tax/payment-line filtering, dedupe/merge). The review grid lets you fix names, quantities, prices, locations and expiry dates, deselect wrong rows and add missing ones before anything touches the database.

> In Expo Go no bundled OCR engine exists, so the flow transparently falls back to manual row entry. Register an on-device engine (e.g. ML Kit) via `setDeviceOcrProvider()` in a development build — nothing else changes.

## Notifications

- Schedule per product: `days-before` offsets from settings at 09:00 local; only future triggers kept
- Stored in the `notifications` table together with the OS identifier
- Reschedule on expiry edit; cancel on consume/waste/delete; settings changes reschedule all
- `reconcile()` at startup: drops delivered/stale rows, cancels orphans, schedules anything missing
- Uses **OS-scheduled local notifications** exclusively — no arbitrary background JS is assumed

## Offline-first architecture

Everything except live product lookup works without internet: pantry browsing, add/edit/delete, search/filter/sort, details, consume/waste, analytics, notifications, settings, import/export. Scanned-before barcodes resolve from the local cache. Offline states show an informative banner ("You're offline — you can still manage your pantry.") instead of blocking.

## Environment configuration

No secrets and no required environment variables. The Open Food Facts base URL (`OPEN_FOOD_FACTS_BASE_URL` in `src/constants/config.ts`) can be pointed at a mirror if desired. Barcode lookups identify as `PantryGuard/1.0` per OFF API etiquette.

## Development setup

```bash
npm install
npm start          # Expo dev server
```

Run on a device/emulator: scan the QR with **Expo Go** (or `npm run android` / `npm run ios` for a dev build). Camera and notification features require a physical device or emulator with a camera.

## Running the application

```bash
npm start            # Metro + Expo Go
npm run android      # build & launch on Android device/emulator
npm run ios          # build & launch on iOS simulator (macOS)
npm run typecheck    # strict TypeScript (0 errors)
npm run lint         # ESLint (eslint-config-expo, 0 errors)
npm test             # 99 tests
```

## Testing

99 Jest tests run against **real SQLite** (sql.js WASM) and pure modules:

- **Status calculation** — fresh / expiring / expired / consumed / wasted, boundaries included
- **Dates** — month rollover, leap years, DST-safe calendar math
- **Database** — migrations (incl. v1→v2 upgrade preservation), product CRUD, filters/search/sort, pagination, consume/waste flows, dashboard queries
- **Analytics** — money saved/wasted, waste rate, monthly buckets, category grouping, most-wasted, expiry performance
- **Open Food Facts** — mapper hardening + provider: found / not-found / timeout / HTTP error / invalid JSON / offline / cache-first
- **Notifications** — schedule computation, past-trigger dropping, dedupe, disabled states
- **Receipt parser** — realistic receipt text, quantity formats, totals filtering
- **Export/Import** — round trip, schema validation, record normalization, duplicate skipping
- **Integration flow** — the spec's lifecycle end-to-end: add → status → schedule → edit → reschedule → consume → cancel → analytics

On-device E2E (onboarding → add → verify) is exercised manually with the dev-only seed helper (**Settings → Developer → Seed demo data**, `__DEV__` only) plus the flows above.

## Building Android

```bash
npx expo export --platform android        # production JS bundle (validated in CI of this repo)
eas build --platform android              # native AAB/APK via EAS (or: npx expo prebuild + Gradle)
```

## Building iOS

```bash
eas build --platform ios                  # requires an Apple developer account for devices
npm run ios                               # local simulator build (macOS + Xcode)
```

## Known platform limitations

- **Receipt OCR**: Expo Go ships no on-device OCR engine; the app falls back to manual entry. Plug any engine into `OcrProvider` (one line, `setDeviceOcrProvider`) in a dev build.
- **Background work**: expiry reminders use OS-scheduled local notifications (the reliable mechanism); arbitrary background JS execution is intentionally not claimed.
- **Camera/notifications** need a physical device (or emulator/simulator equivalents) and user permission; the app degrades gracefully without them.
- **Web**: this is a mobile app (camera/SQLite/notifications); only mobile targets are supported.
- Jest intentionally tracks the expo-expected major version policy loosely (jest 30 works with this plain-babel config; `jest-expo` isn't required because tests run pure logic + real SQLite, not the RN runtime).

## Privacy considerations

- All pantry data, history and settings live **on-device** in SQLite — no account, no server, no analytics tracking
- Camera images (barcodes/receipts) never leave the device
- The only network traffic is Open Food Facts barcode lookups (when online)
- Export (JSON/CSV) is user-initiated via the OS share sheet; import validates files before touching the database; *Clear all data* wipes every record after double confirmation

---

Made with 🥬 — waste less, save more.
