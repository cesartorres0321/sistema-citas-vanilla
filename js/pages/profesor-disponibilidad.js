import apiFetch from '../api.js';
import { showToast, confirm } from '../components.js';
import { getDayName, formatDateShort } from '../utils.js';
import { getUserId } from '../auth.js';

export async function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1>Gestión de Disponibilidad</h1>
    </div>
    <div class="grid-2">
      <!-- Left: Horario Semanal -->
      <div class="card">
        <h3 class="mb-4">Horario Semanal</h3>
        <form id="dispo-form" novalidate class="mb-4">
          <div class="form-row">
            <div class="form-group">
              <label class="form-label required">Día de la semana</label>
              <select id="dispo-dia" class="form-control" required>
                <option value="">Selecciona...</option>
                ${[0,1,2,3,4,5,6].map(n => `<option value="${n}">${getDayName(n)}</option>`).join('')}
              </select>
              <span class="form-error" id="err-dia"></span>
            </div>
            <div class="form-group">
              <label class="form-label required">Hora inicio</label>
              <input type="time" id="dispo-inicio" class="form-control" required>
              <span class="form-error" id="err-inicio"></span>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label required">Hora fin</label>
            <input type="time" id="dispo-fin" class="form-control" required>
            <span class="form-error" id="err-fin"></span>
          </div>
          <span class="form-error" id="err-dispo-global" style="display:none"></span>
          <button type="submit" class="btn btn-primary" id="dispo-add-btn">+ Agregar horario</button>
        </form>
        <div id="dispo-list">
          <div class="text-muted text-sm">Cargando...</div>
        </div>
      </div>

      <!-- Right: Días Bloqueados -->
      <div class="card">
        <h3 class="mb-4">Días Bloqueados</h3>
        <form id="bloqueo-form" novalidate class="mb-4">
          <div class="form-group">
            <label class="form-label required">Fecha</label>
            <input type="date" id="bloqueo-fecha" class="form-control" required>
            <span class="form-error" id="err-bloqueo-fecha"></span>
          </div>
          <div class="form-group">
            <label class="form-label">Motivo (opcional)</label>
            <input type="text" id="bloqueo-motivo" class="form-control" placeholder="Ej. Vacaciones, Evento...">
          </div>
          <span class="form-error" id="err-bloqueo-global" style="display:none"></span>
          <button type="submit" class="btn btn-danger" id="bloqueo-add-btn">+ Bloquear día</button>
        </form>
        <div id="bloqueo-list">
          <div class="text-muted text-sm">Cargando...</div>
        </div>
      </div>
    </div>
  `;

  const profesorId = getUserId();
  await Promise.all([loadDisponibilidad(profesorId), loadBloqueos(profesorId)]);
  bindForms(profesorId);
}

async function loadDisponibilidad(profesorId) {
  const listEl = document.getElementById('dispo-list');
  if (!listEl) return;
  try {
    const result = await apiFetch(`/disponibilidad/${profesorId}`);
    const list = Array.isArray(result) ? result : result?.data ?? [];

    if (!list.length) {
      listEl.innerHTML = `<div class="empty-state"><div class="empty-state-icon">📆</div><div class="empty-state-title">Sin horarios configurados</div></div>`;
      return;
    }

    listEl.innerHTML = list.map(d => `
      <div class="schedule-item" data-id="${d.id}">
        <div class="schedule-item-info">
          <strong>${getDayName(d.diaSemana)}</strong>:
          ${d.horaInicio} – ${d.horaFin}
        </div>
        <button class="btn btn-outline-danger btn-sm del-dispo" data-id="${d.id}" title="Eliminar">✕</button>
      </div>`).join('');

    listEl.querySelectorAll('.del-dispo').forEach(btn => {
      btn.addEventListener('click', async () => {
        const ok = await confirm('¿Eliminar este horario?');
        if (!ok) return;
        btn.disabled = true;
        try {
          await apiFetch(`/disponibilidad/${btn.dataset.id}`, { method: 'DELETE' });
          showToast('Horario eliminado.', 'success');
          await loadDisponibilidad(profesorId);
        } catch (err) { showToast(err.message, 'error'); btn.disabled = false; }
      });
    });
  } catch (err) {
    listEl.innerHTML = `<div class="alert alert-error">Error: ${err.message}</div>`;
  }
}

async function loadBloqueos(profesorId) {
  const listEl = document.getElementById('bloqueo-list');
  if (!listEl) return;
  try {
    const result = await apiFetch(`/bloqueos/${profesorId}`);
    const list = Array.isArray(result) ? result : result?.data ?? [];

    if (!list.length) {
      listEl.innerHTML = `<div class="empty-state"><div class="empty-state-icon">🚫</div><div class="empty-state-title">Sin días bloqueados</div></div>`;
      return;
    }

    listEl.innerHTML = list.map(b => `
      <div class="schedule-item" data-id="${b.id}">
        <div class="schedule-item-info">
          <strong>${formatDateShort(b.fecha)}</strong>
          ${b.motivo ? ` — ${b.motivo}` : ''}
        </div>
        <button class="btn btn-outline-danger btn-sm del-bloqueo" data-id="${b.id}" title="Eliminar">✕</button>
      </div>`).join('');

    listEl.querySelectorAll('.del-bloqueo').forEach(btn => {
      btn.addEventListener('click', async () => {
        const ok = await confirm('¿Eliminar este bloqueo?');
        if (!ok) return;
        btn.disabled = true;
        try {
          await apiFetch(`/bloqueos/${btn.dataset.id}`, { method: 'DELETE' });
          showToast('Bloqueo eliminado.', 'success');
          await loadBloqueos(profesorId);
        } catch (err) { showToast(err.message, 'error'); btn.disabled = false; }
      });
    });
  } catch (err) {
    listEl.innerHTML = `<div class="alert alert-error">Error: ${err.message}</div>`;
  }
}

function bindForms(profesorId) {
  // ---- Disponibilidad form ----
  const dispoForm = document.getElementById('dispo-form');
  if (!dispoForm) return;

  dispoForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const dia    = document.getElementById('dispo-dia').value;
    const inicio = document.getElementById('dispo-inicio').value;
    const fin    = document.getElementById('dispo-fin').value;

    const setErr = (id, msg) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = msg;
      el.style.display = msg ? 'block' : 'none';
    };

    setErr('err-dia', ''); setErr('err-inicio', ''); setErr('err-fin', '');
    document.getElementById('err-dispo-global').style.display = 'none';

    let valid = true;
    if (dia === '')  { setErr('err-dia', 'Selecciona un día.'); valid = false; }
    if (!inicio)     { setErr('err-inicio', 'Ingresa la hora de inicio.'); valid = false; }
    if (!fin)        { setErr('err-fin', 'Ingresa la hora de fin.'); valid = false; }
    if (inicio && fin && inicio >= fin) { setErr('err-fin', 'La hora de fin debe ser mayor a la de inicio.'); valid = false; }
    if (!valid) return;

    const btn = document.getElementById('dispo-add-btn');
    btn.disabled = true;
    btn.classList.add('btn-loading');

    try {
      await apiFetch('/disponibilidad', {
        method: 'POST',
        body: { diaSemana: parseInt(dia, 10), horaInicio: inicio, horaFin: fin },
      });
      dispoForm.reset();
      showToast('Horario agregado.', 'success');
      await loadDisponibilidad(profesorId);
    } catch (err) {
      const globalEl = document.getElementById('err-dispo-global');
      globalEl.textContent = err.message;
      globalEl.style.display = 'block';
    } finally {
      btn.disabled = false;
      btn.classList.remove('btn-loading');
    }
  });

  // ---- Bloqueo form ----
  const bloqueoForm = document.getElementById('bloqueo-form');
  bloqueoForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const fecha  = document.getElementById('bloqueo-fecha').value;
    const motivo = document.getElementById('bloqueo-motivo').value.trim();

    const fechaErr = document.getElementById('err-bloqueo-fecha');
    const globalEl = document.getElementById('err-bloqueo-global');
    fechaErr.style.display = 'none';
    globalEl.style.display  = 'none';

    if (!fecha) {
      fechaErr.textContent = 'Selecciona una fecha.';
      fechaErr.style.display = 'block';
      return;
    }

    const btn = document.getElementById('bloqueo-add-btn');
    btn.disabled = true;
    btn.classList.add('btn-loading');

    try {
      const body = { fecha };
      if (motivo) body.motivo = motivo;
      await apiFetch('/bloqueos', { method: 'POST', body });
      bloqueoForm.reset();
      showToast('Día bloqueado.', 'success');
      await loadBloqueos(profesorId);
    } catch (err) {
      globalEl.textContent = err.message;
      globalEl.style.display = 'block';
    } finally {
      btn.disabled = false;
      btn.classList.remove('btn-loading');
    }
  });
}
