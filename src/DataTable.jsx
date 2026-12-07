import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, ChevronsUpDown, Search } from "lucide-react";

const PAGE_SIZES = [10, 25, 50, 100];

function valueFor(row, accessor) {
  return typeof accessor === "function" ? accessor(row) : row[accessor];
}

export default function DataTable({
  rows,
  columns,
  filterKey,
  searchFields,
  statusKey,
  statusOptions = [],
  dateKey,
  initialSort = null,
  emptyMessage = "No matching records.",
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sort, setSort] = useState(initialSort);
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(0);

  useEffect(() => {
    setPage(0);
  }, [filterKey]);

  const filteredRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    const filtered = rows.filter((row) => {
      if (term && !searchFields.some((key) => String(valueFor(row, key) ?? "").toLowerCase().includes(term))) {
        return false;
      }
      if (status && valueFor(row, statusKey) !== status) return false;
      if (dateKey) {
        const rowDate = valueFor(row, dateKey);
        if (fromDate && (!rowDate || rowDate < fromDate)) return false;
        if (toDate && (!rowDate || rowDate > toDate)) return false;
      }
      return true;
    });

    if (!sort) return filtered;
    const column = columns.find((candidate) => candidate.key === sort.key);
    if (!column) return filtered;
    return filtered.sort((left, right) => {
      const leftValue = column.sortValue ? column.sortValue(left) : left[column.key];
      const rightValue = column.sortValue ? column.sortValue(right) : right[column.key];
      if (leftValue == null) return rightValue == null ? 0 : 1;
      if (rightValue == null) return -1;
      if (typeof leftValue === "number" && typeof rightValue === "number") {
        return (leftValue - rightValue) * sort.direction;
      }
      return String(leftValue).localeCompare(String(rightValue), undefined, {
        numeric: true,
        sensitivity: "base",
      }) * sort.direction;
    });
  }, [
    rows,
    columns,
    search,
    searchFields,
    status,
    statusKey,
    dateKey,
    fromDate,
    toDate,
    sort,
  ]);

  const pageCount = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const activePage = Math.min(page, pageCount - 1);
  const pageRows = filteredRows.slice(activePage * pageSize, (activePage + 1) * pageSize);

  function updateFilter(setter, value) {
    setter(value);
    setPage(0);
  }

  function toggleSort(key) {
    setSort((current) => (
      current?.key === key
        ? { key, direction: current.direction * -1 }
        : { key, direction: 1 }
    ));
    setPage(0);
  }

  function resetFilters() {
    setSearch("");
    setStatus("");
    setFromDate("");
    setToDate("");
    setSort(initialSort);
    setPage(0);
  }

  const hasFilters = search || status || fromDate || toDate;
  const start = filteredRows.length ? activePage * pageSize + 1 : 0;
  const end = Math.min((activePage + 1) * pageSize, filteredRows.length);

  return (
    <>
      <div className="data-table-toolbar">
        <label className="data-table-search">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(event) => updateFilter(setSearch, event.target.value)}
            placeholder="Search records..."
            aria-label="Search table records"
          />
        </label>
        <div className="table-filters">
          {statusOptions.length > 0 && (
            <label>
              <span className="visually-hidden">Filter by status</span>
              <select value={status} onChange={(event) => updateFilter(setStatus, event.target.value)}>
                <option value="">All statuses</option>
                {statusOptions.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
              </select>
            </label>
          )}
          {dateKey && (
            <>
              <label className="date-filter">
                <span>From</span>
                <input type="date" value={fromDate} onChange={(event) => updateFilter(setFromDate, event.target.value)} />
              </label>
              <label className="date-filter">
                <span>To</span>
                <input type="date" value={toDate} onChange={(event) => updateFilter(setToDate, event.target.value)} />
              </label>
            </>
          )}
          <button className="reset-filters" type="button" onClick={resetFilters} disabled={!hasFilters && !sort}>
            Reset filters
          </button>
        </div>
        <span className="table-count">{filteredRows.length} records</span>
        <span className="filter-hint">Filters can be combined</span>
      </div>

      <div className="table-scroll">
        <table className="managed-table">
          <thead>
            <tr>
              {columns.map((column) => {
                const isSorted = sort?.key === column.key;
                const SortIcon = isSorted
                  ? sort.direction > 0 ? ChevronUp : ChevronDown
                  : ChevronsUpDown;
                return (
                  <th
                    key={column.key}
                    className={column.align === "right" ? "align-right" : ""}
                    aria-sort={isSorted ? (sort.direction > 0 ? "ascending" : "descending") : "none"}
                  >
                    {column.sortable === false ? column.label : (
                      <button className="table-sort" type="button" onClick={() => toggleSort(column.key)}>
                        {column.label}<SortIcon size={12} aria-hidden="true" />
                      </button>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row) => (
              <tr key={row.id}>
                {columns.map((column) => (
                  <td className={column.align === "right" ? "align-right" : ""} key={column.key}>
                    {column.render ? column.render(row) : row[column.key] ?? "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!filteredRows.length && <div className="table-empty">{emptyMessage}</div>}
      </div>

      <div className="table-pagination">
        <span>{start}–{end} of {filteredRows.length}</span>
        <label className="rows-per-page">
          Rows per page
          <select
            value={pageSize}
            onChange={(event) => {
              setPageSize(Number(event.target.value));
              setPage(0);
            }}
          >
            {PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
        </label>
        <div className="page-controls">
          <button type="button" onClick={() => setPage(Math.max(0, activePage - 1))} disabled={activePage === 0}>Previous</button>
          <span>Page {activePage + 1} of {pageCount}</span>
          <button type="button" onClick={() => setPage(Math.min(pageCount - 1, activePage + 1))} disabled={activePage >= pageCount - 1}>Next</button>
        </div>
      </div>
    </>
  );
}
