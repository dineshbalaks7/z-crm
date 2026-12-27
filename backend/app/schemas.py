from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class LoginRequest(BaseModel):
    email: str
    password: str


class UserOut(ORMModel):
    id: str
    full_name: str
    email: str
    role: str
    phone: str | None = None
    is_active: bool
    created_at: datetime


class UserCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: str
    password: str = Field(min_length=6)
    role: str = "sales_executive"
    phone: str | None = None


class UserUpdate(BaseModel):
    full_name: str | None = None
    role: str | None = None
    phone: str | None = None
    is_active: bool | None = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class CustomerIn(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    customer_type: str = "company"
    email: str
    phone: str | None = None
    company: str | None = None
    address: str | None = None
    city: str | None = None
    country: str | None = "India"
    industry: str | None = None
    priority: str = "Medium"
    owner_id: str | None = None
    notes: str | None = None


class CustomerOut(CustomerIn, ORMModel):
    id: str
    created_at: datetime


class EnquiryIn(BaseModel):
    customer_name: str = Field(min_length=1, max_length=160)
    email: str
    phone: str | None = None
    company: str | None = None
    source: str = "Website"
    requirements: str = ""
    estimated_value: float = 0.0
    status: str = "Pending"
    priority: str = "Medium"
    assigned_to_id: str | None = None
    customer_id: str | None = None


class EnquiryOut(EnquiryIn, ORMModel):
    id: str
    code: str
    created_at: datetime
    updated_at: datetime


class BulkStatusRequest(BaseModel):
    ids: list[str]
    status: str
    assigned_to_id: str | None = None


class LeadIn(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    email: str
    phone: str | None = None
    company: str | None = None
    source: str = "Inbound"
    estimated_value: float = 0.0
    status: str = "New"
    priority: str = "Medium"
    assigned_to_id: str | None = None
    notes: str | None = None
    last_contacted_at: datetime | None = None


class LeadOut(LeadIn, ORMModel):
    id: str
    code: str
    customer_id: str | None = None
    created_at: datetime


class OpportunityIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    customer_id: str | None = None
    customer_name: str = ""
    stage: str = "New"
    expected_revenue: float = 0.0
    expected_close_date: datetime | None = None
    assigned_to_id: str | None = None
    probability: int = 20


class OpportunityOut(OpportunityIn, ORMModel):
    id: str
    created_at: datetime


class FollowUpIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    activity_type: str = "Call"
    related_type: str = "Lead"
    related_id: str | None = None
    related_name: str = ""
    assigned_to_id: str | None = None
    due_at: datetime
    status: str = "Upcoming"
    notes: str | None = None


class FollowUpOut(FollowUpIn, ORMModel):
    id: str
    created_at: datetime


class QuoteLineItem(BaseModel):
    description: str
    quantity: float = Field(gt=0)
    unit_price: float = Field(ge=0)


class QuotationIn(BaseModel):
    customer_id: str | None = None
    customer_name: str
    items: list[QuoteLineItem] = Field(default_factory=list)
    discount_pct: float = Field(default=0.0, ge=0, le=100)
    tax_pct: float = Field(default=18.0, ge=0, le=100)
    status: str = "Draft"
    valid_until: datetime | None = None
    notes: str | None = None


class QuotationOut(ORMModel):
    id: str
    quote_number: str
    customer_id: str | None = None
    customer_name: str
    items_json: list[dict[str, Any]]
    subtotal: float
    discount_pct: float
    tax_pct: float
    total: float
    status: str
    valid_until: datetime | None = None
    owner_id: str | None = None
    notes: str | None = None
    created_at: datetime


class AuditLogOut(ORMModel):
    id: str
    user_email: str | None = None
    action: str
    entity_type: str
    entity_id: str | None = None
    details: str
    created_at: datetime


class CompanySettingsIn(BaseModel):
    company_name: str
    currency: str = "USD"
    default_tax_pct: float = 18.0
    support_email: str
    address: str


class CompanySettingsOut(CompanySettingsIn, ORMModel):
    id: int
    updated_at: datetime
