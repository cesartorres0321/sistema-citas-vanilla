import { isAuthenticated, getUserRole, getUserId, clearToken } from './auth.js';
import apiFetch from './api.js';
import { showToast } from './components.js';

// ===== Route definitions =====
const PUBLIC_ROUTES = ['/', '/login', '/register'];

const ROUTES = {
  '/':                      { page: 'login',                  role: null },
  '/login':                 { page: 'login',                  role: null },
  '/register':              { page: 'register',               role: null },
  '/alumno':                { page: 'alumno-dashboard',       role: 'alumno' },
  '/alumno/profesores':     { page: 'alumno-profesores',      role: 'alumno' },
  '/alumno/agendar':        { page: 'alumno-agendar',         role: 'alumno' },   // /alumno/agendar/:profesorId
  '/alumno/perfil':         { page: 'perfil',                 role: 'alumno' },
  '/profesor':              { page: 'profesor-dashboard',     role: 'profesor' },
  '/profesor/disponibilidad':{ page: 'profesor-disponibilidad', role: 'profesor' },
  '/profesor/estadisticas': { page: 'profesor-estadisticas',  role: 'profesor' },
  '/profesor/perfil':       { page: 'perfil',                 role: 'profesor' },
  '/admin':                 { page: 'admin-dashboard',        role: 'admin' },
  '/admin/profesores':      { page: 'admin-profesores',       role: 'admin' },
  '/admin/alumnos':         { page: 'admin-alumnos',          role: 'admin' },
};

const NAV_LINKS = {
  alumno: [
    { label: 'Dashboard',         href: '#/alumno' },
    { label: 'Buscar Profesores', href: '#/alumno/profesores' },
    { label: 'Mi Perfil',         href: '#/alumno/perfil' },
  ],
  profesor: [
    { label: 'Dashboard',         href: '#/profesor' },
    { label: 'Disponibilidad',    href: '#/profesor/disponibilidad' },
    { label: 'Estadísticas',      href: '#/profesor/estadisticas' },
    { label: 'Mi Perfil',         href: '#/profesor/perfil' },
  ],
  admin: [
    { label: 'Dashboard',         href: '#/admin' },
    { label: 'Profesores',        href: '#/admin/profesores' },
    { label: 'Alumnos',           href: '#/admin/alumnos' },
  ],
};

// Cache for loaded page modules
const _moduleCache = {};

async function loadModule(pageName) {
  if (_moduleCache[pageName]) return _moduleCache[pageName];
  const mod = await import(`./pages/${pageName}.js`);
  _moduleCache[pageName] = mod;
  return mod;
}

// ===== Parse hash into path + params =====
function parseHash(hash = '') {
  const raw = hash.replace(/^#/, '') || '/';

  // Match /alumno/agendar/:profesorId
  const agendarMatch = raw.match(/^\/alumno\/agendar\/(.+)$/);
  if (agendarMatch) {
    return { path: '/alumno/agendar', params: { profesorId: agendarMatch[1] } };
  }

  return { path: raw, params: {} };
}

// ===== Render header =====
let _cachedUserName = null;

async function renderHeader(role) {
  const header = document.getElementById('app-header');
  const navEl   = document.getElementById('main-nav');
  const actionsEl = document.getElementById('header-actions');

  header.style.display = '';

  // Nav links
  const links = NAV_LINKS[role] ?? [];
  const currentHash = window.location.hash;
  navEl.innerHTML = links
    .map(({ label, href }) => {
      const active = currentHash === href || currentHash.startsWith(href + '/');
      return `<a href="${href}" class="nav-link${active ? ' active' : ''}">${label}</a>`;
    })
    .join('');

  // User info — fetch once per session
  if (!_cachedUserName) {
    try {
      const perfil = await apiFetch('/auth/perfil');
      _cachedUserName = perfil?.nombre ?? 'Usuario';
    } catch {
      _cachedUserName = 'Usuario';
    }
  }

  actionsEl.innerHTML = `
    <span class="header-user">${_cachedUserName}</span>
    <button class="btn btn-ghost btn-sm" id="logout-btn">Cerrar sesión</button>
  `;

  document.getElementById('logout-btn').addEventListener('click', async () => {
    try { await apiFetch('/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
    clearToken();
    _cachedUserName = null;
    window.location.hash = '#/login';
  });
}

function hideHeader() {
  document.getElementById('app-header').style.display = 'none';
}

// ===== Main router =====
async function navigate() {
  const { path, params } = parseHash(window.location.hash);
  const main = document.getElementById('app-main');

  // Reset cache when logging out
  const route = ROUTES[path];

  // Unknown route
  if (!route) {
    main.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">🔍</div>
        <div class="empty-state-title">Página no encontrada</div>
        <div class="empty-state-text">La ruta <code>${path}</code> no existe.</div>
        <a href="#/" class="btn btn-primary mt-4">Ir al inicio</a>
      </div>`;
    hideHeader();
    return;
  }

  const isPublic = PUBLIC_ROUTES.includes(path);

  // Auth guard
  if (!isPublic) {
    if (!isAuthenticated()) {
      window.location.hash = '#/login';
      return;
    }
    const role = getUserRole();
    if (route.role && role !== route.role) {
      showToast('No tienes permiso para acceder a esa página.', 'error');
      // Redirect to own dashboard
      window.location.hash = role === 'alumno' ? '#/alumno'
        : role === 'profesor' ? '#/profesor'
        : '#/admin';
      return;
    }
  }

  // If authenticated user visits login/register, redirect to dashboard
  if (isPublic && isAuthenticated()) {
    const role = getUserRole();
    const dest = role === 'alumno' ? '#/alumno'
      : role === 'profesor' ? '#/profesor'
      : '#/admin';
    window.location.hash = dest;
    return;
  }

  // Header visibility
  if (isPublic) {
    hideHeader();
  } else {
    await renderHeader(getUserRole());
  }

  // Scroll to top
  window.scrollTo(0, 0);

  // Clear main and load page module
  main.innerHTML = '';
  try {
    const mod = await loadModule(route.page);
    await mod.render(main, params);
  } catch (err) {
    console.error('Router error:', err);
    main.innerHTML = `
      <div class="alert alert-error">
        <strong>Error al cargar la página:</strong> ${err.message}
      </div>`;
  }
}

// ===== Bootstrap =====
window.addEventListener('hashchange', navigate);
window.addEventListener('load', navigate);

// Trigger immediately for direct URL access
navigate();
