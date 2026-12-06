# Product Requirements Document (PRD)

## 1. Product summary
**Working name:** Healthcare Medicine Supply Intelligence (HMSI)

HMSI is a multi-facility decision-support platform that uses inventory, batch/expiry and historical consumption data to predict medicine stockout risk, identify potentially avoidable expiry, recommend redistribution and estimate procurement needs.

The product is designed for a hackathon/demo using synthetic data. It does not replace a pharmacy information system, clinical decision-making, procurement authority or regulatory controls.

## 2. Problem statement
Facilities may experience medicine shortages while another nearby facility holds usable surplus. Limited cross-facility visibility, weak demand forecasting, expiry risk and procurement lead times can cause avoidable stockouts and wastage.

## 3. Goals
- Detect medicines at risk of stockout before stock reaches zero.
- Identify batches at risk of expiring before expected consumption.
- Recommend feasible transfers between facilities.
- Estimate replenishment requirements and procurement timing.
- Explain the evidence and assumptions behind recommendations.
- Provide a simple public demo interface across the seeded facilities.

## 4. Non-goals
- Patient diagnosis, prescribing or treatment recommendations.
- Automated medicine dispensing or physical transfer execution.
- Live integration with government health systems in the MVP.
- Autonomous purchase orders or payments.
- Use of patient-identifiable information.
- Claiming model predictions are clinically validated.
- Login, user accounts, role-based permissions, audit logs, and transfer approvals.

## 5. Users
The demo is intended for local evaluation by hospital inventory and procurement staff. It has no login or authorization; all API routes and facility data are available to callers who can reach the service. It must remain on a trusted local/demo network.

## 6. Core workflows
### 6.1 Inventory
1. User selects a facility.
2. User views medicine balances by batch.
3. User records inventory, batch or consumption data.
4. System updates on-hand and available quantities using validated transactions.

### 6.2 Stockout intelligence
1. System aggregates historical daily consumption.
2. It calculates a baseline demand estimate and days of stock remaining.
3. It considers safety stock and supplier lead time.
4. It assigns a risk level and estimated stockout date.
5. It explains the calculation and flags insufficient or stale data.

### 6.3 Expiry intelligence
1. System examines batch expiry dates and usable quantities.
2. It estimates consumption before expiry.
3. It identifies quantities potentially left over at expiry.
4. It flags batches for review and suggests eligible redistribution candidates.
5. It must not recommend stock that is expired, quarantined or otherwise unavailable.

### 6.4 Redistribution
1. Identify a receiving facility with predicted shortage.
2. Identify donor facilities with eligible surplus.
3. Calculate donor stock after retaining minimum/safety stock.
4. Check batch expiry, medicine identity, quantity, facility constraints and simulated travel time.
5. Display a transfer recommendation with reasons and assumptions.
6. Require human review before any real-world transfer; the recommendation does not update inventory.

### 6.5 Procurement
1. Estimate demand over the replenishment horizon.
2. Calculate projected stock position.
3. Calculate a recommendation from available stock and supplier lead time.
4. Recommend order quantity and suggested order date.
5. Require human review; no purchase order is sent automatically.

## 7. Functional requirements
| ID | Requirement | Priority |
|---|---|---|
| FR-01 | Display dashboard and inventory without login | Must |
| FR-02 | View inventory and intelligence across demo facilities | Must |
| FR-03 | Manage hospitals and medicine catalogue | Must |
| FR-04 | Maintain medicine catalogue and units | Must |
| FR-05 | Track stock by facility, medicine and batch | Must |
| FR-06 | Record inventory changes, batches and consumption history | Must |
| FR-07 | Import synthetic inventory and consumption data | Must |
| FR-08 | Calculate stockout risk and estimated days remaining | Must |
| FR-09 | Identify expiry-risk batches | Must |
| FR-10 | Generate donor/recipient transfer recommendations | Must |
| FR-11 | Keep recommendations informational; do not mutate stock | Must |
| FR-12 | Generate procurement recommendations | Should |
| FR-13 | Explain recommendation inputs and assumptions | Must |
| FR-14 | Dashboard filters and charts | Should |
| FR-15 | Export reports (CSV) | Could |
| FR-16 | External ERP/HMIS/MCP integrations | Later |

## 8. Non-functional requirements
- **Security:** no login or authorization in the demo; validate inputs and keep the service on a trusted local/demo network.
- **Privacy:** synthetic data only in demo; no patient information.
- **Reliability:** stock changes are transactional and protected against duplicate requests.
- **Explainability:** every prediction shows input window, method, data timestamp and assumptions.
- **Performance:** dashboard API target under 2 seconds for demo-scale data; forecasting may run asynchronously for larger datasets.
- **Accessibility:** keyboard navigation, visible focus, readable contrast, semantic labels.
- **Maintainability:** typed API contracts, migrations, automated tests and environment-based configuration.

## 9. Key metrics
- Number of predicted stockout risks by horizon.
- Number of high-risk medicines.
- Quantity of stock potentially at expiry risk.
- Number and value/quantity of feasible transfer proposals.
- Estimated shortage days avoided (scenario estimate only).
- Procurement quantity recommended.
- Percentage of recommendations with complete explanation and source data.

## 10. MVP acceptance criteria
- A seeded demo includes at least 3 facilities, 5 medicines, multiple batches and 30+ days of consumption history.
- A stockout-risk screen identifies a facility/medicine combination and displays the calculation.
- Expiry screen identifies at least one at-risk batch.
- Redistribution engine proposes a feasible donor/recipient quantity while preserving donor safety stock.
- Expired, quarantined or insufficient donor stock is excluded.
- No login is required to use the demo.
- Transfer recommendations do not alter inventory quantities.
- Any real-world transfer requires human review and facility procedures.
- The application clearly labels simulated data and model estimates.

## 11. Risks and mitigations
- Poor/incomplete consumption history → show data-quality warnings and use transparent baseline estimates.
- False forecasts → label estimates, display uncertainty and retain human review.
- Unsafe transfer recommendation → enforce batch, expiry, quantity and policy checks.
- Public API access → keep the unauthenticated demo on a trusted local network and use synthetic data only.
- Demo data mistaken for real data → visible “SIMULATED DATA” indicator.
