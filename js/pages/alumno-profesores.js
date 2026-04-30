import apiFetch from '../api.js';
import { debounce } from '../utils.js';
import { avatarHTML } from '../components.js';

export async function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1>Buscar Profesores</h1>
      <div class="search-bar">
        <input type="text" id="prof-search" placeholder="Buscar por nombre o departamento...">
      </div>
    </div>
    <div id="prof-loading" class="text-center text-muted mt-8">Cargando profesores...</div>
    <div id="prof-grid" class="grid-3" style="display:none"></div>
  `;

  let _allProfesores = [];

  const loadingEl = document.getElementById('prof-loading');
  const gridEl    = document.getElementById('prof-grid');
  const searchEl  = document.getElementById('prof-search');

  try {
    const result = await apiFetch('/profesores?limit=100');
    _allProfesores = Array.isArray(result) ? result : result?.data ?? [];
    loadingEl.style.display = 'none';
    gridEl.style.display = '';
    renderGrid(_allProfesores);
  } catch (err) {
    loadingEl.textContent = 'Error al cargar profesores: ' + err.message;
    return;
  }

  function renderGrid(list) {
    if (!list.length) {
      gridEl.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1">
          <div class="empty-state-icon">👨‍🏫</div>
          <div class="empty-state-title">No se encontraron profesores</div>
          <div class="empty-state-text">Intenta con otro término de búsqueda.</div>
        </div>`;
      return;
    }

    gridEl.innerHTML = list.map(p => `
      <div class="prof-card">
        <div class="avatar avatar-lg">
          ${avatarHTML(p)}
        </div>
        <div>
          <div class="font-semibold text-base">${p.nombre}</div>
          <div class="prof-card-dept">${p.departamento ?? '—'}</div>
        </div>
        <div class="prof-card-duration">⏱ ${p.duracionCita ?? 30} min por cita</div>
        <a href="#/alumno/agendar/${p.id}" class="btn btn-primary btn-sm w-full">Ver horarios</a>
      </div>
    `).join('');
  }

  const doSearch = debounce((query) => {
    const q = query.toLowerCase();
    const filtered = _allProfesores.filter(p =>
      (p.nombre ?? '').toLowerCase().includes(q) ||
      (p.departamento ?? '').toLowerCase().includes(q)
    );
    renderGrid(filtered);
  }, 250);

  searchEl.addEventListener('input', (e) => doSearch(e.target.value.trim()));
}
