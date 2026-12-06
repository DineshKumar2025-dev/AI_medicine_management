# System Architecture

## 1. Architecture overview
Use a modular monolith for the MVP. It is simpler to build, test and deploy than microservices, while keeping domain boundaries clear.

```text
React + TypeScript UI
        |
        | JSON
        v
FastAPI application
  ├── Facility directory
  ├── Medicine catalogue
  ├── Inventory & stock movements
  ├── Consumption ingestion
  ├── Forecasting service
  ├── Expiry analysis service
  ├── Redistribution optimizer
  ├── Procurement planner
        |
        v
PostgreSQL
        |
        +---- Optional background worker / scheduler
        +---- Optional object storage for imported CSV files
        +---- Optional external integrations / MCP adapter
```

## 2. Backend module boundaries
- `facilities`: facility metadata and settings.
- `catalog`: medicines, units and policy metadata.
- `inventory`: batches, balances and movements.
- `consumption`: historical usage records and data import.
- `analytics`: stockout and expiry calculations.
- `redistribution`: donor-recipient matching and recommendations.
- `procurement`: suggested order quantities.

Keep business rules in services, not directly in route handlers.

## 3. Data flow
1. CSV or UI input is validated.
2. Valid records are persisted in a transaction.
3. Analytics reads normalized inventory and consumption.
4. Forecasting produces versioned prediction records.
5. Redistribution evaluates constraints and creates proposals.
6. Present suggestions for human review; recommendations do not change inventory.

## 4. Forecasting approach
Start with explainable baselines:
- Average daily consumption over a configurable recent window.
- Weighted moving average if recent demand should count more.
- Days of stock = available quantity / average daily consumption.
- Estimated stockout date = calculation date + days of stock.
- Reorder point = expected demand during lead time + safety stock.

Only introduce ML models after obtaining sufficient, representative history and a defensible evaluation dataset. Avoid claiming model accuracy from synthetic data.

## 5. Redistribution optimization
Candidate donor must:
- Have same medicine and compatible unit.
- Have eligible, non-expired, non-quarantined batch stock.
- Retain donor safety stock after transfer.
- Meet recipient demand before its predicted shortage.
- Meet configured transport/storage constraints.
- Have no conflicting pending reservation/transfer.

Suggested transfer quantity:
`min(recipient_required_qty, donor_available_qty - donor_safety_stock)`

For batch-level transfers, allocate earliest-expiry eligible stock first (FEFO), subject to policy. This formula is a starting point; apply facility-specific rules before production use.

## 6. Deployment
MVP:
- Frontend static hosting or same-origin deployment.
- FastAPI container/service.
- Managed PostgreSQL or local Docker PostgreSQL.
- HTTPS, secrets via environment/secret manager.
- Database migrations during deployment.
- Backups and structured logs.

## 7. Observability
Log endpoint, result and latency without recording credentials or sensitive secrets. Monitor forecast failures, import errors and stock transaction conflicts.

## 8. Architecture decisions
- Multi-facility data model in one database with facility-scoped rows for the MVP.
- Modular monolith before microservices.
- No login or authorization in the current local demo.
- Human review before any real-world stock transfer or procurement.
- Synthetic data only for the demo.
