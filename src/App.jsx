import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowLeftRight,
  ArrowRight,
  Bell,
  Boxes,
  CalendarDays,
  Check,
  ChevronDown,
  CircleHelp,
  Download,
  FileText,
  LayoutDashboard,
  Menu,
  PackageCheck,
  Search,
  ShieldCheck,
  Sparkles,
  Truck,
  X,
} from "lucide-react";
import { getDashboard } from "./api.js";

const navigation = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Inventory", icon: Boxes, badge: null },
  { label: "AI predictions", icon: Activity },
  { label: "Expiry management", icon: CalendarDays, badge: null },
  { label: "Redistribution", icon: ArrowLeftRight },
  { label: "Procurement", icon: Truck, badge: null },
];

const pageDescriptions = {
  Overview: "A clear view of medicine availability across your network.",
  Inventory: "Track on-hand quantities, batches, and expiry dates across facilities.",
  "AI predictions": "Understand upcoming stockout risks before they affect care.",
  "Expiry management": "Spot at-risk batches early and put usable stock to work.",
  Redistribution: "Review safe, explainable transfer recommendations between hospitals.",
  Procurement: "Plan replenishment around demand, safety stock, and supplier lead time.",
};

function formatNumber(value) {
  return new Intl.NumberFormat("en-US").format(value ?? 0);
}

