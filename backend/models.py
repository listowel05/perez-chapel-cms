from sqlalchemy import Column, Integer, String, Float, DateTime, Text
from database import Base
import datetime

# --- SYSTEM ACCOUNTS & PERMISSIONS ---

class SystemAccount(Base):
    __tablename__ = "system_accounts"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, default=1, index=True)
    name = Column(String)
    phone = Column(String, unique=True, index=True)
    email = Column(String, nullable=True)
    role = Column(String)
    password = Column(String)
    status = Column(String, default="Active")

class SystemPermission(Base):
    __tablename__ = "system_permissions"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, default=1, index=True)
    permissions_json = Column(String)


# --- PHYSICAL CONGREGATION (MEMBERS) ---

class Member(Base):
    __tablename__ = "members"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, default=1, index=True) 
    
    avatar = Column(String, nullable=True) # ☁️ ADDED FOR CLOUDINARY
    title = Column(String, nullable=True)
    first_name = Column(String, index=True)
    last_name = Column(String, index=True)
    gender = Column(String, nullable=True)
    phone = Column(String, unique=True, index=True)
    whatsapp = Column(String, nullable=True)
    email = Column(String, nullable=True)
    employment_status = Column(String, nullable=True)
    work_school_location = Column(String, nullable=True)
    location = Column(String, nullable=True)
    work = Column(String, nullable=True)
    role = Column(String, default="Member")
    cohort = Column(String, default="PCI-KHT Obuasi")
    departments = Column(String, nullable=True)
    status = Column(String, default="Active")
    join_date = Column(DateTime, default=datetime.datetime.utcnow)


# --- DIGITAL CONGREGATION (EAGLE'S ARENA) ---

class Eagle(Base):
    __tablename__ = "eagles"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, default=1, index=True)
    
    avatar = Column(String, nullable=True) # ☁️ ADDED FOR CLOUDINARY
    title = Column(String, nullable=True)
    first_name = Column(String, index=True)
    last_name = Column(String, index=True)
    gender = Column(String, nullable=True)
    phone = Column(String, unique=True, index=True)
    whatsapp = Column(String, nullable=True)
    email = Column(String, nullable=True)
    employment_status = Column(String, nullable=True)
    work_school_location = Column(String, nullable=True)
    departments = Column(String, nullable=True)
    location = Column(String, nullable=True)
    timezone = Column(String, nullable=True)
    role = Column(String, default="Online Member")
    cohort = Column(String, default="Eagle's Arena")
    status = Column(String, default="Active")
    join_date = Column(String, nullable=True)

class EagleAttendance(Base):
    __tablename__ = "eagle_attendance"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, default=1, index=True)

    name = Column(String)
    member_id = Column(String, index=True)
    event = Column(String, index=True)
    date = Column(String, index=True)
    time = Column(String)
    raw_time = Column(Float)
    status = Column(String)
    method = Column(String)


# --- EVANGELISM PIPELINE ---

class Soul(Base):
    __tablename__ = "souls"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, default=1, index=True)
    
    avatar = Column(String, nullable=True) # ☁️ ADDED FOR CLOUDINARY
    title = Column(String, nullable=True)
    first_name = Column(String, index=True)
    last_name = Column(String, index=True)
    gender = Column(String, nullable=True)
    phone = Column(String, unique=True, index=True)
    whatsapp = Column(String, nullable=True)
    email = Column(String, nullable=True)
    employment_status = Column(String, nullable=True)
    work_school_location = Column(String, nullable=True)
    location = Column(String, nullable=True)
    work = Column(String, nullable=True)
    sponsor = Column(String, nullable=True)
    date = Column(String, nullable=True)
    status = Column(String, default="First-Time Visitor")
    attendance_count = Column(Integer, default=1)


# --- ATTENDANCE & GUEST TRACKING ---

class AttendanceLog(Base):
    __tablename__ = "attendance_logs"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, default=1, index=True)

    member_name = Column(String)
    member_id = Column(String, index=True)
    event_type = Column(String, index=True)
    date = Column(String, index=True)
    time = Column(String)
    status = Column(String)
    method = Column(String)

class GuestLog(Base):
    __tablename__ = "guest_logs"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, default=1, index=True)
    
    avatar = Column(String, nullable=True) # ☁️ ADDED FOR CLOUDINARY
    guest_id = Column(String, index=True)
    title = Column(String, nullable=True)
    name = Column(String)
    ministry = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    role = Column(String, nullable=True)
    event = Column(String)
    date = Column(String)
    time = Column(String)
    party_size = Column(Integer, default=0)
    notes = Column(String, nullable=True)
    method = Column(String)

class ClosedSession(Base):
    __tablename__ = "closed_sessions"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, default=1, index=True)
    session_key = Column(String, unique=True, index=True)


# --- FINANCE & PRAYER ---

class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(String, primary_key=True, index=True) 
    tenant_id = Column(Integer, default=1, index=True)
    
    date = Column(String)
    category = Column(String, index=True)
    amount = Column(Float)
    member_source = Column(String)
    notes = Column(String, nullable=True)
    logged_by = Column(String)
    status = Column(String, default="Verified")

class PrayerLog(Base):
    __tablename__ = "prayer_logs"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, default=1, index=True)
    
    staff = Column(String)
    role = Column(String)
    date = Column(String, index=True)
    start_time = Column(String)
    end_time = Column(String)
    duration = Column(String)
    intensity = Column(String)

class Expense(Base):
    __tablename__ = "expenses"

    id = Column(String, primary_key=True, index=True)
    tenant_id = Column(Integer, default=1, index=True)
    date = Column(String, index=True)
    category = Column(String)
    amount = Column(Float)
    purpose = Column(String)
    paid_to = Column(String)
    requested_by = Column(String, nullable=True)
    authorized_by = Column(String)
    payment_method = Column(String, default="Cash on Hand")
    receipt_ref = Column(String, nullable=True)
    description = Column(Text)
    items_json = Column(Text, nullable=True)
    logged_by = Column(String, nullable=True)
    status = Column(String, default="Approved")