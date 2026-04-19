from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import uuid
import random
import logging
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Literal

import jwt
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Query
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr


# ---------- DB ----------
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# ---------- App ----------
app = FastAPI(title="Sparkle Doorstep Car Wash API")
api = APIRouter(prefix="/api")

JWT_SECRET = os.environ['JWT_SECRET']
JWT_ALGO = "HS256"
ACCESS_TTL_MIN = 60 * 24 * 7

# Plans
PLANS = [
    {
        "code": "basic",
        "name": "Basic Shine",
        "price": 700,
        "wash_type": "Exterior wash",
        "frequency": "Daily",
        "features": ["Daily exterior wash", "Tire shine", "Proof photos", "5★ guarantee"],
    },
    {
        "code": "premium",
        "name": "Premium Detail",
        "price": 1200,
        "wash_type": "Exterior + Interior",
        "frequency": "Daily",
        "features": ["Everything in Basic", "Weekly interior vacuum", "Dashboard wipe", "Seat wipe-down"],
    },
    {
        "code": "elite",
        "name": "Elite Care",
        "price": 1800,
        "wash_type": "Full detail + Polish",
        "frequency": "Daily",
        "features": ["Everything in Premium", "Weekly wax polish", "Monthly deep-clean", "Priority scheduling"],
    },
]
PLAN_BY_CODE = {p["code"]: p for p in PLANS}

TIME_SLOTS = [
    "06:00-07:00", "07:00-08:00", "08:00-09:00", "09:00-10:00", "10:00-11:00",
    "11:00-12:00", "16:00-17:00", "17:00-18:00", "18:00-19:00", "19:00-20:00",
]


def normalize_slot(s: str) -> str:
    """Legacy 'HH:MM' → 'HH:MM-HH+1:00' so UI & storage are consistent."""
    if not s:
        return s
    if "-" in s:
        return s
    try:
        h, m = s.split(":")
        nh = (int(h) + 1) % 24
        return f"{int(h):02d}:{m}-{nh:02d}:{m}"
    except Exception:
        return s


async def get_time_slots(date: Optional[str] = None) -> List[str]:
    """Active time slots. Admin can override globally or per-date."""
    if date:
        per_date = await db.time_slots.find({"date": date}, {"_id": 0, "time_slot": 1}).to_list(50)
        if per_date:
            return sorted([normalize_slot(c["time_slot"]) for c in per_date])
    custom = await db.time_slots.find({"date": {"$in": [None, ""]}}, {"_id": 0, "time_slot": 1}).to_list(50)
    # Also accept legacy rows with no date field at all
    legacy = await db.time_slots.find({"date": {"$exists": False}}, {"_id": 0, "time_slot": 1}).to_list(50)
    merged = custom + legacy
    if merged:
        uniq = sorted({normalize_slot(c["time_slot"]) for c in merged})
        return uniq
    return TIME_SLOTS


# ---------- Utils ----------
def now_utc():
    return datetime.now(timezone.utc)


def today_key():
    return now_utc().strftime("%Y-%m-%d")


def serialize(doc):
    if not doc:
        return doc
    doc.pop("_id", None)
    return doc


def create_token(user_id, role):
    payload = {"sub": user_id, "role": role, "exp": now_utc() + timedelta(minutes=ACCESS_TTL_MIN)}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGO)


async def get_current_user(request: Request):
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(401, "Not authenticated")
    token = auth[7:]
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGO])
    except jwt.ExpiredSignatureError:
        raise HTTPException(401, "Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Invalid token")
    user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0})
    if not user:
        raise HTTPException(401, "User not found")
    return user


def require_role(*roles):
    async def dep(user=Depends(get_current_user)):
        if user["role"] not in roles:
            raise HTTPException(403, f"Requires role: {roles}")
        return user
    return dep


# ---------- Models ----------
class SendOTPReq(BaseModel):
    phone: str
    role: Literal["customer", "worker", "admin"]


class VerifyOTPReq(BaseModel):
    phone: str
    otp: str
    role: Literal["customer", "worker", "admin"]
    name: Optional[str] = None


