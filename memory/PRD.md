# Sparkle — Subscription-Based Doorstep Car Washing App

## Overview
A subscription-based (₹700/month) daily doorstep car-washing service for residential societies in India. Every wash is verified with timestamped before/after photos; customers can pause (vacation mode); admins see ops KPIs and disputes.

## Stack
- **Frontend**: Expo (React Native, SDK 54) + expo-router + AsyncStorage + expo-image-picker
- **Backend**: FastAPI (Python) + JWT auth
- **DB**: MongoDB (motor)
- **Media**: Base64 photos stored directly in MongoDB (MVP)
- **Auth**: Phone + OTP (MOCKED — OTP returned in API response; universal `0000` for seeded users)
- **Payments**: MOCKED — `POST /api/subscriptions/pay` just extends end_date +30 days

## Roles
- **Customer** — onboard vehicle, view today's wash + before/after photos, rate, pay, vacation-mode
- **Worker** — route-sorted daily roster, enforced Before → Wash → After → Complete workflow, damage report
- **Admin** — KPI dashboard, workers, disputes (low-rated feedback with evidence)

## Key Screens
- `/` splash router → redirects based on role
- `/login` phone + OTP + role selector
- `/onboarding` vehicle form
- `/customer/{home,subscription,profile}` (tabs)
- `/worker/{roster,profile}` + `/worker/workflow` (hidden tab) — camera-forced before/after
- `/admin/{dashboard,workers,disputes,profile}` (tabs)

## REST API
| Method | Path | Role | Purpose |
|---|---|---|---|
| POST | /api/auth/send-otp | public | Generate mock OTP |
| POST | /api/auth/verify-otp | public | Verify + issue JWT |
| GET  | /api/auth/me | any | Current user |
| POST | /api/vehicles | customer | Add vehicle |
| GET  | /api/vehicles | any | Own vehicles (admin: all) |
| GET  | /api/customer/today | customer | Today's status + photos |
| GET  | /api/customer/history | customer | Past logs |
| POST | /api/feedback | customer | 1-5 star rating |
| GET  | /api/subscriptions/me | customer | Plan status |
| POST | /api/subscriptions/pay | customer | Renew (mock) |
| PATCH| /api/subscriptions/pause | customer | Vacation mode N days |
| PATCH| /api/subscriptions/resume | customer | Resume |
| GET  | /api/worker/roster | worker | Route-sorted cars today |
| POST | /api/wash-logs/start | worker | Save before photo |
| POST | /api/wash-logs/complete | worker | Save after photo, mark done |
| POST | /api/damage-reports | worker | Pre-existing damage proof |
| GET  | /api/admin/stats | admin | KPIs |
| GET  | /api/admin/workers | admin | Worker list + completions |
| GET  | /api/admin/disputes | admin | Low-rated feedback |
| GET  | /api/admin/subscriptions | admin | All subs |

## Collections (MongoDB)
- `users` — id, phone (unique), name, role, onboarded, created_at
- `vehicles` — id, customer_id, make, model, license_plate, parking_spot, society, color
- `subscriptions` — id, customer_id (unique), status, amount, start/end_date, paused, paused_days
- `daily_logs` — id, vehicle_id, customer_id, worker_id, day, before_photo (base64), after_photo, status
- `feedback` — id, log_id, customer_id, worker_id, vehicle_id, rating, comment
- `damage_reports` — id, vehicle_id, worker_id, photo, note
- `worker_assignments` — id, worker_id, society
- `otps` — phone, otp, expires_at

## Demo Data
See `/app/memory/test_credentials.md`. 5 customers, 2 workers, 1 admin. All with active subscriptions. Universal OTP = `0000`.

## Business Enhancement (revenue)
- **Referral credit**: when a customer rates ≥5★ for 7 consecutive days, offer a one-tap "invite neighbour" that gives both parties ₹100 off next cycle. Leverages the proof-of-service moment (highest trust point) to drive virality within same society — a high-density growth loop perfectly suited to our basement-level ops model.

## Mocked Integrations (to replace later)
- **Phone OTP** → Twilio Verify
- **Payments** → Razorpay / Stripe subscriptions
- **Photos** → move to S3/Cloudinary for scale

## Known MVP Limitations
- OTP shown in API response + on OTP screen (dev-only)
- Photos stored as base64 in Mongo (fine for <1k users, should move to object storage)
- Worker offline queue not implemented — currently requires connectivity
- Admin assignment UI is read-only (admin can seed assignments via DB or future endpoint)
