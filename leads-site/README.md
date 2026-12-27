# GarageKhata Field Leads — Butwal & Sainamaina

A no-backend field-sales workspace for calling garages and repair workshops in **Sainamaina and Butwal, Rupandehi, Nepal** and pitching **GarageKhata** (the digital service register for Nepali garages).

Everything runs in the browser from static files. There is no server, no build step, no login, no external JS/CSS/fonts, and no network request at load time.

---

## Open it

**On your phone / any device (GitHub Pages):** <https://bigyan224.github.io/garage/> — deployed automatically from this `leads-site/` folder by `.github/workflows/deploy-leads.yml` on every push to `main`. Open it in Chrome, then use the browser menu → **Add to Home screen** for an app-like icon.

**Offline on a computer:** **Double-click `index.html`** (or drag it into Chrome / Edge / Firefox). It works straight from `file://`, offline.

If you prefer a local server:

```powershell
cd "D:\CODING\App Development\garage\leads-site"
python -m http.server 8080
# then open http://localhost:8080
```

> **Your tracking lives in this browser only** (localStorage). It is not uploaded anywhere and does not follow you to another browser, computer, phone, or a different file location in some browsers. Use **Data & Sources → Download JSON backup** after every calling session, and import it on the other device.

---

## What's inside

```
leads-site/
├── index.html                 app shell (sidebar, topbar, drawer, modal, toast)
├── README.md                  this file
└── assets/
    ├── styles.css             full responsive stylesheet (print-friendly)
    ├── leads-data.js          GENERATED: window.GARAGE_LEADS + window.GARAGE_LEADS_META
    ├── leads.json             same dataset as plain JSON (source of truth for editing)
    ├── core.js                data, state/localStorage, filters, stats, CSV/JSON export & import
    ├── content.js             call scripts (English + नेपाली), objections, WhatsApp templates
    ├── views.js               sidebar, dashboard, leads (cards + table), call queue
    ├── panels.js              call scripts view, activity log, data & sources view
    ├── lead-ui.js             lead drawer + call-mode modal
    └── events.js              event wiring, outcome logging, boot
```

No dependencies. Plain ES2017+ JavaScript, one stylesheet, system fonts.

---

## The database (as shipped, compiled 2026-12-27)

**190 leads** — every entry comes from a public source and links back to it (see **Sources & provenance** in any lead drawer).

| Slice | Counts |
|---|---|
| Area | Butwal **135** · Sainamaina **23** · Nearby bonus **32** (Tilottama 25, Manigram 6, Devdaha 1) |
| Workshop type | Bike / scooter **70** · Car / auto **58** · Tyre & wheel **20** · Authorized brand service centre **16** · Car / bike wash & detailing **14** · Denting / painting **8** · E-rickshaw / EV **4** |
| Phone coverage | **165** leads with at least one phone (157 with a mobile for WhatsApp) · **25** with no public phone |
| Suggested priority | A **42** · B **71** · C **77** |
| Confidence | High **42** · Medium **100** · Low **48** |
| Primary sources (leads per source) | Google Maps **162** · AutoYas **33** · NADA **18** · Web / official pages **12** · A Biking World **5** |
| Wards | Named ward for 132 leads; **58** show "Ward not confirmed" (address/pin too vague) |
| Ratings | 126 leads carry a Google rating snapshot; hours were only found for 6 leads — the other 184 are flagged `hours_unconfirmed` |
| Merged listings | **22** leads carry alternative / merged names (e.g. a Nepali and an English listing for the same workshop) |

### How the list was built

