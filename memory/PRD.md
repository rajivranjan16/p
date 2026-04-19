# UrbanShyne / Sparkle — Doorstep Car Washing App

## Overview
Subscription-based (₹700/month Basic, ₹1200 Premium, ₹1800 Elite) daily doorstep car-washing service for residential societies in India. Every wash is verified with timestamped before/after photos. Three roles — Customer, Worker, Admin — each with a dedicated mobile experience.

## Stack
- **Frontend**: Expo (React Native, SDK 54) + expo-router, AsyncStorage, expo-image-picker, expo-location, expo-clipboard
- **Backend**: FastAPI + JWT auth (phone + MOCK OTP, universal `0000`)
- **DB**: MongoDB (motor)
- **Media**: Base64 photos in MongoDB (MVP)
- **Payments/Tips**: MOCKED (auto status `paid`)

## Roles & Key Features
### Customer
- Phone+OTP login, onboarding, multi-vehicle management
- Plan picker (Basic/Premium/Elite), pause/resume (≤7 days), auto-renew
- Slot booking with 7-day calendar + real-time capacity; reschedule/cancel
- **Manual address entry** (house, building, society, full_address) + **GPS pin** via LocationPicker (current location, manual coords, open-in-Maps)
- Today's status card with BEFORE/AFTER proof photos
- **Feedback system**: 1–5 star rating + comment + optional special request for next wash
- **Tipping feature**: Quick-tip chips ₹20/₹50/₹100/₹200 or custom amount (MOCKED payment)
- Referral code (earn ₹100 per friend)
- Complaints (service/quality/access/payment/other)

### Worker
- **Availability toggle** (Online/Offline) — controls new assignments (Rapido-style)
- Route-sorted daily roster grouped by society, showing assigned vehicle details + time-slot + customer name & phone
- **Customer GPS location** → one-tap "Navigate" opens Google Maps directions
- Enforced camera workflow: Before → Wash → After → Mark Complete
- **Rate-the-customer** (1–5★ + note) after each wash — visible ONLY to admin
- Damage reporting (photo + note)
- Foreground location ping every 30s → admin can see live worker locations
- History of completed washes

### Admin
- Ops dashboard: revenue, active subs, completion %, disputes
- **Slot management**: add/remove time slots dynamically (e.g., 14:00, 20:00)
- **Manual task assignment**: tap any booked slot → assign/re-assign to any active worker
- Worker CRUD, customer list, plan pricing overrides
- **Feedback inbox** with reply functionality (All / Unreplied / Low-rating filters)
- **Ratings monitoring**: two-tab view — Workers rated by Customers, Customers rated by Workers (admin-only)
- Complaints resolution, low-rating disputes

## REST API Summary (all /api/*)
| Area | Endpoints |
|---|---|
| Auth | POST send-otp, verify-otp · GET me |
| Profile | PATCH /customer/profile, /worker/profile |
| Vehicles | POST, GET, DELETE |
| Plans & Subs | GET /plans · /subscriptions/me · POST pay · PATCH change-plan, pause, resume |
| Slots (customer) | GET available, mine · POST · PATCH reschedule · DELETE |
| Worker | GET roster, history, availability · PATCH availability · POST location, rate-customer · GET customer-ratings, tips |
| Wash logs | POST start, complete · POST damage-reports |
| Customer | GET today, history · POST feedback, tips · GET tips/for-log |
| Admin | stats, workers (GET/POST/DELETE), customers, slots, slots/allocate, time-slots (GET/POST/DELETE), feedback (GET/reply), worker-ratings, customer-ratings, tips, complaints, disputes, subscriptions, pricing, worker-locations |

## Collections (Mongo)
`users, vehicles, subscriptions, slots, daily_logs, feedback, tips, customer_ratings, damage_reports, worker_assignments, worker_locations, time_slots, complaints, plan_overrides, referrals, referral_uses, otps`

## Demo Data
See `/app/memory/test_credentials.md`. 5 customers, 2 workers, 1 admin. All active subscriptions. Universal OTP = `0000`.

## Business Enhancement (revenue)
**Referral credit loop**: every 5★ feedback nudges customers to invite neighbours — both parties earn ₹100 credit. Virality lives inside the same society, perfectly matching our basement-ops model and compounding density per route.

## MOCKED Integrations
- Phone OTP (universal `0000`; mock_otp echoed in dev)
- Payments (subscriptions extend +30 days; tips recorded as `paid`)
- Photos stored as base64 in Mongo (replace with S3/Cloudinary at scale)
