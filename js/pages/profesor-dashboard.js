import apiFetch from '../api.js';
import { showToast, confirm } from '../components.js';
import { formatDate, formatTime, getTomorrow } from '../utils.js';
import { getUserId } from '../auth.js';

export async function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1>Panel del Profesor</h1>
    </div>
    <div class="tabs">
      <div class="tab-list">
        <button class="tab-btn active" data-tab="citas">Citas</button>
        <button class="tab-btn" data-tab="calendario">Calendario</button>
        <button class="tab-btn" data-tab="disponibilidad">Disponibilidad</button>
        <button class="tab-btn" data-tab="reportes">Reportes</button>
      </div>
      <div class="tab-content active" id="tab-citas"></div>
      <div class="tab-content" id="tab-calendario"></div>
      <div class="tab-content" id="tab-disponibilidad"></div>
      <div class="tab-content" id="tab-reportes"></div>
    </div>
  `;

  // Tab switching
  let activeTab = 'citas';
  const tabBtns = container.querySelectorAll('.tab-btn');
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      tabBtns.forEach(b => b.classList.remove('active'));
      container.querySelectorAll('.tab-content').forEach(tc => tc.classList.remove('active'));
      btn.classList.add('active');
      const tab = btn.dataset.tab;
      document.getElementById(`tab-${tab}`).classList.add('active');
      if (tab !== activeTab) {
        activeTab = tab;
        loadTab(tab);
      }
    });
  });

  // Load initial tab
  loadTab('citas');

  async function loadTab(tab) {
    const el = document.getElementById(`tab-${tab}`);
    el.innerHTML = `<div class="text-center text-muted mt-4">Cargando...</div>`;

    try {
      switch (tab) {
        case 'citas':         await renderCitasTab(el); break;
        case 'calendario':    await renderCalendarioTab(el); break;
        case 'disponibilidad':await renderDisponibilidadTab(el); break;
        case 'reportes':      await renderReportesTab(el); break;
      }
    } catch (err) {
      el.innerHTML = `<div class="alert alert-error">Error: ${err.message}</div>`;
    }
  }
}

// ============================
// TAB: CITAS
// ============================
async function renderCitasTab(el) {
  const result = await apiFetch('/citas?limit=100');
  const citas  = Array.isArray(result) ? result : result?.data ?? [];

  const activas   = citas.filter(c => c.estado === 'agendada');
  const historial = citas.filter(c => c.estado !== 'agendada');

  el.innerHTML = `
    <div class="mb-6">
      <h3 class="section-title">Citas Activas</h3>
      <div id="p-activas"></div>
    </div>
    <div>
      <h3 class="section-title">Historial</h3>
      <div id="p-historial"></div>
    </div>
  `;

  renderActivasList(el.querySelector('#p-activas'), activas);
  renderHistorialList(el.querySelector('#p-historial'), historial);
}

function estadoBadge(estado) {
  const map = { agendada: 'badge-agendada', completada: 'badge-completada', cancelada: 'badge-cancelada' };
  const labels = { agendada: 'Agendada', completada: 'Completada', cancelada: 'Cancelada' };
  return `<span class="badge ${map[estado] ?? ''}">${labels[estado] ?? estado}</span>`;
}

function citaHTML(c, showActions) {
  const alumnoName = c.alumno?.nombre ?? c.alumnoNombre ?? 'Alumno';
  return `
    <div class="cita-item mb-3" data-id="${c.id}">
      <div class="cita-item-info">
        <div class="cita-item-title">${alumnoName} ${estadoBadge(c.estado)}</div>
        <div class="cita-item-meta">
          <span>${formatDate(c.fecha)}</span>
          <span>${formatTime(c.horaInicio)} – ${formatTime(c.horaFin)}</span>
          ${c.motivo ? `<span>${c.motivo.length > 60 ? c.motivo.slice(0, 60) + '…' : c.motivo}</span>` : ''}
        </div>
      </div>
      ${showActions ? `
      <div class="cita-item-actions">
        <button class="btn btn-success btn-sm btn-completar" data-id="${c.id}">Completar</button>
        <button class="btn btn-outline-danger btn-sm btn-cancelar" data-id="${c.id}">Cancelar</button>
      </div>` : ''}
    </div>`;
}

function renderActivasList(el, activas) {
  if (!activas.length) {
    el.innerHTML = `<div class="empty-state"><div class="empty-state-icon">📅</div><div class="empty-state-title">Sin citas activas</div></div>`;
    return;
  }
  el.innerHTML = activas.map(c => citaHTML(c, true)).join('');

  el.querySelectorAll('.btn-completar').forEach(btn => {
    btn.addEventListener('click', async () => {
      const ok = await confirm('¿Marcar esta cita como completada?');
      if (!ok) return;
      btn.disabled = true;
      try {
        await apiFetch(`/citas/${btn.dataset.id}/completar`, { method: 'PATCH' });
        showToast('Cita completada.', 'success');
        // Reload the tab
        document.querySelector('.tab-btn[data-tab="citas"]')?.click();
      } catch (err) { showToast(err.message, 'error'); btn.disabled = false; }
    });
  });

  el.querySelectorAll('.btn-cancelar').forEach(btn => {
    btn.addEventListener('click', async () => {
      const ok = await confirm('¿Cancelar esta cita?');
      if (!ok) return;
      btn.disabled = true;
      try {
        await apiFetch(`/citas/${btn.dataset.id}/cancelar`, { method: 'PATCH' });
        showToast('Cita cancelada.', 'success');
        document.querySelector('.tab-btn[data-tab="citas"]')?.click();
      } catch (err) { showToast(err.message, 'error'); btn.disabled = false; }
    });
  });
}

function renderHistorialList(el, historial) {
  if (!historial.length) {
    el.innerHTML = `<div class="empty-state"><div class="empty-state-icon">📋</div><div class="empty-state-title">Sin historial</div></div>`;
    return;
  }
  el.innerHTML = historial.map(c => citaHTML(c, false)).join('');
}

// ============================
// TAB: CALENDARIO
// ============================
async function renderCalendarioTab(el) {
  const profesorId = getUserId();
  const now = new Date();
  let mes  = now.getMonth() + 1;  // 1-12
  let anio = now.getFullYear();

  el.innerHTML = `
    <div class="calendar-wrapper" id="calendar-wrap"></div>
    <div id="day-citas" class="mt-4"></div>
  `;

  await drawCalendar(profesorId, mes, anio);

  async function drawCalendar(pid, m, y) {
    const calWrap = document.getElementById('calendar-wrap');
    calWrap.innerHTML = `<div class="text-center text-muted p-4">Cargando calendario...</div>`;

    let citasDelMes = [];
    try {
      const result = await apiFetch(`/citas/profesor/${pid}/calendario?mes=${m}&anio=${y}`);
      citasDelMes = Array.isArray(result) ? result : result?.data ?? [];
    } catch {
      citasDelMes = [];
    }

    // Group citas by date
    const citasByDate = {};
    citasDelMes.forEach(c => {
      const d = String(c.fecha).split('T')[0];
      if (!citasByDate[d]) citasByDate[d] = [];
      citasByDate[d].push(c);
    });

    const monthNames = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
    const dayNames   = ['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];

    // First day of month (0=Sunday)
    const firstDay = new Date(y, m - 1, 1).getDay();
    const daysInMonth = new Date(y, m, 0).getDate();
    const todayStr = new Date().toISOString().split('T')[0];

    let gridCells = '';
    // Blank cells before first day
    for (let i = 0; i < firstDay; i++) {
      gridCells += `<div class="calendar-day empty"></div>`;
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      const hasCitas = !!citasByDate[dateStr]?.length;
      const isToday  = dateStr === todayStr;
      gridCells += `
        <div class="calendar-day${isToday ? ' today' : ''}" data-date="${dateStr}">
          <span class="calendar-day-num">${d}</span>
          ${hasCitas ? `<div>${citasByDate[dateStr].map(() => `<span class="calendar-day-dot"></span>`).join('')}</div>` : ''}
        </div>`;
    }

    calWrap.innerHTML = `
      <div class="calendar-nav">
        <button class="btn btn-ghost btn-sm" id="cal-prev">&laquo; Anterior</button>
        <h3>${monthNames[m-1]} ${y}</h3>
        <button class="btn btn-ghost btn-sm" id="cal-next">Siguiente &raquo;</button>
      </div>
      <div class="calendar-days-header">
        ${dayNames.map(n => `<span>${n}</span>`).join('')}
      </div>
      <div class="calendar-grid">${gridCells}</div>
    `;

    // Navigation
    document.getElementById('cal-prev').addEventListener('click', async () => {
      m--; if (m < 1) { m = 12; y--; }
      mes = m; anio = y;
      await drawCalendar(pid, m, y);
    });
    document.getElementById('cal-next').addEventListener('click', async () => {
      m++; if (m > 12) { m = 1; y++; }
      mes = m; anio = y;
      await drawCalendar(pid, m, y);
    });

    // Day click
    calWrap.querySelectorAll('.calendar-day:not(.empty)').forEach(dayEl => {
      dayEl.addEventListener('click', () => {
        calWrap.querySelectorAll('.calendar-day').forEach(d => d.classList.remove('selected'));
        dayEl.classList.add('selected');
        const dateStr = dayEl.dataset.date;
        const dayCitas = citasByDate[dateStr] ?? [];
        showDayCitas(dateStr, dayCitas);
      });
    });
  }

  function showDayCitas(dateStr, citas) {
    const el = document.getElementById('day-citas');
    if (!citas.length) {
      el.innerHTML = `<div class="alert alert-info">Sin citas para el ${formatDate(dateStr)}.</div>`;
      return;
    }
    el.innerHTML = `
      <div class="card">
        <h3 class="mb-3">Citas del ${formatDate(dateStr)}</h3>
        ${citas.map(c => `
          <div class="cita-item mb-2">
            <div class="cita-item-info">
              <div class="cita-item-title">${c.alumno?.nombre ?? 'Alumno'} ${estadoBadge(c.estado)}</div>
              <div class="cita-item-meta">
                <span>${formatTime(c.horaInicio)} – ${formatTime(c.horaFin)}</span>
                ${c.motivo ? `<span>${c.motivo}</span>` : ''}
              </div>
            </div>
          </div>`).join('')}
      </div>`;
  }
}

// ============================
// TAB: DISPONIBILIDAD
// ============================
async function renderDisponibilidadTab(el) {
  // Dynamically import to avoid circular dependency
  const mod = await import('./profesor-disponibilidad.js');
  await mod.render(el);
}

// ============================
// TAB: REPORTES
// ============================
async function renderReportesTab(el) {
  const profesorId = getUserId();
  const stats = await apiFetch(`/profesores/${profesorId}/estadisticas`);

  const cards = [
    { label: 'Total de Citas',  value: stats.total ?? 0,      icon: '📅', cls: 'stat-blue' },
    { label: 'Agendadas',       value: stats.agendada ?? 0,   icon: '🕐', cls: 'stat-orange' },
    { label: 'Completadas',     value: stats.completada ?? 0, icon: '✅', cls: 'stat-green' },
    { label: 'Canceladas',      value: stats.cancelada ?? 0,  icon: '❌', cls: 'stat-red' },
  ];

  el.innerHTML = `
    <h3 class="mb-4">Estadísticas de Citas</h3>
    <div class="grid-4">
      ${cards.map(c => `
        <div class="stat-card ${c.cls}">
          <div class="stat-card-icon">${c.icon}</div>
          <div class="stat-card-value">${c.value}</div>
          <div class="stat-card-label">${c.label}</div>
        </div>`).join('')}
    </div>`;
}
