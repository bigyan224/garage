# Garage — motorcycle & scooter service management

Digital replacement for the paper service register in small repair shops
in Nepal. Vehicles are identified by their number plate; every service
visit (date, odometer, complaint, work done, parts, labour, total) is
stored against that plate.

Stack: Expo / React Native (JavaScript, Expo Router) · Node + Express ·
MongoDB Atlas via Mongoose. No authentication in the initial scope.

See `docs/NEPAL-NOTES.md` for Nepal plate systems (old Devanagari zonal
and new embossed provincial), Bikram Sambat (BS) date rules, and the
design decisions they forced.

## Layout

```
backend/   Express API   (src/{routes,controllers,services,models,middleware,utils,config})
mobile/    Expo app      (src/app = Expo Router routes, src/{api,components,theme,utils})
docs/      NEPAL-NOTES.md
```

## Stage status

- [x] **Stage 1 — Scaffold** (this commit): Expo app boots/bundles,
      Express app with `GET /api/v1/health`, central error format,
      `.env.example` files, backend tests passing.
- [x] **Stage 2 — Database & models**: Mongoose + Atlas (`garage` database),
      Customer/Vehicle/ServiceRecord models, Nepal plate normalizer
      (old Devanagari + new embossed) and BS↔AD conversion
      (`src/data/bsMonthLengths.json`, BS 2000–2090).
- [x] **Stage 3 — REST APIs**: see API table below; integration-tested
      against Atlas (26 backend tests total, test data cleaned up).
