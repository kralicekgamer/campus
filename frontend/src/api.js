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

async function readNetwork(path, label, { missing } = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}/v1/${path}`);
  } catch (error) {
    throw new Error("Server není dostupný, zkuste to prosím později.", { cause: error });
  }
  if (response.status === 404 && missing) throw missing();
  if (!response.ok) throw new Error(`Nepodařilo se načíst ${label} (HTTP ${response.status}).`);
  return response.json();
}

export const getNetwork = () => readNetwork("network", "síť");
export const getStops = () => readNetwork("stops", "zastávky");
export const getStop = (id) =>
  readNetwork(`stops/${id}`, "zastávku", {
    missing: () => new NotFoundError("Tahle zastávka neexistuje."),
  });
export const getLines = () => readNetwork("lines", "linky");
export const getLine = (id) =>
  readNetwork(`lines/${id}`, "linku", {
    missing: () => new NotFoundError("Tahle linka neexistuje."),
  });
export const getStopLines = (id) => readNetwork(`stops/${id}/lines`, "linky zastávky");

export async function timetable(path) {
  const response = await fetch(`${API_URL}/v1/${path}`);
  if (response.status === 404 && path.startsWith("trips/"))
    throw new NotFoundError("Tento spoj se nepodařilo najít.");
  if (!response.ok) throw new Error("Jízdní řád se nepodařilo načíst.");
  return response.json();
}

export class InvalidConnectionError extends Error {}

export async function getConnections(params, signal) {
  const res = await fetch(`${API_URL}/v1/connections?${new URLSearchParams(params)}`, { signal });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    if (res.status === 400 || res.status === 404)
      throw new InvalidConnectionError(data.error || "Zkontrolujte zastávky, datum a čas odjezdu.");
    throw new Error(data.error || "Spojení se nepodařilo načíst.");
  }
  return res.json();
}
