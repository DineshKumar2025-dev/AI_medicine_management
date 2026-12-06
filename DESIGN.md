# UX and UI Design Specification

> Conceptual reference only. The current demo has no login, roles, approval actions, or stock-changing transfer workflow. Redistribution is recommendation-only.

## 1. Design principles
- Make risk and next action understandable at a glance.
- Show why a recommendation exists; do not present unexplained AI scores.
- Separate observation, recommendation and approval.
- Use consistent terms: on-hand, reserved, available, safety stock, lead time, batch and expiry.
- Keep high-risk states prominent but do not rely on color alone.
- Design desktop-first with responsive layouts for tablets and smaller screens.

## 2. Main navigation
1. Overview
2. Facilities
3. Inventory
4. Stockout Forecasts
5. Expiry Risks
6. Redistribution
7. Procurement
8. Reports
9. Administration (role-gated)
10. Audit Log (role-gated)

## 3. Dashboard
Top KPI cards:
- Facilities reporting
- Medicines monitored
- High stockout risks
- Batches at expiry risk
- Pending transfer approvals

Main sections:
- Stockout risk by forecast horizon (e.g. 3, 7, 14 days)
- Highest-risk facility/medicine list
- Expiry-risk batches
- Pending transfer proposals
- Recent inventory movements

Every widget should display its data freshness timestamp and selected filters.

## 4. Inventory screen
Recommended table columns:
- Medicine / code
- Facility
- Batch
- Available quantity
- Unit
- Reorder level / safety stock
- Expiry date
- Days to expiry
- Status

Use server-side pagination/filtering for larger data. Provide a clear empty state and distinguish zero stock from missing data.

## 5. Stockout forecast screen
Show:
- Facility and medicine
- Current available stock
- Average daily consumption
- Estimated days of stock
- Supplier lead time
- Estimated stockout date
- Risk category
- Forecast method and data window

Selecting a row opens a detail panel with the daily demand series, calculation, missing-data warnings and recommended actions.

## 6. Expiry screen
Group by expiry horizon (e.g. 0–30, 31–60, 61–90 days). Show batch quantity, expected usage before expiry, estimated excess and eligibility status. Avoid implying that all near-expiry stock is necessarily waste.

## 7. Redistribution workflow
Proposal detail must show:
- Donor and recipient facilities
- Medicine, batch and proposed quantity
- Donor stock before/after transfer
- Recipient stock before/after transfer
- Expiry date and estimated consumption before expiry
- Simulated distance/travel time if available
- Constraint checks and failed checks
- Explanation and data timestamp
- Approve / Reject actions with confirmation and reason

Do not show an “Execute transfer” action to ordinary viewers. For the demo, “Confirm simulated transfer” should be a distinct, authorized step after approval.

## 8. Procurement screen
Show projected demand during lead time, safety stock, eligible inbound stock, current available stock, recommended quantity and calculation details. Clearly label recommendations as draft.

## 9. Interaction and visual rules
- Use consistent status labels: Low risk, Medium risk, High risk, Critical, Data insufficient.
- Pair colors with text/icons.
- Confirm destructive or stock-changing actions.
- Disable actions when permission or validation checks fail; explain why.
- Use skeletons for loading, actionable error messages and useful empty states.
- Keep table columns compact; allow horizontal scrolling only when necessary.
- Ensure all controls have labels and keyboard focus states.

## 10. Responsive behavior
- Desktop: full sidebar and dense data tables.
- Tablet: collapsible sidebar, fewer visible columns, detail drawer.
- Mobile: cards or compact row summaries; approval details remain readable.
- Do not simply shrink desktop tables to illegible widths.

## 11. Accessibility
Target WCAG 2.2 AA where practical:
- Keyboard access for all workflows.
- Semantic headings and table headers.
- Sufficient text/background contrast.
- Focus indicators.
- Accessible form errors and status announcements.
- Never use color as the sole risk indicator.
