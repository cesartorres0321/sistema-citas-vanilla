import apiFetch from '../api.js';
import { showToast, avatarHTML } from '../components.js';
import { getUserRole } from '../auth.js';

export async function render(container) {
  container.innerHTML = `<div class="text-center text-muted mt-8">Cargando perfil...</div>`;

  let perfil;
  try {
    perfil = await apiFetch('/auth/perfil');
  } catch (err) {
    container.innerHTML = `<div class="alert alert-error">Error al cargar perfil: ${err.message}</div>`;
    return;
  }

  const role = getUserRole();
  const isProfesor = role === 'profesor';

  container.innerHTML = `
    <div class="page-header">
      <h1>Mi Perfil</h1>
    </div>
    <div class="grid-2" style="max-width:900px">
      <!-- Left: Avatar + info -->
      <div class="card">
        <div class="flex flex-col items-center gap-4 mb-6">
          <div class="avatar avatar-xl" id="avatar-el" title="Haz clic para cambiar la foto" style="cursor:pointer">
            ${avatarHTML(perfil)}
          </div>
          <input type="file" id="foto-input" accept="image/*" style="display:none">
          <p class="text-muted text-sm">Haz clic en el avatar para cambiar la foto</p>
        </div>

        <div class="form-group">
          <label class="form-label">Nombre</label>
          <div class="flex gap-2 items-center" id="nombre-display">
            <span id="nombre-value" class="flex-1 form-control" style="background:var(--color-gray-50)">${perfil.nombre}</span>
            <button class="btn btn-outline btn-sm" id="edit-nombre-btn">Editar</button>
          </div>
          <div class="flex gap-2 items-center" id="nombre-edit" style="display:none">
            <input type="text" id="nombre-input" class="form-control flex-1" value="${perfil.nombre}">
            <button class="btn btn-success btn-sm" id="save-nombre-btn">Guardar</button>
            <button class="btn btn-ghost btn-sm" id="cancel-nombre-btn">✕</button>
          </div>
          <span class="form-error" id="nombre-error"></span>
        </div>

        <div class="form-group">
          <label class="form-label">Correo electrónico</label>
          <input type="text" class="form-control" value="${perfil.email}" disabled>
        </div>

        ${role === 'alumno' ? `
        <div class="form-group">
          <label class="form-label">Matrícula</label>
          <input type="text" class="form-control" value="${perfil.matricula ?? '—'}" disabled>
        </div>` : ''}

        ${isProfesor ? `
        <div class="form-group">
          <label class="form-label">Departamento</label>
          <input type="text" class="form-control" value="${perfil.departamento ?? '—'}" disabled>
        </div>` : ''}
      </div>

      <!-- Right: Role info + duration (profesor) -->
      <div>
        <div class="card mb-4">
          <h3 class="mb-3">Información de Cuenta</h3>
          <div class="flex flex-col gap-3">
            <div class="flex justify-between">
              <span class="text-muted text-sm">Rol</span>
              <span class="badge ${role === 'admin' ? 'badge-admin' : role === 'profesor' ? 'badge-profesor' : 'badge-alumno'}">
                ${role.charAt(0).toUpperCase() + role.slice(1)}
              </span>
            </div>
            <div class="flex justify-between">
              <span class="text-muted text-sm">ID de usuario</span>
              <span class="text-sm">#${perfil.id}</span>
            </div>
          </div>
        </div>

        ${isProfesor ? `
        <div class="card">
          <h3 class="mb-3">Duración de Cita</h3>
          <p class="text-muted text-sm mb-3">Define cuántos minutos dura cada cita contigo.</p>
          <div class="form-group">
            <label class="form-label">Duración (minutos)</label>
            <select id="duracion-select" class="form-control">
              <option value="30" ${perfil.duracionCita == 30 ? 'selected' : ''}>30 minutos</option>
              <option value="45" ${perfil.duracionCita == 45 ? 'selected' : ''}>45 minutos</option>
              <option value="60" ${perfil.duracionCita == 60 ? 'selected' : ''}>60 minutos</option>
            </select>
          </div>
          <button class="btn btn-primary" id="save-duracion-btn">Guardar duración</button>
        </div>` : ''}
      </div>
    </div>
  `;

  // ---- Avatar upload ----
  const avatarEl   = document.getElementById('avatar-el');
  const fotoInput  = document.getElementById('foto-input');

  avatarEl.addEventListener('click', () => fotoInput.click());
  fotoInput.addEventListener('change', async () => {
    const file = fotoInput.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (ev) => {
      const base64 = ev.target.result; // full data URL
      avatarEl.innerHTML = `<img src="${base64}" alt="Avatar" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`;
      try {
        await apiFetch('/auth/perfil', { method: 'PATCH', body: { foto: base64 } });
        showToast('Foto actualizada.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
    reader.readAsDataURL(file);
  });

  // ---- Nombre edit ----
  const nombreDisplay = document.getElementById('nombre-display');
  const nombreEdit    = document.getElementById('nombre-edit');
  const nombreValue   = document.getElementById('nombre-value');
  const nombreInput   = document.getElementById('nombre-input');
  const nombreError   = document.getElementById('nombre-error');

  document.getElementById('edit-nombre-btn').addEventListener('click', () => {
    nombreDisplay.style.display = 'none';
    nombreEdit.style.display = '';
    nombreInput.focus();
  });

  document.getElementById('cancel-nombre-btn').addEventListener('click', () => {
    nombreDisplay.style.display = '';
    nombreEdit.style.display = 'none';
    nombreError.style.display = 'none';
    nombreInput.value = nombreValue.textContent;
  });

  document.getElementById('save-nombre-btn').addEventListener('click', async () => {
    const nombre = nombreInput.value.trim();
    nombreError.style.display = 'none';
    if (!nombre) {
      nombreError.textContent = 'El nombre no puede estar vacío.';
      nombreError.style.display = 'block';
      return;
    }
    const saveBtn = document.getElementById('save-nombre-btn');
    saveBtn.disabled = true;
    saveBtn.textContent = '...';
    try {
      await apiFetch('/auth/perfil', { method: 'PATCH', body: { nombre } });
      nombreValue.textContent = nombre;
      nombreDisplay.style.display = '';
      nombreEdit.style.display = 'none';
      showToast('Nombre actualizado.', 'success');
    } catch (err) {
      nombreError.textContent = err.message;
      nombreError.style.display = 'block';
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Guardar';
    }
  });

  // ---- Duración (profesor only) ----
  if (isProfesor) {
    document.getElementById('save-duracion-btn').addEventListener('click', async () => {
      const duracion = parseInt(document.getElementById('duracion-select').value, 10);
      const btn = document.getElementById('save-duracion-btn');
      btn.disabled = true;
      btn.classList.add('btn-loading');
      try {
        await apiFetch('/profesores/duracion', { method: 'PATCH', body: { duracionCita: duracion } });
        showToast('Duración actualizada.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        btn.disabled = false;
        btn.classList.remove('btn-loading');
      }
    });
  }
}
