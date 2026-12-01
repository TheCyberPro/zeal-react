const BASE = (import.meta.env.VITE_API_URL || '') + '/api';
const KEY = 'zeal_token';

export const auth = {
  get: () => localStorage.getItem(KEY),
  set: (t) => localStorage.setItem(KEY, t),
  clear: () => localStorage.removeItem(KEY),
};

async function request(method, path, body) {
  const token = auth.get();
  const res = await fetch(BASE + path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token && path !== '/auth/login') {
      auth.clear();
      window.dispatchEvent(new Event('zeal-signed-out'));
    }
    throw new Error(data.error || 'Request failed');
  }
  return data;
}

// Turns a stored upload path into a full address (needed when the site and API are on different hosts).
export const assetUrl = (p) => (!p ? '' : /^https?:\/\//.test(p) ? p : (import.meta.env.VITE_API_URL || '') + p);

export async function uploadImage(file) {
  const token = auth.get();
  const res = await fetch(BASE + '/admin/upload', {
    method: 'POST',
    headers: { 'Content-Type': file.type, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: file,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Upload failed');
  return data.url;
}

export const api = {
  get: (p) => request('GET', p),
  post: (p, b) => request('POST', p, b ?? {}),
  put: (p, b) => request('PUT', p, b ?? {}),
  patch: (p, b) => request('PATCH', p, b ?? {}),
  del: (p) => request('DELETE', p),
};
