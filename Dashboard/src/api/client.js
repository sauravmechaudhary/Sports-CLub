import { supabase } from "@/lib/supabase";

// Mock authentication is available only in explicitly enabled development mode.
export const USE_MOCK =
    import.meta.env.DEV &&
    import.meta.env.VITE_USE_MOCK === "true";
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

let localLogoutPromise = null;

export function clearLocalSession() {
  if (localLogoutPromise) {
    return localLogoutPromise;
  }

  localLogoutPromise = (async () => {
    try {
      const { error } = await supabase.auth.signOut({
        scope: "local",
      });

      if (error) {
        console.warn("Local sign-out warning:", error.message);
      }
    } catch (error) {
      console.warn("Local sign-out failed:", error.message);
    }
  })().finally(() => {
    localLogoutPromise = null;
  });

  return localLogoutPromise;
}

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
export async function request(
  method,
  path,
  {
    query,
    body,
    raw,
    signal,
    expectedUserId,
    suppressUnauthorizedLogout = false,
  } = {},
) {
  signal?.throwIfAborted();

  const url = buildPath(path, query);
  const session = USE_MOCK
    ? null
    : (await supabase.auth.getSession()).data.session;

  signal?.throwIfAborted();

  if (
    expectedUserId !== undefined &&
    session?.user?.id !== expectedUserId
  ) {
    throw new DOMException(
      "Authenticated account changed",
      "AbortError",
    );
  }

  const token = USE_MOCK
    ? getToken()
    : session?.access_token ?? null;
  const headers = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const isFormData =
    typeof FormData !== "undefined" && body instanceof FormData;

  if (body !== undefined && !isFormData) {
    headers["Content-Type"] = "application/json";
  }

  const init = {
    method,
    headers,
    signal,
    body: body === undefined
      ? undefined
      : isFormData
        ? body
        : JSON.stringify(body),
  };

  let response;
  try {
    if (import.meta.env.DEV && USE_MOCK) {
      // Mock API is available only in explicitly enabled development mode.
      const { mockFetch } = await import("./mock/server");
      response = await mockFetch(url, init);
    } else {
      response = await fetch(`${API_URL}${url}`, init);
    }
  } catch (error) {
    if (signal?.aborted || error?.name === "AbortError") {
      throw error;
    }
    throw new ApiError(0, { error: "network" });
  }

  signal?.throwIfAborted();

  if (expectedUserId !== undefined) {
    const currentSession =
      (await supabase.auth.getSession()).data.session;

    signal?.throwIfAborted();

    if (currentSession?.user?.id !== expectedUserId) {
      throw new DOMException(
        "Authenticated account changed",
        "AbortError",
      );
    }
  }

  if (
    response.status === 401 &&
    token &&
    !suppressUnauthorizedLogout
  ) {
  if (USE_MOCK) {
    setToken(null);
  } else {
    await clearLocalSession();
  }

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
