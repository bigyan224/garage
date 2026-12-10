# Nepal notes — number plates, dates, and design implications

Researched 2026-12-10. This file is the contract for Stage 2 (models/utils)
and Stage 4 (mobile forms). Do not implement plate validation or date
display from memory — use this file.

Sources: Wikipedia "Vehicle registration plates of Nepal"; Kathmandu Post
(2018-11-03) on the new numbering scheme; Oli & Associates Nepali date
converter tables; MakeMeCalendar summary of the Nepal Gazette (Rajpatra)
2083 BS holiday notice.

## Number plates — TWO systems are on the road at the same time

### 1. Old zonal format (Devanagari script)

Format: `ZONE LOT CATEGORY SERIAL`, e.g. `बा १२ प १२३४` = "Ba 12 Pa 1234".

- First block: zonal code of the (dissolved 2015) zone of registration:
  ME मे Mechi, KO को Koshi, SA स Sagarmatha, JA ज Janakpur, BA बा Bagmati,
  NA ना Narayani, GA ग Gandaki, LU लु Lumbini, DH ध Dhawalagiri,
  RA रा Rapti, BHE भे Bheri, KA क Karnali, SE से Seti, MA म Mahakali.
- Lot number: 1 digit early on, now 2–3 digits in busy zones (Bagmati).
- Category letter (position matters, not the letter alone):
  two/three-wheelers — प PA private, फ PHA public, ब BA government.
  (Two-wheeler rows: heavy KA/KHA/GA, light CA/JA/JHA — not needed here.)
- Serial: 4 digits, in Devanagari numerals ०१२३४५६७८९.
- Old plates remain legal and are still extremely common in garages.

### 2. New embossed format (Latin script, issued since July 2020)

Format: `PROVINCE CATEGORYLETTER SERIES SERIAL`,
e.g. `BAGMATI A AA 1234`, `GANDAKI A AA 0123`.

- Province is written in full: Bagmati, Gandaki, Koshi, Madhesh,
  Lumbini, Karnali, Sudurpashchim (7 provinces).
- Category letter A–K; for this app: **A = motorcycle/scooter/moped**,
  **K = scooter/moped**.
- Two-letter series (AA, AB, …) replaces the old lot number.
- Serial is up to 4 digits and may carry a leading zero (0123).

### Design implications (Stage 2)

1. Store the plate **exactly as entered** for display
   (`registrationNumber`), plus a normalized search key
   (`normalizedRegistration`, unique+indexed).
2. Normalizer must handle BOTH systems and these variants of the same
   plate — all equal:
   - `Ba 54 Pa 1234`, `ba54pa1234`, `BA-54-PA-1234`, `बा ५४ प १२३४`
   - `BAGMATI A AA 1234`, `bagmati aaa1234` (spaces/dashes/case removed)
   - Devanagari digits ०–९ → 0–9; Devanagari zone/category syllables →
     Latin (बा→BA, प→PA, फ→PHA, …) so Devanagari and Latin input match.
   - Leading zero in the embossed serial (`0123` vs `123`): strip leading
     zeros in the numeric tail of the key only if the same rule is applied
     everywhere; keep the display value untouched.
3. **Do not strictly validate** against one regex. Accept anything that
   normalizes to a plausible 5–14 char alphanumeric key; garages see
   damaged/odd plates daily. Duplicate check = same normalized key.
4. Vehicle type (motorcycle/scooter) is asked on the form, not derived by
   strict parsing — old PA covers both, new A covers both, only K means
   scooter specifically.

## Dates — Bikram Sambat (BS) is the official calendar

- BS is Nepal's official calendar (used in government, schools, press).
  New Year (1 Baisakh) falls ~14 April. BS year = AD year +57 from
  1 Baisakh to 31 Dec, +56 from 1 Jan to end of Chaitra.
  Example: 14 Apr 2026 = 1 Baisakh 2083; 10 Dec 2026 = 24 Mangsir 2083.
- 12 solar months: Baisakh, Jestha, Ashadh, Shrawan, Bhadra, Ashwin,
  Kartik, Mangsir, Poush, Magh, Falgun, Chaitra.
- **Month lengths vary 29–32 days year to year with NO arithmetic rule**
  (determined astronomically, published by the Nepal Rashtriya Panchang).
  AD↔BS conversion therefore needs a precomputed month-length table
  (e.g. BS 2000–2090), not a formula. Stage 2 ships such a table as data
  plus unit tests against known anchors above.
- Nepal timezone: Asia/Kathmandu = UTC+05:45, no daylight saving.
- Nepal's fiscal year starts 1 Shrawan (mid-July) — noted now because
  future reports/billing must group by BS fiscal year, not Jan–Dec.

### Design implications (Stage 2/4)

1. Store `serviceDate` as a real AD `Date` in MongoDB (sortable, correct).
   Never store BS strings as dates.
2. Display BS first (mechanics read BS), AD second, e.g.
   "24 Mangsir 2083 BS (10 Dec 2026)". Convert using the Kathmandu local
   date, not UTC, so evening entries don't shift a day.
3. "Today" defaults and overdue-reminder math (later stages) must use
   the Asia/Kathmandu calendar day.

## Money and phones (for Stage 3/4 forms)

- Currency: Nepalese rupee (रु / NPR). Display with lakh grouping
  (1,00,000) in later stages; store plain numbers server-side.
- Customer phone: Nepal mobile, 10 digits starting 98…, sometimes typed
  with +977. Normalize before storing (strip +977/977 prefix, spaces).

## Status

- Stage 1: only the timezone-aware health endpoint uses this file.
- Stage 2: plate normalizer + BS conversion utility + tests from the
  examples above.
- Stage 4: registration form keeps both plate styles usable (free text,
  Devanagari keyboard welcome) and shows BS dates.
