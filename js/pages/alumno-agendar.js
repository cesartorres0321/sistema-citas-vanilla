import apiFetch from '../api.js';
import { showToast, avatarHTML } from '../components.js';
import { formatDate, formatTime, getTomorrow } from '../utils.js';

export async function render(container, { profesorId } = {}) {
  if (!profesorId) {
    container.innerHTML = `<div class="alert alert-error">Profesor no especificado.</div>`;
    return;
  }

  container.innerHTML = `<div class="text-center text-muted mt-8">Cargando...</div>`;

  let profesor;
  try {
    profesor = await apiFetch(`/profesores/${profesorId}`);
  } catch (err) {
    container.innerHTML = `<div class="alert alert-error">Error al cargar el profesor: ${err.message}</div>`;
    return;
  }

  container.innerHTML = `
    <div class="mb-4">
      <a href="#/alumno/profesores" class="btn btn-ghost btn-sm">&larr; Volver a Profesores</a>
    </div>

    <!-- Professor info card -->
    <div class="card mb-6">
      <div class="flex items-center gap-4">
        <div class="avatar avatar-lg">${avatarHTML(profesor)}</div>
        <div>
          <h2 class="mb-1">${profesor.nombre}</h2>
          <div class="text-muted text-sm">${profesor.departamento ?? ''}</div>
          <div class="text-sm mt-1">
            <span class="prof-card-duration">⏱ ${profesor.duracionCita ?? 30} min por cita</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Booking form -->
    <div class="card">
      <h3 class="mb-4">Agendar Nueva Cita</h3>
      <form id="agendar-form" novalidate>
        <div class="form-group">
          <label class="form-label required" for="ag-motivo">Motivo de la cita</label>
          <textarea id="ag-motivo" class="form-control" rows="3" maxlength="500"
            placeholder="Describe brevemente el motivo de tu cita..."></textarea>
          <div class="char-counter"><span id="char-count">0</span> / 500</div>
          <span class="form-error" id="err-motivo"></span>
        </div>

        <div class="form-group">
          <label class="form-label required" for="ag-fecha">Fecha</label>
          <input type="date" id="ag-fecha" class="form-control" min="${getTomorrow()}">
          <span class="form-error" id="err-fecha"></span>
        </div>

        <div class="form-group" id="slots-group">
          <label class="form-label">Horario disponible</label>
          <div id="slots-container">
            <p class="text-muted text-sm">Selecciona una fecha para ver los horarios disponibles.</p>
          </div>
          <span class="form-error" id="err-slot"></span>
        </div>

        <div class="form-error mb-3" id="global-error" style="display:none"></div>

        <div class="flex gap-3">
          <a href="#/alumno/profesores" class="btn btn-ghost">Cancelar</a>
          <button type="submit" class="btn btn-orange btn-lg" id="submit-btn" disabled>
            Confirmar cita
          </button>
        </div>
      </form>
    </div>
  `;

  const form         = document.getElementById('agendar-form');
  const motivoInput  = document.getElementById('ag-motivo');
  const fechaInput   = document.getElementById('ag-fecha');
  const slotsEl      = document.getElementById('slots-container');
  const submitBtn    = document.getElementById('submit-btn');
  const charCount    = document.getElementById('char-count');
  const globalErr    = document.getElementById('global-error');

  let selectedSlot = null;

  // Char counter
  motivoInput.addEventListener('input', () => {
    const len = motivoInput.value.length;
    charCount.textContent = len;
    charCount.parentElement.classList.toggle('over-limit', len >= 500);
  });

  // Fetch available slots when date changes
  fechaInput.addEventListener('change', async () => {
    const fecha = fechaInput.value;
    if (!fecha) return;

    selectedSlot = null;
    submitBtn.disabled = true;
    slotsEl.innerHTML = `<div class="spinner-sm"></div>`;

    try {
      const slots = await apiFetch(`/citas/profesor/${profesorId}/horarios-disponibles?fecha=${fecha}`);
      const list = Array.isArray(slots) ? slots : slots?.data ?? [];

      if (!list.length) {
        slotsEl.innerHTML = `
          <div class="alert alert-warning">
            No hay horarios disponibles para el <strong>${formatDate(fecha)}</strong>.
            Prueba con otra fecha.
          </div>`;
        return;
      }

      slotsEl.innerHTML = `
        <p class="text-sm text-muted mb-2">
          Horarios para ${formatDate(fecha)} — elige uno:
        </p>
        <div class="slot-grid">
          ${list.map(s =>
            `<button type="button" class="slot-btn"
              data-inicio="${s.horaInicio}"
              data-fin="${s.horaFin}">
              ${formatTime(s.horaInicio)}
            </button>`
          ).join('')}
        </div>`;

      slotsEl.querySelectorAll('.slot-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          slotsEl.querySelectorAll('.slot-btn').forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
          selectedSlot = { horaInicio: btn.dataset.inicio, horaFin: btn.dataset.fin };
          submitBtn.disabled = false;
          document.getElementById('err-slot').style.display = 'none';
        });
      });
    } catch (err) {
      slotsEl.innerHTML = `<div class="alert alert-error">Error al cargar horarios: ${err.message}</div>`;
    }
  });

  const setError = (id, msg) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = msg;
    el.style.display = msg ? 'block' : 'none';
    const input = el.previousElementSibling;
    if (input?.classList?.contains('form-control')) {
      input.classList.toggle('is-invalid', !!msg);
    }
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    globalErr.style.display = 'none';

    const motivo = motivoInput.value.trim();
    const fecha  = fechaInput.value;

    let valid = true;
    if (!motivo) { setError('err-motivo', 'El motivo es requerido.'); valid = false; }
    if (!fecha)  { setError('err-fecha', 'Selecciona una fecha.'); valid = false; }
    else { setError('err-fecha', ''); }
    if (!selectedSlot) {
      document.getElementById('err-slot').textContent = 'Selecciona un horario.';
      document.getElementById('err-slot').style.display = 'block';
      valid = false;
    }
    if (!valid) return;

    submitBtn.disabled = true;
    submitBtn.classList.add('btn-loading');

    try {
      await apiFetch('/citas', {
        method: 'POST',
        body: {
          profesorId: Number(profesorId),
          fecha,
          horaInicio: selectedSlot.horaInicio,
          horaFin:    selectedSlot.horaFin,
          motivo,
        },
      });
      showToast('¡Cita agendada exitosamente!', 'success');
      window.location.hash = '#/alumno';
    } catch (err) {
      globalErr.textContent = err.message || 'Error al agendar la cita.';
      globalErr.style.display = 'block';
      submitBtn.disabled = false;
      submitBtn.classList.remove('btn-loading');
    }
  });
}
