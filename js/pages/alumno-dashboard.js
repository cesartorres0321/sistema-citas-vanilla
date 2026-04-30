import apiFetch from '../api.js';
import { showToast, showModal, hideModal, confirm, renderPagination } from '../components.js';
import { formatDate, formatTime, getTomorrow } from '../utils.js';

let _citas = [];

export async function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1>Mis Citas</h1>
      <a href="#/alumno/profesores" class="btn btn-orange">+ Nueva cita</a>
    </div>
    <div id="citas-loading" class="text-center text-muted mt-8">Cargando citas...</div>
    <div id="citas-content" style="display:none">
      <div class="mb-6">
        <h2 class="section-title">Citas Activas</h2>
        <div id="citas-activas"></div>
      </div>
      <div>
        <h2 class="section-title">Historial</h2>
        <div id="citas-historial"></div>
      </div>
    </div>
  `;

  await loadCitas();
}

async function loadCitas() {
  const loadingEl  = document.getElementById('citas-loading');
  const contentEl  = document.getElementById('citas-content');

  try {
    const result = await apiFetch('/citas?limit=100');
    _citas = Array.isArray(result) ? result : result?.data ?? [];

    loadingEl.style.display = 'none';
    contentEl.style.display = '';

    renderCitasActivas();
    renderHistorial();
  } catch (err) {
    loadingEl.textContent = 'Error al cargar citas: ' + err.message;
  }
}

function renderCitasActivas() {
  const el = document.getElementById('citas-activas');
  const activas = _citas.filter(c => c.estado === 'agendada');

  if (!activas.length) {
    el.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">📅</div>
        <div class="empty-state-title">Sin citas activas</div>
        <div class="empty-state-text">No tienes citas programadas. Busca un profesor para agendar.</div>
        <a href="#/alumno/profesores" class="btn btn-primary mt-4">Buscar Profesores</a>
      </div>`;
    return;
  }

  el.innerHTML = activas.map(c => citaItemHTML(c, true)).join('');
  attachCitaListeners(el, activas);
}

function renderHistorial() {
  const el = document.getElementById('citas-historial');
  const historial = _citas.filter(c => c.estado !== 'agendada');

  if (!historial.length) {
    el.innerHTML = `<div class="empty-state"><div class="empty-state-icon">📋</div><div class="empty-state-title">Sin historial</div></div>`;
    return;
  }

  el.innerHTML = historial.map(c => citaItemHTML(c, false)).join('');
}

function estadoBadge(estado) {
  const map = { agendada: 'badge-agendada', completada: 'badge-completada', cancelada: 'badge-cancelada' };
  const labels = { agendada: 'Agendada', completada: 'Completada', cancelada: 'Cancelada' };
  return `<span class="badge ${map[estado] ?? ''}">${labels[estado] ?? estado}</span>`;
}

function citaItemHTML(c, showActions) {
  const profesorName = c.profesor?.nombre ?? c.profesorNombre ?? 'Profesor';
  return `
    <div class="cita-item mb-3" data-id="${c.id}">
      <div class="cita-item-info">
        <div class="cita-item-title">${profesorName} ${estadoBadge(c.estado)}</div>
        <div class="cita-item-meta">
          <span>${formatDate(c.fecha)}</span>
          <span>${formatTime(c.horaInicio)} – ${formatTime(c.horaFin)}</span>
          ${c.motivo ? `<span title="${c.motivo}">${c.motivo.length > 60 ? c.motivo.slice(0, 60) + '…' : c.motivo}</span>` : ''}
        </div>
      </div>
      ${showActions ? `
      <div class="cita-item-actions">
        <button class="btn btn-outline btn-sm btn-reprogramar" data-id="${c.id}">Reprogramar</button>
        <button class="btn btn-outline-danger btn-sm btn-cancelar" data-id="${c.id}">Cancelar</button>
      </div>` : ''}
    </div>`;
}

