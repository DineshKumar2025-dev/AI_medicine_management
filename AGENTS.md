# AI and Automation Agents

## 1. Design principle
Use deterministic services for calculations and constraints. Use an LLM only to summarize structured results in plain language. The LLM must not invent quantities, override validation or authorize stock movement.

## 2. Logical agents/services
### A. Demand Forecasting Agent
Inputs: facility, medicine, daily consumption history, available stock, forecast horizon.
Outputs: demand estimate, average daily consumption, days remaining, estimated stockout date, method, data-quality flags.
Guardrails: no forecast when data is insufficient; never claim certainty.

### B. Expiry Risk Agent
Inputs: batch quantity, expiry date, expected consumption, batch status.
Outputs: expected consumption before expiry, estimated excess, risk level.
Guardrails: expired/quarantined batches are not transferable.

### C. Redistribution Matching Agent
Inputs: shortage candidates, donor inventory, safety stock, batch expiry, transport constraints.
Outputs: ranked feasible donor/recipient proposals and rejected-candidate reasons.
Guardrails: deterministic constraint checks; preserve donor safety stock; no autonomous approval.

### D. Procurement Planning Agent
Inputs: forecast demand, lead time, safety stock, available and inbound stock.
Outputs: recommended order quantity/date and explanation.
Guardrails: draft recommendation only; authorized human decides.

### E. Decision Explanation Agent
Inputs: validated structured result from the above services.
Outputs: concise explanation, contributing factors, assumptions and next action.
Guardrails: only describe supplied facts; do not create new stock values; label uncertainty and synthetic data.

## 3. Orchestration
1. Run deterministic data validation.
2. Calculate forecasts.
3. Calculate expiry risks.
4. Build eligible redistribution candidates.
5. Run hard constraints.
6. Rank feasible candidates.
7. Generate procurement alternatives.
8. Produce explanation from structured results.
9. Present to a human for review.

## 4. Tool permissions
- Forecasting: read inventory and consumption; write forecast result.
- Expiry: read batches and consumption; write risk result.
- Matching: read permitted facility inventory; create draft proposal only.
- Explanation: read structured result only.
- Approval/confirmation: normal authenticated human API workflow, never an LLM agent.

## 5. Evaluation
Measure forecast error on held-out time periods when real representative data becomes available. For synthetic data, test scenario behavior and do not claim real-world predictive accuracy. Track false positives, false negatives, feasibility rate and rejected recommendations.
