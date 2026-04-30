import apiFetch from '../api.js';
import { showToast, confirm } from '../components.js';
import { formatDate, formatTime } from '../utils.js';

export async function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1>Panel de Administración</h1>
    </div>
    <div class="tabs">
      <div class="tab-list">
        <button class="tab-btn active" data-tab="validar">Validar Citas</button>
        <button class="tab-btn" data-tab="reportes">Reportes</button>
      </div>
      <div class="tab-content active" id="tab-validar"></div>
      <div class="tab-content" id="tab-reportes"></div>
    </div>
  `;

  const tabs = container.querySelectorAll('.tab-btn');
  let loaded = new Set();

  const loadTab = async (tab) => {
    if (loaded.has(tab)) return;
    loaded.add(tab);
    const el = document.getElementById(`tab-${tab}`);
    try {
      if (tab === 'validar') await renderValidarTab(el);
      if (tab === 'reportes') await renderReportesTab(el);
    } catch (err) {
      el.innerHTML = `<div class="alert alert-error">Error: ${err.message}</div>`;
    }
  };

  tabs.forEach(btn => {
    btn.addEventListener('click', () => {
      tabs.forEach(b => b.classList.remove('active'));
      container.querySelectorAll('.tab-content').forEach(tc => tc.classList.remove('active'));
      btn.classList.add('active');
      const tab = btn.dataset.tab;
      document.getElementById(`tab-${tab}`).classList.add('active');
      loadTab(tab);
    });
  });

  await loadTab('validar');
}

// ============================
// TAB: VALIDAR CITAS
// ============================
let _allCitas = [];

async function renderValidarTab(el) {
  el.innerHTML = `
    <div class="filter-bar">
      <div class="form-group mb-0">
        <select id="estado-filter" class="form-control">
          <option value="">Todas las citas</option>
          <option value="agendada">Agendadas</option>
          <option value="completada">Completadas</option>
          <option value="cancelada">Canceladas</option>
        </select>
      </div>
      <button class="btn btn-ghost btn-sm" id="refresh-btn">↻ Actualizar</button>
    </div>
    <div id="citas-table-wrap"></div>
  `;

  await loadCitas();

  document.getElementById('estado-filter').addEventListener('change', () => {
    const estado = document.getElementById('estado-filter').value;
    renderCitasTable(estado);
  });

  document.getElementById('refresh-btn').addEventListener('click', async () => {
    loaded = new Set(); // allow re-load
    await loadCitas();
  });
}

async function loadCitas() {
  const tableWrap = document.getElementById('citas-table-wrap');
  if (!tableWrap) return;
  tableWrap.innerHTML = `<div class="text-center text-muted mt-4">Cargando citas...</div>`;
  try {
    const result = await apiFetch('/citas?limit=100');
    _allCitas = Array.isArray(result) ? result : result?.data ?? [];
    const estado = document.getElementById('estado-filter')?.value ?? '';
    renderCitasTable(estado);
  } catch (err) {
    tableWrap.innerHTML = `<div class="alert alert-error">Error: ${err.message}</div>`;
  }
}

function renderCitasTable(estadoFilter) {
  const tableWrap = document.getElementById('citas-table-wrap');
  if (!tableWrap) return;

  const citas = estadoFilter
    ? _allCitas.filter(c => c.estado === estadoFilter)
    : _allCitas;

  if (!citas.length) {
    tableWrap.innerHTML = `<div class="empty-state"><div class="empty-state-icon">📋</div><div class="empty-state-title">No hay citas</div><div class="empty-state-text">No se encontraron citas con el filtro seleccionado.</div></div>`;
    return;
  }

  const estadoBadge = (estado) => {
    const map = { agendada: 'badge-agendada', completada: 'badge-completada', cancelada: 'badge-cancelada' };
    const labels = { agendada: 'Agendada', completada: 'Completada', cancelada: 'Cancelada' };
    return `<span class="badge ${map[estado] ?? ''}">${labels[estado] ?? estado}</span>`;
  };

  tableWrap.innerHTML = `
    <div class="table-wrapper">
      <table class="table">
        <thead>
          <tr>
            <th>Alumno</th>
            <th>Profesor</th>
            <th>Fecha</th>
            <th>Hora</th>
            <th>Motivo</th>
            <th>Estado</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          ${citas.map(c => `
            <tr data-id="${c.id}">
              <td>${c.alumno?.nombre ?? '—'}</td>
              <td>${c.profesor?.nombre ?? '—'}</td>
              <td>${formatDate(c.fecha)}</td>
              <td>${formatTime(c.horaInicio)} – ${formatTime(c.horaFin)}</td>
              <td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"
                  title="${c.motivo ?? ''}">
                ${c.motivo ?? '—'}
              </td>
              <td>${estadoBadge(c.estado)}</td>
              <td>
                <div class="actions">
                  ${c.estado === 'agendada' ? `
                    <button class="btn btn-success btn-sm btn-completar" data-id="${c.id}">Completar</button>
                    <button class="btn btn-outline-danger btn-sm btn-cancelar" data-id="${c.id}">Cancelar</button>
                  ` : '—'}
                </div>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;

  // Completar
  tableWrap.querySelectorAll('.btn-completar').forEach(btn => {
    btn.addEventListener('click', async () => {
      const ok = await confirm('¿Marcar esta cita como completada?');
      if (!ok) return;
      btn.disabled = true;
      try {
        await apiFetch(`/citas/${btn.dataset.id}/completar`, { method: 'PATCH' });
        showToast('Cita completada.', 'success');
        await loadCitas();
      } catch (err) { showToast(err.message, 'error'); btn.disabled = false; }
    });
  });

  // Cancelar
  tableWrap.querySelectorAll('.btn-cancelar').forEach(btn => {
    btn.addEventListener('click', async () => {
      const ok = await confirm('¿Cancelar esta cita?');
      if (!ok) return;
      btn.disabled = true;
      try {
        await apiFetch(`/citas/${btn.dataset.id}/cancelar`, { method: 'PATCH' });
        showToast('Cita cancelada.', 'success');
        await loadCitas();
      } catch (err) { showToast(err.message, 'error'); btn.disabled = false; }
    });
  });
}

// ============================
// TAB: REPORTES
// ============================
async function renderReportesTab(el) {
  el.innerHTML = `<div class="text-center text-muted mt-4">Cargando reportes...</div>`;

  try {
    const [profResult, alumResult] = await Promise.all([
      apiFetch('/profesores?limit=1'),
      apiFetch('/alumnos?limit=1'),
    ]);

    const totalProf  = profResult?.meta?.total  ?? profResult?.total  ?? 0;
    const totalAlum  = alumResult?.meta?.total  ?? alumResult?.total  ?? 0;

    el.innerHTML = `
      <div class="grid-4 mb-6">
        <div class="stat-card stat-blue">
          <div class="stat-card-icon">👨‍🏫</div>
          <div class="stat-card-value">${totalProf}</div>
          <div class="stat-card-label">Total Profesores</div>
        </div>
        <div class="stat-card stat-orange">
          <div class="stat-card-icon">🎓</div>
          <div class="stat-card-value">${totalAlum}</div>
          <div class="stat-card-label">Total Alumnos</div>
        </div>
      </div>
      <div class="flex gap-4 flex-wrap">
        <a href="#/admin/profesores" class="btn btn-primary">Gestionar Profesores</a>
        <a href="#/admin/alumnos" class="btn btn-outline">Gestionar Alumnos</a>
      </div>`;
  } catch (err) {
    el.innerHTML = `<div class="alert alert-error">Error: ${err.message}</div>`;
  }
}
