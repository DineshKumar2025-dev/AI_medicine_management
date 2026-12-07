# MedSupply Intelligence

A demo decision-support platform for multi-hospital medicine inventory, stockout forecasting, expiry risk, redistribution proposals, and procurement planning.

## Run with Docker Compose

1. Copy `.env.example` to `.env` and set a unique, strong URL-safe value for `POSTGRES_PASSWORD` and a unique, strong value for `PGADMIN_DEFAULT_PASSWORD`; Compose will refuse to start while either is empty.
2. From the repository root, run `docker compose up --build`.
3. Open the dashboard at <http://localhost:5173>.
4. Open the FastAPI documentation at <http://localhost:8000/docs>.
5. Open pgAdmin at <http://localhost:5050> and sign in with `PGADMIN_DEFAULT_EMAIL` and `PGADMIN_DEFAULT_PASSWORD` from `.env`. The **MedSupply PostgreSQL** server is pre-registered; connect to it with `POSTGRES_PASSWORD` from `.env` when prompted.

PostgreSQL creates the database named by `POSTGRES_DB`; the API creates its tables and inserts simulated inventory the first time it starts. PostgreSQL data is kept in the `postgres_data` volume, and pgAdmin's saved server connection is kept in `pgadmin_data`. The pre-registered pgAdmin connection uses the default database name and user in `.env.example`; if you change `POSTGRES_DB` or `POSTGRES_USER`, also update `pgadmin/servers.json`.

Compose publishes the database, API, frontend, and pgAdmin ports on loopback only. The API has no authentication or authorization, so this demo must not be exposed publicly; add production-grade access controls before deploying beyond a trusted local environment.

To browse the data in pgAdmin, expand **Servers → MedSupply PostgreSQL → Databases → medsupply → Schemas → public → Tables**. Refresh the Tables node after the API starts.

If you installed PostgreSQL and desktop pgAdmin directly on Windows instead of using Compose, import `pgadmin/servers.local.json` through pgAdmin's **Import/Export Servers** tool. It connects to the default `postgres` maintenance database at `localhost`, so it works before `medsupply` exists. Enter the PostgreSQL password from `.env` when connecting. If needed, create a database named `medsupply` in pgAdmin, then set `POSTGRES_DB=medsupply` in `.env`.

## Run services locally

The API reads `DATABASE_URL` and `SEED_DEMO_DATA` from the root `.env` file. To use PostgreSQL locally, start the Compose database and pgAdmin, then run the backend and frontend in separate terminals:

```powershell
Copy-Item .env.example .env
docker compose up -d db pgadmin
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r API\requirements.txt
npm run api
```

In another terminal:

```powershell
npm install
npm run dev
```

Alternatively, double-click `run-api.bat` to start the Python backend. The API connects to the PostgreSQL URL in `.env`; keep the database service running. For local API runs, connect to PostgreSQL at `localhost:5432` (the Compose-hosted pgAdmin connection uses the internal host `db`).

## Keyboard shortcuts

Use **Alt+1** through **Alt+6** to open the corresponding dashboard page:

| Shortcut | Page |
| --- | --- |
| Alt+1 | Overview |
| Alt+2 | Inventory |
| Alt+3 | AI predictions |
| Alt+4 | Expiry management |
| Alt+5 | Redistribution |
| Alt+6 | Procurement |

Shortcuts are ignored while focus is in a text field or while a dialog is open.

Set `SEED_DEMO_DATA=false` in `.env` to start with an empty business database. Use the interactive API at <http://localhost:8000/docs>:

- `GET /api/inventory` reads saved inventory and batch details.
- `POST /api/hospitals` and `POST /api/medicines` add lookup records.
- `POST /api/inventory` creates an inventory record; `PATCH /api/inventory/{item_id}` updates its quantity or thresholds.
- `POST /api/inventory/{item_id}/batches` and `/consumption` save batch and consumption history.
- `GET /api/dashboard` returns forecasts calculated from the saved data.
- `GET /api/transfers` returns current redistribution recommendations.

The Inventory screen supports adding facilities and medicines, assigning stock, editing quantities and thresholds, adding batch/expiry details, and recording daily consumption for forecasting. Consumption history does not automatically change on-hand stock; batch quantities are recorded as part of the current inventory total.

The application requires PostgreSQL and will not start with a SQLite URL or without `DATABASE_URL`. It does not use SQLite at runtime; the old `medsupply.db` was read only to create the one-time PostgreSQL import file below.
The demo has no login or authorization; API endpoints are open to anyone who can reach the service. Run it only in a trusted local/demo environment and do not expose it publicly or use it for real patient-care operations.

### Import the old `medsupply.db` data in pgAdmin

`backups/medsupply.sql` is a PostgreSQL SQL export of the old SQLite demo data; the application itself does not use SQLite. In pgAdmin, create a **new empty database** (for example, `medsupply_import`), open its Query Tool, load this `.sql` file, and execute it. Then set `SEED_DEMO_DATA=false` and point `DATABASE_URL` in `.env` to that database before starting the API.

This is a pgAdmin-executable SQL export, not pgAdmin's native custom-format `.backup` archive. After importing and starting the app, create a native archive through pgAdmin by right-clicking the database and choosing **Backup**. The original `medsupply.db` is left untouched.

## Demo behavior

- Analytical tables support combined search, facility/medicine/status filters, date ranges where applicable, sortable columns, sticky headers, and 10/25/50/100-row pagination. The inventory page summarizes total, low-stock, healthy, and expiry-risk records.
- Prediction risk labels use a transparent demo rule: Critical at 3 or fewer stock days; High when stock is projected to run out by supplier lead time; Watch within lead time plus 3 days or below minimum; Healthy otherwise.
- Procurement quantity is calculated as `ceil(daily use × (supplier lead time + 14 coverage days)) + minimum stock − on-hand − eligible incoming`. The 14-day coverage and minimum stock are separate inputs; incoming stock is not currently modeled.
- Forecasts estimate days of stock from a rolling 30-day average of recorded consumption and flag inventory that may not last through supplier lead time.
- Expiry risk uses batch quantities, expiry dates, and a first-expiry-first-out consumption estimate.
- Transfer recommendations are constrained by projected recipient need, donor surplus, one assumed transit day, and consumption before batch expiry.
- Recommendations do not change inventory; any real transfer must be reviewed and completed through facility procedures.
- Procurement quantities cover supplier lead time plus a 14-day buffer and minimum stock.
- The app never triggers real-world medicine movement; redistribution recommendations are for decision support only.

This simulated demo is operational decision support only, not clinical advice or a substitute for facility policies. Verify batch traceability, storage conditions, cold-chain needs, local regulation, and human review before any real-world action.
