# PostgreSQL Database Design

## 1. Current demo schema
The running demo uses PostgreSQL and these five tables: `hospitals`, `medicines`, `inventory_items`, `batches`, and `consumption_records`. It has no application users, roles, permissions, audit log, or saved transfer proposals. Redistribution suggestions are calculated from current inventory and do not change stock.

The schema is created by the SQLAlchemy models in `API/main.py` or imported from `backups/medsupply.sql`. The current relationships are:

- `hospitals`: `id`, unique `name`, and `city`.
- `medicines`: `id`, unique `name`, `category`, `unit`, and `storage_conditions`.
- `inventory_items`: `id`, `hospital_id`, `medicine_id`, `quantity`, `minimum_stock`, `daily_consumption`, and `supplier_lead_time_days`.
- `batches`: `id`, `inventory_item_id`, `batch_number`, `manufactured_on`, `expires_on`, and `quantity`.
- `consumption_records`: `id`, `inventory_item_id`, `recorded_on`, and `quantity_consumed`.

The API is unauthenticated and provides access to all facilities. Use only a trusted local/demo network; do not expose it publicly or use it for real patient-care operations. Existing databases may still contain unused tables from a previous version; the application does not use or automatically delete them.

## 2. Future production design reference
The following is a possible production-oriented design, not the schema currently deployed by the demo. It includes concepts such as account permissions and approval records that are intentionally absent from the current application.

### Example facilities table
### `facilities`
- `id UUID PRIMARY KEY`
- `code VARCHAR(40) UNIQUE NOT NULL`
- `name VARCHAR(160) NOT NULL`
- `address TEXT`
- `latitude NUMERIC(9,6)`, `longitude NUMERIC(9,6)` (optional simulated routing)
- `is_active BOOLEAN NOT NULL DEFAULT TRUE`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`

### `medicines`
- `id UUID PRIMARY KEY`
- `code VARCHAR(60) UNIQUE NOT NULL`
- `name VARCHAR(200) NOT NULL`
- `generic_name VARCHAR(200)`
- `strength VARCHAR(80)`
- `dosage_form VARCHAR(80)`
- `base_unit VARCHAR(30) NOT NULL`
- `is_active BOOLEAN DEFAULT TRUE`

### `medicine_batches`
- `id UUID PRIMARY KEY`
- `facility_id UUID REFERENCES facilities NOT NULL`
- `medicine_id UUID REFERENCES medicines NOT NULL`
- `batch_number VARCHAR(100) NOT NULL`
- `manufactured_on DATE`
- `expires_on DATE NOT NULL`
- `quantity_on_hand NUMERIC(14,3) NOT NULL DEFAULT 0`
- `quantity_reserved NUMERIC(14,3) NOT NULL DEFAULT 0`
- `status VARCHAR(20) NOT NULL DEFAULT 'available'`
- `received_at TIMESTAMPTZ`
- `UNIQUE(facility_id, medicine_id, batch_number)`
- Check: quantities are non-negative and reserved <= on-hand.

### `consumption_records`
- `id UUID PRIMARY KEY`
- `facility_id UUID REFERENCES facilities NOT NULL`
- `medicine_id UUID REFERENCES medicines NOT NULL`
- `batch_id UUID REFERENCES medicine_batches` (nullable where source is aggregate)
- `consumed_on DATE NOT NULL`
- `quantity NUMERIC(14,3) NOT NULL CHECK (quantity > 0)`
- `source VARCHAR(30) NOT NULL`
- `created_at TIMESTAMPTZ DEFAULT now()`

### `supplier_lead_times`
- `id UUID PRIMARY KEY`
- `facility_id UUID REFERENCES facilities NOT NULL`
- `medicine_id UUID REFERENCES medicines NOT NULL`
- `lead_time_days INTEGER NOT NULL CHECK (lead_time_days >= 0)`
- `supplier_name VARCHAR(160)`
- `updated_at TIMESTAMPTZ DEFAULT now()`
- Unique facility/medicine/supplier combination as appropriate.

### `forecasts`
- `id UUID PRIMARY KEY`
- `facility_id UUID REFERENCES facilities NOT NULL`
- `medicine_id UUID REFERENCES medicines NOT NULL`
- `generated_at TIMESTAMPTZ NOT NULL`
- `method VARCHAR(80) NOT NULL`
- `history_start DATE`, `history_end DATE`
- `avg_daily_consumption NUMERIC(14,4)`
- `available_quantity NUMERIC(14,3)`
- `estimated_days_remaining NUMERIC(14,2)`
- `estimated_stockout_date DATE`
- `lead_time_days INTEGER`
- `risk_level VARCHAR(20) NOT NULL`
- `explanation JSONB NOT NULL`

### `expiry_risks`
- `id UUID PRIMARY KEY`
- `batch_id UUID REFERENCES medicine_batches NOT NULL`
- `calculated_at TIMESTAMPTZ NOT NULL`
- `expected_consumption_before_expiry NUMERIC(14,3)`
- `estimated_excess_quantity NUMERIC(14,3)`
- `risk_level VARCHAR(20) NOT NULL`
- `explanation JSONB NOT NULL`

### `procurement_recommendations`
Store facility, medicine, projected demand, lead time, safety stock, inbound quantity, recommended quantity, method, status and explanation.

## 3. Inventory calculations
- `available = quantity_on_hand - quantity_reserved`
- Do not allow negative on-hand or available quantities.
- Do not treat expired/quarantined batches as eligible stock.
- Reconcile balance from movements periodically.
- Use database transactions and row-level locking when changing stock.

## 4. Important indexes
- `medicine_batches(facility_id, medicine_id, expires_on)`
- `consumption_records(facility_id, medicine_id, consumed_on)`
- `stock_movements(batch_id, created_at)`
- `forecasts(facility_id, risk_level, generated_at)`

## 5. Data integrity
- Use foreign keys and check constraints.
- Use NUMERIC for medicine quantities where fractional units may occur.
- Store timestamps as `TIMESTAMPTZ` in UTC.
- Store expiry as `DATE`.
- Use Alembic migrations.
- Apply appropriate authorization and data-retention controls before any production deployment.

## 6. Seed/demo data
Create at least 3 facilities, 5 medicines, batches with varied expiry dates, daily consumption history for 30–90 days, supplier lead times and a scenario that demonstrates one stockout risk and one possible donor facility.
