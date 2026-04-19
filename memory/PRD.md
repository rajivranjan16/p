# UrbanShyne / Sparkle — Doorstep Car Washing App

## Overview
Subscription-based (₹700 Basic, ₹1200 Premium, ₹1800 Elite /month) daily doorstep car-washing service. Every wash is verified with timestamped before/after photos. Three roles — Customer, Worker, Admin.

## Stack
- **Frontend**: Expo (React Native, SDK 54) + expo-router + AsyncStorage + expo-image-picker + expo-location + expo-clipboard
- **Backend**: FastAPI + JWT (phone + MOCK OTP, universal `0000`)
- **DB**: MongoDB (motor). Photos stored as base64 (MVP)
- **Payments & Tips**: MOCKED

## Customer
- Phone+OTP login, onboarding (**society mandatory, manual TextInput** + chip quick-fill), multi-vehicle management
- **Add Vehicle**: society (mandatory text), parking/location details (mandatory), lat/lng autopin
- Plan picker Basic/Premium/Elite, pause/resume (≤7d), auto-renew
- Slot booking with 7-day date picker + **time-range slots** (e.g., 06:00-07:00)
- Manual address entry + GPS pin via LocationPicker
- Today card with BEFORE/AFTER proof photos
- **Booking details screen** (`/customer/booking`) — timestamped BEFORE/AFTER (uses `started_at` & `completed_at`), plate, date + time-range, society, parking, GPS
- Feedback: 1–5★ + comment + special request
- Tipping: ₹20 / ₹50 / ₹100 / ₹200 quick chips + custom (MOCKED)
- Referral code (₹100 per friend)
- Complaints

## Worker
- **Availability toggle** (Online/Offline) — controls new assignments
- Route-sorted daily roster grouped by society, cards show: time-range, vehicle plate, customer name, parking spot, distance, GPS, buttons: **Details · Navigate · Call**
- **Booking details screen** (`/worker/booking`): Customer (name, phone tap-to-call), Service location (society, parking, GPS + `Open in Google Maps`), Vehicle (plate/make/model/color/declared damage), Service (date + slot range + type + status), `Start wash` → workflow
- Camera-enforced workflow: Before → Wash → After → Mark Complete (timestamps captured automatically)
- Rate-the-customer (1–5★ + note) — visible only to admin
- Damage reporting (photo + note)
- Foreground location ping every 30s
- History of completed washes

## Admin
- Dashboard: revenue, active subs, completion %, disputes
- **Slots page** (`/admin/slots`): list/add/remove **time-range slots** (validated regex `HH:MM-HH:MM`), per-date picker for booked slots, manual worker allocation per slot
- **Assign-by-society page** (`/admin/assign`): bookings grouped by society for any date, tap to open worker picker modal (preferred workers first, load hints prevent over-capacity), one-tap reassignment
- Worker CRUD + live worker map, customer list, plan/pricing overrides
- Feedback inbox with **reply** (All / Unreplied / Low-rating filters)
- Ratings monitoring: Workers rated by Customers + Customers rated by Workers (admin-only)
- Complaints & disputes resolution

## Key New REST Endpoints
| Method | Path | Note |
|---|---|---|
| GET / POST / DELETE | `/api/admin/time-slots` | Range format; supports per-date override |
| GET | `/api/admin/slots-by-society?date=YYYY-MM-DD` | Bookings grouped + workers with load & preference |
| PATCH | `/api/admin/slots/allocate` | Reassign worker to slot |
| GET | `/api/slots/available?date=...` | Returns HH:MM-HH:MM ranges with capacity |

## Data & Migration
- Migration on startup converts legacy `"HH:MM"` slots to `"HH:MM-HH+1:00"` in both `slots` and `time_slots` collections.
- `/api/vehicles` now **requires** society & parking_spot (400 otherwise).

## Business Enhancement (revenue)
**Referral credit loop**: post-5★ nudges customers to invite neighbours; both earn ₹100 next-cycle credit. Virality is hyperlocal → compounds route density per society.

## MOCKED Integrations
- Phone OTP — universal `0000`
- Tipping payment — auto status `paid`
- Subscription payment — extends `end_date` +30 days
- Photos — base64 in Mongo (swap for S3/Cloudinary at scale)

## Test Credentials
See `/app/memory/test_credentials.md`.
