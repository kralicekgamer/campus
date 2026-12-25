export const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3001/api";

export async function getProducts() {
  const res = await fetch(`${API_URL}/product`);
  return res.json();
}

export async function getTeam() {
  const res = await fetch(`${API_URL}/team`);
  if (!res.ok) {
    throw new Error(`Nepodařilo se načíst tým (HTTP ${res.status}).`);
  }
  return res.json();
}

export async function createProduct(product) {
  const res = await fetch(`${API_URL}/product`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(product),
  });
  return res.json();
}

export async function updateProduct(id, product) {
  const res = await fetch(`${API_URL}/product/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(product),
  });
  if (res.status === 404) {
    const err = await res.json();
    throw new Error(err.message);
  }
  return res.json();
}

export async function deleteProduct(id) {
  const res = await fetch(`${API_URL}/product/${id}`, {
    method: "DELETE",
  });
  return res.json();
}

export async function getNetwork() {
  const res = await fetch(`${API_URL}/v1/network`);
  if (!res.ok) throw new Error(`Nepodařilo se načíst síť (HTTP ${res.status}).`);
  return res.json();
}

export async function getStops() {
  const res = await fetch(`${API_URL}/v1/stops`);
  if (!res.ok) {
    throw new Error(`Nepodařilo se načíst zastávky (HTTP ${res.status}).`);
  }
  return res.json();
}

export async function getStop(id) {
  const res = await fetch(`${API_URL}/v1/stops/${id}`);
  if (res.status === 404) {
    throw new Error("Tahle zastávka neexistuje.");
  }
  if (!res.ok) {
    throw new Error(`Nepodařilo se načíst zastávku (HTTP ${res.status}).`);
  }
  return res.json();
}

export async function getLines() {
  const res = await fetch(`${API_URL}/v1/lines`);
  if (!res.ok) {
    throw new Error(`Nepodařilo se načíst linky (HTTP ${res.status}).`);
  }
  return res.json();
}

export class NotFoundError extends Error {}

export async function getLine(id) {
  let res;
  try {
    res = await fetch(`${API_URL}/v1/lines/${id}`);
  } catch {
    throw new Error("Server není dostupný, zkuste to prosím později.");
  }
  if (res.status === 404) {
    throw new NotFoundError("Tahle linka neexistuje.");
  }
  if (!res.ok) {
    throw new Error(`Nepodařilo se načíst linku (HTTP ${res.status}).`);
  }
  return res.json();
}

// GET /v1/stops/{id}/lines: lines serving a stop (used for transfers on the line detail).
export async function getStopLines(stopId) {
  const res = await fetch(`${API_URL}/v1/stops/${stopId}/lines`);
  if (!res.ok) {
    throw new Error(`Nepodařilo se načíst linky zastávky (HTTP ${res.status}).`);
  }
  return res.json();
}

export async function timetable(path) {
  const response = await fetch(`${API_URL}/v1/${path}`);
  if (!response.ok) throw new Error(response.status === 404 ? "Záznam nenalezen." : "Jízdní řád se nepodařilo načíst.");
  return response.json();
}

export async function getConnections(params) {
  const res = await fetch(`${API_URL}/v1/connections?${new URLSearchParams(params)}`);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "Spojení se nepodařilo načíst.");
  }
  return res.json();
}