- **Scope.** Google Maps searches for `garage`, `motorcycle workshop`, `car repair`, `tyre shop`, `car wash`, `denting painting`, `e-rickshaw workshop` and similar terms around **Butwal** and **Sainamaina**, plus a **nearby ring** (≤ ~3.5 km beyond the Butwal search polygon) for Tilottama / Manigram / Devdaha.
- **Enrichment.** Public **NADA** member directory (authorized dealers / service centres), **AutoYas** and **A Biking World** workshop directories, official brand service-centre locators, business websites, Facebook pages and public PDFs (via Exa search). Directory-only phone numbers are marked **unverified**; Google Maps phones and official-page phones are marked **verified**.
- **Classification.** Each lead is classified as `moto`, `car`, `brand`, `tyre`, `body`, `wash`, `ev` (precedence: tyre > wash > body > ev > brand > moto > car, with manual overrides such as *Subha Laxmi → brand*, *Three Brothers → car*, *Pokhrel Car Detailing → wash*).
- **Wards.** Reverse-geocoded from the map pin (Nominatim), with an OSM boundary fallback. Where neither is reliable, the lead shows "Ward not confirmed". Treat wards as approximate.
- **Suggested priority.** Derived from category fit, rating, review count, phone verification and whether the lead is in-scope (Nearby leads default to C).
- **Merged duplicates.** Nepali + English listings of the same workshop were merged; the alternative names stay searchable under "Also listed as".
- **Excluded.** EV charging stations (not repair workshops), tractor dealers, car-parts wholesalers / showrooms, driving schools, mobile/computer repair shops, parking garages that are not workshops, and places clearly outside the area. (One genuine workshop that Google tags as "Parking garage" — *Anil Auto Workshop, Mainabagar* — was kept manually.)
- **Nothing was invented.** Missing phones, hours, ratings, contact names and prices are left blank and flagged, never guessed. AutoYas coordinates and implausible placeholder phone numbers were not used.

### Flags you will see on leads

| Flag | Meaning |
|---|---|
| `phone_missing` | No public phone number was found — visit in person |
| `hours_unconfirmed` | No reliable hours published — ask on the call |
| `pin_uncertain` | Map pin / address is vague |
| `address_conflict` | Directory and map addresses differ — confirm |
| `phone_conflict` | Number also appears on another listing — verify the business |
| `duplicate_listing_merged` | A duplicate public listing was merged into this lead |

---

## Using the workspace

1. **Dashboard** — coverage stats, outreach funnel, workshop-type bars, the next calls in the queue, and your latest activity. Click a type bar to jump to those leads.
2. **Leads** — search (name, Devanagari name, phone digits, area, ward, address, notes) and filter by area, type, status, priority, phone availability, ward / nearby area, follow-up due state, confidence, rating and source. Switch between **Cards** and **Table**, sort, and export exactly what you filtered.
3. **Call Queue** — callable leads ordered **overdue → due today → upcoming → in conversation → untouched**, then Priority A → B → C, then rating and reviews. Press **Start calling** to open call mode on the first lead.
4. **Call mode** — tap-to-call (`tel:`) and WhatsApp (`wa.me/977…`) buttons for every number, an English / नेपाली opener toggle, a one-breath pitch, warning banners for unverified numbers or conflicts, an optional note field, and 8 one-click outcomes. Logging an outcome sets the status, increments attempts, records the call in the call log, calculates the next follow-up date (`no_answer` +1 day, `callback` / `interested` +2 days, `demo` +3 days, `trial` +7 days), and opens the next lead in the queue automatically.
5. **Lead drawer** — full profile: phones with verified/unverified badges and call/WhatsApp/copy buttons, tracking (9 statuses, priority override, assignee, next follow-up date, do-not-call), notes, call log, location & hours, listed notes & flags, and every source with its link.
6. **Call Scripts** — English and Nepali cold-call flow with copy buttons, 6 WhatsApp templates, 8 objections with answers, do's & don'ts, and the GarageKhata facts you can quote. **No prices are quoted** — GarageKhata has no public pricing; offer the 15-day free trial and a 10-minute demo.
7. **Activity** — every call and note you have logged, filterable (everything / calls / notes / today), with links back to the lead.
8. **Data & Sources** — JSON backup / restore, CSV export / import, reset, methodology, coverage caveats and source links.

### Keyboard & tiny conveniences

- `Esc` closes call mode, then the lead drawer.
- Card `Call` buttons jump straight into call mode; clicking anywhere else on a card opens the drawer.
- Unverified phone numbers are clearly badged — confirm the workshop name before pitching.
- Tick **Do not call** immediately if an owner asks you to stop; DNC leads leave the queue and are excluded from counts of callable leads.

---

## Your data: storage, backup, export & import

| localStorage key | Contents |
|---|---|
| `gk_field_leads_state_v1` | `{ version: 1, leads: { [leadId]: { status, priority, assigned, nextFollowUp, doNotCall, attempts, lastCalledAt, notes[], callLog[], createdAt, updatedAt } } }` |
| `gk_field_leads_ui_v1` | Last-used filters, sort, layout and activity filter |

