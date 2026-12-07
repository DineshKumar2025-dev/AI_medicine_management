import math
import os
from datetime import date, timedelta
from typing import Any
from pathlib import Path
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy import (
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
    create_engine,
    select,
    text,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, relationship, sessionmaker


load_dotenv()
DATABASE_URL = os.getenv("DATABASE_URL")
# Frontend build directory
BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BASE_DIR / "dist"

if not DATABASE_URL:
    raise RuntimeError(
        "DATABASE_URL is required. Copy .env.example to .env and configure PostgreSQL."
    )
if DATABASE_URL.startswith("postgresql://"):
    DATABASE_URL = DATABASE_URL.replace(
        "postgresql://", "postgresql+psycopg://", 1
    )
if not DATABASE_URL.startswith("postgresql+psycopg://"):
    raise RuntimeError(
        "This application requires PostgreSQL. Set DATABASE_URL to a "
        "postgresql+psycopg:// connection string."
    )
engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class HospitalCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    city: str = Field(min_length=1, max_length=80)

    class Config:
        extra = "forbid"


class MedicineCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    category: str = Field(min_length=1, max_length=80)
    unit: str = Field(min_length=1, max_length=30)
    storage_conditions: str = Field(min_length=1, max_length=120)

    class Config:
        extra = "forbid"


class InventoryCreate(BaseModel):
    hospital_id: int = Field(gt=0)
    medicine_id: int = Field(gt=0)
    quantity: int = Field(ge=0)
    minimum_stock: int = Field(ge=0)
    daily_consumption: float = Field(ge=0)
    supplier_lead_time_days: int = Field(ge=0)
    batch_number: str | None = Field(default=None, min_length=1, max_length=40)
    manufactured_on: date | None = None
    expires_on: date | None = None

    class Config:
        extra = "forbid"


class InventoryUpdate(BaseModel):
    quantity: int | None = Field(default=None, ge=0)
    minimum_stock: int | None = Field(default=None, ge=0)
    daily_consumption: float | None = Field(default=None, ge=0)
    supplier_lead_time_days: int | None = Field(default=None, ge=0)

    class Config:
        extra = "forbid"


class BatchCreate(BaseModel):
    batch_number: str = Field(min_length=1, max_length=40)
    manufactured_on: date
    expires_on: date
    quantity: int = Field(ge=0)

    class Config:
        extra = "forbid"


class ConsumptionCreate(BaseModel):
    recorded_on: date
    quantity_consumed: float = Field(ge=0)

    class Config:
        extra = "forbid"


class Base(DeclarativeBase):
    pass


class Hospital(Base):
    __tablename__ = "hospitals"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120), unique=True)
    city: Mapped[str] = mapped_column(String(80))
    inventory: Mapped[list["InventoryItem"]] = relationship(back_populates="hospital")


class Medicine(Base):
    __tablename__ = "medicines"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120), unique=True)
    category: Mapped[str] = mapped_column(String(80))
    unit: Mapped[str] = mapped_column(String(30))
    storage_conditions: Mapped[str] = mapped_column(String(120))
    inventory: Mapped[list["InventoryItem"]] = relationship(back_populates="medicine")


class InventoryItem(Base):
    __tablename__ = "inventory_items"

    id: Mapped[int] = mapped_column(primary_key=True)
    hospital_id: Mapped[int] = mapped_column(ForeignKey("hospitals.id"), index=True)
    medicine_id: Mapped[int] = mapped_column(ForeignKey("medicines.id"), index=True)
    quantity: Mapped[int] = mapped_column()
    minimum_stock: Mapped[int] = mapped_column()
    daily_consumption: Mapped[float] = mapped_column()
    supplier_lead_time_days: Mapped[int] = mapped_column()
    hospital: Mapped[Hospital] = relationship(back_populates="inventory")
    medicine: Mapped[Medicine] = relationship(back_populates="inventory")
    batches: Mapped[list["Batch"]] = relationship(back_populates="inventory_item", cascade="all, delete-orphan")
    consumption_records: Mapped[list["ConsumptionRecord"]] = relationship(
        back_populates="inventory_item", cascade="all, delete-orphan"
    )


