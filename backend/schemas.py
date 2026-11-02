from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

# --- ACCOUNTS & PERMISSIONS ---

class AccountBase(BaseModel):
    name: str
    phone: str
    email: Optional[str] = None
    role: str
    password: str
    status: str = "Active"

class AccountCreate(AccountBase):
    pass

class AccountResponse(AccountBase):
    id: int
    tenant_id: int

    class Config:
        from_attributes = True

class PermissionBase(BaseModel):
    permissions_json: str

class PermissionCreate(PermissionBase):
    pass

class PermissionResponse(PermissionBase):
    id: int
    tenant_id: int

    class Config:
        from_attributes = True


# --- PHYSICAL CONGREGATION (MEMBERS) ---

class MemberBase(BaseModel):
    avatar: Optional[str] = None
    title: Optional[str] = None
    first_name: str
    last_name: str
    gender: Optional[str] = None
    phone: str
    whatsapp: Optional[str] = None
    email: Optional[str] = None
    employment_status: Optional[str] = None
    work_school_location: Optional[str] = None 
    role: str
    cohort: str
    departments: Optional[str] = None
    status: str = "Active"
    
    # Explicitly defined optional fields for frontend compatibility
    location: Optional[str] = None
    work: Optional[str] = None

class MemberCreate(MemberBase):
    pass

class MemberResponse(MemberBase):
    id: int
    tenant_id: int

    class Config:
        from_attributes = True


# --- DIGITAL CONGREGATION (EAGLE'S ARENA) ---

class EagleBase(BaseModel):
    avatar: Optional[str] = None
    title: Optional[str] = None
    first_name: str
    last_name: str
    gender: Optional[str] = None
    phone: str
    whatsapp: Optional[str] = None
    email: Optional[str] = None
    employment_status: Optional[str] = None
    work_school_location: Optional[str] = None
    location: Optional[str] = None
    timezone: Optional[str] = None
    role: str = "Online Member"
    cohort: str = "Eagle's Arena"
    departments: Optional[str] = None
    status: str = "Active"
    join_date: Optional[str] = None

class EagleCreate(EagleBase):
    pass

class EagleResponse(EagleBase):
    id: int
    tenant_id: int

    class Config:
        from_attributes = True

class EagleLogCreate(BaseModel):
    name: str
    member_id: str
    event: str
    date: str
    time: str
    raw_time: float
    status: str
    method: str

class EagleLogResponse(EagleLogCreate):
    id: int
    tenant_id: int

    class Config:
        from_attributes = True


# --- EVANGELISM PIPELINE ---

class SoulBase(BaseModel):
    avatar: Optional[str] = None
    title: Optional[str] = None
    first_name: str
    last_name: str
    gender: Optional[str] = None
    phone: str
    whatsapp: Optional[str] = None
    email: Optional[str] = None
    employment_status: Optional[str] = None 
    work_school_location: Optional[str] = None
    location: Optional[str] = None
    work: Optional[str] = None
    sponsor: Optional[str] = None
    date: Optional[str] = None
    status: str = "First-Time Visitor"
    attendance_count: int = 1

class SoulCreate(SoulBase):
    pass

class SoulResponse(SoulBase):
    id: int
    tenant_id: int

    class Config:
        from_attributes = True


# --- ATTENDANCE & GUEST TRACKING ---

class AttendanceBase(BaseModel):
    member_name: str
    member_id: str
    event_type: str
    date: str
    time: str
    status: str
    method: str

class AttendanceCreate(AttendanceBase):
    pass

class AttendanceResponse(AttendanceBase):
    id: int
    tenant_id: int
    class Config:
        from_attributes = True

class GuestBase(BaseModel):
    guest_id: str
    avatar: Optional[str] = None
    title: Optional[str] = None
    name: str
    ministry: Optional[str] = None
    phone: Optional[str] = None
    role: str
    event: str
    date: str
    time: str
    party_size: int = 0
    notes: Optional[str] = None
    method: str

class GuestCreate(GuestBase):
    pass

class GuestResponse(GuestBase):
    id: int
    tenant_id: int
    class Config:
        from_attributes = True

class SessionBase(BaseModel):
    session_key: str

class SessionCreate(SessionBase):
    pass

class SessionResponse(SessionBase):
    id: int
    tenant_id: int
    class Config:
        from_attributes = True


# --- FINANCE & PRAYER ---

class TransactionBase(BaseModel):
    id: str
    date: str
    category: str
    amount: float
    member_source: str
    notes: Optional[str] = None
    logged_by: str
    status: str = "Verified"

class TransactionCreate(TransactionBase):
    pass

class TransactionResponse(TransactionBase):
    tenant_id: int

    class Config:
        from_attributes = True

class PrayerBase(BaseModel):
    staff: str
    role: str
    date: str
    start_time: str
    end_time: str
    duration: str
    intensity: str

class PrayerCreate(PrayerBase):
    pass

class PrayerResponse(PrayerBase):
    id: int
    tenant_id: int

    class Config:
        from_attributes = True

class ExpenseBase(BaseModel):
    date: str
    category: str
    amount: float
    purpose: str
    paid_to: str
    requested_by: Optional[str] = None
    authorized_by: str
    payment_method: Optional[str] = "Cash on Hand"
    receipt_ref: Optional[str] = None
    description: str
    items_json: Optional[str] = None
    logged_by: Optional[str] = None
    status: str = "Approved"

class ExpenseCreate(ExpenseBase):
    id: Optional[str] = None

class ExpenseResponse(ExpenseBase):
    id: str
    tenant_id: int

    class Config:
        from_attributes = True