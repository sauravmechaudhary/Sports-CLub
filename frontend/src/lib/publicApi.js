// Public website API client.
// Authentication and private requests belong to the Dashboard.

export async function publicApi(path, {
  method = 'GET',
  body,
} = {}) {
  const allowed =
    (method === 'GET' && [
      '/public/instructors',
      '/public/disciplines',
      '/public/next-training',
    ].includes(path)) ||
    (method === 'POST' && path === '/messages');

  if (!allowed) {
    const error = new Error('server_error');
    error.code = 'server_error';
    throw error;
  }

  const headers = {};

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`/api${path}`, {
    method,
    headers,
    credentials: 'omit',
    cache: 'no-store',
    body: body !== undefined
      ? JSON.stringify(body)
      : undefined,
  });

  if (!response.ok) {
    let data = {};

    try {
      data = await response.json();
    } catch {
      // The response may not contain JSON.
    }

    const code = typeof data?.error === 'string'
      ? data.error
      : 'server_error';

    const error = new Error(code);
    error.code = code;
    throw error;
  }

  if (response.status === 204) {
    return null;
  }

  const type = response.headers.get('content-type') || '';

  return type.includes('application/json')
    ? response.json()
    : response.text();
}
