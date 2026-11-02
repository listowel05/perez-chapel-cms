import os
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from database import engine, Base, get_db
import models
import schemas
import smtplib
from email.mime.text import MIMEText
import random
import string
import datetime
import jwt
from pydantic import BaseModel
from dotenv import load_dotenv
import bcrypt
from sqlalchemy import inspect as sa_inspect
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
import ssl
import json

# 1. Force load the secrets from the .env file in the exact same directory
load_dotenv(os.path.join(os.path.dirname(__file__), '.env'))

# Initialize database tables
models.Base.metadata.create_all(bind=engine)


# ==========================================
# --- BCRYPT SECURITY ENGINE ---
# ==========================================

def hash_password(plain_password: str) -> str:
    """Scrambles a plaintext password into a salted Bcrypt hash (always 60 characters)."""
    return bcrypt.hashpw(plain_password.encode("utf-8")[:72], bcrypt.gensalt(rounds=12)).decode("utf-8")

def is_hashed_password(stored_password) -> bool:
    """True when the stored value is already a Bcrypt hash (False means an old plaintext password)."""
    return (
        isinstance(stored_password, str)
        and len(stored_password) == 60
        and stored_password.startswith(("$2a$", "$2b$", "$2y$"))
    )

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Checks a typed password against a stored Bcrypt hash."""
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8")[:72], hashed_password.encode("utf-8"))
    except (ValueError, TypeError):
        return False

def mask_account(account) -> dict:
    """Builds a safe copy of an account for the frontend with the password replaced by 'ENCRYPTED'.
    Works on a plain dict copy, so the real database row is never modified."""
    safe = {attr.key: getattr(account, attr.key) for attr in sa_inspect(account).mapper.column_attrs}
    if safe.get("password"):
        safe["password"] = "ENCRYPTED"
    return safe


# ==========================================
# --- 🛡️ JWT AUTHENTICATION ENGINE ---
# ==========================================

JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "fallback-secret-key-change-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 1440 # 24 Hours

security = HTTPBearer()

def create_access_token(data: dict):
    """Generates a timed cryptographic JSON Web Token"""
    to_encode = data.copy()
    expire = datetime.datetime.utcnow() + datetime.timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, JWT_SECRET_KEY, algorithm=ALGORITHM)

def verify_token(credentials: HTTPAuthorizationCredentials = Depends(security)):
    """Verifies an incoming token (REJECTS any request without a valid JWT)"""
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET_KEY, algorithms=[ALGORITHM])
        # 🛡️ THE FIX: only real login tokens (issued by /auth/login) carry "sub" and "role".
        # Public magic-link tokens are signed with the same secret, so without this check
        # any member's profile link could be used as an admin token on every locked route.
        if not payload.get("sub") or not payload.get("role"):
            raise HTTPException(status_code=401, detail="Invalid Security Token.")
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Security Token has expired. Please log in again.")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid Security Token.")


# Initialize the FastAPI application
app = FastAPI(
    title="Kingdom Hill Temple API",
    description="Backend engine for the PCI KHT Management System",
    version="1.0.0"
)

@app.on_event("startup")
def create_master_account():
    # Safer database connection for startup events
    db = next(get_db())
    try:
        master_phone = os.getenv("MASTER_ADMIN_PHONE")
        
        print("\n--- SYSTEM BOOT ---")
        if not master_phone:
            print("❌ ERROR: .env file not found or MASTER_ADMIN_PHONE is missing!")
            print("System will boot, but Master Account cannot be verified.")
            return
            
        master = db.query(models.SystemAccount).filter(models.SystemAccount.phone == master_phone).first()
        if not master:
            print(f"⚙️ Master Account {master_phone} not found. Injecting into database...")
            new_master = models.SystemAccount(
                name="Listowel Owusu",
                phone=master_phone,
                email=os.getenv("MASTER_ADMIN_EMAIL"),
                role="Super Admin (IT)",
                password=hash_password(os.getenv("MASTER_ADMIN_PASSWORD")) if os.getenv("MASTER_ADMIN_PASSWORD") else None,
                status="Active",
                tenant_id=1
            )
            db.add(new_master)
            db.commit()
            print("✅ Master Account Successfully Created!")
        else:
            print(f"✅ Master Account {master_phone} Verified.")
        print("-------------------\n")
    finally:
        db.close()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def root_health_check():
    return {
        "status": "online",
        "message": "Welcome to the Kingdom Hill Temple API. The serverless engine is running perfectly."
    }


# ==========================================
# --- PUBLIC MAGIC LINK PROFILE ROUTES ---
# ==========================================

import jwt
import re

# 🔓 UNLOCKED: Public Verification Drop-Box
@app.get("/api/v1/public/verify-phone/{phone}")
def verify_phone_public(phone: str, db: Session = Depends(get_db)):
    """Safely checks if a phone number belongs to an Eagle or Member for public check-ins & requests"""
    clean_search = re.sub(r'\D', '', phone)
    if len(clean_search) < 5:
        raise HTTPException(status_code=400, detail="Invalid phone number format.")
    
    # 1. Search Eagles First
    eagles = db.query(models.Eagle).all()
    for e in eagles:
        db_phone = re.sub(r'\D', '', str(e.phone or ''))
        db_wa = re.sub(r'\D', '', str(e.whatsapp or ''))
        if (clean_search in db_phone and len(db_phone)>4) or (clean_search in db_wa and len(db_wa)>4):
            return {
                "found": True,
                "type": "Online Member",
                "displayId": f"EA-{str(e.id)[:4]}",
                "firstName": e.first_name,
                "lastName": e.last_name
            }
            
    # 2. Search Physical Members
    members = db.query(models.Member).all()
    for m in members:
        db_phone = re.sub(r'\D', '', str(m.phone or ''))
        db_wa = re.sub(r'\D', '', str(m.whatsapp or ''))
        if (clean_search in db_phone and len(db_phone)>4) or (clean_search in db_wa and len(db_wa)>4):
            return {
                "found": True,
                "type": "Physical Member",
                "displayId": f"KHT-{str(m.id)[:4]}",
                "firstName": m.first_name,
                "lastName": m.last_name
            }
            
    return {"found": False}

# Helper to generate unguessable secure tokens for members, eagles, and souls
def generate_magic_token(entity_type: str, entity_id: int):
    return jwt.encode({"type": entity_type, "id": entity_id}, JWT_SECRET_KEY, algorithm="HS256")

def decode_magic_token(token: str):
    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=["HS256"])
        return payload.get("type"), payload.get("id")
    except Exception:
        return None, None

@app.get("/api/v1/public/profile/{token}")
def get_public_profile(token: str, db: Session = Depends(get_db)):
    """Fetch profile data securely via unguessable cryptographic magic token"""
    entity_type, entity_id = decode_magic_token(token)
    if not entity_type or not entity_id:
        raise HTTPException(status_code=404, detail="Invalid or expired magic link.")
    
    if entity_type == "soul":
        soul = db.query(models.Soul).filter(models.Soul.id == entity_id).first()
        if soul:
            return {
                "id": soul.id,
                "type": "soul",
                "avatar": soul.avatar,
                "title": soul.title,
                "first_name": soul.first_name,
                "last_name": soul.last_name,
                "gender": soul.gender,
                "phone": soul.phone,
                "whatsapp": soul.whatsapp,
                "email": soul.email,
                "employment_status": soul.employment_status,
                "work_school_location": soul.work_school_location,
                "location": soul.location,
                "status": soul.status
            }
    elif entity_type == "eagle":
        eagle = db.query(models.Eagle).filter(models.Eagle.id == entity_id).first()
        if eagle:
            return {
                "id": eagle.id,
                "type": "eagle",
                "avatar": eagle.avatar,
                "title": eagle.title,
                "first_name": eagle.first_name,
                "last_name": eagle.last_name,
                "gender": eagle.gender,
                "phone": eagle.phone,
                "whatsapp": eagle.whatsapp,
                "email": eagle.email,
                "employment_status": eagle.employment_status,
                "work_school_location": eagle.work_school_location,
                "location": eagle.location,
                "timezone": eagle.timezone,
                "role": eagle.role,
                "cohort": eagle.cohort,
                "status": getattr(eagle, "status", "Active")
            }
    elif entity_type == "member":
        member = db.query(models.Member).filter(models.Member.id == entity_id).first()
        if member:
            return {
                "id": member.id,
                "type": "member",
                "avatar": member.avatar,
                "title": member.title,
                "first_name": member.first_name,
                "last_name": member.last_name,
                "gender": member.gender,
                "phone": member.phone,
                "whatsapp": member.whatsapp,
                "email": member.email,
                "employment_status": member.employment_status,
                "work_school_location": member.work_school_location,
                "location": member.location,
                "departments": member.departments,
                "role": member.role,
                "cohort": member.cohort,
                "status": getattr(member, "status", "Active")
            }
            
    raise HTTPException(status_code=404, detail="Profile not found.")

# 🛡️ Only these fields can be changed through a public magic link (exactly what the public profile form shows).
# Everything else (role, cohort, tenant_id, join_date, departments, ...) can only be changed by an admin.
PUBLIC_EDITABLE_FIELDS = ("avatar", "title", "first_name", "last_name", "gender", "phone", "whatsapp", "email", "location")
PUBLIC_REQUIRED_FIELDS = ("first_name", "last_name", "gender", "phone")

def apply_public_profile_update(record, update_data: dict):
    """Copies ONLY the whitelisted fields onto the record, then sends it back to 'Pending' for admin approval."""
    for key in PUBLIC_EDITABLE_FIELDS:
        if key not in update_data:
            continue
        val = update_data[key]
        if val is not None and not isinstance(val, str):
            continue  # ignore anything that isn't plain text
        if key in PUBLIC_REQUIRED_FIELDS and not (val or "").strip():
            continue  # required fields can never be blanked out
        setattr(record, key, val)
    if hasattr(record, "status"):
        record.status = "Pending"

@app.put("/api/v1/public/profile/{token}")
def update_public_profile(token: str, update_data: dict, db: Session = Depends(get_db)):
    """Public profile edit that verifies magic token and forces status to 'Pending'"""
    entity_type, entity_id = decode_magic_token(token)
    if not entity_type or not entity_id:
        raise HTTPException(status_code=404, detail="Invalid or expired magic link.")
    
    if entity_type == "soul":
        soul = db.query(models.Soul).filter(models.Soul.id == entity_id).first()
        if soul:
            apply_public_profile_update(soul, update_data)
            db.commit()
            return {"status": "success", "message": "Changes submitted for admin approval."}
    elif entity_type == "eagle":
        eagle = db.query(models.Eagle).filter(models.Eagle.id == entity_id).first()
        if eagle:
            apply_public_profile_update(eagle, update_data)
            db.commit()
            return {"status": "success", "message": "Changes submitted for admin approval."}
    elif entity_type == "member":
        member = db.query(models.Member).filter(models.Member.id == entity_id).first()
        if member:
            apply_public_profile_update(member, update_data)
            db.commit()
            return {"status": "success", "message": "Changes submitted for admin approval."}
            
    raise HTTPException(status_code=404, detail="Profile update failed.")

# ==========================================
# --- MEMBER DIRECTORY API ROUTES ---
# ==========================================

# 🔓 UNLOCKED: Create Member (Public Registrations & Admins)
@app.post("/api/v1/members", response_model=schemas.MemberResponse)
def create_member(member: schemas.MemberCreate, db: Session = Depends(get_db)):
    db_member = db.query(models.Member).filter(models.Member.phone == member.phone).first()
    if db_member:
        raise HTTPException(status_code=400, detail="Phone number already registered in the system.")
    
    member_data = member.model_dump()
    if "tenant_id" not in member_data or not member_data["tenant_id"]:
        member_data["tenant_id"] = 1
        
    new_member = models.Member(**member_data)
    db.add(new_member)
    db.commit()
    db.refresh(new_member)

    # 🤖 BI-DIRECTIONAL SYNC
    if new_member.cohort == "Both (Dual Member)":
        existing_eagle = db.query(models.Eagle).filter(models.Eagle.phone == new_member.phone).first()
        if not existing_eagle:
            new_eagle = models.Eagle(
                tenant_id=new_member.tenant_id,
                avatar=new_member.avatar, 
                title=new_member.title,
                first_name=new_member.first_name,
                last_name=new_member.last_name,
                gender=new_member.gender,
                phone=new_member.phone,
                whatsapp=new_member.whatsapp,
                email=new_member.email,
                employment_status=new_member.employment_status,
                work_school_location=new_member.work_school_location,
                departments=new_member.departments,
                location="Physical Branch (Synced)" if not new_member.location else new_member.location,
                timezone="GMT",
                role="Online Member", # Protected Role
                cohort="Both (Dual Member)",
                join_date="System Sync",
                status="Active"
            )
            db.add(new_eagle)
            db.commit()
    return new_member

# 🛡️ LOCKED: View Members
@app.get("/api/v1/members", response_model=list[schemas.MemberResponse])
def get_all_members(db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    return db.query(models.Member).filter(models.Member.tenant_id == 1).order_by(models.Member.id.desc()).all()

# 🛡️ LOCKED: Update Member
@app.put("/api/v1/members/{member_id}", response_model=schemas.MemberResponse)
def update_member(member_id: int, member_update: schemas.MemberCreate, db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    db_member = db.query(models.Member).filter(models.Member.id == member_id).first()
    if not db_member:
        raise HTTPException(status_code=404, detail="Member not found")
    
    duplicate = db.query(models.Member).filter(models.Member.phone == member_update.phone, models.Member.id != member_id).first()
    if duplicate:
        raise HTTPException(status_code=400, detail="Phone number is used by another member.")
    
    update_data = member_update.model_dump()
    for key, value in update_data.items():
        setattr(db_member, key, value)
    
    db.commit()
    db.refresh(db_member)

    # 🤖 BI-DIRECTIONAL SYNC & MIGRATION ENGINE
    if db_member.cohort == "Both (Dual Member)" or db_member.cohort == "Eagle's Arena":
        eagle_clone = db.query(models.Eagle).filter(models.Eagle.phone == db_member.phone).first()
        
        if eagle_clone:
            for key, value in update_data.items():
                if key in ('id', 'join_date', 'role', 'timezone'):
                    continue
                if key == 'location' and not value:
                    continue 

                if hasattr(eagle_clone, key):
                    setattr(eagle_clone, key, value)
            eagle_clone.cohort = db_member.cohort
        else:
            new_eagle = models.Eagle(
                tenant_id=db_member.tenant_id,
                avatar=db_member.avatar, 
                title=db_member.title,
                first_name=db_member.first_name,
                last_name=db_member.last_name,
                gender=db_member.gender,
                phone=db_member.phone,
                whatsapp=db_member.whatsapp,
                email=db_member.email,
                employment_status=db_member.employment_status,
                work_school_location=db_member.work_school_location,
                departments=db_member.departments,
                location="Physical Branch (Synced)" if not db_member.location else db_member.location,
                timezone="GMT",
                role="Online Member", # Protected
                cohort=db_member.cohort,
                join_date="System Sync",
                status="Active"
            )
            db.add(new_eagle)
            
        db.commit()
        
        if db_member.cohort == "Eagle's Arena":
            db.delete(db_member)
            db.commit()

    return db_member

# 🛡️ LOCKED: Delete Member
@app.delete("/api/v1/members/{member_id}")
def delete_member(member_id: int, db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    db_member = db.query(models.Member).filter(models.Member.id == member_id).first()
    if not db_member:
        raise HTTPException(status_code=404, detail="Member not found")
    db.delete(db_member)
    db.commit()
    return {"status": "success", "message": "Member deleted from Neon SQL."}


# ==========================================
# --- EAGLE'S ARENA API ROUTES ---
# ==========================================

# 🔓 UNLOCKED: Public Drop-box for new registrations via QR Link
@app.post("/api/v1/eagles", response_model=schemas.EagleResponse)
def create_eagle(eagle: schemas.EagleCreate, db: Session = Depends(get_db)):
    db_eagle = db.query(models.Eagle).filter(models.Eagle.phone == eagle.phone).first()
    if db_eagle:
        raise HTTPException(status_code=400, detail="Eagle already registered.")
    
    eagle_data = eagle.model_dump()
    if "tenant_id" not in eagle_data or not eagle_data["tenant_id"]:
        eagle_data["tenant_id"] = 1
        
    new_eagle = models.Eagle(**eagle_data)
    db.add(new_eagle)
    db.commit()
    db.refresh(new_eagle)

    # 🤖 BI-DIRECTIONAL SYNC
    if new_eagle.cohort == "Both (Dual Member)":
        existing_member = db.query(models.Member).filter(models.Member.phone == new_eagle.phone).first()
        if not existing_member:
            new_member = models.Member(
                tenant_id=new_eagle.tenant_id,
                avatar=new_eagle.avatar,  
                title=new_eagle.title,
                first_name=new_eagle.first_name,
                last_name=new_eagle.last_name,
                gender=new_eagle.gender,
                phone=new_eagle.phone,
                whatsapp=new_eagle.whatsapp,
                email=new_eagle.email,
                employment_status=new_eagle.employment_status,
                work_school_location=new_eagle.work_school_location,
                departments=new_eagle.departments,
                location=new_eagle.location,
                role="Member", # Protected Role
                cohort="Both (Dual Member)",
                status="Active"
            )
            db.add(new_member)
            db.commit()
    return new_eagle

# 🛡️ LOCKED: View Eagles
@app.get("/api/v1/eagles", response_model=list[schemas.EagleResponse])
def get_all_eagles(db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    return db.query(models.Eagle).filter(models.Eagle.tenant_id == 1).order_by(models.Eagle.id.desc()).all()

# 🔓 UNLOCKED: Public Check-In Drop-box
@app.post("/api/v1/eagles/attendance", response_model=schemas.EagleLogResponse)
def log_eagle_attendance(log: schemas.EagleLogCreate, db: Session = Depends(get_db)):
    existing = db.query(models.EagleAttendance).filter(
        models.EagleAttendance.member_id == log.member_id,
        models.EagleAttendance.event == log.event,
        models.EagleAttendance.date == log.date
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Check-In already exists.")

    log_data = log.model_dump()
    if "tenant_id" not in log_data or not log_data["tenant_id"]:
        log_data["tenant_id"] = 1

    new_log = models.EagleAttendance(**log_data)
    db.add(new_log)
    db.commit()
    db.refresh(new_log)
    return new_log

# 🛡️ LOCKED: View Eagle Attendance
@app.get("/api/v1/eagles/attendance", response_model=list[schemas.EagleLogResponse])
def get_all_eagle_logs(db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    return db.query(models.EagleAttendance).filter(models.EagleAttendance.tenant_id == 1).order_by(models.EagleAttendance.raw_time.desc()).all()

# 🛡️ LOCKED: Delete Eagle Attendance
@app.delete("/api/v1/eagles/attendance/{log_id}")
def delete_eagle_log(log_id: int, db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    db_log = db.query(models.EagleAttendance).filter(models.EagleAttendance.id == log_id).first()
    if not db_log:
        raise HTTPException(status_code=404, detail="Log not found")
    db.delete(db_log)
    db.commit()
    return {"status": "success", "message": "Log deleted from Neon SQL."}

# 🛡️ LOCKED: Update Eagle
@app.put("/api/v1/eagles/{eagle_id}", response_model=schemas.EagleResponse)
def update_eagle(eagle_id: int, eagle_update: schemas.EagleCreate, db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    db_eagle = db.query(models.Eagle).filter(models.Eagle.id == eagle_id).first()
    if not db_eagle:
        raise HTTPException(status_code=404, detail="Eagle profile not found")
    
    duplicate = db.query(models.Eagle).filter(models.Eagle.phone == eagle_update.phone, models.Eagle.id != eagle_id).first()
    if duplicate:
        raise HTTPException(status_code=400, detail="Phone number is already registered to another Eagle.")
    
    update_data = eagle_update.model_dump()
    for key, value in update_data.items():
        setattr(db_eagle, key, value)
    
    db.commit()
    db.refresh(db_eagle)

    # 🤖 BI-DIRECTIONAL SYNC & MIGRATION ENGINE
    if db_eagle.cohort == "Both (Dual Member)" or db_eagle.cohort == "PCI-KHT Obuasi":
        member_clone = db.query(models.Member).filter(models.Member.phone == db_eagle.phone).first()
        
        if member_clone:
            for key, value in update_data.items():
                if key in ('id', 'join_date', 'role'):
                    continue
                if hasattr(member_clone, key) and value is not None:
                    setattr(member_clone, key, value)
            member_clone.cohort = db_eagle.cohort
        else:
            new_member = models.Member(
                tenant_id=db_eagle.tenant_id,
                avatar=db_eagle.avatar, 
                title=db_eagle.title,
                first_name=db_eagle.first_name,
                last_name=db_eagle.last_name,
                gender=db_eagle.gender,
                phone=db_eagle.phone,
                whatsapp=db_eagle.whatsapp,
                email=db_eagle.email,
                employment_status=db_eagle.employment_status,
                work_school_location=db_eagle.work_school_location,
                departments=db_eagle.departments,
                location=db_eagle.location,
                role="Member", # Protected
                cohort=db_eagle.cohort,
                status="Active"
            )
            db.add(new_member)
            
        db.commit()
        
        if db_eagle.cohort == "PCI-KHT Obuasi":
            db.delete(db_eagle)
            db.commit()

    return db_eagle

# 🛡️ LOCKED: Delete Eagle
@app.delete("/api/v1/eagles/{eagle_id}")
def delete_eagle(eagle_id: int, db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    db_eagle = db.query(models.Eagle).filter(models.Eagle.id == eagle_id).first()
    if not db_eagle:
        raise HTTPException(status_code=404, detail="Eagle not found")
    db.delete(db_eagle)
    db.commit()
    return {"status": "success", "message": "Eagle deleted from Neon SQL."}


# ==========================================
# --- EVANGELISM PIPELINE API ROUTES ---
# ==========================================

# 🔓 UNLOCKED: Public Drop-box for new souls via WhatsApp Link
@app.post("/api/v1/souls", response_model=schemas.SoulResponse)
def create_soul(soul: schemas.SoulCreate, db: Session = Depends(get_db)):
    db_soul = db.query(models.Soul).filter(models.Soul.phone == soul.phone).first()
    if db_soul:
        raise HTTPException(status_code=400, detail="Person is already in the pipeline.")
    
    soul_data = soul.model_dump()
    if "tenant_id" not in soul_data or not soul_data["tenant_id"]:
        soul_data["tenant_id"] = 1
        
    new_soul = models.Soul(**soul_data)
    db.add(new_soul)
    db.commit()
    db.refresh(new_soul)
    return new_soul

# 🛡️ LOCKED: View Souls
@app.get("/api/v1/souls", response_model=list[schemas.SoulResponse])
def get_all_souls(db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    return db.query(models.Soul).filter(models.Soul.tenant_id == 1).order_by(models.Soul.id.desc()).all()

# 🛡️ LOCKED: Update Soul
@app.put("/api/v1/souls/{soul_id}", response_model=schemas.SoulResponse)
def update_soul(soul_id: int, soul_update: schemas.SoulCreate, db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    db_soul = db.query(models.Soul).filter(models.Soul.id == soul_id).first()
    if not db_soul:
        raise HTTPException(status_code=404, detail="Record not found")
    
    duplicate = db.query(models.Soul).filter(models.Soul.phone == soul_update.phone, models.Soul.id != soul_id).first()
    if duplicate:
        raise HTTPException(status_code=400, detail="Phone number is already used by another record in the pipeline.")
    
    update_data = soul_update.model_dump()
    for key, value in update_data.items():
        setattr(db_soul, key, value)
    
    db.commit()
    db.refresh(db_soul)
    return db_soul

# 🛡️ LOCKED: Delete Soul
@app.delete("/api/v1/souls/{soul_id}")
def delete_soul(soul_id: int, db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    db_soul = db.query(models.Soul).filter(models.Soul.id == soul_id).first()
    if not db_soul:
        raise HTTPException(status_code=404, detail="Soul not found")
    db.delete(db_soul)
    db.commit()
    return {"status": "success", "message": "Soul deleted from Neon SQL."}


# ==========================================
# --- PHYSICAL ATTENDANCE & GUEST API ROUTES ---
# ==========================================

# 🔓 UNLOCKED: Log Single Attendance (Public Kiosk Drop-box)
@app.post("/api/v1/attendance", response_model=schemas.AttendanceResponse)
def log_attendance(log: schemas.AttendanceCreate, db: Session = Depends(get_db)):
    log_data = log.model_dump()
    if "tenant_id" not in log_data or not log_data["tenant_id"]:
        log_data["tenant_id"] = 1
        
    new_log = models.AttendanceLog(**log_data)
    db.add(new_log)
    db.commit()
    db.refresh(new_log)
    return new_log

# 🛡️ LOCKED: View Attendance
@app.get("/api/v1/attendance", response_model=list[schemas.AttendanceResponse])
def get_attendance(db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    return db.query(models.AttendanceLog).filter(models.AttendanceLog.tenant_id == 1).order_by(models.AttendanceLog.id.desc()).all()

# 🛡️ LOCKED: Delete Attendance
@app.delete("/api/v1/attendance/{log_id}")
def delete_attendance(log_id: int, db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    db_log = db.query(models.AttendanceLog).filter(models.AttendanceLog.id == log_id).first()
    if not db_log:
        raise HTTPException(status_code=404, detail="Log not found")
    db.delete(db_log)
    db.commit()
    return {"status": "success", "message": "Log deleted from Neon SQL."}

# 🛡️ LOCKED: Batch Log Attendance (Auto-Absence Runner)
@app.post("/api/v1/attendance/batch")
def log_attendance_batch(logs: list[schemas.AttendanceCreate], db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    new_logs = []
    for log in logs:
        log_data = log.model_dump()
        if "tenant_id" not in log_data or not log_data["tenant_id"]:
            log_data["tenant_id"] = 1
        new_logs.append(models.AttendanceLog(**log_data))
        
    db.add_all(new_logs)
    db.commit()
    return {"status": "success", "count": len(new_logs)}

# 🛡️ LOCKED: Log Guest (Admins Only)
@app.post("/api/v1/guests", response_model=schemas.GuestResponse)
def log_guest(guest: schemas.GuestCreate, db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    guest_data = guest.model_dump()
    if "tenant_id" not in guest_data or not guest_data["tenant_id"]:
        guest_data["tenant_id"] = 1
        
    new_guest = models.GuestLog(**guest_data)
    db.add(new_guest)
    db.commit()
    db.refresh(new_guest)
    return new_guest

# 🛡️ LOCKED: View Guests
@app.get("/api/v1/guests", response_model=list[schemas.GuestResponse])
def get_guests(db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    return db.query(models.GuestLog).filter(models.GuestLog.tenant_id == 1).order_by(models.GuestLog.id.desc()).all()

# 🛡️ LOCKED: Delete Guest
@app.delete("/api/v1/guests/{guest_id}")
def delete_guest(guest_id: int, db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    db_guest = db.query(models.GuestLog).filter(models.GuestLog.id == guest_id).first()
    if not db_guest:
        raise HTTPException(status_code=404, detail="Guest log not found")
    db.delete(db_guest)
    db.commit()
    return {"status": "success", "message": "Guest log deleted from Neon SQL."}

# 🛡️ LOCKED: Close Session
@app.post("/api/v1/sessions/closed", response_model=schemas.SessionResponse)
def close_session(session: schemas.SessionCreate, db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    existing = db.query(models.ClosedSession).filter(models.ClosedSession.session_key == session.session_key).first()
    if existing:
        return existing
        
    session_data = session.model_dump()
    if "tenant_id" not in session_data or not session_data["tenant_id"]:
        session_data["tenant_id"] = 1
        
    new_session = models.ClosedSession(**session_data)
    db.add(new_session)
    db.commit()
    db.refresh(new_session)
    return new_session

# 🛡️ LOCKED: View Closed Sessions
@app.get("/api/v1/sessions/closed", response_model=list[schemas.SessionResponse])
def get_closed_sessions(db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    return db.query(models.ClosedSession).filter(models.ClosedSession.tenant_id == 1).all()


# ==========================================
# --- FINANCIAL LEDGER API ROUTES ---
# ==========================================

# 🔓 UNLOCKED: Log Transaction (Public Kiosk Drop-box for Giving)
@app.post("/api/v1/finances", response_model=schemas.TransactionResponse)
def log_transaction(txn: schemas.TransactionCreate, db: Session = Depends(get_db)):
    existing = db.query(models.Transaction).filter(models.Transaction.id == txn.id).first()
    if existing:
        raise HTTPException(status_code=400, detail="Transaction ID already exists.")
        
    txn_data = txn.model_dump()
    if "tenant_id" not in txn_data or not txn_data["tenant_id"]:
        txn_data["tenant_id"] = 1
        
    new_txn = models.Transaction(**txn_data)
    db.add(new_txn)
    db.commit()
    db.refresh(new_txn)
    return new_txn

# 🛡️ LOCKED: View Finances
@app.get("/api/v1/finances", response_model=list[schemas.TransactionResponse])
def get_all_transactions(db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    return db.query(models.Transaction).filter(models.Transaction.tenant_id == 1).order_by(models.Transaction.date.desc()).all()

# 🛡️ LOCKED: Verify Transaction
@app.put("/api/v1/finances/{txn_id}/verify", response_model=schemas.TransactionResponse)
def verify_transaction(txn_id: str, db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    txn = db.query(models.Transaction).filter(models.Transaction.id == txn_id).first()
    if not txn:
        raise HTTPException(status_code=404, detail="Transaction not found.")
    
    txn.status = "Verified"
    db.commit()
    db.refresh(txn)
    return txn

# 🛡️ LOCKED: Delete Transaction
@app.delete("/api/v1/finances/{txn_id}")
def delete_transaction(txn_id: str, db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    db_txn = db.query(models.Transaction).filter(models.Transaction.id == txn_id).first()
    if not db_txn:
        raise HTTPException(status_code=404, detail="Transaction not found")
    db.delete(db_txn)
    db.commit()
    return {"status": "success", "message": "Transaction deleted from Neon SQL."}


# ==========================================
# --- EXPENDITURE (MONEY OUT) API ROUTES ---
# ==========================================

# 🛡️ Server-side permission check for money-out routes.
# The Super Admin (IT) role is always allowed. Every other role is read from the saved Roles & Settings
# permissions (SystemPermission.permissions_json, keyed by role name, same shape the frontend uses).
# Fallback chain (mirrors FinancialLedger.jsx): canViewExpenses -> canManageExpenses -> canDelete.
# If the permissions can't be read or understood, the check FAILS CLOSED (access denied).
EXPENSE_PERMISSION_FALLBACKS = {
    "canViewExpenses": ("canViewExpenses", "canManageExpenses", "canDelete"),
    "canManageExpenses": ("canManageExpenses", "canDelete"),
}

def role_has_expense_permission(db: Session, role: str, perm_key: str) -> bool:
    if role == "Super Admin (IT)":
        return True
    try:
        row = db.query(models.SystemPermission).filter(models.SystemPermission.tenant_id == 1).first()
        raw = row.permissions_json if row else None
        all_perms = json.loads(raw) if isinstance(raw, str) else (raw or {})
        role_perms = all_perms.get(role) or {}
        for key in EXPENSE_PERMISSION_FALLBACKS.get(perm_key, (perm_key,)):
            if key in role_perms:
                return bool(role_perms[key])
        return False
    except Exception:
        return False

def generate_expense_id(db: Session) -> str:
    for _ in range(25):
        candidate = f"EXP-{random.randint(10000, 99999)}"
        if not db.query(models.Expense).filter(models.Expense.id == candidate).first():
            return candidate
    return f"EXP-{int(datetime.datetime.utcnow().timestamp())}"

# 🛡️ LOCKED: Log Expense (money leaving the church accounts)
@app.post("/api/v1/expenses", response_model=schemas.ExpenseResponse)
def log_expense(expense: schemas.ExpenseCreate, db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    if not role_has_expense_permission(db, token.get("role"), "canManageExpenses"):
        raise HTTPException(status_code=403, detail="Access Denied: your role cannot record expenditure.")

    data = expense.model_dump()

    # Required text fields must not be blank
    for field in ("date", "category", "purpose", "paid_to", "authorized_by", "description"):
        value = str(data.get(field) or "").strip()
        if not value:
            raise HTTPException(status_code=400, detail=f"'{field}' is required.")
        data[field] = value

    # Amount must be a real positive number
    try:
        amount = round(float(data.get("amount")), 2)
    except (TypeError, ValueError):
        raise HTTPException(status_code=400, detail="Amount must be a number.")
    if amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be greater than zero.")
    data["amount"] = amount

    # Itemised purchases (optional) must be a sensible JSON list
    items_json = data.get("items_json")
    if items_json:
        try:
            parsed_items = json.loads(items_json)
            if not isinstance(parsed_items, list) or len(parsed_items) > 100:
                raise ValueError("bad items")
        except ValueError:
            raise HTTPException(status_code=400, detail="Itemised list is not valid.")
    else:
        data["items_json"] = None

    # Tidy optional text fields
    for field in ("requested_by", "receipt_ref"):
        data[field] = (data.get(field) or "").strip() or None
    data["payment_method"] = (data.get("payment_method") or "Cash on Hand").strip()

    # Server decides the ID, the logger, the status and the tenant (never trust the browser for these)
    data["id"] = generate_expense_id(db)
    data["tenant_id"] = 1
    data["logged_by"] = token.get("role") or data.get("logged_by")
    data["status"] = "Approved"

    new_expense = models.Expense(**data)
    db.add(new_expense)
    db.commit()
    db.refresh(new_expense)
    return new_expense

# 🛡️ LOCKED: View Expenses
@app.get("/api/v1/expenses", response_model=list[schemas.ExpenseResponse])
def get_all_expenses(db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    if not role_has_expense_permission(db, token.get("role"), "canViewExpenses"):
        raise HTTPException(status_code=403, detail="Access Denied: your role cannot view expenditure.")
    return db.query(models.Expense).filter(models.Expense.tenant_id == 1).order_by(models.Expense.date.desc(), models.Expense.id.desc()).all()

# 🛡️ LOCKED: Delete Expense
@app.delete("/api/v1/expenses/{expense_id}")
def delete_expense(expense_id: str, db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    # Deleting stays under the standalone Delete right (canDelete), never under Log Expenses
    if not role_has_expense_permission(db, token.get("role"), "canDelete"):
        raise HTTPException(status_code=403, detail="Access Denied: your role cannot delete expenditure.")
    db_expense = db.query(models.Expense).filter(models.Expense.id == expense_id).first()
    if not db_expense:
        raise HTTPException(status_code=404, detail="Expense not found")
    db.delete(db_expense)
    db.commit()
    return {"status": "success", "message": "Expense deleted from Neon SQL."}


# ==========================================
# --- PRAYER FURNACE API ROUTES ---
# ==========================================

# 🔓 UNLOCKED: Secure Public Leaderboard (Top 10)
@app.get("/api/v1/prayer/leaderboard")
def get_prayer_leaderboard(db: Session = Depends(get_db)):
    """Calculates the Top 10 prayer warriors securely on the server to prevent leaking sensitive prayer requests."""
    def parse_duration_to_seconds(dur_str):
        if not dur_str: return 0
        total_secs = 0
        h_match = re.search(r'(\d+)h', dur_str)
        m_match = re.search(r'(\d+)m', dur_str)
        s_match = re.search(r'(\d+)s', dur_str)
        if h_match: total_secs += int(h_match.group(1)) * 3600
        if m_match: total_secs += int(m_match.group(1)) * 60
        if s_match: total_secs += int(s_match.group(1))
        return total_secs
        
    logs = db.query(models.PrayerLog).filter(
        models.PrayerLog.tenant_id == 1,
        models.PrayerLog.intensity != "Eagle Request"  # Exclude private requests
    ).all()
    
    warrior_stats = {}
    for log in logs:
        if log.staff not in warrior_stats:
            warrior_stats[log.staff] = {"name": log.staff, "totalSeconds": 0}
        warrior_stats[log.staff]["totalSeconds"] += parse_duration_to_seconds(log.duration)
        
    leaderboard = sorted(warrior_stats.values(), key=lambda x: x["totalSeconds"], reverse=True)[:10]
    return leaderboard

# 🔓 UNLOCKED: Public Drop-box for prayer submissions via QR Link
@app.post("/api/v1/prayer", response_model=schemas.PrayerResponse)
def log_prayer(prayer: schemas.PrayerCreate, db: Session = Depends(get_db)):
    prayer_data = prayer.model_dump()
    if "tenant_id" not in prayer_data or not prayer_data["tenant_id"]:
        prayer_data["tenant_id"] = 1
        
    new_prayer = models.PrayerLog(**prayer_data)
    db.add(new_prayer)
    db.commit()
    db.refresh(new_prayer)
    return new_prayer

# 🛡️ LOCKED: View Prayer Logs
@app.get("/api/v1/prayer", response_model=list[schemas.PrayerResponse])
def get_all_prayer_logs(db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    return db.query(models.PrayerLog).filter(models.PrayerLog.tenant_id == 1).order_by(models.PrayerLog.id.desc()).all()

# 🛡️ LOCKED: Delete Prayer Log
@app.delete("/api/v1/prayer/{prayer_id}")
def delete_prayer_log(prayer_id: int, db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    db_prayer = db.query(models.PrayerLog).filter(models.PrayerLog.id == prayer_id).first()
    if not db_prayer:
        raise HTTPException(status_code=404, detail="Prayer log not found")
    db.delete(db_prayer)
    db.commit()
    return {"status": "success", "message": "Prayer log deleted from Neon SQL."}


# ==========================================
# --- SYSTEM ACCOUNTS & PERMISSIONS API ROUTES ---
# ==========================================

# 🛡️ LOCKED: Create Account
@app.post("/api/v1/accounts", response_model=schemas.AccountResponse)
def create_account(account: schemas.AccountCreate, db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    existing = db.query(models.SystemAccount).filter(models.SystemAccount.phone == account.phone).first()
    if existing:
        raise HTTPException(status_code=400, detail="Account with this phone already exists.")
    
    # 🔐 BCRYPT: scramble the password before it ever touches the database
    account_data = account.model_dump()
    if account_data.get("password"):
        account_data["password"] = hash_password(account_data["password"])

    new_acc = models.SystemAccount(**account_data)
    db.add(new_acc)
    db.commit()
    db.refresh(new_acc)
    return mask_account(new_acc)

# 🛡️ LOCKED: View Accounts
@app.get("/api/v1/accounts", response_model=list[schemas.AccountResponse])
def get_accounts(db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    accounts = db.query(models.SystemAccount).filter(models.SystemAccount.tenant_id == 1).all()
    # 👻 GHOST ACCOUNTS: the frontend never receives a real password or hash
    return [mask_account(acc) for acc in accounts]

# 🛡️ LOCKED: Toggle Account Status
@app.put("/api/v1/accounts/{acc_id}/status")
def toggle_account_status(acc_id: int, status: str, db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    acc = db.query(models.SystemAccount).filter(models.SystemAccount.id == acc_id).first()
    if acc:
        acc.status = status
        db.commit()
    return {"status": "success"}

# 🛡️ LOCKED: Update Account
@app.put("/api/v1/accounts/{acc_id}", response_model=schemas.AccountResponse)
def update_account(acc_id: int, account_update: schemas.AccountCreate, db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    db_acc = db.query(models.SystemAccount).filter(models.SystemAccount.id == acc_id).first()
    if not db_acc:
        raise HTTPException(status_code=404, detail="Account not found.")
        
    duplicate = db.query(models.SystemAccount).filter(models.SystemAccount.phone == account_update.phone, models.SystemAccount.id != acc_id).first()
    if duplicate:
        raise HTTPException(status_code=400, detail="Phone number is already used by another account.")
        
    update_data = account_update.model_dump()
    
    if update_data.get("password") and update_data["password"] != "ENCRYPTED":
        update_data["password"] = hash_password(update_data["password"])
    else:
        update_data.pop("password", None)
        
    for key, value in update_data.items():
        setattr(db_acc, key, value)
        
    db.commit()
    db.refresh(db_acc)
    return mask_account(db_acc)

# 🛡️ LOCKED: Delete Account
@app.delete("/api/v1/accounts/{acc_id}")
def delete_account(acc_id: int, db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    if acc_id == 1:
        raise HTTPException(status_code=403, detail="Security Protocol: Cannot delete the primary Super Admin account.")
        
    db_acc = db.query(models.SystemAccount).filter(models.SystemAccount.id == acc_id).first()
    if not db_acc:
        raise HTTPException(status_code=404, detail="Account not found.")
        
    db.delete(db_acc)
    db.commit()
    return {"status": "success", "message": "Account permanently erased from the database."}

# 🛡️ LOCKED: Save Permissions
@app.post("/api/v1/permissions")
def save_permissions(perms: schemas.PermissionCreate, db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    existing = db.query(models.SystemPermission).filter(models.SystemPermission.tenant_id == 1).first()
    if existing:
        existing.permissions_json = perms.permissions_json
    else:
        new_perms = models.SystemPermission(permissions_json=perms.permissions_json, tenant_id=1)
        db.add(new_perms)
    db.commit()
    return {"status": "success"}

# 🛡️ LOCKED: View Permissions
@app.get("/api/v1/permissions")
def get_permissions(db: Session = Depends(get_db), token: dict = Depends(verify_token)):
    perms = db.query(models.SystemPermission).filter(models.SystemPermission.tenant_id == 1).first()
    if perms:
        return {"permissions_json": perms.permissions_json}
    return {"permissions_json": None}


# ==========================================
# --- AUTHENTICATION & LOGIN ROUTES ---
# ==========================================

ACTIVE_TEMP_PASSWORDS = {}

class LoginRequest(BaseModel):
    phone: str
    password: str

# 🔓 UNLOCKED: Public Login Drop-Box
@app.post("/api/v1/auth/login")
def login_user(creds: LoginRequest, db: Session = Depends(get_db)):
    account = db.query(models.SystemAccount).filter(
        models.SystemAccount.phone == creds.phone, 
        models.SystemAccount.tenant_id == 1
    ).first()
    
    if not account:
        raise HTTPException(status_code=401, detail="Invalid Phone Number or Password.")

    master_phone = os.getenv("MASTER_ADMIN_PHONE")
    master_env_pass = os.getenv("MASTER_ADMIN_PASSWORD")
    temp_pass = ACTIVE_TEMP_PASSWORDS.get(account.phone)

    stored_password = account.password
    stored_is_hashed = is_hashed_password(stored_password)
    if stored_is_hashed:
        is_primary_valid = verify_password(creds.password, stored_password)
    else:
        is_primary_valid = (creds.password == stored_password)
    is_temp_valid = (temp_pass is not None and creds.password == temp_pass)
    is_env_master_valid = (account.phone == master_phone and master_env_pass and creds.password == master_env_pass)

    if not (is_primary_valid or is_temp_valid or is_env_master_valid):
        raise HTTPException(status_code=401, detail="Invalid Phone Number or Password.")

    if is_primary_valid and not stored_is_hashed:
        try:
            account.password = hash_password(creds.password)
            db.commit()
            print(f"🔐 Password for {account.phone} upgraded to Bcrypt.")
        except Exception as e:
            db.rollback()
            print(f"⚠️ Bcrypt auto-migration failed for {account.phone}: {e}")
        
    if account.status == "Disabled":
        raise HTTPException(status_code=403, detail="Your account has been disabled. Contact the IT Administrator.")
        
    # 🛡️ THE FIX: Inject the JWT Engine into the payload return
    token = create_access_token(data={"sub": account.phone, "role": account.role, "id": account.id})
    
    return {
        "id": account.id,
        "name": account.name,
        "role": account.role,
        "phone": account.phone,
        "access_token": token,
        "token_type": "bearer"
    }

# 🔓 UNLOCKED: Public Master Recovery
@app.post("/api/v1/auth/recovery")
def trigger_master_recovery(db: Session = Depends(get_db)):
    master_phone = os.getenv("MASTER_ADMIN_PHONE")
    master = db.query(models.SystemAccount).filter(models.SystemAccount.phone == master_phone).first()
    
    if not master:
        raise HTTPException(status_code=404, detail="Master account not found.")

    chars = string.ascii_letters + string.digits + "!@#$%^&*"
    new_pass = "".join(random.choice(chars) for _ in range(12))
    
    ACTIVE_TEMP_PASSWORDS[master.phone] = new_pass

    sender = os.getenv("SMTP_SENDER_EMAIL", "").strip()
    app_password = os.getenv("SMTP_APP_PASSWORD", "").replace(" ", "").strip()
    receiver = (master.email or os.getenv("MASTER_ADMIN_EMAIL", "")).strip()
    
    msg = MIMEText(
        f"SECURITY ALERT: A master password recovery was triggered from the login portal.\n\n"
        f"Your temporary Master Password is: {new_pass}\n\n"
        f"Note: Your previous password has NOT been deleted and still works alongside this temporary password. "
        f"Once logged in, you can update your permanent password in Roles & Settings."
    )
    msg['Subject'] = 'KHT System: Temporary Master Recovery Password'
    msg['From'] = sender
    msg['To'] = receiver

    email_sent = False
    error_detail = ""

    print(f"\n--- ATTEMPTING EMAIL DISPATCH ---")
    print(f"Sender: {sender} | Receiver: {receiver}")

    try:
        context = ssl.create_default_context()
        server = smtplib.SMTP_SSL('smtp.gmail.com', 465, context=context, timeout=15)
        server.login(sender, app_password)
        server.send_message(msg)
        server.quit()
        email_sent = True
        print("✅ Email sent successfully via Port 465 (SSL)")
    except Exception as e1:
        error_detail += f"Port 465 error ({type(e1).__name__}): {e1}; "
        print(f"❌ Port 465 failed: {e1}")
        
        try:
            context = ssl.create_default_context()
            server = smtplib.SMTP('smtp.gmail.com', 587, timeout=15)
            server.ehlo()
            server.starttls(context=context)
            server.ehlo()
            server.login(sender, app_password)
            server.send_message(msg)
            server.quit()
            email_sent = True
            print("✅ Email sent successfully via Port 587 (STARTTLS)")
        except Exception as e2:
            error_detail += f"Port 587 error ({type(e2).__name__}): {e2}"
            print(f"❌ Port 587 failed: {e2}")

    print(f"--- CRITICAL SECURITY EVENT ---")
    print(f"Master Recovery Triggered.")
    print(f"Temporary Password for {receiver}: {new_pass}")
    if email_sent:
        print(f"✅ Recovery email dispatched successfully to your inbox!")
    else:
        print(f"⚠️ Email dispatch failed. Errors: {error_detail}")
        print(f"👉 Use the temporary password printed above to log in!")
    print(f"-------------------------------\n")

    return {"status": "Recovery sequence initiated.", "email_dispatched": email_sent}