import { useEffect, useRef, useState } from "react";
import Tooltip from "bootstrap/js/dist/tooltip";
import {
  Activity,
  ArrowDownRight,
  ArrowLeftRight,
  ArrowRight,
  Bell,
  Boxes,
  CalendarDays,
  Check,
  ClipboardPlus,
  ChevronDown,
  CircleHelp,
  Download,
  FileText,
  LayoutDashboard,
  Menu,
  PackagePlus,
  Pencil,
  Plus,
  PackageCheck,
  ShieldCheck,
  Sparkles,
  Truck,
  X,
} from "lucide-react";
import DataTable from "./DataTable.jsx";
import NetworkFilters from "./NetworkFilters.jsx";
import {
  createBatch,
  createHospital,
  createInventory,
  createMedicine,
  getDashboard,
  getHospitals,
  getMedicines,
  recordConsumption,
  updateInventory,
} from "./api.js";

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
  return ({
    critical: "Critical",
    high: "High risk",
    watch: "Watch",
    medium: "Watch",
    healthy: "Healthy",
    low: "Healthy",
  })[risk] ?? "On track";
}

function riskClass(risk) {
  if (risk === "medium") return "watch";
  if (risk === "healthy") return "low";
  return risk;
}

function greetingForCurrentTime() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

function filterNetworkRows(rows, facility, medicine, facilityFields = ["hospital"]) {
  return rows.filter((row) => (
    (!facility || facilityFields.some((field) => row[field] === facility))
    && (!medicine || row.medicine === medicine)
  ));
}