function formatDate(value) {
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function daysLabel(value) {
  return value === 1 ? "1 day" : `${value} days`;
}

function riskLabel(risk) {
  return risk === "high" ? "High risk" : risk === "medium" ? "Watch" : "On track";
}

function greetingForCurrentTime() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

function App() {
  const [activePage, setActivePage] = useState("Overview");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [selectedTransfer, setSelectedTransfer] = useState(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    let active = true;
    getDashboard()
      .then((dashboard) => {
        if (!active) return;
        setData(dashboard);
        setError("");
      })
      .catch((requestError) => {
        if (!active) return;
        setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const inventory = data?.inventory ?? [];
  const stockouts = data?.stockout_risks ?? [];
  const expiry = data?.expiry_risks ?? [];
  const transfers = data?.transfer_recommendations ?? [];
  const procurement = data?.procurement_recommendations ?? [];
  const visibleNavigation = navigation;
  const filterRows = (rows, fields) => {
    const term = query.trim().toLowerCase();
    return term
      ? rows.filter((row) => fields.some((field) => String(row[field] ?? "").toLowerCase().includes(term)))
      : rows;
  };

  const filteredInventory = useMemo(
    () => filterRows(inventory, ["medicine", "hospital", "batch_number"]),
    [inventory, query],
  );
  const filteredStockouts = useMemo(
    () => filterRows(stockouts, ["medicine", "hospital"]),
    [stockouts, query],
  );
  const filteredExpiry = useMemo(
    () => filterRows(expiry, ["medicine", "hospital", "batch_number"]),
    [expiry, query],
  );
  const filteredTransfers = useMemo(
    () => filterRows(transfers, ["medicine", "from_hospital", "to_hospital"]),
    [transfers, query],
  );
  const filteredProcurement = useMemo(
    () => filterRows(procurement, ["medicine", "hospital"]),
    [procurement, query],
  );

  function navigate(label) {
    setActivePage(label);
    setQuery("");
    setMobileNavOpen(false);
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNavOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><Activity size={21} strokeWidth={2.5} /></div>
          <span>med<span className="brand-light">supply</span></span>
          <button className="icon-button mobile-close" onClick={() => setMobileNavOpen(false)} aria-label="Close menu"><X size={18} /></button>
        </div>
        <div className="workspace-picker">
          <div className="workspace-avatar">HC</div>
          <div className="workspace-copy"><strong>HealthConnect</strong><span>Network workspace</span></div>
          <ChevronDown size={15} className="muted-icon" />
        </div>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {visibleNavigation.map(({ label, icon: Icon }) => {
            const badgeCount =
              label === "AI predictions"
                ? stockouts.length
                : label === "Redistribution"
                  ? transfers.length
                  : 0;
            return (
              <button
                key={label}
                className={`nav-item ${activePage === label ? "nav-active" : ""}`}
                onClick={() => navigate(label)}
              >
                <Icon size={18} strokeWidth={1.8} />
                <span>{label}</span>
                {badgeCount > 0 && <span className="nav-badge">{badgeCount}</span>}
              </button>
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="network-status"><span className="status-dot" /><span>Network systems healthy</span></div>
          <button className="nav-item support-item" onClick={() => setActivePage("Overview")}><CircleHelp size={18} /><span>Help & support</span></button>
          <div className="profile">
            <div className="profile-avatar">MS</div>
            <div className="profile-copy"><strong>Demo workspace</strong><span>Network-wide view</span></div>
          </div>
        </div>
      </aside>

      {mobileNavOpen && <button className="mobile-backdrop" onClick={() => setMobileNavOpen(false)} aria-label="Close navigation" />}

      <main className="main-content">
        <header className="topbar">
          <button className="icon-button mobile-menu" onClick={() => setMobileNavOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          <div className="breadcrumbs"><span>HealthConnect</span><span className="crumb-slash">/</span><strong>{activePage}</strong></div>
          <div className="topbar-actions">
            <div className="last-updated"><span className="status-dot" /> Live data <span className="topbar-divider">·</span> Just now</div>
            <button className="icon-button notification-button" aria-label="Notifications"><Bell size={18} /><i /></button>
            <div className="topbar-avatar">MS</div>
          </div>
        </header>

        <div className="page-wrap">
          <section className="page-heading">
            <div>
              <div className="eyebrow"><span className="eyebrow-dot" /> SUPPLY INTELLIGENCE</div>
              <h1>{activePage === "Overview" ? `${greetingForCurrentTime()}, there` : activePage}</h1>
              <p>{activePage === "Overview" ? "Here’s what’s happening across the hospital network today." : pageDescriptions[activePage]}</p>
            </div>
            <div className="heading-actions">
              <button className="button button-secondary" onClick={() => window.print()}><Download size={16} /> Export report</button>
              <button className="button button-primary" onClick={() => navigate("AI predictions")}><Sparkles size={16} /> View AI insights</button>
            </div>
          </section>

          {error ? (
            <div className="error-banner" role="alert">
              <div><strong>Unable to connect to the supply intelligence API.</strong><span>{error} Start the FastAPI service, then refresh.</span></div>
              <button className="button button-secondary" onClick={() => window.location.reload()}>Retry</button>
            </div>
          ) : loading ? (
            <LoadingState />
          ) : data ? (
            <>
              {activePage === "Overview" && <Overview data={data} stockouts={filteredStockouts} expiry={filteredExpiry} transfers={filteredTransfers} onNavigate={navigate} onSelectTransfer={setSelectedTransfer} />}
              {activePage === "Inventory" && <InventoryPage rows={filteredInventory} query={query} setQuery={setQuery} />}
              {activePage === "AI predictions" && <PredictionsPage rows={filteredStockouts} query={query} setQuery={setQuery} />}
              {activePage === "Expiry management" && <ExpiryPage rows={filteredExpiry} query={query} setQuery={setQuery} />}
              {activePage === "Redistribution" && <RedistributionPage rows={filteredTransfers} query={query} setQuery={setQuery} onSelect={setSelectedTransfer} />}
              {activePage === "Procurement" && <ProcurementPage rows={filteredProcurement} query={query} setQuery={setQuery} />}
            </>
          ) : null}
          <footer className="page-footer"><span>MedSupply Intelligence <span className="footer-dot">·</span> Decision support only</span><span>Demo data · Not for clinical use</span></footer>
        </div>
      </main>

      {selectedTransfer && <TransferModal transfer={selectedTransfer} onClose={() => setSelectedTransfer(null)} />}
    </div>
  );
}

function LoadingState() {
  return <div className="loading-grid" aria-label="Loading supply intelligence"><div className="skeleton skeleton-metrics" /><div className="skeleton skeleton-chart" /><div className="skeleton skeleton-list" /></div>;
}

function MetricCard({ label, value, icon: Icon, tint, trend, trendType, detail }) {
  return (
    <article className="metric-card">
      <div className="metric-top"><span>{label}</span><span className={`metric-icon ${tint}`}><Icon size={17} /></span></div>
      <div className="metric-value">{formatNumber(value)}</div>
      <div className="metric-detail">{trend && <span className={`metric-trend ${trendType}`}><ArrowDownRight size={14} />{trend}</span>}{detail}</div>
    </article>
  );
}

function SectionTitle({ title, subtitle, action, onAction }) {
  return <div className="section-title-row"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action && <button className="text-button" onClick={onAction}>{action}<ArrowRight size={15} /></button>}</div>;
}

function Overview({ data, stockouts, expiry, transfers, onNavigate, onSelectTransfer }) {
  const metrics = data.metrics;
  const visibleRisks = stockouts.slice(0, 4);
  const topTransfers = transfers.slice(0, 2);
  return (
    <>
      <section className="metric-grid">
        <MetricCard label="Network facilities" value={metrics.hospital_count} icon={ShieldCheck} tint="tint-blue" trend="All connected" trendType="neutral" detail="Across 4 locations" />
        <MetricCard label="Medicines tracked" value={metrics.medicine_count} icon={Boxes} tint="tint-violet" trend="Live inventory" trendType="neutral" detail="Across the network" />
        <MetricCard label="Stockout risks" value={metrics.stockout_risk_count} icon={Activity} tint="tint-red" trend="Needs attention" trendType="negative" detail="Within supplier lead time" />
        <MetricCard label="Units at expiry risk" value={metrics.expiry_risk_units} icon={CalendarDays} tint="tint-amber" trend="Potentially recoverable" trendType="positive" detail="In the next 90 days" />
      </section>

      <section className="insight-banner">
        <div className="insight-icon"><Sparkles size={18} /></div>
        <div className="insight-copy"><span>AI NETWORK INSIGHT</span><p>{transfers.length > 0 ? <>{transfers[0].to_hospital} may run short of <strong>{transfers[0].medicine}</strong> in {daysLabel(transfers[0].recipient_days_until_stockout)}. {transfers[0].from_hospital} has a compatible surplus; review a proposed <strong>{formatNumber(transfers[0].recommended_quantity)}-unit transfer</strong>.</> : "No immediate cross-network redistribution opportunities were identified."}</p></div>
        <button className="insight-link" onClick={() => onNavigate("Redistribution")}>Review recommendation <ArrowRight size={15} /></button>
      </section>

      <section className="overview-grid">
        <div className="panel risk-panel">
          <SectionTitle title="Predicted stockout risks" subtitle="Facilities nearing stockout relative to supplier lead time" action="All predictions" onAction={() => onNavigate("AI predictions")} />
          {visibleRisks.length ? <div className="risk-list">{visibleRisks.map((row) => <StockoutRow key={row.id} row={row} />)}</div> : <EmptyState title="No stockout risks" message="Current stock covers estimated supplier lead times." />}
          {stockouts.length > 4 && <button className="list-footer" onClick={() => onNavigate("AI predictions")}>View all {stockouts.length} predictions <ArrowRight size={14} /></button>}
        </div>
        <div className="panel network-panel">
          <SectionTitle title="Network health" subtitle="Current medicine availability" action="View inventory" onAction={() => onNavigate("Inventory")} />
          <div className="health-score"><div className="score-ring"><strong>{metrics.network_health}%</strong></div><div><strong className="health-label">Healthy coverage</strong><span>Based on stock, lead time and batch viability</span></div></div>
          <div className="health-bar"><span style={{ width: `${metrics.network_health}%` }} /></div>
          <div className="health-legend"><span><i className="legend-dot green" />On track <strong>{metrics.on_track_count}</strong></span><span><i className="legend-dot amber" />At risk <strong>{metrics.near_term_risk_count}</strong></span></div>
          <div className="network-note"><PackageCheck size={16} /><span>Forecasts use recent average daily consumption and supplier lead times.</span></div>
        </div>
      </section>

      <section className="panel transfer-panel">
        <SectionTitle title="Smart redistribution recommendations" subtitle="Potential transfers that may prevent a shortage and reduce waste" action="View all recommendations" onAction={() => onNavigate("Redistribution")} />
        {topTransfers.length ? <div className="transfer-grid">{topTransfers.map((row) => <TransferCard key={row.id} row={row} onSelect={() => onSelectTransfer(row)} />)}</div> : <EmptyState title="No transfer recommendations" message="We'll suggest a transfer when one facility has a viable surplus for another." />}
      </section>

      <section className="bottom-grid">
        <div className="panel expiry-panel">
          <SectionTitle title="Expiry watch" subtitle="Batches with stock at risk of expiring" action="Manage expiry" onAction={() => onNavigate("Expiry management")} />
          <div className="expiry-list">{expiry.slice(0, 3).map((row) => <ExpiryRow key={row.id} row={row} />)}</div>
          {!expiry.length && <EmptyState title="No at-risk batches" message="No current batches are projected to expire unused." />}
        </div>
        <div className="panel procurement-panel">
          <div className="small-panel-icon"><FileText size={17} /></div>
          <span className="mini-eyebrow">PROCUREMENT PLANNER</span>
          <h2>{formatNumber(metrics.procurement_count)} replenishment recommendations</h2>
          <p>Demand, safety stock and supplier lead time are combined to estimate the next purchase quantity.</p>
          <button className="button button-secondary" onClick={() => onNavigate("Procurement")}>Review purchase plan <ArrowRight size={15} /></button>
        </div>
      </section>
    </>
  );
}

function StockoutRow({ row }) {
  return (
    <div className="risk-row">
      <div className="medicine-avatar">{row.medicine.slice(0, 1)}</div>
      <div className="risk-main"><strong>{row.medicine}</strong><span>{row.hospital}</span></div>
      <div className="risk-stock"><strong>{formatNumber(row.current_quantity)} <small>{row.unit}</small></strong><span>at current use</span></div>
      <div className={`risk-days ${row.risk_level}`}><strong>{row.days_until_stockout == null ? "—" : daysLabel(row.days_until_stockout)}</strong><span>to stockout</span></div>
      <span className={`risk-pill ${row.risk_level}`}>{riskLabel(row.risk_level)}</span>
    </div>
  );
}

function TransferCard({ row, onSelect }) {
  return (
    <article className="transfer-card">
      <div className="transfer-card-top"><div className="transfer-medicine"><span className="medicine-avatar green-avatar">{row.medicine.slice(0, 1)}</span><div><strong>{row.medicine}</strong><span>{formatNumber(row.recommended_quantity)} {row.unit} recommended</span></div></div><span className="proposal-state"><span />Recommendation</span></div>
      <div className="transfer-route"><div><span className="route-label">FROM</span><strong>{row.from_hospital}</strong><span>{formatNumber(row.available_surplus)} {row.unit} estimated surplus</span></div><div className="route-arrow"><ArrowRight size={16} /></div><div><span className="route-label">TO</span><strong>{row.to_hospital}</strong><span>Stockout in {daysLabel(row.recipient_days_until_stockout)}</span></div></div>
      <div className="transfer-reason"><Sparkles size={14} /><span>{row.explanation}</span></div>
      <button className="review-button" onClick={onSelect}>View recommendation <ArrowRight size={15} /></button>
    </article>
  );
}

function ExpiryRow({ row }) {
  return <div className="expiry-row"><div className="expiry-indicator"><CalendarDays size={16} /></div><div className="expiry-main"><strong>{row.medicine}</strong><span>{row.hospital} <span className="inline-dot">·</span> Batch {row.batch_number}</span></div><div className="expiry-risk-qty"><strong>{formatNumber(row.at_risk_quantity)} {row.unit}</strong><span>at risk</span></div><span className="expiry-date">{daysLabel(row.days_to_expiry)}</span></div>;
}

function SearchToolbar({ query, setQuery, count, label = "items" }) {
  return <div className="table-toolbar"><div className="search-field"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search medicines or hospitals..." /></div><span className="table-count">{formatNumber(count)} {label}</span></div>;
}

function PageIntro({ eyebrow, title, description, icon: Icon }) {
  return <div className="page-intro"><div className="intro-icon"><Icon size={19} /></div><div><span className="mini-eyebrow">{eyebrow}</span><h2>{title}</h2><p>{description}</p></div></div>;
}

function InventoryPage({ rows, query, setQuery }) {
  return (
    <div className="panel data-panel">
      <PageIntro
        eyebrow="NETWORK INVENTORY"
        title="Medicine inventory"
        description="Track on-hand quantities, batches, manufacturing dates, and expiry dates across facilities."
        icon={Boxes}
      />
      <SearchToolbar query={query} setQuery={setQuery} count={rows.length} label="medicine records" />
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>MEDICINE</th>
              <th>HOSPITAL</th>
              <th>AVAILABLE</th>
              <th>BATCH DETAILS</th>
              <th>DAILY USE</th>
              <th>MIN. STOCK</th>
              <th>STATUS</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>
                  <strong className="table-medicine">{row.medicine}</strong>
                  <span className="table-sub">{row.category}</span>
                </td>
                <td>{row.hospital}</td>
                <td><strong>{formatNumber(row.current_quantity)} {row.unit}</strong></td>
                <td>
                  <div className="batch-details">
                    {row.batches.map((batch) => (
                      <div className="batch-detail" key={batch.batch_number}>
                        <strong>
                          {batch.batch_number} <span>({formatNumber(batch.quantity)} {row.unit})</span>
                        </strong>
                        <span>
                          Made {formatDate(batch.manufactured_on)} <i>·</i> Expires {formatDate(batch.expires_on)}
                        </span>
                      </div>
                    ))}
                  </div>
                </td>
                <td>{formatNumber(row.daily_consumption)} / day</td>
                <td>{formatNumber(row.minimum_stock)} {row.unit}</td>
                <td>
                  <span className={`table-status ${row.status}`}>
                    {row.status === "healthy" ? "Healthy" : "Reorder soon"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <EmptyState title="No matching inventory" message="Try a different search term." />}
      </div>
    </div>
  );
}

function PredictionsPage({ rows, query, setQuery }) {
  return <div className="panel data-panel"><PageIntro eyebrow="DEMAND FORECAST" title="Stockout predictions" description="Forecasts compare estimated days of stock with supplier lead time. They are decision support, not clinical advice." icon={Activity} /><SearchToolbar query={query} setQuery={setQuery} count={rows.length} label="risk signals" /><div className="table-scroll"><table><thead><tr><th>MEDICINE / FACILITY</th><th>AVAILABLE</th><th>DAILY USE</th><th>STOCK LASTS</th><th>LEAD TIME</th><th>RECOMMENDED ACTION</th><th>RISK</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td><strong className="table-medicine">{row.medicine}</strong><span className="table-sub">{row.hospital}</span></td><td>{formatNumber(row.current_quantity)} {row.unit}</td><td>{formatNumber(row.daily_consumption)} / day</td><td><strong>{row.days_until_stockout == null ? "No usage data" : daysLabel(row.days_until_stockout)}</strong></td><td>{daysLabel(row.supplier_lead_time_days)}</td><td>{row.recommended_action}</td><td><span className={`risk-pill ${row.risk_level}`}>{riskLabel(row.risk_level)}</span></td></tr>)}</tbody></table>{!rows.length && <EmptyState title="No predicted stockouts" message="Current stock is expected to cover all supplier lead times." />}</div></div>;
}

function ExpiryPage({ rows, query, setQuery }) {
  return <div className="panel data-panel"><PageIntro eyebrow="BATCH MONITORING" title="Expiry management" description="The forecast estimates what can be consumed before expiry and flags the remaining quantity for action." icon={CalendarDays} /><SearchToolbar query={query} setQuery={setQuery} count={rows.length} label="at-risk batches" /><div className="table-scroll"><table><thead><tr><th>MEDICINE / FACILITY</th><th>BATCH</th><th>ON HAND</th><th>EXPIRES IN</th><th>EXPECTED USE</th><th>AT-RISK QUANTITY</th><th>OPPORTUNITY</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td><strong className="table-medicine">{row.medicine}</strong><span className="table-sub">{row.hospital}</span></td><td>{row.batch_number}</td><td>{formatNumber(row.quantity)} {row.unit}</td><td><strong>{daysLabel(row.days_to_expiry)}</strong></td><td>{formatNumber(row.expected_consumption)} {row.unit}</td><td><strong className="text-amber">{formatNumber(row.at_risk_quantity)} {row.unit}</strong></td><td>{row.redistribution_opportunity ? <span className="table-status healthy">Transfer candidate</span> : <span className="table-sub">Monitor usage</span>}</td></tr>)}</tbody></table>{!rows.length && <EmptyState title="No at-risk batches" message="No current batches are projected to expire unused." />}</div></div>;
}

function RedistributionPage({ rows, query, setQuery, onSelect }) {
  return <div className="panel data-panel"><PageIntro eyebrow="NETWORK OPTIMIZATION" title="Redistribution recommendations" description="Review suggested transfers based on shortage risk, donor surplus, batch expiry, and expected use. Recommendations do not change inventory." icon={ArrowLeftRight} />  <div className="transfer-toolbar"><SearchToolbar query={query} setQuery={setQuery} count={rows.length} label="recommendations" /></div><div className="proposal-list">{rows.map((row) => <TransferCard key={row.id} row={row} onSelect={() => onSelect(row)} />)}</div>{!rows.length && <EmptyState title="No transfer recommendations" message="No feasible transfer opportunities were found from current network inventory." />}</div>;
}

function ProcurementPage({ rows, query, setQuery }) {
  return <div className="panel data-panel"><PageIntro eyebrow="REPLENISHMENT PLANNING" title="Procurement recommendations" description="Suggested order quantities are based on expected usage through lead time and a 14-day coverage buffer." icon={Truck} /><SearchToolbar query={query} setQuery={setQuery} count={rows.length} label="purchase recommendations" /><div className="table-scroll"><table><thead><tr><th>MEDICINE / FACILITY</th><th>ON HAND</th><th>DAILY USE</th><th>SUPPLIER LEAD</th><th>SAFETY STOCK</th><th>SUGGESTED ORDER</th><th>STATUS</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td><strong className="table-medicine">{row.medicine}</strong><span className="table-sub">{row.hospital}</span></td><td>{formatNumber(row.current_quantity)} {row.unit}</td><td>{formatNumber(row.daily_consumption)} / day</td><td>{daysLabel(row.supplier_lead_time_days)}</td><td>{formatNumber(row.minimum_stock)} {row.unit}</td><td><strong>{formatNumber(row.suggested_order_quantity)} {row.unit}</strong></td><td><span className="table-status watch">Plan order</span></td></tr>)}</tbody></table>{!rows.length && <EmptyState title="No purchase recommendations" message="Current inventory meets estimated replenishment targets." />}</div></div>;
}

function EmptyState({ title, message }) {
  return <div className="empty-state"><div><Check size={17} /></div><strong>{title}</strong><span>{message}</span></div>;
}

function TransferModal({ transfer, onClose }) {
  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="transfer-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <button className="icon-button modal-close" onClick={onClose} aria-label="Close recommendation"><X size={19} /></button>
        <div className="modal-icon"><ArrowLeftRight size={20} /></div><span className="mini-eyebrow">SUGGESTED REDISTRIBUTION</span>
        <h2 id="modal-title">Transfer recommendation</h2>
        <p className="modal-subtitle">This is decision support only. Viewing a recommendation does not change inventory or initiate a transfer.</p>
        <div className="modal-route"><div><span>FROM FACILITY</span><strong>{transfer.from_hospital}</strong><small>{formatNumber(transfer.available_surplus)} {transfer.unit} estimated surplus</small></div><ArrowRight size={18} /><div><span>TO FACILITY</span><strong>{transfer.to_hospital}</strong><small>Predicted shortage in {daysLabel(transfer.recipient_days_until_stockout)}</small></div></div>
        <div className="modal-quantity"><span>{transfer.medicine}</span><strong>{formatNumber(transfer.recommended_quantity)} <small>{transfer.unit}</small></strong></div>
        <div className="explanation-box"><Sparkles size={16} /><div><strong>Why this transfer is suggested</strong><p>{transfer.explanation}</p><p className="batch-note">Batch {transfer.batch_number} · Expires in {daysLabel(transfer.batch_days_to_expiry)} · Approx. {formatNumber(transfer.recipient_daily_consumption)} {transfer.unit}/day recipient usage</p></div></div>
        <div className="handling-note"><ShieldCheck size={16} /><span>Verify storage conditions, cold-chain requirements, and local facility procedures before any real-world action.</span></div>
        <button className="button button-secondary modal-done" onClick={onClose}>Close recommendation <Check size={16} /></button>
      </section>
    </div>
  );
}

export default App;
