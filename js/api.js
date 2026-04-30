import { API_BASE } from './config.js';
import { getToken, setToken, clearToken } from './auth.js';

let _isRefreshing = false;

/**
 * Main fetch wrapper.
 * - Adds Authorization header from localStorage token.
 * - On 401: attempts token refresh via POST /auth/refresh (uses httpOnly cookie).
 * - If refresh succeeds, stores new token and retries original request once.
 * - If refresh fails, clears token and redirects to #/login.
 * - Unwraps `{ success, data }` envelope returned by the backend.
 * - Throws Error with backend message on non-ok responses.
 *
 * @param {string} path  - e.g. '/auth/login'
 * @param {RequestInit & { skipAuth?: boolean }} options
 * @returns {Promise<any>} - the `data` field from the response body (or full body if no envelope)
 */
async function apiFetch(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const token = getToken();

  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token && !options.skipAuth) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const fetchOptions = {
    credentials: 'include', // send/receive httpOnly cookies
    ...options,
    headers,
  };

  // If body is already a string, keep it; otherwise JSON.stringify
  if (fetchOptions.body && typeof fetchOptions.body !== 'string') {
    fetchOptions.body = JSON.stringify(fetchOptions.body);
  }

  let response = await fetch(url, fetchOptions);

  // ---- Handle 401: attempt token refresh once ----
  if (response.status === 401 && !options._retry && !_isRefreshing) {
    _isRefreshing = true;
    try {
      const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });

      if (refreshRes.ok) {
        const refreshJson = await refreshRes.json();
        const newToken = refreshJson.data?.token ?? refreshJson.token;
        if (newToken) {
          setToken(newToken);
          _isRefreshing = false;
          // Retry original request with new token
          return apiFetch(path, { ...options, _retry: true });
        }
      }
    } catch {
      // refresh network error
    } finally {
      _isRefreshing = false;
    }

    // Refresh failed — clear session and redirect
    clearToken();
    window.location.hash = '#/login';
    throw new Error('Sesión expirada. Por favor inicia sesión nuevamente.');
  }

  // ---- Parse response body ----
  let body;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    body = await response.json();
  } else {
    body = await response.text();
  }

  if (!response.ok) {
    const message =
      body?.message ||
      body?.error ||
      (typeof body === 'string' ? body : `Error ${response.status}`);
    throw new Error(message);
  }

  // Unwrap backend envelope { success, data, meta? }
  if (body && typeof body === 'object' && 'success' in body) {
    // Preserve meta for paginated responses by returning { data, meta }
    if (body.meta !== undefined) {
      return { data: body.data, meta: body.meta };
    }
    return body.data;
  }

  return body;
}

export default apiFetch;