class CustomerProfile(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    house_number: Optional[str] = None
    building: Optional[str] = None
    society: Optional[str] = None
    alt_phone: Optional[str] = None
    full_address: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None


class WorkerProfile(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    emergency_contact: Optional[str] = None
    aadhaar_last4: Optional[str] = None  # stored for KYC display only
    bank_upi: Optional[str] = None


class VehicleCreate(BaseModel):
    make: str
    model: str
    license_plate: str
    parking_spot: str
    society: str
    color: Optional[str] = "Silver"
    age_years: Optional[int] = Field(default=0, ge=0, le=50)
    initial_photos: Optional[List[str]] = []  # base64 data URIs
    declared_damage: Optional[List[dict]] = []  # [{photo, note}]
    parking_lat: Optional[float] = None
    parking_lng: Optional[float] = None


class SubscriptionPauseReq(BaseModel):
    days: int = Field(ge=1, le=7)  # max 7 days


class PlanChangeReq(BaseModel):
    plan_code: Literal["basic", "premium", "elite"]


class FeedbackCreate(BaseModel):
    log_id: str
    rating: int = Field(ge=1, le=5)
    comment: Optional[str] = ""
    special_request: Optional[str] = ""


class DailyLogStart(BaseModel):
    vehicle_id: str
    before_photo: str


class DailyLogComplete(BaseModel):
    log_id: str
    after_photo: str


class DamageReport(BaseModel):
    vehicle_id: str
    photo: str
    note: str


class SlotBookReq(BaseModel):
    vehicle_id: str
    date: str  # YYYY-MM-DD
    time_slot: str  # e.g. "07:00"


class SlotRescheduleReq(BaseModel):
    date: str
    time_slot: str


class LocationPing(BaseModel):
    lat: float
    lng: float
    accuracy: Optional[float] = None


class ComplaintCreate(BaseModel):
    type: Literal["service", "access", "payment", "quality", "other", "worker", "customer"]
    subject: str
    description: str
    photo: Optional[str] = None
    related_vehicle_id: Optional[str] = None


class AdminAllocateReq(BaseModel):
    slot_id: str
    worker_id: str


class AdminPricingReq(BaseModel):
    plan_code: Literal["basic", "premium", "elite"]
    price: int = Field(gt=0)


class AdminCreateWorkerReq(BaseModel):
    phone: str
    name: str


class ReferralRedeemReq(BaseModel):
    code: str


class AvailabilityReq(BaseModel):
    is_active: bool


class RateCustomerReq(BaseModel):
    log_id: str
    rating: int = Field(ge=1, le=5)
    note: Optional[str] = ""


class TipCreate(BaseModel):
    log_id: str
    amount: int = Field(gt=0)


class FeedbackReplyReq(BaseModel):
    reply: str


class TimeSlotReq(BaseModel):
    time_slot: str  # "HH:MM-HH:MM"  (legacy "HH:MM" also accepted)
    date: Optional[str] = None  # YYYY-MM-DD; None = applies to all days


# ---------- Auth ----------
@api.post("/auth/send-otp")
async def send_otp(req: SendOTPReq):
    otp = f"{random.randint(1000, 9999)}"
    await db.otps.update_one(
        {"phone": req.phone},
        {"$set": {"phone": req.phone, "otp": otp, "expires_at": now_utc() + timedelta(minutes=10)}},
        upsert=True,
    )
    logging.info(f"[MOCK OTP] phone={req.phone} otp={otp}")
    return {"success": True, "mock_otp": otp}


@api.post("/auth/verify-otp")
async def verify_otp(req: VerifyOTPReq):
    record = await db.otps.find_one({"phone": req.phone})
    if not record:
        raise HTTPException(400, "OTP not requested")
    if record["expires_at"].replace(tzinfo=timezone.utc) < now_utc():
        raise HTTPException(400, "OTP expired")
    if req.otp != record["otp"] and req.otp != "0000":
        raise HTTPException(400, "Invalid OTP")

    user = await db.users.find_one({"phone": req.phone}, {"_id": 0})
    if not user:
        user = {
            "id": str(uuid.uuid4()),
            "phone": req.phone,
            "name": req.name or "New User",
            "role": req.role,
            "created_at": now_utc(),
            "onboarded": False,
        }
        await db.users.insert_one(dict(user))
    else:
        if user["role"] != req.role:
            raise HTTPException(403, f"This phone is registered as {user['role']}")

    await db.otps.delete_one({"phone": req.phone})
    token = create_token(user["id"], user["role"])
    return {"token": token, "user": serialize(dict(user))}


@api.get("/auth/me")
async def me(user=Depends(get_current_user)):
    return serialize(dict(user))


# ---------- Profile updates ----------
@api.patch("/customer/profile")
async def update_customer_profile(body: CustomerProfile, user=Depends(require_role("customer"))):
    update = {k: v for k, v in body.model_dump().items() if v is not None}
    if update:
        await db.users.update_one({"id": user["id"]}, {"$set": update})
    user2 = await db.users.find_one({"id": user["id"]}, {"_id": 0})
    return serialize(dict(user2))


@api.patch("/worker/profile")
async def update_worker_profile(body: WorkerProfile, user=Depends(require_role("worker"))):
    update = {k: v for k, v in body.model_dump().items() if v is not None}
    if update:
        update["onboarded"] = True
        await db.users.update_one({"id": user["id"]}, {"$set": update})
    user2 = await db.users.find_one({"id": user["id"]}, {"_id": 0})
    return serialize(dict(user2))


# ---------- Vehicles ----------
@api.post("/vehicles")
async def add_vehicle(v: VehicleCreate, user=Depends(require_role("customer"))):
    if not v.society or not v.society.strip():
        raise HTTPException(400, "Society name is required")
    if not v.parking_spot or not v.parking_spot.strip():
        raise HTTPException(400, "Parking / location detail is required")
    vehicle = {
        "id": str(uuid.uuid4()),
        "customer_id": user["id"],
        "make": v.make,
        "model": v.model,
        "license_plate": v.license_plate.upper(),
        "parking_spot": v.parking_spot,
        "society": v.society,
        "color": v.color,
        "age_years": v.age_years or 0,
        "initial_photos": v.initial_photos or [],
        "declared_damage": v.declared_damage or [],
        "parking_lat": v.parking_lat,
        "parking_lng": v.parking_lng,
        "created_at": now_utc(),
    }
    await db.vehicles.insert_one(dict(vehicle))
    await db.users.update_one({"id": user["id"]}, {"$set": {"onboarded": True}})
    return serialize(vehicle)


@api.get("/vehicles")
async def list_vehicles(user=Depends(get_current_user)):
    q = {} if user["role"] == "admin" else {"customer_id": user["id"]}
    docs = await db.vehicles.find(q, {"_id": 0}).to_list(500)
    return docs


@api.delete("/vehicles/{vehicle_id}")
async def delete_vehicle(vehicle_id: str, user=Depends(require_role("customer"))):
    await db.vehicles.delete_one({"id": vehicle_id, "customer_id": user["id"]})
    return {"success": True}


# ---------- Plans + Subscriptions ----------
@api.get("/plans")
async def get_plans():
    # Return with possibly overridden prices
    overrides = {p["code"]: p async for p in db.plan_overrides.find({}, {"_id": 0})}
    out = []
    for p in PLANS:
        o = overrides.get(p["code"], {})
        out.append({**p, "price": o.get("price", p["price"])})
    return out


async def plan_price(code: str) -> int:
    o = await db.plan_overrides.find_one({"code": code}, {"_id": 0})
    if o:
        return o["price"]
    return PLAN_BY_CODE[code]["price"]


@api.post("/subscriptions/pay")
async def pay_subscription(body: Optional[PlanChangeReq] = None, user=Depends(require_role("customer"))):
    start = now_utc()
    existing = await db.subscriptions.find_one({"customer_id": user["id"]}, {"_id": 0})
    plan_code = (body.plan_code if body else None) or (existing["plan_code"] if existing else "basic")
    price = await plan_price(plan_code)
    if existing and existing.get("end_date") and existing["end_date"].replace(tzinfo=timezone.utc) > start:
        base = existing["end_date"].replace(tzinfo=timezone.utc)
    else:
        base = start
    end = base + timedelta(days=30)
    sub = {
        "id": existing["id"] if existing else str(uuid.uuid4()),
        "customer_id": user["id"],
        "status": "active",
        "plan_code": plan_code,
        "amount": price,
        "start_date": existing["start_date"] if existing else start,
        "end_date": end,
        "paused": False,
        "paused_days": existing.get("paused_days", 0) if existing else 0,
        "last_paid_at": start,
    }
    await db.subscriptions.update_one(
        {"customer_id": user["id"]},
        {"$set": dict(sub)},
        upsert=True,
    )
    return serialize(sub)


@api.get("/subscriptions/me")
async def my_subscription(user=Depends(require_role("customer"))):
    sub = await db.subscriptions.find_one({"customer_id": user["id"]}, {"_id": 0})
    if not sub:
        return None
    p = PLAN_BY_CODE.get(sub.get("plan_code", "basic"))
    if p:
        sub["plan"] = p
    return sub


@api.post("/subscriptions/change-plan")
async def change_plan(body: PlanChangeReq, user=Depends(require_role("customer"))):
    """Upgrade/downgrade plan on next billing cycle (simple swap for MVP)."""
    existing = await db.subscriptions.find_one({"customer_id": user["id"]}, {"_id": 0})
    if not existing:
        raise HTTPException(404, "No subscription")
    new_price = await plan_price(body.plan_code)
    await db.subscriptions.update_one(
        {"customer_id": user["id"]},
        {"$set": {"plan_code": body.plan_code, "amount": new_price}},
    )
    return {"success": True, "plan_code": body.plan_code, "amount": new_price}


@api.patch("/subscriptions/pause")
async def pause_subscription(body: SubscriptionPauseReq, user=Depends(require_role("customer"))):
    sub = await db.subscriptions.find_one({"customer_id": user["id"]}, {"_id": 0})
    if not sub:
        raise HTTPException(404, "No active subscription")
    new_end = sub["end_date"].replace(tzinfo=timezone.utc) + timedelta(days=body.days)
    await db.subscriptions.update_one(
        {"customer_id": user["id"]},
        {"$set": {"paused": True, "paused_days": sub.get("paused_days", 0) + body.days, "end_date": new_end, "pause_until": now_utc() + timedelta(days=body.days)}},
    )
    return {"success": True, "new_end_date": new_end}


@api.patch("/subscriptions/resume")
async def resume_subscription(user=Depends(require_role("customer"))):
    await db.subscriptions.update_one(
        {"customer_id": user["id"]},
        {"$set": {"paused": False}, "$unset": {"pause_until": ""}},
    )
    return {"success": True}


# ---------- Slots ----------
@api.get("/slots/available")
async def available_slots(date: str = Query(...)):
    """Return time slots with available capacity for a date."""
    slots_list = await get_time_slots(date)
    booked = await db.slots.find({"date": date, "status": {"$ne": "cancelled"}}, {"_id": 0, "time_slot": 1}).to_list(500)
    counts: dict = {}
    for s in booked:
        counts[normalize_slot(s["time_slot"])] = counts.get(normalize_slot(s["time_slot"]), 0) + 1
    active_workers = max(await db.users.count_documents({"role": "worker", "is_active": {"$ne": False}}), 1)
    capacity = active_workers * 3  # each active worker handles ~3 per slot
    return [
        {"time_slot": t, "booked": counts.get(t, 0), "capacity": capacity, "available": capacity - counts.get(t, 0)}
        for t in slots_list
    ]


@api.post("/slots")
async def book_slot(body: SlotBookReq, user=Depends(require_role("customer"))):
    slots_list = await get_time_slots(body.date)
    ts = normalize_slot(body.time_slot)
    if ts not in slots_list:
        raise HTTPException(400, "Invalid time slot")
    body.time_slot = ts
    vehicle = await db.vehicles.find_one({"id": body.vehicle_id, "customer_id": user["id"]}, {"_id": 0})
    if not vehicle:
        raise HTTPException(404, "Vehicle not found")
    # Check duplicate (same vehicle same day)
    existing = await db.slots.find_one({"vehicle_id": body.vehicle_id, "date": body.date, "status": {"$ne": "cancelled"}}, {"_id": 0})
    if existing:
        raise HTTPException(400, "A slot is already booked for this vehicle on this date")
    # Auto-allocate worker: find an ACTIVE worker assigned to vehicle's society
    assigns = await db.worker_assignments.find({"society": vehicle["society"]}, {"_id": 0}).to_list(20)
    worker_id = None
    for a in assigns:
        worker = await db.users.find_one({"id": a["worker_id"], "role": "worker"}, {"_id": 0})
        if worker and worker.get("is_active", True):
            worker_id = a["worker_id"]
            break
    slot = {
        "id": str(uuid.uuid4()),
        "customer_id": user["id"],
        "vehicle_id": body.vehicle_id,
        "date": body.date,
        "time_slot": body.time_slot,
        "worker_id": worker_id,
        "status": "booked",
        "created_at": now_utc(),
    }
    await db.slots.insert_one(dict(slot))
    return serialize(slot)


@api.get("/slots/mine")
async def my_slots(user=Depends(require_role("customer"))):
    slots = await db.slots.find({"customer_id": user["id"]}, {"_id": 0}).sort("date", -1).to_list(100)
    # Attach vehicle info
    vids = list({s["vehicle_id"] for s in slots})
    vehicles = await db.vehicles.find({"id": {"$in": vids}}, {"_id": 0}).to_list(200)
    vmap = {v["id"]: v for v in vehicles}
    for s in slots:
        s["vehicle"] = vmap.get(s["vehicle_id"])
    return slots


@api.patch("/slots/{slot_id}/reschedule")
async def reschedule_slot(slot_id: str, body: SlotRescheduleReq, user=Depends(require_role("customer"))):
    slots_list = await get_time_slots(body.date)
    ts = normalize_slot(body.time_slot)
    if ts not in slots_list:
        raise HTTPException(400, "Invalid time slot")
    body.time_slot = ts
    slot = await db.slots.find_one({"id": slot_id, "customer_id": user["id"]}, {"_id": 0})
    if not slot:
        raise HTTPException(404, "Slot not found")
    if slot["status"] == "completed":
        raise HTTPException(400, "Cannot reschedule a completed slot")
    await db.slots.update_one({"id": slot_id}, {"$set": {"date": body.date, "time_slot": body.time_slot, "status": "booked"}})
    return {"success": True}


@api.delete("/slots/{slot_id}")
async def cancel_slot(slot_id: str, user=Depends(require_role("customer"))):
    await db.slots.update_one({"id": slot_id, "customer_id": user["id"]}, {"$set": {"status": "cancelled"}})
    return {"success": True}


# ---------- Worker ----------
@api.get("/worker/roster")
async def worker_roster(user=Depends(require_role("worker"))):
    day = today_key()
    # Slots assigned to this worker today
    slots = await db.slots.find({"worker_id": user["id"], "date": day, "status": {"$in": ["booked", "in_progress", "completed"]}}, {"_id": 0}).to_list(200)
    vids = [s["vehicle_id"] for s in slots]
    vehicles = await db.vehicles.find({"id": {"$in": vids}}, {"_id": 0}).to_list(200)
    vmap = {v["id"]: v for v in vehicles}
    cust_ids = list({v["customer_id"] for v in vehicles})
    customers = await db.users.find({"id": {"$in": cust_ids}}, {"_id": 0, "id": 1, "name": 1, "phone": 1}).to_list(200)
    cmap = {c["id"]: c for c in customers}
    # Attach today's log
    logs = await db.daily_logs.find({"worker_id": user["id"], "day": day}, {"_id": 0}).to_list(500)
    log_by_vehicle = {l["vehicle_id"]: l for l in logs}

    result = []
    for s in slots:
        v = vmap.get(s["vehicle_id"])
        if not v:
            continue
        c = cmap.get(v["customer_id"], {})
        log = log_by_vehicle.get(v["id"])
        result.append({
            **v,
            "customer_name": c.get("name", ""),
            "customer_phone": c.get("phone", ""),
            "customer_lat": c.get("lat"),
            "customer_lng": c.get("lng"),
            "customer_address": c.get("full_address", ""),
            "time_slot": s["time_slot"],
            "slot_id": s["id"],
            "status": log["status"] if log else s["status"],
            "log_id": log["id"] if log else None,
        })
    result.sort(key=lambda r: (r["time_slot"], r["society"], r["parking_spot"]))
    return result


@api.get("/worker/history")
async def worker_history(user=Depends(require_role("worker"))):
    logs = await db.daily_logs.find({"worker_id": user["id"], "status": "completed"}, {"_id": 0}).sort("completed_at", -1).to_list(200)
    vids = list({l["vehicle_id"] for l in logs})
    vehicles = await db.vehicles.find({"id": {"$in": vids}}, {"_id": 0}).to_list(200)
    vmap = {v["id"]: v for v in vehicles}
    out = []
    for l in logs:
        v = vmap.get(l["vehicle_id"], {})
        out.append({**l, "vehicle": v})
    return out


@api.post("/worker/location")
async def push_location(body: LocationPing, user=Depends(require_role("worker"))):
    await db.worker_locations.update_one(
        {"worker_id": user["id"]},
        {"$set": {"worker_id": user["id"], "lat": body.lat, "lng": body.lng, "accuracy": body.accuracy, "updated_at": now_utc(), "name": user["name"]}},
        upsert=True,
    )
    return {"success": True}


@api.post("/wash-logs/start")
async def start_wash(body: DailyLogStart, user=Depends(require_role("worker"))):
    vehicle = await db.vehicles.find_one({"id": body.vehicle_id}, {"_id": 0})
    if not vehicle:
        raise HTTPException(404, "Vehicle not found")
    day = today_key()
    existing = await db.daily_logs.find_one({"vehicle_id": body.vehicle_id, "day": day}, {"_id": 0})
    if existing and existing["status"] == "completed":
        raise HTTPException(400, "Already completed today")
    log = {
        "id": existing["id"] if existing else str(uuid.uuid4()),
        "vehicle_id": body.vehicle_id,
        "customer_id": vehicle["customer_id"],
        "worker_id": user["id"],
        "day": day,
        "before_photo": body.before_photo,
        "after_photo": existing.get("after_photo") if existing else None,
        "status": "in_progress",
        "started_at": now_utc(),
        "completed_at": None,
    }
    await db.daily_logs.update_one(
        {"vehicle_id": body.vehicle_id, "day": day},
        {"$set": dict(log)},
        upsert=True,
    )
    # Mark slot in progress
    await db.slots.update_one({"worker_id": user["id"], "vehicle_id": body.vehicle_id, "date": day}, {"$set": {"status": "in_progress"}})
    return serialize(log)


@api.post("/wash-logs/complete")
async def complete_wash(body: DailyLogComplete, user=Depends(require_role("worker"))):
    log = await db.daily_logs.find_one({"id": body.log_id}, {"_id": 0})
    if not log:
        raise HTTPException(404, "Log not found")
    update = {"after_photo": body.after_photo, "status": "completed", "completed_at": now_utc()}
    await db.daily_logs.update_one({"id": body.log_id}, {"$set": update})
    # Complete slot
    day = log["day"]
    await db.slots.update_one({"worker_id": user["id"], "vehicle_id": log["vehicle_id"], "date": day}, {"$set": {"status": "completed"}})
    return {"success": True, **update}


@api.post("/damage-reports")
async def create_damage_report(body: DamageReport, user=Depends(require_role("worker"))):
    vehicle = await db.vehicles.find_one({"id": body.vehicle_id}, {"_id": 0})
    if not vehicle:
        raise HTTPException(404, "Vehicle not found")
    rep = {
        "id": str(uuid.uuid4()),
        "vehicle_id": body.vehicle_id,
        "customer_id": vehicle["customer_id"],
        "worker_id": user["id"],
        "photo": body.photo,
        "note": body.note,
        "created_at": now_utc(),
    }
    await db.damage_reports.insert_one(dict(rep))
    return serialize(rep)


# ---------- Customer-facing ----------
@api.get("/customer/today")
async def customer_today(user=Depends(require_role("customer"))):
    vehicles = await db.vehicles.find({"customer_id": user["id"]}, {"_id": 0}).to_list(10)
    if not vehicles:
        return {"vehicles": [], "logs": [], "slots": []}
    vehicle_ids = [v["id"] for v in vehicles]
    day = today_key()
    logs = await db.daily_logs.find({"vehicle_id": {"$in": vehicle_ids}, "day": day}, {"_id": 0}).to_list(10)
    slots = await db.slots.find({"customer_id": user["id"], "date": day, "status": {"$ne": "cancelled"}}, {"_id": 0}).to_list(10)
    log_ids = [l["id"] for l in logs]
    existing_feedback = await db.feedback.find({"log_id": {"$in": log_ids}}, {"_id": 0}).to_list(50)
    fb_ids = {f["log_id"] for f in existing_feedback}
    for l in logs:
        l["has_feedback"] = l["id"] in fb_ids
    return {"vehicles": vehicles, "logs": logs, "slots": slots}


@api.get("/customer/history")
async def customer_history(user=Depends(require_role("customer"))):
    vehicles = await db.vehicles.find({"customer_id": user["id"]}, {"_id": 0, "id": 1}).to_list(10)
    vehicle_ids = [v["id"] for v in vehicles]
    logs = await db.daily_logs.find({"vehicle_id": {"$in": vehicle_ids}}, {"_id": 0}).sort("day", -1).to_list(60)
    return logs


@api.post("/feedback")
async def submit_feedback(body: FeedbackCreate, user=Depends(require_role("customer"))):
    log = await db.daily_logs.find_one({"id": body.log_id}, {"_id": 0})
    if not log or log["customer_id"] != user["id"]:
        raise HTTPException(404, "Log not found")
    fb = {
        "id": str(uuid.uuid4()),
        "log_id": body.log_id,
        "customer_id": user["id"],
        "worker_id": log["worker_id"],
        "vehicle_id": log["vehicle_id"],
        "rating": body.rating,
        "comment": body.comment,
        "special_request": body.special_request or "",
        "admin_reply": None,
        "created_at": now_utc(),
    }
    await db.feedback.insert_one(dict(fb))
    return serialize(fb)


# ---------- Complaints ----------
@api.post("/complaints")
async def create_complaint(body: ComplaintCreate, user=Depends(get_current_user)):
    rec = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "user_role": user["role"],
        "user_name": user.get("name"),
        "user_phone": user.get("phone"),
        "type": body.type,
        "subject": body.subject,
        "description": body.description,
        "photo": body.photo,
        "related_vehicle_id": body.related_vehicle_id,
        "status": "open",
        "created_at": now_utc(),
    }
    await db.complaints.insert_one(dict(rec))
    return serialize(rec)


@api.get("/complaints/mine")
async def my_complaints(user=Depends(get_current_user)):
    rows = await db.complaints.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return rows


# ---------- Referrals ----------
@api.get("/referrals/mine")
async def my_referrals(user=Depends(require_role("customer"))):
    r = await db.referrals.find_one({"customer_id": user["id"]}, {"_id": 0})
    if not r:
        code = f"SP{user['phone'][-4:]}{random.randint(10, 99)}"
        r = {"id": str(uuid.uuid4()), "customer_id": user["id"], "code": code, "uses": 0, "credit": 0, "created_at": now_utc()}
        await db.referrals.insert_one(dict(r))
    # referred users
    used_by = await db.referral_uses.find({"referrer_code": r["code"]}, {"_id": 0}).to_list(200)
    r["used_by"] = used_by
    return serialize(r)


@api.post("/referrals/redeem")
async def redeem_referral(body: ReferralRedeemReq, user=Depends(require_role("customer"))):
    code = body.code.upper().strip()
    ref = await db.referrals.find_one({"code": code}, {"_id": 0})
    if not ref:
        raise HTTPException(404, "Invalid code")
    if ref["customer_id"] == user["id"]:
        raise HTTPException(400, "Can't redeem your own code")
    existing = await db.referral_uses.find_one({"redeemer_id": user["id"]}, {"_id": 0})
    if existing:
        raise HTTPException(400, "You've already redeemed a code")
    use = {
        "id": str(uuid.uuid4()),
        "referrer_code": code,
        "referrer_id": ref["customer_id"],
        "redeemer_id": user["id"],
        "redeemer_name": user.get("name"),
        "credit_awarded": 100,
        "created_at": now_utc(),
    }
    await db.referral_uses.insert_one(dict(use))
    # Bump both parties
    await db.referrals.update_one({"code": code}, {"$inc": {"uses": 1, "credit": 100}})
    return {"success": True, "credit_awarded": 100}


# ---------- Admin ----------
@api.get("/admin/stats")
async def admin_stats(user=Depends(require_role("admin"))):
    day = today_key()
    total_customers = await db.users.count_documents({"role": "customer"})
    total_workers = await db.users.count_documents({"role": "worker"})
    active_subs = await db.subscriptions.count_documents({"status": "active", "end_date": {"$gt": now_utc()}})
    completed_today = await db.daily_logs.count_documents({"day": day, "status": "completed"})
    todays_slots = await db.slots.count_documents({"date": day, "status": {"$ne": "cancelled"}})
    # revenue = sum amounts
    rev_agg = await db.subscriptions.aggregate([
        {"$match": {"status": "active", "end_date": {"$gt": now_utc()}}},
        {"$group": {"_id": None, "total": {"$sum": "$amount"}}},
    ]).to_list(1)
    revenue = rev_agg[0]["total"] if rev_agg else 0
    disputes = await db.feedback.count_documents({"rating": {"$lte": 2}})
    open_complaints = await db.complaints.count_documents({"status": "open"})
    return {
        "total_customers": total_customers,
        "total_workers": total_workers,
        "active_subs": active_subs,
        "todays_slots": todays_slots,
        "completed_today": completed_today,
        "pending_today": max(todays_slots - completed_today, 0),
        "revenue": revenue,
        "disputes": disputes,
        "open_complaints": open_complaints,
    }


@api.get("/admin/workers")
async def admin_workers(user=Depends(require_role("admin"))):
    workers = await db.users.find({"role": "worker"}, {"_id": 0}).to_list(200)
    day = today_key()
    locations = {l["worker_id"]: l async for l in db.worker_locations.find({}, {"_id": 0})}
    out = []
    for w in workers:
        completed = await db.daily_logs.count_documents({"worker_id": w["id"], "day": day, "status": "completed"})
        assignments = await db.worker_assignments.find({"worker_id": w["id"]}, {"_id": 0, "society": 1}).to_list(20)
        loc = locations.get(w["id"])
        out.append({
            **w,
            "completed_today": completed,
            "societies": [a["society"] for a in assignments],
            "location": {
                "lat": loc["lat"], "lng": loc["lng"], "updated_at": loc["updated_at"]
            } if loc else None,
        })
    return out


@api.post("/admin/workers")
async def admin_create_worker(body: AdminCreateWorkerReq, user=Depends(require_role("admin"))):
    existing = await db.users.find_one({"phone": body.phone}, {"_id": 0})
    if existing:
        raise HTTPException(400, "Phone already registered")
    w = {"id": str(uuid.uuid4()), "phone": body.phone, "name": body.name, "role": "worker", "created_at": now_utc(), "onboarded": True}
    await db.users.insert_one(dict(w))
    return serialize(w)


@api.delete("/admin/workers/{worker_id}")
async def admin_delete_worker(worker_id: str, user=Depends(require_role("admin"))):
    await db.users.delete_one({"id": worker_id, "role": "worker"})
    await db.worker_assignments.delete_many({"worker_id": worker_id})
    return {"success": True}


@api.get("/admin/customers")
async def admin_customers(user=Depends(require_role("admin"))):
    customers = await db.users.find({"role": "customer"}, {"_id": 0}).to_list(500)
    subs = await db.subscriptions.find({}, {"_id": 0}).to_list(500)
    smap = {s["customer_id"]: s for s in subs}
    for c in customers:
        c["subscription"] = smap.get(c["id"])
        c["vehicle_count"] = await db.vehicles.count_documents({"customer_id": c["id"]})
    return customers


@api.delete("/admin/customers/{customer_id}")
async def admin_delete_customer(customer_id: str, user=Depends(require_role("admin"))):
    await db.users.delete_one({"id": customer_id, "role": "customer"})
    await db.vehicles.delete_many({"customer_id": customer_id})
    await db.subscriptions.delete_many({"customer_id": customer_id})
    return {"success": True}


@api.get("/admin/disputes")
async def admin_disputes(user=Depends(require_role("admin"))):
    low = await db.feedback.find({"rating": {"$lte": 3}}, {"_id": 0}).sort("created_at", -1).to_list(100)
    out = []
    for f in low:
        log = await db.daily_logs.find_one({"id": f["log_id"]}, {"_id": 0})
        vehicle = await db.vehicles.find_one({"id": f["vehicle_id"]}, {"_id": 0}) if f.get("vehicle_id") else None
        customer = await db.users.find_one({"id": f["customer_id"]}, {"_id": 0, "name": 1, "phone": 1})
        worker = await db.users.find_one({"id": f["worker_id"]}, {"_id": 0, "name": 1, "phone": 1})
        out.append({"feedback": f, "log": log, "vehicle": vehicle, "customer": customer, "worker": worker})
    return out


@api.get("/admin/complaints")
async def admin_complaints(user=Depends(require_role("admin"))):
    rows = await db.complaints.find({}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return rows


@api.patch("/admin/complaints/{complaint_id}/resolve")
async def admin_resolve_complaint(complaint_id: str, user=Depends(require_role("admin"))):
    await db.complaints.update_one({"id": complaint_id}, {"$set": {"status": "resolved", "resolved_at": now_utc()}})
    return {"success": True}


@api.get("/admin/slots")
async def admin_slots(date: Optional[str] = None, user=Depends(require_role("admin"))):
    q = {"status": {"$ne": "cancelled"}}
    if date:
        q["date"] = date
    else:
        q["date"] = today_key()
    slots = await db.slots.find(q, {"_id": 0}).to_list(500)
    vids = list({s["vehicle_id"] for s in slots})
    cids = list({s["customer_id"] for s in slots})
    wids = list({s["worker_id"] for s in slots if s.get("worker_id")})
    vehicles = await db.vehicles.find({"id": {"$in": vids}}, {"_id": 0}).to_list(500)
    customers = await db.users.find({"id": {"$in": cids}}, {"_id": 0, "id": 1, "name": 1, "phone": 1}).to_list(500)
    workers = await db.users.find({"id": {"$in": wids}}, {"_id": 0, "id": 1, "name": 1, "phone": 1}).to_list(500)
    vmap = {v["id"]: v for v in vehicles}
    cmap = {c["id"]: c for c in customers}
    wmap = {w["id"]: w for w in workers}
    out = []
    for s in slots:
        out.append({
            **s,
            "vehicle": vmap.get(s["vehicle_id"]),
            "customer": cmap.get(s["customer_id"]),
            "worker": wmap.get(s["worker_id"]) if s.get("worker_id") else None,
        })
    out.sort(key=lambda x: (x["date"], x["time_slot"]))
    return out


@api.patch("/admin/slots/allocate")
async def admin_allocate_slot(body: AdminAllocateReq, user=Depends(require_role("admin"))):
    worker = await db.users.find_one({"id": body.worker_id, "role": "worker"}, {"_id": 0})
    if not worker:
        raise HTTPException(404, "Worker not found")
    await db.slots.update_one({"id": body.slot_id}, {"$set": {"worker_id": body.worker_id}})
    return {"success": True}


@api.patch("/admin/pricing")
async def admin_update_pricing(body: AdminPricingReq, user=Depends(require_role("admin"))):
    await db.plan_overrides.update_one(
        {"code": body.plan_code},
        {"$set": {"code": body.plan_code, "price": body.price, "updated_at": now_utc()}},
        upsert=True,
    )
    return {"success": True, "plan_code": body.plan_code, "price": body.price}


@api.get("/admin/subscriptions")
async def admin_subscriptions(user=Depends(require_role("admin"))):
    subs = await db.subscriptions.find({}, {"_id": 0}).to_list(500)
    cust_ids = [s["customer_id"] for s in subs]
    customers = await db.users.find({"id": {"$in": cust_ids}}, {"_id": 0}).to_list(500)
    cmap = {c["id"]: c for c in customers}
    out = []
    for s in subs:
        c = cmap.get(s["customer_id"], {})
        out.append({**s, "customer_name": c.get("name"), "customer_phone": c.get("phone")})
    return out


@api.get("/admin/worker-locations")
async def admin_worker_locations(user=Depends(require_role("admin"))):
    rows = await db.worker_locations.find({}, {"_id": 0}).to_list(200)
    return rows


# ---------- Seed ----------
async def seed():
    if await db.users.count_documents({}) > 0:
        return

    admin_phone = os.environ.get("ADMIN_PHONE", "+919999999999")
    admin = {"id": str(uuid.uuid4()), "phone": admin_phone, "name": "Admin", "role": "admin", "created_at": now_utc(), "onboarded": True}
    await db.users.insert_one(dict(admin))

    worker1 = {"id": str(uuid.uuid4()), "phone": "+919111111111", "name": "Ramesh Kumar", "role": "worker", "created_at": now_utc(), "onboarded": True, "email": "ramesh@sparkle.app", "aadhaar_last4": "1234", "is_active": True}
    worker2 = {"id": str(uuid.uuid4()), "phone": "+919222222222", "name": "Suresh Patel", "role": "worker", "created_at": now_utc(), "onboarded": True, "email": "suresh@sparkle.app", "aadhaar_last4": "5678", "is_active": True}
    await db.users.insert_many([dict(worker1), dict(worker2)])

    customers_data = [
        {"phone": "+919811111111", "name": "Aarav Sharma", "society": "Green Valley Heights", "make": "Honda", "model": "City", "plate": "DL8CAB1234", "spot": "B1-P-101", "color": "White", "age": 3, "building": "Tower A", "house": "301", "lat": 28.4595, "lng": 77.0266},
        {"phone": "+919822222222", "name": "Priya Singh", "society": "Green Valley Heights", "make": "Hyundai", "model": "Creta", "plate": "DL8CAB5678", "spot": "B1-P-102", "color": "Red", "age": 2, "building": "Tower A", "house": "402", "lat": 28.4598, "lng": 77.0270},
        {"phone": "+919833333333", "name": "Rohan Mehta", "society": "Green Valley Heights", "make": "Maruti", "model": "Swift", "plate": "DL8CAB9012", "spot": "B2-P-201", "color": "Blue", "age": 5, "building": "Tower B", "house": "201", "lat": 28.4601, "lng": 77.0275},
        {"phone": "+919844444444", "name": "Sneha Iyer", "society": "Sunrise Towers", "make": "Toyota", "model": "Innova", "plate": "MH12AB3456", "spot": "B1-P-15", "color": "Silver", "age": 4, "building": "Wing 1", "house": "505", "lat": 19.0760, "lng": 72.8777},
        {"phone": "+919855555555", "name": "Vikram Rao", "society": "Sunrise Towers", "make": "Kia", "model": "Seltos", "plate": "MH12AB7890", "spot": "B1-P-22", "color": "Black", "age": 1, "building": "Wing 2", "house": "101", "lat": 19.0770, "lng": 72.8785},
    ]
    for c in customers_data:
        cid = str(uuid.uuid4())
        await db.users.insert_one({
            "id": cid, "phone": c["phone"], "name": c["name"], "role": "customer", "created_at": now_utc(), "onboarded": True,
            "email": f"{c['name'].split()[0].lower()}@mail.com", "house_number": c["house"], "building": c["building"], "society": c["society"],
            "lat": c["lat"], "lng": c["lng"], "full_address": f"{c['house']}, {c['building']}, {c['society']}",
        })
        vid = str(uuid.uuid4())
        await db.vehicles.insert_one({
            "id": vid, "customer_id": cid, "make": c["make"], "model": c["model"],
            "license_plate": c["plate"], "parking_spot": c["spot"], "society": c["society"],
            "color": c["color"], "age_years": c["age"], "initial_photos": [], "declared_damage": [],
            "parking_lat": c["lat"], "parking_lng": c["lng"],
            "created_at": now_utc(),
        })
        await db.subscriptions.insert_one({
            "id": str(uuid.uuid4()), "customer_id": cid, "status": "active",
            "plan_code": "basic", "amount": 700,
            "start_date": now_utc() - timedelta(days=5),
            "end_date": now_utc() + timedelta(days=25),
            "paused": False, "paused_days": 0, "last_paid_at": now_utc() - timedelta(days=5),
        })
        # Seed one slot for today
        worker_id = worker1["id"] if c["society"] == "Green Valley Heights" else worker2["id"]
        await db.slots.insert_one({
            "id": str(uuid.uuid4()),
            "customer_id": cid, "vehicle_id": vid,
            "date": today_key(), "time_slot": "07:00-08:00",
            "worker_id": worker_id, "status": "booked", "created_at": now_utc(),
        })

    await db.worker_assignments.insert_many([
        {"id": str(uuid.uuid4()), "worker_id": worker1["id"], "society": "Green Valley Heights"},
        {"id": str(uuid.uuid4()), "worker_id": worker2["id"], "society": "Sunrise Towers"},
    ])

    logging.info("Seed complete. Demo phones use OTP 0000 to login.")


@app.on_event("startup")
async def startup():
    await db.users.create_index("phone", unique=True)
    await db.vehicles.create_index("customer_id")
    await db.daily_logs.create_index([("vehicle_id", 1), ("day", 1)])
    await db.slots.create_index([("customer_id", 1), ("date", 1)])
    await db.slots.create_index([("worker_id", 1), ("date", 1)])
    await db.subscriptions.create_index("customer_id", unique=True)
    await db.referrals.create_index("code", unique=True)
    await seed()
    # Migration: ensure workers have is_active flag
    await db.users.update_many({"role": "worker", "is_active": {"$exists": False}}, {"$set": {"is_active": True}})
    # Migration: backfill lat/lng on existing seed customers/vehicles if missing
    society_coords = {
        "Green Valley Heights": (28.4595, 77.0266),
        "Sunrise Towers": (19.0760, 72.8777),
    }
    async for c in db.users.find({"role": "customer", "lat": {"$in": [None]}}, {"_id": 0, "id": 1, "society": 1}):
        coords = society_coords.get(c.get("society"), (28.6, 77.2))
        await db.users.update_one({"id": c["id"]}, {"$set": {"lat": coords[0], "lng": coords[1]}})
    async for v in db.vehicles.find({"parking_lat": {"$in": [None]}}, {"_id": 0, "id": 1, "society": 1}):
        coords = society_coords.get(v.get("society"), (28.6, 77.2))
        await db.vehicles.update_one({"id": v["id"]}, {"$set": {"parking_lat": coords[0], "parking_lng": coords[1]}})
    # Migration: upgrade legacy single-time slots ("07:00") → ranges ("07:00-08:00") everywhere
    async for s in db.slots.find({"time_slot": {"$regex": r"^\d{2}:\d{2}$"}}, {"_id": 0, "id": 1, "time_slot": 1}):
        await db.slots.update_one({"id": s["id"]}, {"$set": {"time_slot": normalize_slot(s["time_slot"])}})
    async for t in db.time_slots.find({"time_slot": {"$regex": r"^\d{2}:\d{2}$"}}, {"_id": 0, "id": 1, "time_slot": 1}):
        await db.time_slots.update_one({"id": t["id"]}, {"$set": {"time_slot": normalize_slot(t["time_slot"])}})


@api.get("/")
async def root():
    return {"ok": True, "service": "Sparkle Doorstep Car Wash API"}


# ---------- Worker availability, customer ratings, tips, admin feedback/ratings/time-slots ----------
@api.patch("/worker/availability")
async def set_availability(body: AvailabilityReq, user=Depends(require_role("worker"))):
    await db.users.update_one({"id": user["id"]}, {"$set": {"is_active": body.is_active}})
    return {"success": True, "is_active": body.is_active}


@api.get("/worker/availability")
async def get_availability(user=Depends(require_role("worker"))):
    u = await db.users.find_one({"id": user["id"]}, {"_id": 0})
    return {"is_active": u.get("is_active", True)}


@api.post("/worker/rate-customer")
async def rate_customer(body: RateCustomerReq, user=Depends(require_role("worker"))):
    log = await db.daily_logs.find_one({"id": body.log_id, "worker_id": user["id"]}, {"_id": 0})
    if not log:
        raise HTTPException(404, "Log not found")
    rec = {
        "id": str(uuid.uuid4()),
        "log_id": body.log_id,
        "worker_id": user["id"],
        "customer_id": log["customer_id"],
        "vehicle_id": log["vehicle_id"],
        "rating": body.rating,
        "note": body.note or "",
        "created_at": now_utc(),
    }
    await db.customer_ratings.insert_one(dict(rec))
    return serialize(rec)


@api.get("/worker/customer-ratings")
async def my_customer_ratings(user=Depends(require_role("worker"))):
    rows = await db.customer_ratings.find({"worker_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return rows


# ---------- Tips ----------
@api.post("/tips")
async def create_tip(body: TipCreate, user=Depends(require_role("customer"))):
    log = await db.daily_logs.find_one({"id": body.log_id, "customer_id": user["id"]}, {"_id": 0})
    if not log:
        raise HTTPException(404, "Log not found")
    existing = await db.tips.find_one({"log_id": body.log_id, "customer_id": user["id"]}, {"_id": 0})
    if existing:
        raise HTTPException(400, "Tip already given for this wash")
    tip = {
        "id": str(uuid.uuid4()),
        "log_id": body.log_id,
        "customer_id": user["id"],
        "worker_id": log["worker_id"],
        "amount": body.amount,
        "status": "paid",  # MOCKED
        "created_at": now_utc(),
    }
    await db.tips.insert_one(dict(tip))
    return serialize(tip)


@api.get("/tips/for-log/{log_id}")
async def tip_for_log(log_id: str, user=Depends(get_current_user)):
    t = await db.tips.find_one({"log_id": log_id}, {"_id": 0})
    return t


@api.get("/worker/tips")
async def worker_tips(user=Depends(require_role("worker"))):
    tips = await db.tips.find({"worker_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)
    total = sum(t["amount"] for t in tips)
    # Attach customer name
    cids = list({t["customer_id"] for t in tips})
    customers = await db.users.find({"id": {"$in": cids}}, {"_id": 0, "id": 1, "name": 1}).to_list(500)
    cmap = {c["id"]: c.get("name") for c in customers}
    for t in tips:
        t["customer_name"] = cmap.get(t["customer_id"], "")
    return {"tips": tips, "total": total}


# ---------- Admin: time-slots management ----------
@api.get("/admin/time-slots")
async def admin_list_time_slots(date: Optional[str] = None, user=Depends(require_role("admin"))):
    slots_list = await get_time_slots(date)
    return {"time_slots": slots_list, "default_slots": TIME_SLOTS, "date": date}


@api.post("/admin/time-slots")
async def admin_add_time_slot(body: TimeSlotReq, user=Depends(require_role("admin"))):
    ts = normalize_slot(body.time_slot.strip())
    # Validate "HH:MM-HH:MM"
    import re
    if not re.match(r"^\d{2}:\d{2}-\d{2}:\d{2}$", ts):
        raise HTTPException(400, "Use HH:MM-HH:MM format (e.g., 12:00-13:00)")
    # Seed default slots into DB only when inserting a global slot and collection is empty
    q = {"time_slot": ts, "date": body.date} if body.date else {"time_slot": ts, "$or": [{"date": None}, {"date": {"$exists": False}}]}
    already = await db.time_slots.find_one(q, {"_id": 0})
    if already:
        raise HTTPException(400, "Slot already exists")
    await db.time_slots.insert_one({"id": str(uuid.uuid4()), "time_slot": ts, "date": body.date})
    return {"success": True, "time_slots": await get_time_slots(body.date), "date": body.date}


@api.delete("/admin/time-slots/{time_slot}")
async def admin_delete_time_slot(time_slot: str, date: Optional[str] = None, user=Depends(require_role("admin"))):
    ts = normalize_slot(time_slot)
    # Initialize DB from defaults if not yet customized and no date filter, so delete has something to act on
    existing_count = await db.time_slots.count_documents({})
    if existing_count == 0 and date is None:
        await db.time_slots.insert_many([{"id": str(uuid.uuid4()), "time_slot": t, "date": None} for t in TIME_SLOTS])
    q: dict = {"time_slot": ts}
    if date:
        q["date"] = date
    else:
        q["$or"] = [{"date": None}, {"date": {"$exists": False}}]
    await db.time_slots.delete_many(q)
    return {"success": True, "time_slots": await get_time_slots(date), "date": date}


# ---------- Admin: bookings grouped by society ----------
@api.get("/admin/slots-by-society")
async def admin_slots_by_society(date: Optional[str] = None, user=Depends(require_role("admin"))):
    """Group today's (or given date's) bookings by society with available workers listed."""
    if not date:
        date = today_key()
    slots = await db.slots.find({"date": date, "status": {"$ne": "cancelled"}}, {"_id": 0}).to_list(500)
    vids = list({s["vehicle_id"] for s in slots})
    cids = list({s["customer_id"] for s in slots})
    vehicles = await db.vehicles.find({"id": {"$in": vids}}, {"_id": 0}).to_list(500)
    customers = await db.users.find({"id": {"$in": cids}}, {"_id": 0, "id": 1, "name": 1, "phone": 1}).to_list(500)
    vmap = {v["id"]: v for v in vehicles}
    cmap = {c["id"]: c for c in customers}
    workers = await db.users.find({"role": "worker"}, {"_id": 0, "id": 1, "name": 1, "phone": 1, "is_active": 1}).to_list(200)
    assignments = await db.worker_assignments.find({}, {"_id": 0}).to_list(200)
    worker_socs: dict = {}
    for a in assignments:
        worker_socs.setdefault(a["worker_id"], []).append(a["society"])
    wmap = {w["id"]: w for w in workers}
    grouped: dict = {}
    for s in slots:
        v = vmap.get(s["vehicle_id"], {})
        soc = v.get("society", "Unknown")
        c = cmap.get(s["customer_id"], {})
        g = grouped.setdefault(soc, {"society": soc, "bookings": [], "workers": []})
        assigned_w = wmap.get(s.get("worker_id")) if s.get("worker_id") else None
        g["bookings"].append({
            **s,
            "vehicle": v,
            "customer": c,
            "worker": assigned_w,
        })
    # Attach available workers per society (preferring those assigned to that society)
    for soc, g in grouped.items():
        for w in workers:
            socs = worker_socs.get(w["id"], [])
            g["workers"].append({
                **w,
                "assigned_here": soc in socs,
                "assigned_societies": socs,
                "assigned_count_on_date": sum(1 for s in slots if s.get("worker_id") == w["id"]),
            })
        g["workers"].sort(key=lambda w: (not w["assigned_here"], not w.get("is_active", True)))
    out = sorted(grouped.values(), key=lambda x: x["society"])
    return out


# ---------- Admin: feedback & ratings ----------
@api.get("/admin/feedback")
async def admin_all_feedback(user=Depends(require_role("admin"))):
    rows = await db.feedback.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    cids = list({r["customer_id"] for r in rows})
    wids = list({r["worker_id"] for r in rows})
    customers = await db.users.find({"id": {"$in": cids}}, {"_id": 0, "id": 1, "name": 1, "phone": 1}).to_list(500)
    workers = await db.users.find({"id": {"$in": wids}}, {"_id": 0, "id": 1, "name": 1, "phone": 1}).to_list(500)
    cmap = {c["id"]: c for c in customers}
    wmap = {w["id"]: w for w in workers}
    for r in rows:
        r["customer"] = cmap.get(r["customer_id"])
        r["worker"] = wmap.get(r["worker_id"])
    return rows


@api.patch("/admin/feedback/{feedback_id}/reply")
async def admin_reply_feedback(feedback_id: str, body: FeedbackReplyReq, user=Depends(require_role("admin"))):
    await db.feedback.update_one({"id": feedback_id}, {"$set": {"admin_reply": body.reply, "replied_at": now_utc()}})
    return {"success": True}


@api.get("/admin/worker-ratings")
async def admin_worker_ratings(user=Depends(require_role("admin"))):
    """Ratings customers gave to workers (from feedback). Aggregated per worker."""
    pipeline = [
        {"$match": {"rating": {"$gte": 1}}},
        {"$group": {
            "_id": "$worker_id",
            "avg": {"$avg": "$rating"},
            "count": {"$sum": 1},
            "low_count": {"$sum": {"$cond": [{"$lte": ["$rating", 2]}, 1, 0]}},
        }},
    ]
    agg = await db.feedback.aggregate(pipeline).to_list(200)
    wids = [a["_id"] for a in agg]
    workers = await db.users.find({"id": {"$in": wids}}, {"_id": 0, "id": 1, "name": 1, "phone": 1}).to_list(200)
    wmap = {w["id"]: w for w in workers}
    out = []
    for a in agg:
        w = wmap.get(a["_id"], {})
        out.append({
            "worker_id": a["_id"],
            "worker_name": w.get("name", "Unknown"),
            "worker_phone": w.get("phone", ""),
            "avg_rating": round(a["avg"], 2),
            "rating_count": a["count"],
            "low_ratings": a["low_count"],
        })
    out.sort(key=lambda x: -x["avg_rating"])
    return out


@api.get("/admin/customer-ratings")
async def admin_customer_ratings(user=Depends(require_role("admin"))):
    """Ratings workers gave to customers. Aggregated per customer with recent notes."""
    rows = await db.customer_ratings.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    grouped: dict = {}
    for r in rows:
        cid = r["customer_id"]
        g = grouped.setdefault(cid, {"customer_id": cid, "ratings": [], "notes": []})
        g["ratings"].append(r["rating"])
        if r.get("note"):
            g["notes"].append({"rating": r["rating"], "note": r["note"], "worker_id": r["worker_id"], "created_at": r["created_at"]})
    cids = list(grouped.keys())
    customers = await db.users.find({"id": {"$in": cids}}, {"_id": 0, "id": 1, "name": 1, "phone": 1}).to_list(500)
    cmap = {c["id"]: c for c in customers}
    out = []
    for cid, g in grouped.items():
        c = cmap.get(cid, {})
        ratings = g["ratings"]
        out.append({
            "customer_id": cid,
            "customer_name": c.get("name", "Unknown"),
            "customer_phone": c.get("phone", ""),
            "avg_rating": round(sum(ratings) / len(ratings), 2) if ratings else 0,
            "rating_count": len(ratings),
            "recent_notes": g["notes"][:5],
        })
    out.sort(key=lambda x: -x["avg_rating"])
    return out


@api.get("/admin/tips")
async def admin_all_tips(user=Depends(require_role("admin"))):
    tips = await db.tips.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    cids = list({t["customer_id"] for t in tips})
    wids = list({t["worker_id"] for t in tips})
    customers = await db.users.find({"id": {"$in": cids}}, {"_id": 0, "id": 1, "name": 1}).to_list(500)
    workers = await db.users.find({"id": {"$in": wids}}, {"_id": 0, "id": 1, "name": 1}).to_list(500)
    cmap = {c["id"]: c.get("name", "") for c in customers}
    wmap = {w["id"]: w.get("name", "") for w in workers}
    for t in tips:
        t["customer_name"] = cmap.get(t["customer_id"], "")
        t["worker_name"] = wmap.get(t["worker_id"], "")
    total = sum(t["amount"] for t in tips)
    return {"tips": tips, "total": total}


app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')


@app.on_event("shutdown")
async def shutdown():
    client.close()