class Batch(Base):
    __tablename__ = "batches"
    __table_args__ = (
        UniqueConstraint("inventory_item_id", "batch_number", name="uq_batch_inventory_batch_number"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    inventory_item_id: Mapped[int] = mapped_column(ForeignKey("inventory_items.id"), index=True)
    batch_number: Mapped[str] = mapped_column(String(40))
    manufactured_on: Mapped[date]
    expires_on: Mapped[date]
    quantity: Mapped[int] = mapped_column()
    inventory_item: Mapped[InventoryItem] = relationship(back_populates="batches")


class ConsumptionRecord(Base):
    __tablename__ = "consumption_records"

    id: Mapped[int] = mapped_column(primary_key=True)
    inventory_item_id: Mapped[int] = mapped_column(ForeignKey("inventory_items.id"), index=True)
    recorded_on: Mapped[date] = mapped_column(index=True)
    quantity_consumed: Mapped[float]
    inventory_item: Mapped[InventoryItem] = relationship(back_populates="consumption_records")


HOSPITAL_SEED = (
    ("City General Hospital", "Metro City"),
    ("Lakeside Medical Center", "Lakeview"),
    ("Northside Hospital", "North District"),
    ("Valley Care Center", "Green Valley"),
)

MEDICINE_SEED = (
    ("Paracetamol", "Pain relief", "tablets", "Room temperature"),
    ("Amoxicillin", "Antibiotic", "capsules", "Room temperature"),
    ("Insulin", "Diabetes care", "vials", "Cold chain"),
    ("Salbutamol", "Respiratory", "inhalers", "Room temperature"),
    ("Ceftriaxone", "Antibiotic", "vials", "Room temperature"),
)

# Quantity, minimum stock, average daily use, supplier lead time in days.
INVENTORY_SEED = {
    ("City General Hospital", "Paracetamol"): (20, 30, 5, 7),
    ("Lakeside Medical Center", "Paracetamol"): (48, 20, 3, 6),
    ("Northside Hospital", "Paracetamol"): (120, 25, 3, 5),
    ("Valley Care Center", "Paracetamol"): (34, 20, 2, 4),
    ("City General Hospital", "Amoxicillin"): (80, 25, 4, 8),
    ("Lakeside Medical Center", "Amoxicillin"): (10, 20, 3, 6),
    ("Northside Hospital", "Amoxicillin"): (48, 20, 2, 5),
    ("Valley Care Center", "Amoxicillin"): (27, 15, 2, 7),
    ("City General Hospital", "Insulin"): (18, 24, 4, 7),
    ("Lakeside Medical Center", "Insulin"): (40, 15, 2, 5),
    ("Northside Hospital", "Insulin"): (65, 20, 2, 6),
    ("Valley Care Center", "Insulin"): (12, 15, 2, 5),
    ("City General Hospital", "Salbutamol"): (40, 15, 2, 5),
    ("Lakeside Medical Center", "Salbutamol"): (16, 18, 3, 7),
    ("Northside Hospital", "Salbutamol"): (55, 20, 2, 4),
    ("Valley Care Center", "Salbutamol"): (43, 18, 2, 5),
    ("City General Hospital", "Ceftriaxone"): (24, 12, 1, 6),
    ("Lakeside Medical Center", "Ceftriaxone"): (22, 12, 1, 5),
    ("Northside Hospital", "Ceftriaxone"): (42, 15, 1, 7),
    ("Valley Care Center", "Ceftriaxone"): (8, 12, 2, 5),
}


def seed_demo_data(session: Session) -> None:
    if session.scalar(select(Hospital.id).limit(1)) is not None:
        return

    hospitals = {
        name: Hospital(name=name, city=city) for name, city in HOSPITAL_SEED
    }
    medicines = {
        name: Medicine(name=name, category=category, unit=unit, storage_conditions=storage)
        for name, category, unit, storage in MEDICINE_SEED
    }
    session.add_all([*hospitals.values(), *medicines.values()])
    session.flush()

    today = date.today()
    for item_number, ((hospital_name, medicine_name), (quantity, minimum, daily_use, lead_time)) in enumerate(
        INVENTORY_SEED.items(), start=1
    ):
        item = InventoryItem(
            hospital=hospitals[hospital_name],
            medicine=medicines[medicine_name],
            quantity=quantity,
            minimum_stock=minimum,
            daily_consumption=daily_use,
            supplier_lead_time_days=lead_time,
        )
        if (hospital_name, medicine_name) == ("Northside Hospital", "Paracetamol"):
            item.batches.extend(
                [
                    Batch(
                        batch_number="PAR-NH-2401",
                        manufactured_on=today - timedelta(days=330),
                        expires_on=today + timedelta(days=10),
                        quantity=70,
                    ),
                    Batch(
                        batch_number="PAR-NH-2402",
                        manufactured_on=today - timedelta(days=200),
                        expires_on=today + timedelta(days=140),
                        quantity=50,
                    ),
                ]
            )
        elif (hospital_name, medicine_name) == ("Northside Hospital", "Insulin"):
            item.batches.extend(
                [
                    Batch(
                        batch_number="INS-NH-1180",
                        manufactured_on=today - timedelta(days=165),
                        expires_on=today + timedelta(days=15),
                        quantity=45,
                    ),
                    Batch(
                        batch_number="INS-NH-1181",
                        manufactured_on=today - timedelta(days=45),
                        expires_on=today + timedelta(days=160),
                        quantity=20,
                    ),
                ]
            )
        else:
            batch_prefix = "".join(part[0] for part in medicine_name.split()).upper()
            hospital_prefix = "".join(part[0] for part in hospital_name.split()).upper()
            item.batches.append(
                Batch(
                    batch_number=f"{batch_prefix}-{hospital_prefix}-{item_number:04d}",
                    manufactured_on=today - timedelta(days=60),
                    expires_on=today + timedelta(days=180),
                    quantity=quantity,
                )
            )
        item.consumption_records.extend(
            ConsumptionRecord(
                recorded_on=today - timedelta(days=days_ago),
                quantity_consumed=daily_use,
            )
            for days_ago in range(30)
        )
        session.add(item)
    session.commit()


def days_until(expiry_date: date, today: date) -> int:
    return max(0, (expiry_date - today).days)


def average_daily_consumption(item: InventoryItem, today: date) -> float:
    window_start = today - timedelta(days=29)
    recent_records = [
        record.quantity_consumed
        for record in item.consumption_records
        if window_start <= record.recorded_on <= today
    ]
    if not recent_records:
        return item.daily_consumption
    return sum(recent_records) / len(recent_records)


def build_dashboard(session: Session) -> dict[str, Any]:
    today = date.today()
    item_query = select(InventoryItem).join(InventoryItem.hospital).join(InventoryItem.medicine)
    items = list(session.scalars(item_query).unique())
    hospitals = list(session.scalars(select(Hospital)))

    inventory_rows: list[dict[str, Any]] = []
    stockout_predictions: list[dict[str, Any]] = []
    stockout_risks: list[dict[str, Any]] = []
    procurement: list[dict[str, Any]] = []
    expiry_risks: list[dict[str, Any]] = []
    on_track_count = 0

    for item in items:
        batches = sorted(item.batches, key=lambda batch: batch.expires_on)
        nearest = batches[0] if batches else None
        daily_consumption = average_daily_consumption(item, today)
        days_to_stockout = (
            math.ceil(item.quantity / daily_consumption)
            if daily_consumption > 0
            else None
        )
        reorder_point = math.ceil(
            daily_consumption * (item.supplier_lead_time_days + 14)
            + item.minimum_stock
        )
        in_stockout_window = (
            days_to_stockout is not None
            and days_to_stockout <= item.supplier_lead_time_days + 3
        )
        is_below_minimum = item.quantity <= item.minimum_stock
        risk_level = "healthy"
        if in_stockout_window or is_below_minimum:
            if days_to_stockout is not None and days_to_stockout <= 3:
                risk_level = "critical"
            elif days_to_stockout is None or days_to_stockout <= item.supplier_lead_time_days:
                risk_level = "high"
            else:
                risk_level = "watch"
        lead_time_gap_days = (
            max(0, item.supplier_lead_time_days - days_to_stockout)
            if days_to_stockout is not None
            else None
        )
        prediction = {
            "id": item.id,
            "medicine": item.medicine.name,
            "category": item.medicine.category,
            "unit": item.medicine.unit,
            "hospital": item.hospital.name,
            "current_quantity": item.quantity,
            "daily_consumption": daily_consumption,
            "days_until_stockout": days_to_stockout,
            "estimated_stockout_date": (
                (today + timedelta(days=days_to_stockout)).isoformat()
                if days_to_stockout is not None
                else None
            ),
            "supplier_lead_time_days": item.supplier_lead_time_days,
            "lead_time_gap_days": lead_time_gap_days,
            "shortage_quantity": (
                math.ceil(daily_consumption * lead_time_gap_days)
                if lead_time_gap_days is not None
                else None
            ),
            "risk_level": risk_level,
            "recommended_action": (
                "Continue routine monitoring"
                if risk_level == "healthy"
                else "Review redistribution or urgent replenishment"
            ),
        }
        stockout_predictions.append(prediction)
        if risk_level != "healthy":
            stockout_risks.append(prediction)
        else:
            on_track_count += 1

        inventory_rows.append(
            {
                "id": item.id,
                "medicine": item.medicine.name,
                "category": item.medicine.category,
                "unit": item.medicine.unit,
                "hospital": item.hospital.name,
                "current_quantity": item.quantity,
                "daily_consumption": daily_consumption,
                "minimum_stock": item.minimum_stock,
                "supplier_lead_time_days": item.supplier_lead_time_days,
                "batch_number": nearest.batch_number if nearest else None,
                "nearest_expiry_days": days_until(nearest.expires_on, today) if nearest else None,
                "batches": [
                    {
                        "batch_number": batch.batch_number,
                        "quantity": batch.quantity,
                        "manufactured_on": batch.manufactured_on.isoformat(),
                        "expires_on": batch.expires_on.isoformat(),
                    }
                    for batch in batches
                ],
                "status": "reorder_soon" if in_stockout_window or is_below_minimum else "healthy",
            }
        )

        if item.quantity < reorder_point:
            suggested_quantity = max(0, reorder_point - item.quantity)
            procurement.append(
                {
                    "id": item.id,
                    "medicine": item.medicine.name,
                    "hospital": item.hospital.name,
                    "unit": item.medicine.unit,
                    "current_quantity": item.quantity,
                    "daily_consumption": daily_consumption,
                    "minimum_stock": item.minimum_stock,
                    "supplier_lead_time_days": item.supplier_lead_time_days,
                    "coverage_days": 14,
                    "eligible_incoming_quantity": 0,
                    "suggested_order_quantity": suggested_quantity,
                    "urgency": (
                        "urgent"
                        if days_to_stockout is not None
                        and days_to_stockout <= item.supplier_lead_time_days
                        else "review"
                    ),
                }
            )

        prior_expiry_day = 0
        for batch in batches:
            expiry_day = days_until(batch.expires_on, today)
            if expiry_day <= 0:
                continue
            consumption_window = max(0, expiry_day - prior_expiry_day)
            expected_consumption = min(
                batch.quantity, math.floor(daily_consumption * consumption_window)
            )
            at_risk_quantity = max(0, batch.quantity - expected_consumption)
            if expiry_day <= 90 and at_risk_quantity > 0:
                expiry_risks.append(
                    {
                        "id": batch.id,
                        "medicine": item.medicine.name,
                        "hospital": item.hospital.name,
                        "unit": item.medicine.unit,
                        "batch_number": batch.batch_number,
                        "quantity": batch.quantity,
                        "expires_on": batch.expires_on.isoformat(),
                        "days_to_expiry": expiry_day,
                        "expected_consumption": expected_consumption,
                        "at_risk_quantity": at_risk_quantity,
                        "redistribution_opportunity": daily_consumption > 0,
                    }
                )
            prior_expiry_day = expiry_day

    transfer_recommendations = recommend_transfers(items, today)
    risk_rank = {"critical": 0, "high": 1, "watch": 2}
    stockout_risks.sort(
        key=lambda row: (risk_rank[row["risk_level"]], row["days_until_stockout"] or 0)
    )
    expiry_risks.sort(key=lambda row: row["days_to_expiry"])
    procurement.sort(key=lambda row: row["suggested_order_quantity"], reverse=True)

    risk_count = sum(row["risk_level"] in {"critical", "high"} for row in stockout_risks)
    inventory_count = len(items)
    network_health = round(on_track_count / inventory_count * 100) if inventory_count else 100
    return {
        "generated_at": today.isoformat(),
        "metrics": {
            "hospital_count": len(hospitals),
            "medicine_count": len({item.medicine_id for item in items}),
            "inventory_record_count": inventory_count,
            "stockout_risk_count": risk_count,
            "near_term_risk_count": len(stockout_risks),
            "expiry_risk_units": sum(row["at_risk_quantity"] for row in expiry_risks),
            "transfer_recommendation_count": len(transfer_recommendations),
            "procurement_count": len(procurement),
            "network_health": network_health,
            "on_track_count": on_track_count,
        },
        "inventory": inventory_rows,
        "stockout_predictions": stockout_predictions,
        "stockout_risks": stockout_risks,
        "expiry_risks": expiry_risks,
        "transfer_recommendations": transfer_recommendations,
        "procurement_recommendations": procurement,
    }


def recommend_transfers(items: list[InventoryItem], today: date) -> list[dict[str, Any]]:
    proposals: list[dict[str, Any]] = []
    for recipient in items:
        recipient_daily_consumption = average_daily_consumption(recipient, today)
        recipient_days = (
            math.ceil(recipient.quantity / recipient_daily_consumption)
            if recipient_daily_consumption > 0
            else None
        )
        if recipient_days is None or recipient_days > recipient.supplier_lead_time_days:
            continue
        required_quantity = max(
            0,
            math.ceil(
                recipient_daily_consumption * (recipient.supplier_lead_time_days + 3)
                + recipient.minimum_stock
                - recipient.quantity
            ),
        )
        if required_quantity == 0:
            continue

        donor_options = [
            item
            for item in items
            if item.medicine_id == recipient.medicine_id
            and item.hospital_id != recipient.hospital_id
            and item.quantity
            > max(
                item.minimum_stock,
                math.ceil(average_daily_consumption(item, today) * 14),
            )
        ]
        donor_options.sort(
            key=lambda item: min(
                (batch.expires_on - today).days for batch in item.batches
            )
            if item.batches
            else 10_000
        )

        for donor in donor_options:
            donor_daily_consumption = average_daily_consumption(donor, today)
            donor_surplus = donor.quantity - max(
                donor.minimum_stock, math.ceil(donor_daily_consumption * 14)
            )
            donor_batches = sorted(donor.batches, key=lambda batch: batch.expires_on)
            for batch in donor_batches:
                expiry_days = (batch.expires_on - today).days
                transit_days = 1
                usable_days = expiry_days - transit_days
                if usable_days <= 0:
                    continue
                recipient_can_use = (
                    math.floor(recipient_daily_consumption * usable_days)
                    if recipient_daily_consumption > 0
                    else 0
                )
                recommended_quantity = min(
                    required_quantity,
                    donor_surplus,
                    batch.quantity,
                    recipient_can_use,
                )
                if recommended_quantity <= 0:
                    continue
                proposals.append(
                    {
                        "id": f"{donor.id}-{recipient.id}-{batch.id}",
                        "medicine": recipient.medicine.name,
                        "unit": recipient.medicine.unit,
                        "from_hospital": donor.hospital.name,
                        "to_hospital": recipient.hospital.name,
                        "recommended_quantity": recommended_quantity,
                        "available_surplus": donor_surplus,
                        "donor_stock_after_transfer": donor.quantity - recommended_quantity,
                        "donor_safety_stock_required": max(
                            donor.minimum_stock,
                            math.ceil(donor_daily_consumption * 14),
                        ),
                        "recipient_shortage_quantity": required_quantity,
                        "recipient_days_until_stockout": recipient_days,
                        "recipient_daily_consumption": recipient_daily_consumption,
                        "batch_number": batch.batch_number,
                        "batch_days_to_expiry": expiry_days,
                        "batch_expiry_date": batch.expires_on.isoformat(),
                        "estimated_transit_days": transit_days,
                        "feasibility": "feasible",
                        "storage_conditions": recipient.medicine.storage_conditions,
                        "explanation": (
                            f"{recipient.hospital.name} may run short in {recipient_days} days, "
                            f"before its {recipient.supplier_lead_time_days}-day supplier lead time. "
                            f"{donor.hospital.name} has surplus stock; this quantity is limited "
                            "by projected recipient use before batch expiry."
                        ),
                    }
                )
                break
            if proposals and proposals[-1]["to_hospital"] == recipient.hospital.name and proposals[-1]["medicine"] == recipient.medicine.name:
                break
    proposals.sort(key=lambda row: row["recipient_days_until_stockout"])
    return proposals


def get_db():
    with SessionLocal() as session:
        yield session


def inventory_item_response(item: InventoryItem) -> dict[str, Any]:
    batches = sorted(item.batches, key=lambda batch: batch.expires_on)
    return {
        "id": item.id,
        "hospital_id": item.hospital_id,
        "hospital": item.hospital.name,
        "medicine_id": item.medicine_id,
        "medicine": item.medicine.name,
        "category": item.medicine.category,
        "unit": item.medicine.unit,
        "storage_conditions": item.medicine.storage_conditions,
        "quantity": item.quantity,
        "minimum_stock": item.minimum_stock,
        "daily_consumption": item.daily_consumption,
        "supplier_lead_time_days": item.supplier_lead_time_days,
        "batches": [
            {
                "id": batch.id,
                "batch_number": batch.batch_number,
                "manufactured_on": batch.manufactured_on.isoformat(),
                "expires_on": batch.expires_on.isoformat(),
                "quantity": batch.quantity,
            }
            for batch in batches
        ],
    }


app = FastAPI(
    title="MedSupply Intelligence API",
    description="Multi-hospital medicine inventory and decision-support demo API.",
    version="1.0.0",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(","),
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH"],
    allow_headers=["*"],
)


@app.on_event("startup")
def initialize_database() -> None:
    Base.metadata.create_all(bind=engine)
    with engine.begin() as connection:
        connection.execute(
            text("ALTER TABLE batches DROP CONSTRAINT IF EXISTS batches_batch_number_key")
        )
        connection.execute(
            text(
                "CREATE UNIQUE INDEX IF NOT EXISTS uq_batch_inventory_batch_number "
                "ON batches (inventory_item_id, batch_number)"
            )
        )
    if os.getenv("SEED_DEMO_DATA", "true").lower() == "true":
        with SessionLocal() as session:
            seed_demo_data(session)


@app.get("/api/health")
def health(session: Session = Depends(get_db)) -> dict[str, str]:
    session.scalar(select(Hospital.id).limit(1))
    return {"status": "ok"}


@app.get("/api/hospitals")
def get_hospitals(session: Session = Depends(get_db)) -> list[dict[str, Any]]:
    hospitals = session.scalars(select(Hospital).order_by(Hospital.name))
    return [{"id": hospital.id, "name": hospital.name, "city": hospital.city} for hospital in hospitals]


@app.post("/api/hospitals", status_code=status.HTTP_201_CREATED)
def create_hospital(
    payload: HospitalCreate,
    session: Session = Depends(get_db),
) -> dict[str, Any]:
    existing = session.scalar(select(Hospital).where(Hospital.name == payload.name))
    if existing:
        raise HTTPException(status_code=409, detail="A hospital with this name already exists.")
    hospital = Hospital(name=payload.name, city=payload.city)
    session.add(hospital)
    session.commit()
    session.refresh(hospital)
    return {"id": hospital.id, "name": hospital.name, "city": hospital.city}


@app.get("/api/medicines")
def get_medicines(session: Session = Depends(get_db)) -> list[dict[str, Any]]:
    medicines = session.scalars(select(Medicine).order_by(Medicine.name))
    return [
        {
            "id": medicine.id,
            "name": medicine.name,
            "category": medicine.category,
            "unit": medicine.unit,
            "storage_conditions": medicine.storage_conditions,
        }
        for medicine in medicines
    ]


@app.post("/api/medicines", status_code=status.HTTP_201_CREATED)
def create_medicine(
    payload: MedicineCreate,
    session: Session = Depends(get_db),
) -> dict[str, Any]:
    existing = session.scalar(select(Medicine).where(Medicine.name == payload.name))
    if existing:
        raise HTTPException(status_code=409, detail="A medicine with this name already exists.")
    medicine = Medicine(**payload.model_dump())
    session.add(medicine)
    session.commit()
    session.refresh(medicine)
    return {
        "id": medicine.id,
        "name": medicine.name,
        "category": medicine.category,
        "unit": medicine.unit,
        "storage_conditions": medicine.storage_conditions,
    }


@app.get("/api/inventory")
def get_inventory(session: Session = Depends(get_db)) -> list[dict[str, Any]]:
    items = session.scalars(select(InventoryItem).order_by(InventoryItem.id)).unique()
    return [inventory_item_response(item) for item in items]


@app.post("/api/inventory", status_code=status.HTTP_201_CREATED)
def create_inventory_item(
    payload: InventoryCreate,
    session: Session = Depends(get_db),
) -> dict[str, Any]:
    hospital = session.get(Hospital, payload.hospital_id)
    if hospital is None:
        raise HTTPException(status_code=404, detail="Hospital not found.")
    medicine = session.get(Medicine, payload.medicine_id)
    if medicine is None:
        raise HTTPException(status_code=404, detail="Medicine not found.")
    existing = session.scalar(
        select(InventoryItem).where(
            InventoryItem.hospital_id == payload.hospital_id,
            InventoryItem.medicine_id == payload.medicine_id,
        )
    )
    if existing:
        raise HTTPException(
            status_code=409,
            detail="This medicine already has an inventory record at this hospital. Update it instead.",
        )
    batch_details = (payload.batch_number, payload.manufactured_on, payload.expires_on)
    if any(value is not None for value in batch_details) and not all(
        value is not None for value in batch_details
    ):
        raise HTTPException(
            status_code=422,
            detail="Batch number, manufacturing date, and expiry date must be provided together.",
        )
    if (
        payload.manufactured_on is not None
        and payload.expires_on is not None
        and payload.expires_on < payload.manufactured_on
    ):
        raise HTTPException(status_code=422, detail="Expiry date cannot be before manufacturing date.")

    item = InventoryItem(
        **payload.model_dump(exclude={"batch_number", "manufactured_on", "expires_on"})
    )
    session.add(item)
    session.flush()
    if (
        payload.batch_number is not None
        and payload.manufactured_on is not None
        and payload.expires_on is not None
    ):
        item.batches.append(
            Batch(
                batch_number=payload.batch_number,
                manufactured_on=payload.manufactured_on,
                expires_on=payload.expires_on,
                quantity=item.quantity,
            )
        )
    session.commit()
    session.refresh(item)
    return inventory_item_response(item)


@app.patch("/api/inventory/{item_id}")
def update_inventory_item(
    item_id: int,
    payload: InventoryUpdate,
    session: Session = Depends(get_db),
) -> dict[str, Any]:
    item = session.get(InventoryItem, item_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Inventory record not found.")
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=422, detail="Provide at least one inventory field to update.")
    if any(value is None for value in updates.values()):
        raise HTTPException(status_code=422, detail="Inventory values cannot be null.")
    for field, value in updates.items():
        setattr(item, field, value)
    session.commit()
    session.refresh(item)
    return inventory_item_response(item)


@app.post("/api/inventory/{item_id}/batches", status_code=status.HTTP_201_CREATED)
def create_batch(
    item_id: int,
    payload: BatchCreate,
    session: Session = Depends(get_db),
) -> dict[str, Any]:
    item = session.get(InventoryItem, item_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Inventory record not found.")
    if payload.expires_on < payload.manufactured_on:
        raise HTTPException(status_code=422, detail="Expiry date cannot be before manufacturing date.")
    existing = session.scalar(
        select(Batch).where(
            Batch.inventory_item_id == item.id,
            Batch.batch_number == payload.batch_number,
        )
    )
    if existing:
        raise HTTPException(status_code=409, detail="This batch number already exists.")
    batch = Batch(inventory_item_id=item.id, **payload.model_dump())
    session.add(batch)
    session.commit()
    session.refresh(batch)
    return {
        "id": batch.id,
        "inventory_item_id": batch.inventory_item_id,
        "batch_number": batch.batch_number,
        "manufactured_on": batch.manufactured_on.isoformat(),
        "expires_on": batch.expires_on.isoformat(),
        "quantity": batch.quantity,
    }


@app.post("/api/inventory/{item_id}/consumption", status_code=status.HTTP_201_CREATED)
def record_consumption(
    item_id: int,
    payload: ConsumptionCreate,
    response: Response,
    session: Session = Depends(get_db),
) -> dict[str, Any]:
    item = session.get(InventoryItem, item_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Inventory record not found.")
    if payload.recorded_on > date.today():
        raise HTTPException(status_code=422, detail="Consumption date cannot be in the future.")
    existing = session.scalar(
        select(ConsumptionRecord).where(
            ConsumptionRecord.inventory_item_id == item.id,
            ConsumptionRecord.recorded_on == payload.recorded_on,
        )
    )
    if existing:
        record = existing
        record.quantity_consumed = payload.quantity_consumed
        response.status_code = status.HTTP_200_OK
    else:
        record = ConsumptionRecord(inventory_item_id=item.id, **payload.model_dump())
        session.add(record)
    session.commit()
    session.refresh(record)
    return {
        "id": record.id,
        "inventory_item_id": record.inventory_item_id,
        "recorded_on": record.recorded_on.isoformat(),
        "quantity_consumed": record.quantity_consumed,
    }


@app.get("/api/transfers")
def get_transfers(session: Session = Depends(get_db)) -> list[dict[str, Any]]:
    items = list(session.scalars(select(InventoryItem)).unique())
    return recommend_transfers(items, date.today())


@app.get("/api/dashboard")
def dashboard(session: Session = Depends(get_db)) -> dict[str, Any]:
    return build_dashboard(session)


if (FRONTEND_DIR / "index.html").is_file():
    assets_dir = FRONTEND_DIR / "assets"
    if assets_dir.is_dir():
        app.mount(
            "/assets",
            StaticFiles(directory=assets_dir),
            name="assets",
        )

    @app.api_route(
        "/{full_path:path}",
        methods=["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        include_in_schema=False,
    )
    async def serve_frontend(full_path: str, request: Request):
        if request.method not in {"GET", "HEAD"}:
            raise HTTPException(status_code=404, detail="Not found.")
        if full_path == "api" or full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not found.")

        requested_file = (FRONTEND_DIR / full_path).resolve()
        if FRONTEND_DIR.resolve() in requested_file.parents and requested_file.is_file():
            return FileResponse(requested_file)

        return FileResponse(FRONTEND_DIR / "index.html")