- [x] **Stage 4 — Mobile screens**: Expo Router app — home plate search,
      results, vehicle profile + service history (BS dates), register-vehicle
      form (inline customer), add-service form (date picker, dynamic parts,
      live total). API URL via `mobile/.env.local`
      (`EXPO_PUBLIC_API_BASE_URL` in `mobile/.env.local` — use the dev
      machine's **Wi-Fi** LAN IP, currently `http://172.31.99.251:5000/api/v1`).
- [x] **Stage 5 — Polish & verification**: idempotent demo seed
      (`npm run seed` in `backend/` — 3 customers, 3 vehicles incl. both
      plate systems, 6 service records), live-server E2E pass
      (search → profile/history → add service), health endpoint reports
      database state. All checks green: backend tests 26/26, Expo lint
      clean, `expo-doctor` 20/20, Android bundle exports.

## API (base: `/api/v1`)

All responses: `{ success: true, data: {...} }` or `{ success: false, message }`.

| Method | Endpoint | Notes |
|---|---|---|
| GET | `/health` | Status + Nepal time |
| POST | `/customers` | Same phone returns the existing customer (200, `created:false`) |
| GET | `/customers?search=` | By name or phone |
| GET | `/customers/:id` | |
| POST | `/vehicles` | `{registrationNumber, type, make?, model?, customerId}` or inline `customer:{name,phone}` the registration form uses. Duplicate plate → 409 |
| GET | `/vehicles?q=&type=` | Search by plate (flexible), customer name or phone; `type=motorcycle\|scooter` filter; results enriched with last odometer + next-service-due |
| GET | `/vehicles/:id` | Profile incl. customer |
| POST | `/vehicles/:vehicleId/service-records` | `totalCost` computed server-side; client value ignored |
| GET | `/vehicles/:vehicleId/service-records?limit=&skip=` | Newest first; each record carries `serviceDateBS` |
| GET | `/service-records/recent?limit=` | Latest services across all vehicles (vehicle populated) |
| GET | `/stats/dashboard` | Counts + today's money/sales/expenses, pending dues, active services, `todayBS` |
| GET/PATCH/DELETE | `/vehicles/:vehicleId/service-records/:recordId` | Fetch, edit (date/odometer/parts/labour/status/payment), or delete a bill |
| GET | `/service-records/active` | In-progress services (vehicle populated) |
| POST/GET | `/sales` | Quick sales (paid in full by default) |
| POST/GET | `/expenses` | Daily expenses by category |
| GET | `/transactions/recent` | Unified recent activity (services + sales + expenses) |
| GET | `/reminders/upcoming` | Due within 30 days or overdue (last service + 90 days) |
| GET | `/reports/calendar?bsYear=&bsMonth=` | Daily sales totals for a BS month (Reports heat calendar) |
| GET | `/reports/day?date=YYYY-MM-DD` | Services + summary for one AD day |
| GET | `/reports/summary?period=day\|month\|year&...` | Period totals: sales, received, transactions, dues, expenses, net |
| GET | `/dues/pending` | Unpaid/partial bills oldest-first + overdue (>30d) totals |
| PATCH | `/sales/:id` | Record payment on a quick sale (`amountPaid`) |
| GET/PATCH | `/garages` · `/garages/:id` | Signed-in user's own garage (auto-provisioned); rename-only |
| GET | `/sync/all` | Full snapshot for offline-first clients |

## Multi-garage (per-user tenancy)

One backend serves many garages. Every record (customers, vehicles,
services, sales, expenses) carries a `garage` ref. With a valid Clerk
token the garage comes **only** from the server-side user mapping —
client headers cannot override it. On first sign-in each Clerk user is
automatically provisioned a unique garage (`ownerClerkId` unique;
display names may collide, identities never do). The legacy default
garage is claimed only by `DEFAULT_GARAGE_OWNER_ID`. Unauthenticated
reads use the header only in dev/test (`ALLOW_HEADER_TENANT=1`);
tokenless writes are always refused when Clerk is configured, so
signed-out device work can never leak into a garage. Plate uniqueness
and customer phone dedupe are per garage. Mobile partitions local data
per account (device / one partition per Clerk user) and adopts the
signed-in user's garage from `/auth/me`; **Settings → Garage** is
rename-only (one garage per account for now).

## Offline-first behavior

The mobile app keeps a local database (AsyncStorage) that every screen
reads from — Home, Vehicles, Reports, Dues, registration and service
forms all work with **no internet**. Changes are applied locally
instantly and queued (`pendingOps`). When connectivity returns (or on
app launch / foreground / manual *Sync now* in Settings), the queue
pushes in order, then a full pull (`/sync/all`) merges server state —
preserving not-yet-synced and pending-edit records.

No duplicates on retry: creates carry a client-generated `clientId`
(unique+sparse on the backend; the server returns the existing record),
vehicle registration dedupes by normalized plate before posting, and
customers dedupe by phone. Temporary local IDs (`tmp_…`) are mapped to
real server IDs after each successful push; navigation/profile lookups
also match by `clientId`, so open screens survive the mapping.

Sync hardening (borrowed from store-pos): NetInfo fast-fail gate (no
burned timeouts offline), exponential-backoff retries (15s→2m,
network/5xx only), and poison-op quarantine — an op failing with a
client error 3 times is skipped (visible in Settings with a
*Retry skipped changes* action) instead of blocking the queue forever.

## Run

Requires Node >= 22.13 (see warning below).

Backend:

```bash
cd backend
cp .env.example .env   # Windows: copy .env.example .env
npm install
npm test               # 26 tests: health, plates, BS dates, models, API integration
npm run db:check       # Atlas connection check (prints db name only)
npm run seed           # demo data (idempotent; refuses in production)
npm run dev            # http://localhost:5000/api/v1/health
```

Mobile:

```bash
cd mobile
npm install
npx expo start         # scan QR with Expo Go (phone on same Wi-Fi/LAN as backend machine)
npx expo lint
npx expo-doctor
```

Backend must be running (`npm run dev` in `backend/`) on the same LAN.
If the phone cannot reach it, update `EXPO_PUBLIC_API_BASE_URL` in
`mobile/.env.local` to this machine's current LAN IP (`ipconfig`), then
reload the app in Expo Go.

**One-click dev start (Windows):** double-click **`start-dev.bat`** in
the repo root. It runs `update-ip.ps1` (detects the current Wi-Fi
IPv4, reads the backend `PORT` from `backend/.env`, and rewrites
`EXPO_PUBLIC_API_BASE_URL` in `mobile/.env.local` — creating that file
from `.env.example` on first run), then opens the backend and Metro
in two terminals. Use it whenever your DHCP-assigned IP changes;
the phone just needs the app reloaded once after.

## OTA updates (Expo Updates)

JavaScript-only changes can be pushed to installed apps without a new
store build. The app checks on launch (`ON_LOAD`), downloads in the
background, and applies a downloaded update immediately on the next
launch via the `useUpdates` hook in `src/app/_layout.js`.
`runtimeVersion` policy is `appVersion`: updates only reach installs
built with the same `version` in `app.json`.

**One-time setup (requires a free Expo account):**
`app.json` currently contains a placeholder project ID
(`00000000-…`). Replace it once by running, from `mobile/`:

```bash
npx eas-cli login        # your Expo account
npx eas-cli init         # creates/links the EAS project, fills projectId + updates.url
npx eas-cli build --profile production --platform android   # first installable build
```

**Shipping a JS update afterwards** (from `mobile/`):

```bash
npm run ota -- --message "fix: bill totals"   # eas update --branch production
```

Installed production apps receive it on next launch (needs internet;
offline phones get it when they reconnect).

**Still needs a full rebuild:** native changes — new native packages,
permission changes, SDK upgrades, icon/splash, or bumping `version`
for a store release. Expo Go / `expo start` dev builds ignore OTA by
design; test updates with a preview/production build.

## Environment (this machine)

Node upgraded to **v26.15.0 LTS** (via winget, 2026-12-10); Expo SDK 58
requires >= 22.13.0. Re-verified after upgrade: backend tests 2/2,
`expo-doctor` 20/20, Android bundle export succeeds.

Note: an older Node v22.21.1 copy still exists at
`%LOCALAPPDATA%\nodejs\node-v22.21.1-win-x64` (second on PATH, harmless —
`C:\Program Files\nodejs` wins). Remove that folder/PATH entry if you
want a single Node installation.
