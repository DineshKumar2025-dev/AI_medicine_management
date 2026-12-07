# REST API Specification

Base path: `/api`

This demo has no login or authorization. All routes are open to callers that can reach the API; keep it on a trusted local/demo network and do not expose it publicly.

## 1. Health and facilities
| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Check API/database connectivity |
| GET | `/hospitals` | List hospitals |
| POST | `/hospitals` | Add a hospital |

## 2. Catalogue and inventory
| Method | Path | Purpose |
|---|---|---|
| GET | `/medicines` | Search medicine catalogue |
| POST | `/medicines` | Create catalogue item |
| GET | `/inventory` | List inventory and batch details |
| POST | `/inventory` | Create an inventory record |
| PATCH | `/inventory/{item_id}` | Update an inventory record |
| POST | `/inventory/{item_id}/batches` | Add a batch |
| POST | `/inventory/{item_id}/consumption` | Record consumption |

When creating inventory, `batch_number`, `manufactured_on`, and `expires_on` may be supplied together to save the initial batch atomically with the stock record. Its batch quantity is set to the on-hand quantity. Existing clients may omit all three fields.

Consumption is stored as one daily total per inventory record and date. Posting a new date returns `201`; posting an existing date replaces that day's value and returns `200`. Consumption history does not change the on-hand quantity.

## 3. Intelligence
| Method | Path | Purpose |
|---|---|---|
| GET | `/dashboard` | Return inventory, all stockout prediction levels, expiry risks, transfer suggestions and procurement recommendations |
| GET | `/transfers` | Return current redistribution suggestions |

Prediction rows include estimated stockout date, lead-time gap, and estimated quantity needed to cover that gap where consumption data is available. The demo classifies Critical at 3 or fewer stock days, High through supplier lead time, Watch within lead time plus 3 days or below minimum stock, and Healthy otherwise.

## 4. Common response shapes
Success:
```json
{ "data": {}, "meta": { "request_id": "..." } }
```
Error:
```json
{
  "error": {
    "code": "INSUFFICIENT_STOCK",
    "message": "The requested quantity exceeds eligible available stock.",
    "details": {}
  },
  "meta": { "request_id": "..." }
}
```

## 5. Status codes
- `200` successful read/update
- `201` created
- `202` accepted for background processing
- `400` invalid business request
- `404` missing resource
- `409` state/stock conflict
- `422` validation error
- `429` rate limited
- `500` unexpected server error

## 6. API rules
- Validate all input with Pydantic.
- Add pagination, sorting allowlists and filters to list endpoints.
- Use idempotency keys for import/transfer confirmation where duplicate submissions are possible.
- Do not expose internal exception traces to clients.
- Keep this API on a trusted local/demo network; it has no authentication or authorization.
- Document endpoints using FastAPI OpenAPI.