### Statuses

`new` · `no_answer` · `callback` · `interested` · `demo` (Demo booked) · `trial` (Trial started) · `won` (Converted) · `lost` (Not interested) · `invalid` (Not a fit / wrong no.)

### JSON backup (recommended)

- **Download JSON backup** saves `{ app, version, exportedAt, leadCount, state }` — restores everything above.
- **Restore** re-imports it. **Merge** keeps the newer record per lead and unions notes & call logs; **Replace** overwrites all tracking in this browser (asks for confirmation first; JSON only).

### CSV

- **Export** produces a UTF-8 (BOM) CSV with columns:
  `id, name, area, ward_or_area, locality, category, priority, confidence, rating, reviews, primary_phone, all_phones, whatsapp_number, hours, address, google_maps_url, website, contact_person, status, assigned, next_follow_up, attempts, do_not_call, last_called_at, latest_note, notes_log, call_log_count`
- **Import** merges a CSV exported from here by `id` (status, assigned, next_follow_up, attempts, do_not_call, last_called_at, latest_note). CSV never replaces; use JSON for a full history restore.

### Reset

**Data & Sources → Danger zone → Reset all tracking data** clears every tracking record in this browser only. The built-in 190 leads are untouched.

---

## Regenerating or editing the data

- `assets/leads.json` is the canonical dataset. `assets/leads-data.js` is generated from it:
  ```js
  window.GARAGE_LEADS_META = { /* generated, scope, counts, labels, disclaimer */ };
  window.GARAGE_LEADS = [ /* 190 lead objects */ ];
  ```
- Lead object fields: `id, name, name_local, alt_names[], area, ward, locality, nearby_area, nearby_dist_km, address, category, phones[{number, display, e164, kind, label, source, url, verified, whatsapp, wa}], contact_person, website, facebook, email, hours, hours_source, gmaps_status, rating, reviews, lat, lng, plus_code, google_maps_url, sources[{name, url, used[]}], confidence, priority, notes[], flags[], category_label, category_short, ward_label`.
- If you edit `leads.json` by hand, regenerate `leads-data.js` (or edit both): keep `window.GARAGE_LEADS = [...]` in sync and keep `id` values stable — tracking in localStorage is keyed by `id`.
- Single-file check: open the browser console and run `GARAGE_LEADS.length` → `190`.

---

## Caveats & responsible calling

- **Phone numbers change.** Google Maps / directory numbers can be outdated or belong to a previous owner. Unverified numbers are badged; if the workshop says it is not them, mark the lead `invalid`.
- **Ratings & hours are snapshots** from 2026-12-27. `hours_unconfirmed` means no reliable hours were found — ask on the call.
- **Wards are approximate** (reverse geocoding); 58 leads could not be confidently placed in a ward.
- **Nearby leads (32)** are outside the strict Sainamaina/Butwal brief (Tilottama, Devdaha, Manigram, within ~3.5 km of the Butwal search area) and default to Priority C.
- **No pricing was invented.** GarageKhata's docs list a 15-day free trial, plan features and WhatsApp support (**9742906882** / wa.me/9779742906882) but no public price. The scripts say so and never quote a number.
- **Call politely**: business hours (roughly 10 AM – 6 PM, not during the lunch rush), respect do-not-call immediately, and don't call the same lead repeatedly in one day. The database is compiled from public listings — treat it as a calling list, not a verified audit.
- **AutoYas / A Biking World** numbers were not independently verified; they are labelled unverified everywhere in the UI.

---

## Smoke-test record

Tested from `file://` in headless Chrome (1440×1000) with a 38-check automated pass: data load (190 leads), all 6 views, search, area/category filters, clear filters, cards + table layouts, lead drawer, status/note/owner/follow-up persistence, reload persistence, queue ordering, call mode (English + Nepali opener), outcome logging with automatic advance, activity log, scripts, JSON backup round-trip after reset, CSV export→parse round-trip, CSV merge and rejection of a CSV without an `id` column, and zero console errors.

A second 14-check pass covered: topbar global search, phone-number search, `Esc` closing drawer and call mode, DNC toggle removing/restoring queue membership, priority override, mobile layout at 390×844 (dashboard, leads, drawer, call modal — no horizontal overflow), and zero JS errors.
