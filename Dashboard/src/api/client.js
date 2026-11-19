/**
 * The one place that talks to the backend. Everything goes through request(), which
 * adds the login token, sends JSON and turns error responses into an ApiError.
 *
 * With VITE_USE_MOCK=true (the default) requests go to the in-browser mock API in
 * ./mock instead of the network, so the app works without a backend.
 */

export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== "false";
const API_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");

const TOKEN_KEY = "ehms.token";

/** An error response from the API. `code` and `fieldErrors` are described in API.md. */
export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error ?? `Request failed with status ${status}`);
    this.name = "ApiError";
    this.status = status; // HTTP status, or 0 when the server couldn't be reached
    this.code = body?.error ?? null; // e.g. "invalidCredentials", "validation"
    this.fieldErrors = body?.fieldErrors ?? null; // { email: ["emailTaken"] }
    this.params = body?.params ?? {}; // values for the message, e.g. { count: 2 }
  }
}

// ---- Login token ----
// localStorage can throw (private mode, blocked storage), so every access is guarded.

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Without storage the user stays logged in until the page is reloaded.
  }
}

// The auth context listens to this to log the user out when the token stops working.
const unauthorizedListeners = new Set();

export function onUnauthorized(listener) {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

// ---- Requests ----

function buildPath(path, query) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  }
  const search = params.toString();
  return search ? `${path}?${search}` : path;
}

/**
 * Sends a request and returns the parsed JSON (or null for 204 No Content).
 * With `raw: true` it returns the Response itself, e.g. for file downloads.
 */
export async function request(method, path, { query, body, raw } = {}) {
  const url = buildPath(path, query);
  const token = getToken();
  const headers = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const init = {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  };

  let response;
  try {
    if (USE_MOCK) {
      // Loaded on demand, so the mock isn't downloaded when a real backend is used.
      const { mockFetch } = await import("./mock/server");
      response = await mockFetch(url, init);
    } else {
      response = await fetch(`${API_URL}${url}`, init);
    }
  } catch {
    throw new ApiError(0, { error: "network" });
  }

  if (response.status === 401 && token) {
    setToken(null);
    unauthorizedListeners.forEach((listener) => listener());
  }

  if (!response.ok) {
    let data = null;
    try {
      data = await response.json();
    } catch {
      // Not JSON (e.g. a proxy error page); the status code is enough.
    }
    throw new ApiError(response.status, data);
  }

  if (raw) return response;
  if (response.status === 204) return null;
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}
