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

export class NotFoundError extends Error {}

async function readNetwork(path, label, { missing, unavailable } = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}/v1/${path}`);
  } catch (error) {
    if (unavailable) throw new Error(unavailable, { cause: error });
    throw error;
  }
  if (response.status === 404 && missing) throw missing();
  if (!response.ok) throw new Error(`Nepodařilo se načíst ${label} (HTTP ${response.status}).`);
  return response.json();
}

export const getNetwork = () => readNetwork("network", "síť");
export const getStops = () => readNetwork("stops", "zastávky");
export const getStop = (id) =>
  readNetwork(`stops/${id}`, "zastávku", {
    missing: () => new Error("Tahle zastávka neexistuje."),
  });
export const getLines = () => readNetwork("lines", "linky");
export const getLine = (id) =>
  readNetwork(`lines/${id}`, "linku", {
    missing: () => new NotFoundError("Tahle linka neexistuje."),
    unavailable: "Server není dostupný, zkuste to prosím později.",
  });
export const getStopLines = (id) => readNetwork(`stops/${id}/lines`, "linky zastávky");

export async function timetable(path) {
  const response = await fetch(`${API_URL}/v1/${path}`);
  if (!response.ok)
    throw new Error(response.status === 404 ? "Záznam nenalezen." : "Jízdní řád se nepodařilo načíst.");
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