function attachCitaListeners(el, citas) {
  el.querySelectorAll('.btn-cancelar').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.id;
      const ok = await confirm('¿Seguro que deseas cancelar esta cita?');
      if (!ok) return;
      btn.disabled = true;
      try {
        await apiFetch(`/citas/${id}/cancelar`, { method: 'PATCH' });
        showToast('Cita cancelada.', 'success');
        await loadCitas();
      } catch (err) {
        showToast(err.message, 'error');
        btn.disabled = false;
      }
    });
  });

  el.querySelectorAll('.btn-reprogramar').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      const cita = citas.find(c => String(c.id) === String(id));
      openReprogramarModal(cita);
    });
  });
}

function openReprogramarModal(cita) {
  const profesorId = cita.profesorId ?? cita.profesor?.id;

  showModal('Reprogramar Cita', `
    <div class="form-group">
      <label class="form-label required">Nueva fecha</label>
      <input type="date" id="rep-fecha" class="form-control" min="${getTomorrow()}">
      <span class="form-error" id="rep-fecha-err"></span>
    </div>
    <div class="form-group">
      <label class="form-label">Horarios disponibles</label>
      <div id="rep-slots">
        <p class="text-muted text-sm">Selecciona una fecha para ver horarios disponibles.</p>
      </div>
      <span class="form-error" id="rep-slot-err"></span>
    </div>
  `, [
    {
      text: 'Cancelar',
      className: 'btn btn-ghost',
      onClick: hideModal,
    },
    {
      text: 'Confirmar',
      className: 'btn btn-primary',
      onClick: async (confirmBtn) => {
        const fecha = document.getElementById('rep-fecha').value;
        const activeSlot = document.querySelector('.slot-btn.selected');

        const fechaErr = document.getElementById('rep-fecha-err');
        const slotErr  = document.getElementById('rep-slot-err');
        fechaErr.style.display = 'none';
        slotErr.style.display  = 'none';

        let valid = true;
        if (!fecha) { fechaErr.textContent = 'Selecciona una fecha.'; fechaErr.style.display = 'block'; valid = false; }
        if (!activeSlot) { slotErr.textContent = 'Selecciona un horario.'; slotErr.style.display = 'block'; valid = false; }
        if (!valid) return;

        const horaInicio = activeSlot.dataset.inicio;
        const horaFin    = activeSlot.dataset.fin;

        confirmBtn.disabled = true;
        confirmBtn.classList.add('btn-loading');
        try {
          await apiFetch(`/citas/${cita.id}/reprogramar`, {
            method: 'PATCH',
            body: { fecha, horaInicio, horaFin },
          });
          hideModal();
          showToast('Cita reprogramada.', 'success');
          await loadCitas();
        } catch (err) {
          showToast(err.message, 'error');
          confirmBtn.disabled = false;
          confirmBtn.classList.remove('btn-loading');
        }
      },
    },
  ]);

  // Attach date change listener after modal is shown
  const fechaInput = document.getElementById('rep-fecha');
  fechaInput.addEventListener('change', async () => {
    const fecha = fechaInput.value;
    if (!fecha || !profesorId) return;
    const slotsEl = document.getElementById('rep-slots');
    slotsEl.innerHTML = `<div class="spinner-sm"></div>`;
    try {
      const slots = await apiFetch(`/citas/profesor/${profesorId}/horarios-disponibles?fecha=${fecha}`);
      const list = Array.isArray(slots) ? slots : slots?.data ?? [];
      if (!list.length) {
        slotsEl.innerHTML = '<p class="text-muted text-sm">No hay horarios disponibles para esa fecha.</p>';
        return;
      }
      slotsEl.innerHTML = `<div class="slot-grid">${list.map(s =>
        `<button type="button" class="slot-btn" data-inicio="${s.horaInicio}" data-fin="${s.horaFin}">
          ${formatTime(s.horaInicio)}
        </button>`
      ).join('')}</div>`;
      slotsEl.querySelectorAll('.slot-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          slotsEl.querySelectorAll('.slot-btn').forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
        });
      });
    } catch {
      slotsEl.innerHTML = '<p class="text-muted text-sm">Error al cargar horarios.</p>';
    }
  });
}
