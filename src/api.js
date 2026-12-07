const API_BASE = import.meta.env.VITE_API_URL ?? "";

async function request(path, options = {}) {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!response.ok) {
    let detail = `Request failed (${response.status}).`;
    try {
      const body = await response.json();
      detail = body.detail ?? detail;
    } catch {
      // Keep the HTTP status message when the server response is not JSON.
    }
    const error = new Error(detail);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

export function getDashboard() {
  return request("/api/dashboard");
}

export function getHospitals() {
  return request("/api/hospitals");
}

export function getMedicines() {
  return request("/api/medicines");
}

export function createHospital(payload) {
  return request("/api/hospitals", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function createMedicine(payload) {
  return request("/api/medicines", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function createInventory(payload) {
  return request("/api/inventory", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateInventory(itemId, payload) {
  return request(`/api/inventory/${itemId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function createBatch(itemId, payload) {
  return request(`/api/inventory/${itemId}/batches`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function recordConsumption(itemId, payload) {
  return request(`/api/inventory/${itemId}/consumption`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
