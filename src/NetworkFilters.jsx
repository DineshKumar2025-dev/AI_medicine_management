export default function NetworkFilters({
  facilities,
  medicines,
  facility,
  medicine,
  onFacilityChange,
  onMedicineChange,
  onReset,
}) {
  const hasFilters = Boolean(facility || medicine);

  return (
    <section className="network-filters" aria-label="Network filters">
      <strong>Filter current view</strong>
      <label>
        <span>Facility</span>
        <select value={facility} onChange={(event) => onFacilityChange(event.target.value)}>
          <option value="">All facilities</option>
          {facilities.map((name) => <option value={name} key={name}>{name}</option>)}
        </select>
      </label>
      <label>
        <span>Medicine</span>
        <select value={medicine} onChange={(event) => onMedicineChange(event.target.value)}>
          <option value="">All medicines</option>
          {medicines.map((name) => <option value={name} key={name}>{name}</option>)}
        </select>
      </label>
      <button type="button" onClick={onReset} disabled={!hasFilters}>Reset</button>
    </section>
  );
}