function App() {
  const [activePage, setActivePage] = useState("Overview");
  const [pageFocusRequest, setPageFocusRequest] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedTransfer, setSelectedTransfer] = useState(null);
  const [selectedPrediction, setSelectedPrediction] = useState(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [referenceData, setReferenceData] = useState({ hospitals: [], medicines: [] });
  const [selectedFacility, setSelectedFacility] = useState("");
  const [selectedMedicine, setSelectedMedicine] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const appShellRef = useRef(null);
  const pageHeadingRef = useRef(null);

  function navigate(label) {
    setActivePage(label);
    setMobileNavOpen(false);
    setPageFocusRequest((request) => request + 1);
  }

  useEffect(() => {
    let active = true;
    Promise.all([getDashboard(), getHospitals(), getMedicines()])
      .then(([dashboard, hospitals, medicines]) => {
        if (!active) return;
        setData(dashboard);
        setReferenceData({ hospitals, medicines });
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
  }, [reloadKey]);

  useEffect(() => {
    if (pageFocusRequest > 0) pageHeadingRef.current?.focus();
  }, [pageFocusRequest]);

  useEffect(() => {
    const appShell = appShellRef.current;
    if (!appShell) return undefined;

    const tooltips = new Tooltip(appShell, {
      selector: "button:not(:disabled)",
      title(element) {
        return element.getAttribute("aria-label")
          || element.getAttribute("title")
          || element.textContent.replace(/\s+/g, " ").trim();
      },
    });

    return () => tooltips.dispose();
  }, []);

  useEffect(() => {
    function handlePageShortcut(event) {
      if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (!/^Digit[1-6]$/.test(event.code)) return;

      const focusedElement = document.activeElement;
      if (
        focusedElement instanceof HTMLElement
        && (focusedElement.isContentEditable || focusedElement.matches("input, textarea, select, [role='textbox']"))
      ) {
        return;
      }
      if (document.querySelector('[aria-modal="true"]')) return;

      const page = navigation[Number(event.code.slice(-1)) - 1];
      if (!page) return;

      event.preventDefault();
      navigate(page.label);
    }

    window.addEventListener("keydown", handlePageShortcut);
    return () => window.removeEventListener("keydown", handlePageShortcut);
  }, []);

  function refreshData() {
    setReloadKey((key) => key + 1);
  }

  const inventory = data?.inventory ?? [];
  const predictions = data?.stockout_predictions ?? [];
  const stockouts = data?.stockout_risks ?? [];
  const expiry = data?.expiry_risks ?? [];
  const transfers = data?.transfer_recommendations ?? [];
  const procurement = data?.procurement_recommendations ?? [];
  const visibleNavigation = navigation;
  const filteredInventory = filterNetworkRows(inventory, selectedFacility, selectedMedicine);
  const filteredPredictions = filterNetworkRows(predictions, selectedFacility, selectedMedicine);
  const filteredStockouts = filterNetworkRows(stockouts, selectedFacility, selectedMedicine);
  const filteredExpiry = filterNetworkRows(expiry, selectedFacility, selectedMedicine);
  const filteredTransfers = filterNetworkRows(
    transfers,
    selectedFacility,
    selectedMedicine,
    ["from_hospital", "to_hospital"],
  );
  const filteredProcurement = filterNetworkRows(procurement, selectedFacility, selectedMedicine);
  const hasNetworkFilters = Boolean(selectedFacility || selectedMedicine);
  const networkFilterKey = `${selectedFacility}\u0000${selectedMedicine}`;
  const overviewData = hasNetworkFilters && data
    ? {
      ...data,
      metrics: {
        ...data.metrics,
        hospital_count: new Set(filteredInventory.map((row) => row.hospital)).size,
        medicine_count: new Set(filteredInventory.map((row) => row.medicine)).size,
        stockout_risk_count: filteredStockouts.filter((row) => ["critical", "high"].includes(row.risk_level)).length,
        near_term_risk_count: filteredStockouts.length,
        expiry_risk_units: filteredExpiry.reduce((total, row) => total + row.at_risk_quantity, 0),
        procurement_count: filteredProcurement.length,
        network_health: filteredInventory.length
          ? Math.round(filteredInventory.filter((row) => row.status === "healthy").length / filteredInventory.length * 100)
          : 100,
        on_track_count: filteredInventory.filter((row) => row.status === "healthy").length,
      },
    }
    : data;

  return (
    <div className="app-shell" ref={appShellRef}>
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
          {visibleNavigation.map(({ label, icon: Icon }, index) => {
            const badgeCount =
              label === "AI predictions"
                ? filteredStockouts.length
                : label === "Redistribution"
                  ? filteredTransfers.length
                  : 0;
            return (
              <button
                key={label}
                className={`nav-item ${activePage === label ? "nav-active" : ""}`}
                onClick={() => navigate(label)}
                aria-keyshortcuts={`Alt+${index + 1}`}
                title={label}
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
          <button className="nav-item support-item" onClick={() => navigate("Overview")}><CircleHelp size={18} /><span>Help & support</span></button>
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
              <h1 ref={pageHeadingRef} tabIndex={-1}>{activePage === "Overview" ? `${greetingForCurrentTime()}, there` : activePage}</h1>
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
              <NetworkFilters
                facilities={referenceData.hospitals.map((hospital) => hospital.name)}
                medicines={referenceData.medicines.map((medicine) => medicine.name)}
                facility={selectedFacility}
                medicine={selectedMedicine}
                onFacilityChange={setSelectedFacility}
                onMedicineChange={setSelectedMedicine}
                onReset={() => {
                  setSelectedFacility("");
                  setSelectedMedicine("");
                }}
              />
              {activePage === "Overview" && <Overview data={overviewData} stockouts={filteredStockouts} expiry={filteredExpiry} transfers={filteredTransfers} onNavigate={navigate} onSelectTransfer={setSelectedTransfer} />}
              {activePage === "Inventory" && <InventoryPage rows={filteredInventory} expiryRisks={filteredExpiry} hospitals={referenceData.hospitals} medicines={referenceData.medicines} filterKey={networkFilterKey} onSaved={refreshData} />}
              {activePage === "AI predictions" && <PredictionsPage rows={filteredPredictions} filterKey={networkFilterKey} onSelect={setSelectedPrediction} />}
              {activePage === "Expiry management" && <ExpiryPage rows={filteredExpiry} filterKey={networkFilterKey} />}
              {activePage === "Redistribution" && <RedistributionPage rows={filteredTransfers} filterKey={networkFilterKey} onSelect={setSelectedTransfer} />}
              {activePage === "Procurement" && <ProcurementPage rows={filteredProcurement} filterKey={networkFilterKey} />}
            </>
          ) : null}
          <footer className="page-footer"><span>MedSupply Intelligence <span className="footer-dot">·</span> Decision support only</span><span>Demo data · Not for clinical use</span></footer>
        </div>
      </main>

      {selectedTransfer && <TransferModal transfer={selectedTransfer} onClose={() => setSelectedTransfer(null)} />}
      {selectedPrediction && <PredictionModal prediction={selectedPrediction} onClose={() => setSelectedPrediction(null)} />}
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
        <MetricCard label="Network facilities" value={metrics.hospital_count} icon={ShieldCheck} tint="tint-blue" trend="All connected" trendType="neutral" detail={`Across ${formatNumber(metrics.hospital_count)} ${metrics.hospital_count === 1 ? "location" : "locations"}`} />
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
      <div className={`risk-days ${riskClass(row.risk_level)}`}><strong>{row.days_until_stockout == null ? "—" : daysLabel(row.days_until_stockout)}</strong><span>to stockout</span></div>
      <span className={`risk-pill ${riskClass(row.risk_level)}`}>{riskLabel(row.risk_level)}</span>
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

function PageIntro({ eyebrow, title, description, icon: Icon }) {
  return <div className="page-intro"><div className="intro-icon"><Icon size={19} /></div><div><span className="mini-eyebrow">{eyebrow}</span><h2>{title}</h2><p>{description}</p></div></div>;
}

function InventoryPage({ rows, expiryRisks, hospitals, medicines, filterKey, onSaved }) {
  const [dialog, setDialog] = useState(null);
  const lowStockCount = rows.filter((row) => row.status === "reorder_soon").length;
  const healthyCount = rows.filter((row) => row.status === "healthy").length;
  const columns = [
    { key: "medicine", label: "Medicine", render: (row) => <><strong className="table-medicine">{row.medicine}</strong><span className="table-sub">{row.category}</span></> },
    { key: "hospital", label: "Facility" },
    { key: "current_quantity", label: "On hand", align: "right", render: (row) => <strong>{formatNumber(row.current_quantity)} {row.unit}</strong> },
    { key: "batch_number", label: "Batch details", sortable: false, render: (row) => <div className="batch-details">{row.batches.map((batch) => <div className="batch-detail" key={batch.batch_number}><strong>{batch.batch_number} <span>({formatNumber(batch.quantity)} {row.unit})</span></strong><span>Made {formatDate(batch.manufactured_on)} <i>·</i> Expires {formatDate(batch.expires_on)}</span></div>)}</div> },
    { key: "daily_consumption", label: "Daily use", align: "right", render: (row) => `${formatNumber(row.daily_consumption)} / day` },
    { key: "minimum_stock", label: "Min. stock", align: "right", render: (row) => `${formatNumber(row.minimum_stock)} ${row.unit}` },
    { key: "nearest_expiry", label: "Nearest expiry", sortValue: (row) => row.batches[0]?.expires_on ?? "", render: (row) => row.batches[0] ? formatDate(row.batches[0].expires_on) : "—" },
    { key: "status", label: "Status", render: (row) => <span className={`table-status ${row.status}`}>{row.status === "healthy" ? "Healthy" : "Low stock"}</span> },
    { key: "actions", label: "Actions", sortable: false, render: (row) => <div className="table-actions"><button className="table-action" onClick={() => setDialog({ mode: "edit", item: row })} aria-label={`Edit ${row.medicine} stock at ${row.hospital}`}><Pencil size={13} /> Edit</button><button className="table-action" onClick={() => setDialog({ mode: "batch", item: row })} aria-label={`Add batch for ${row.medicine} at ${row.hospital}`}><PackagePlus size={13} /> Batch</button><button className="table-action" onClick={() => setDialog({ mode: "consumption", item: row })} aria-label={`Record consumption for ${row.medicine} at ${row.hospital}`}><ClipboardPlus size={13} /> Use</button></div> },
  ];

  return (
    <div className="panel data-panel">
      <PageIntro
        eyebrow="NETWORK INVENTORY"
        title="Medicine inventory"
        description="Add facilities, medicines and stock; update quantities, batches and consumption history."
        icon={Boxes}
      />
      <div className="inventory-management">
        <div className="inventory-action-group">
          <button className="button button-secondary" onClick={() => setDialog({ mode: "hospital" })}><Plus size={14} /> Add facility</button>
          <button className="button button-secondary" onClick={() => setDialog({ mode: "medicine" })}><Plus size={14} /> Add medicine</button>
          <button className="button button-primary" disabled={!hospitals.length || !medicines.length} onClick={() => setDialog({ mode: "inventory" })}><Plus size={14} /> Add stock</button>
        </div>
        {(!hospitals.length || !medicines.length) && <span className="inventory-help">Add a facility and medicine before creating stock.</span>}
      </div>
      <div className="inventory-summary-grid">
        <MetricCard label="Medicine records" value={rows.length} icon={Boxes} tint="tint-blue" detail="Across all facilities" />
        <MetricCard label="Low stock" value={lowStockCount} icon={Activity} tint="tint-red" detail="Require attention" />
        <MetricCard label="Healthy stock" value={healthyCount} icon={PackageCheck} tint="tint-violet" detail="Above reorder levels" />
        <MetricCard label="Expiring batches" value={expiryRisks.length} icon={CalendarDays} tint="tint-amber" detail="Need review" />
      </div>
      <DataTable
        rows={rows}
        columns={columns}
        filterKey={filterKey}
        searchFields={["medicine", "hospital", "batch_number"]}
        statusKey="status"
        statusOptions={[{ value: "reorder_soon", label: "Low stock" }, { value: "healthy", label: "Healthy" }]}
        dateKey={(row) => row.batches[0]?.expires_on}
        emptyMessage="No inventory records match these filters."
      />
      {dialog && (
        <InventoryDialog
          dialog={dialog}
          hospitals={hospitals}
          medicines={medicines}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            onSaved();
          }}
        />
      )}
    </div>
  );
}

function InventoryDialog({ dialog, hospitals, medicines, onClose, onSaved }) {
  const { mode, item } = dialog;
  const today = new Date();
  const todayValue = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const [values, setValues] = useState(() => {
    if (mode === "hospital") return { name: "", city: "" };
    if (mode === "medicine") return { name: "", category: "", unit: "", storage_conditions: "" };
    if (mode === "inventory") {
      return {
        hospital_id: hospitals[0]?.id ?? "",
        medicine_id: medicines[0]?.id ?? "",
        quantity: "0",
        minimum_stock: "0",
        daily_consumption: "0",
        supplier_lead_time_days: "0",
        batch_number: "",
        manufactured_on: todayValue,
        expires_on: "",
      };
    }
    if (mode === "edit") {
      return {
        quantity: String(item.current_quantity),
        minimum_stock: String(item.minimum_stock),
        daily_consumption: String(item.daily_consumption),
        supplier_lead_time_days: String(item.supplier_lead_time_days),
      };
    }
    if (mode === "batch") {
      return {
        batch_number: "",
        manufactured_on: todayValue,
        expires_on: "",
        quantity: "0",
      };
    }
    return { recorded_on: todayValue, quantity_consumed: "0" };
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const titles = {
    hospital: "Add healthcare facility",
    medicine: "Add medicine",
    inventory: "Add medicine stock",
    edit: "Update inventory",
    batch: "Add batch details",
    consumption: "Record daily consumption",
  };

  function updateField(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (mode === "hospital") {
        await createHospital({
          name: values.name.trim(),
          city: values.city.trim(),
        });
      } else if (mode === "medicine") {
        await createMedicine({
          name: values.name.trim(),
          category: values.category.trim(),
          unit: values.unit.trim(),
          storage_conditions: values.storage_conditions.trim(),
        });
      } else if (mode === "inventory") {
        await createInventory({
          hospital_id: Number(values.hospital_id),
          medicine_id: Number(values.medicine_id),
          quantity: Number(values.quantity),
          minimum_stock: Number(values.minimum_stock),
          daily_consumption: Number(values.daily_consumption),
          supplier_lead_time_days: Number(values.supplier_lead_time_days),
          batch_number: values.batch_number.trim(),
          manufactured_on: values.manufactured_on,
          expires_on: values.expires_on,
        });
      } else if (mode === "edit") {
        await updateInventory(item.id, {
          quantity: Number(values.quantity),
          minimum_stock: Number(values.minimum_stock),
          daily_consumption: Number(values.daily_consumption),
          supplier_lead_time_days: Number(values.supplier_lead_time_days),
        });
      } else if (mode === "batch") {
        await createBatch(item.id, {
          batch_number: values.batch_number.trim(),
          manufactured_on: values.manufactured_on,
          expires_on: values.expires_on,
          quantity: Number(values.quantity),
        });
      } else {
        await recordConsumption(item.id, {
          recorded_on: values.recorded_on,
          quantity_consumed: Number(values.quantity_consumed),
        });
      }
      onSaved();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  const field = (label, name, type = "text", options = {}) => (
    <label className="inventory-field" key={name}>
      <span>{label}</span>
      <input
        name={name}
        type={type}
        value={values[name]}
        onChange={updateField}
        required
        min={type === "number" ? 0 : undefined}
        step={options.step}
        maxLength={options.maxLength}
      />
    </label>
  );

  function inventoryFields() {
    return (
      <>
        {mode === "inventory" && (
          <>
            <label className="inventory-field">
              <span>Healthcare facility</span>
              <select name="hospital_id" value={values.hospital_id} onChange={updateField} required>
                {hospitals.map((hospital) => <option key={hospital.id} value={hospital.id}>{hospital.name}</option>)}
              </select>
            </label>
            <label className="inventory-field">
              <span>Medicine</span>
              <select name="medicine_id" value={values.medicine_id} onChange={updateField} required>
                {medicines.map((medicine) => <option key={medicine.id} value={medicine.id}>{medicine.name}</option>)}
              </select>
            </label>
          </>
        )}
        {mode === "hospital" && <>{field("Facility name", "name", "text", { maxLength: 120 })}{field("City", "city", "text", { maxLength: 80 })}</>}
        {mode === "medicine" && <>{field("Medicine name", "name", "text", { maxLength: 120 })}{field("Category", "category", "text", { maxLength: 80 })}{field("Unit", "unit", "text", { maxLength: 30 })}{field("Storage conditions", "storage_conditions", "text", { maxLength: 120 })}</>}
        {(mode === "inventory" || mode === "edit") && (
          <>
            {field("On-hand quantity", "quantity", "number", { step: "1" })}
            {field("Minimum stock", "minimum_stock", "number", { step: "1" })}
            {field("Average daily consumption", "daily_consumption", "number", { step: "any" })}
            {field("Supplier lead time (days)", "supplier_lead_time_days", "number", { step: "1" })}
          </>
        )}
        {mode === "inventory" && (
          <>
            {field("Batch number", "batch_number", "text", { maxLength: 40 })}
            {field("Manufacturing date", "manufactured_on", "date")}
            {field("Expiry date", "expires_on", "date")}
          </>
        )}
        {mode === "batch" && (
          <>
            {field("Batch number", "batch_number", "text", { maxLength: 40 })}
            {field("Batch quantity (included in on-hand total)", "quantity", "number", { step: "1" })}
            {field("Manufacturing date", "manufactured_on", "date")}
            {field("Expiry date", "expires_on", "date")}
          </>
        )}
        {mode === "consumption" && (
          <>
            {field("Consumption date", "recorded_on", "date")}
            {field("Quantity consumed", "quantity_consumed", "number", { step: "any" })}
          </>
        )}
      </>
    );
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="inventory-dialog" role="dialog" aria-modal="true" aria-labelledby="inventory-dialog-title">
        <button className="icon-button modal-close" type="button" onClick={onClose} aria-label="Close form"><X size={18} /></button>
        <span className="mini-eyebrow">INVENTORY MANAGEMENT</span>
        <h2 id="inventory-dialog-title">{titles[mode]}{item ? ` · ${item.medicine} at ${item.hospital}` : ""}</h2>
        <form onSubmit={submit}>
          <div className="inventory-form-grid">{inventoryFields()}</div>
          {mode === "batch" && <p className="inventory-form-help">Batch quantity is part of the current on-hand total. Update the total separately when stock arrives.</p>}
          {mode === "consumption" && <p className="inventory-form-help">One daily total is stored per date; saving an existing date replaces its value. This updates forecast history, not on-hand quantity.</p>}
          {mode === "inventory" && <p className="inventory-form-help">Batch details are saved with the stock record and the batch quantity matches the on-hand quantity.</p>}
          {error && <div className="form-error" role="alert">{error}</div>}
          <div className="inventory-dialog-actions">
            <button className="button button-secondary" type="button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="button button-primary" type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

function PredictionsPage({ rows, filterKey, onSelect }) {
  const columns = [
    { key: "medicine", label: "Medicine", render: (row) => <><strong className="table-medicine">{row.medicine}</strong><span className="table-sub">{row.hospital}</span></> },
    { key: "current_quantity", label: "Available", align: "right", render: (row) => `${formatNumber(row.current_quantity)} ${row.unit}` },
    { key: "daily_consumption", label: "Daily use", align: "right", render: (row) => `${formatNumber(row.daily_consumption)} / day` },
    { key: "days_until_stockout", label: "Stock lasts", align: "right", render: (row) => row.days_until_stockout == null ? "Insufficient data" : daysLabel(row.days_until_stockout) },
    { key: "estimated_stockout_date", label: "Estimated stockout", render: (row) => row.estimated_stockout_date ? formatDate(row.estimated_stockout_date) : "Insufficient data" },
    { key: "supplier_lead_time_days", label: "Lead time", align: "right", render: (row) => daysLabel(row.supplier_lead_time_days) },
    { key: "lead_time_gap_days", label: "Supply gap", align: "right", render: (row) => row.lead_time_gap_days == null ? "—" : daysLabel(row.lead_time_gap_days) },
    { key: "shortage_quantity", label: "Gap quantity", align: "right", render: (row) => row.shortage_quantity == null ? "—" : `${formatNumber(row.shortage_quantity)} ${row.unit}` },
    { key: "risk_level", label: "Risk", render: (row) => <span className={`risk-pill ${riskClass(row.risk_level)}`}>{riskLabel(row.risk_level)}</span> },
    { key: "details", label: "Details", sortable: false, render: (row) => <button className="table-action" onClick={() => onSelect(row)}>Explain</button> },
  ];

  return (
    <div className="panel data-panel">
      <PageIntro eyebrow="DEMAND FORECAST" title="Stockout predictions" description="Estimated stockout dates and supply gaps use current stock, recent consumption, and supplier lead time. Estimates are decision support, not clinical advice." icon={Activity} />
      <DataTable
        rows={rows}
        columns={columns}
        filterKey={filterKey}
        searchFields={["medicine", "hospital", "risk_level"]}
        statusKey={(row) => row.risk_level === "medium" ? "watch" : row.risk_level}
        statusOptions={[
          { value: "critical", label: "Critical" },
          { value: "high", label: "High" },
          { value: "watch", label: "Watch" },
          { value: "healthy", label: "Healthy" },
        ]}
        dateKey="estimated_stockout_date"
        initialSort={{ key: "days_until_stockout", direction: 1 }}
        emptyMessage="No prediction records match these filters."
      />
    </div>
  );
}

function ExpiryPage({ rows, filterKey }) {
  const columns = [
    { key: "medicine", label: "Medicine", render: (row) => <><strong className="table-medicine">{row.medicine}</strong><span className="table-sub">{row.hospital}</span></> },
    { key: "batch_number", label: "Batch" },
    { key: "quantity", label: "On hand", align: "right", render: (row) => `${formatNumber(row.quantity)} ${row.unit}` },
    { key: "expires_on", label: "Expiry date", render: (row) => formatDate(row.expires_on) },
    { key: "days_to_expiry", label: "Days remaining", align: "right", render: (row) => daysLabel(row.days_to_expiry) },
    { key: "expected_consumption", label: "Expected use", align: "right", render: (row) => `${formatNumber(row.expected_consumption)} ${row.unit}` },
    { key: "at_risk_quantity", label: "At-risk quantity", align: "right", render: (row) => <strong className="text-amber">{formatNumber(row.at_risk_quantity)} {row.unit}</strong> },
    { key: "recommendation", label: "Recommendation", sortable: false, render: (row) => row.redistribution_opportunity ? <span className="table-status healthy">Review transfer</span> : <span className="table-status watch">Monitor use</span> },
  ];

  return (
    <div className="panel data-panel">
      <PageIntro eyebrow="BATCH MONITORING" title="Expiry management" description="Batches are prioritized by earliest expiry. Expected use and at-risk quantity are estimates for review." icon={CalendarDays} />
      <DataTable
        rows={rows}
        columns={columns}
        filterKey={filterKey}
        searchFields={["medicine", "hospital", "batch_number"]}
        statusKey={(row) => row.redistribution_opportunity ? "candidate" : "monitor"}
        statusOptions={[{ value: "candidate", label: "Transfer candidate" }, { value: "monitor", label: "Monitor usage" }]}
        dateKey="expires_on"
        initialSort={{ key: "expires_on", direction: 1 }}
        emptyMessage="No at-risk batches match these filters."
      />
    </div>
  );
}

function RedistributionPage({ rows, filterKey, onSelect }) {
  const columns = [
    { key: "from_hospital", label: "Donor facility" },
    { key: "to_hospital", label: "Recipient facility" },
    { key: "medicine", label: "Medicine" },
    { key: "recommended_quantity", label: "Suggested transfer", align: "right", render: (row) => `${formatNumber(row.recommended_quantity)} ${row.unit}` },
    { key: "available_surplus", label: "Donor surplus", align: "right", render: (row) => `${formatNumber(row.available_surplus)} ${row.unit}` },
    { key: "donor_stock_after_transfer", label: "Donor stock / floor", align: "right", render: (row) => <><strong>{formatNumber(row.donor_stock_after_transfer)} {row.unit}</strong><span className="table-sub">Safety floor: {formatNumber(row.donor_safety_stock_required)} {row.unit}</span></> },
    { key: "recipient_shortage_quantity", label: "Recipient need", align: "right", render: (row) => `${formatNumber(row.recipient_shortage_quantity)} ${row.unit}` },
    { key: "batch_expiry_date", label: "Batch expires", render: (row) => formatDate(row.batch_expiry_date) },
    { key: "estimated_transit_days", label: "Transit", align: "right", render: (row) => daysLabel(row.estimated_transit_days) },
    { key: "feasibility", label: "Feasibility", render: () => <span className="table-status healthy">Feasible</span> },
    { key: "details", label: "Reason", sortable: false, render: (row) => <button className="table-action" onClick={() => onSelect(row)}>Review</button> },
  ];

  return (
    <div className="panel data-panel">
      <PageIntro eyebrow="NETWORK OPTIMIZATION" title="Redistribution recommendations" description="Feasible suggestions preserve donor safety stock and consider recipient need, batch expiry, and one assumed transit day. Recommendations do not change inventory." icon={ArrowLeftRight} />
      <DataTable
        rows={rows}
        columns={columns}
        filterKey={filterKey}
        searchFields={["medicine", "from_hospital", "to_hospital", "batch_number"]}
        statusKey={() => "feasible"}
        statusOptions={[{ value: "feasible", label: "Feasible" }]}
        dateKey="batch_expiry_date"
        initialSort={{ key: "recipient_days_until_stockout", direction: 1 }}
        emptyMessage="No feasible transfer recommendations match these filters."
      />
    </div>
  );
}

function ProcurementPage({ rows, filterKey }) {
  const [selectedRecommendation, setSelectedRecommendation] = useState(null);
  const columns = [
    { key: "medicine", label: "Medicine", render: (row) => <><strong className="table-medicine">{row.medicine}</strong><span className="table-sub">{row.hospital}</span></> },
    { key: "current_quantity", label: "On hand", align: "right", render: (row) => `${formatNumber(row.current_quantity)} ${row.unit}` },
    { key: "daily_consumption", label: "Daily use", align: "right", render: (row) => `${formatNumber(row.daily_consumption)} / day` },
    { key: "supplier_lead_time_days", label: "Supplier lead", align: "right", render: (row) => daysLabel(row.supplier_lead_time_days) },
    { key: "minimum_stock", label: "Safety stock", align: "right", render: (row) => `${formatNumber(row.minimum_stock)} ${row.unit}` },
    { key: "suggested_order_quantity", label: "Suggested order", align: "right", render: (row) => <button className="table-action order-detail-button" onClick={() => setSelectedRecommendation(row)}>{formatNumber(row.suggested_order_quantity)} {row.unit} · Details</button> },
    { key: "urgency", label: "Urgency", render: (row) => <span className={`table-status ${row.urgency === "urgent" ? "watch" : "healthy"}`}>{row.urgency === "urgent" ? "Urgent" : "Review"}</span> },
  ];

  return (
    <div className="panel data-panel">
      <PageIntro eyebrow="REPLENISHMENT PLANNING" title="Procurement recommendations" description="Suggested quantities cover supplier lead time plus a 14-day buffer, retain minimum stock, and deduct current stock. Incoming stock is not currently modeled." icon={Truck} />
      <DataTable
        rows={rows}
        columns={columns}
        filterKey={filterKey}
        searchFields={["medicine", "hospital", "urgency"]}
        statusKey="urgency"
        statusOptions={[{ value: "urgent", label: "Urgent" }, { value: "review", label: "Review" }]}
        initialSort={{ key: "suggested_order_quantity", direction: -1 }}
        emptyMessage="No procurement recommendations match these filters."
      />
      {selectedRecommendation && <ProcurementModal recommendation={selectedRecommendation} onClose={() => setSelectedRecommendation(null)} />}
    </div>
  );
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

function PredictionModal({ prediction, onClose }) {
  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const hasForecast = prediction.days_until_stockout != null;
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="inventory-dialog detail-dialog" role="dialog" aria-modal="true" aria-labelledby="prediction-dialog-title">
        <button className="icon-button modal-close" onClick={onClose} aria-label="Close prediction details"><X size={18} /></button>
        <span className="mini-eyebrow">STOCKOUT FORECAST</span>
        <h2 id="prediction-dialog-title">{prediction.medicine} · {prediction.hospital}</h2>
        <span className={`risk-pill ${riskClass(prediction.risk_level)}`}>{riskLabel(prediction.risk_level)}</span>
        <div className="detail-metrics">
          <div><span>Available stock</span><strong>{formatNumber(prediction.current_quantity)} {prediction.unit}</strong></div>
          <div><span>Daily consumption</span><strong>{formatNumber(prediction.daily_consumption)} {prediction.unit}</strong></div>
          <div><span>Stock remaining</span><strong>{hasForecast ? daysLabel(prediction.days_until_stockout) : "Insufficient data"}</strong></div>
          <div><span>Supplier lead time</span><strong>{daysLabel(prediction.supplier_lead_time_days)}</strong></div>
          <div><span>Estimated stockout</span><strong>{prediction.estimated_stockout_date ? formatDate(prediction.estimated_stockout_date) : "Not estimated"}</strong></div>
          <div><span>Supply gap</span><strong>{prediction.lead_time_gap_days == null ? "—" : daysLabel(prediction.lead_time_gap_days)}</strong></div>
        </div>
        <div className="explanation-box">
          <Sparkles size={16} />
          <div>
            <strong>Calculation and explanation</strong>
            <p>{hasForecast
              ? `Available stock is estimated to last ${daysLabel(prediction.days_until_stockout)} at the recorded daily use. Supplier lead time is ${daysLabel(prediction.supplier_lead_time_days)}, leaving an estimated ${daysLabel(prediction.lead_time_gap_days)} supply gap.`
              : "Recent consumption is insufficient to estimate a stockout date. Review the consumption history before relying on this prediction."}</p>
            {prediction.shortage_quantity != null && prediction.shortage_quantity > 0 && <p>Estimated quantity needed to cover the gap: {formatNumber(prediction.shortage_quantity)} {prediction.unit}.</p>}
          </div>
        </div>
        <div className="handling-note"><ShieldCheck size={16} /><span>{prediction.recommended_action}. Review the data and facility procedures before acting.</span></div>
        <button className="button button-secondary modal-done" onClick={onClose}>Close details</button>
      </section>
    </div>
  );
}

function ProcurementModal({ recommendation, onClose }) {
  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const coverageDays = recommendation.coverage_days ?? 14;
  const incoming = recommendation.eligible_incoming_quantity ?? 0;
  const leadDemand = Math.ceil(recommendation.daily_consumption * (recommendation.supplier_lead_time_days + coverageDays));
  const calculatedQuantity = Math.max(
    0,
    leadDemand + recommendation.minimum_stock - recommendation.current_quantity - incoming,
  );

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="inventory-dialog detail-dialog" role="dialog" aria-modal="true" aria-labelledby="procurement-dialog-title">
        <button className="icon-button modal-close" onClick={onClose} aria-label="Close procurement details"><X size={18} /></button>
        <span className="mini-eyebrow">PROCUREMENT CALCULATION</span>
        <h2 id="procurement-dialog-title">{recommendation.medicine} · {recommendation.hospital}</h2>
        <div className="order-result"><span>Suggested order</span><strong>{formatNumber(recommendation.suggested_order_quantity)} {recommendation.unit}</strong></div>
        <p className="formula-copy">Order = ceil(daily use × (lead time + {coverageDays}-day coverage)) + safety stock − on hand − eligible incoming stock</p>
        <div className="calculation-list">
          <div><span>Expected demand through lead time and coverage</span><strong>{formatNumber(leadDemand)} {recommendation.unit}</strong></div>
          <div><span>Minimum / safety stock</span><strong>+ {formatNumber(recommendation.minimum_stock)} {recommendation.unit}</strong></div>
          <div><span>Current stock</span><strong>− {formatNumber(recommendation.current_quantity)} {recommendation.unit}</strong></div>
          <div><span>Eligible incoming stock tracked</span><strong>− {formatNumber(incoming)} {recommendation.unit}</strong></div>
          <div className="calculation-total"><span>Calculated order quantity</span><strong>{formatNumber(calculatedQuantity)} {recommendation.unit}</strong></div>
        </div>
        <p className="inventory-form-help">The 14-day coverage buffer and minimum stock are separate inputs. Inbound deliveries are not currently recorded in this demo.</p>
        <button className="button button-secondary modal-done" onClick={onClose}>Close details</button>
      </section>
    </div>
  );
}

export default App;
