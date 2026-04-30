const TOKEN_KEY = 'sc_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

/**
 * Decode the JWT payload (middle part, base64url) → {id, role, exp, ...}
 */
export function getUser() {
  const token = getToken();
  if (!token) return null;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    // base64url → base64 → JSON
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map(c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))
        .join('')
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
}

/**
 * Returns true if token exists and has not expired.
 */
export function isAuthenticated() {
  const user = getUser();
  if (!user) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  return user.exp > nowSec;
}

export function getUserRole() {
  return getUser()?.role ?? null;
}

export function getUserId() {
  return getUser()?.id ?? null;
}
