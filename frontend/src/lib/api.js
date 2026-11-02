// One function for every call to the backend.
//   await api('/sessions')                                  -> GET
//   await api('/sessions/5/signup', { method: 'POST' })      -> POST
//   await api('/me', { method: 'PATCH', body: { name } })    -> PATCH with JSON
// On error it throws an Error whose .code is the backend error code (e.g. "session_full").
//
// VITE_USE_MOCK=true  (default) -> answers come from src/mock/mockApi.js (fake backend in the browser)
// VITE_USE_MOCK=false           -> answers come from the real backend at /api (see API.md)
import { auth, DEV_AUTH } from './firebase.js';
import { mockApi } from '../mock/mockApi.js';

export const DEV_EMAIL_KEY = 'devEmail';
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';

async function authHeader() {
  if (DEV_AUTH) {
    const email = localStorage.getItem(DEV_EMAIL_KEY);
    return email ? { Authorization: `Dev ${email}` } : {};
  }
  if (auth?.currentUser) return { Authorization: `Bearer ${await auth.currentUser.getIdToken()}` };
  return {};
}

export async function api(path, { method = 'GET', body } = {}) {
  if (USE_MOCK) {
    const email = DEV_AUTH ? localStorage.getItem(DEV_EMAIL_KEY) : auth?.currentUser?.email;
    return mockApi(path, { method, body }, email ? email.toLowerCase() : null, !DEV_AUTH);
  }

  const headers = { ...(await authHeader()) };
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`/api${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });

  if (!res.ok) {
    let data = {};
    try { data = await res.json(); } catch { /* not JSON */ }
    const err = new Error(data.error || 'server_error');
    err.code = data.error || 'server_error';
    throw err;
  }
  if (res.status === 204) return null;
  const type = res.headers.get('content-type') || '';
  return type.includes('application/json') ? res.json() : res.text();
}
