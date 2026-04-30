import apiFetch from '../api.js';
import { showToast, showModal, hideModal, confirm, renderPagination } from '../components.js';

let _currentPage = 1;
const PAGE_SIZE   = 10;

export async function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1>Gestión de Profesores</h1>
      <button class="btn btn-primary" id="new-prof-btn">+ Nuevo Profesor</button>
    </div>
    <div id="prof-table-wrap"></div>
    <div id="prof-pagination"></div>
  `;

  document.getElementById('new-prof-btn').addEventListener('click', () => openProfModal(null));
  await loadProfesores(1);
}

async function loadProfesores(page) {
  _currentPage = page;
  const tableWrap = document.getElementById('prof-table-wrap');
  const pagEl     = document.getElementById('prof-pagination');
  if (!tableWrap) return;

  tableWrap.innerHTML = `<div class="text-center text-muted mt-4">Cargando...</div>`;

  try {
    const result = await apiFetch(`/profesores?page=${page}&limit=${PAGE_SIZE}`);
    const profs = Array.isArray(result) ? result : result?.data ?? [];
    const meta  = result?.meta ?? { page, totalPages: 1, total: profs.length };

    if (!profs.length) {
      tableWrap.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">👨‍🏫</div>
          <div class="empty-state-title">No hay profesores registrados</div>
        </div>`;
      if (pagEl) pagEl.innerHTML = '';
      return;
    }

    tableWrap.innerHTML = `
      <div class="table-wrapper">
        <table class="table">
          <thead>
            <tr>
              <th>#</th>
              <th>Nombre</th>
              <th>Correo</th>
              <th>Departamento</th>
              <th>Duración cita</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            ${profs.map((p, i) => `
              <tr>
                <td class="text-muted">${(page - 1) * PAGE_SIZE + i + 1}</td>
                <td class="font-medium">${p.nombre}</td>
                <td class="text-sm">${p.email}</td>
                <td>${p.departamento ?? '—'}</td>
                <td>${p.duracionCita ?? 30} min</td>
                <td>
                  <div class="actions">
                    <button class="btn btn-outline btn-sm btn-edit"
                      data-prof='${JSON.stringify(p).replace(/'/g,"&#39;")}'>Editar</button>
                    <button class="btn btn-outline-danger btn-sm btn-delete" data-id="${p.id}">Eliminar</button>
                  </div>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`;

    // Edit listeners
    tableWrap.querySelectorAll('.btn-edit').forEach(btn => {
      btn.addEventListener('click', () => {
        try {
          const prof = JSON.parse(btn.dataset.prof.replace(/&#39;/g, "'"));
          openProfModal(prof);
        } catch { showToast('Error al cargar datos del profesor.', 'error'); }
      });
    });

    // Delete listeners
    tableWrap.querySelectorAll('.btn-delete').forEach(btn => {
      btn.addEventListener('click', async () => {
        const ok = await confirm('¿Eliminar este profesor? Esta acción no se puede deshacer.');
        if (!ok) return;
        btn.disabled = true;
        try {
          await apiFetch(`/profesores/${btn.dataset.id}`, { method: 'DELETE' });
          showToast('Profesor eliminado.', 'success');
          await loadProfesores(_currentPage);
        } catch (err) { showToast(err.message, 'error'); btn.disabled = false; }
      });
    });

    // Pagination
    if (pagEl) {
      renderPagination(pagEl, meta, (p) => loadProfesores(p));
    }
  } catch (err) {
    tableWrap.innerHTML = `<div class="alert alert-error">Error: ${err.message}</div>`;
  }
}

function openProfModal(prof = null) {
  const isEdit = !!prof;
  const title  = isEdit ? 'Editar Profesor' : 'Nuevo Profesor';

  showModal(title, `
    <form id="prof-form" novalidate>
      <div class="form-group">
        <label class="form-label required">Nombre</label>
        <input type="text" id="pf-nombre" class="form-control" value="${prof?.nombre ?? ''}" required>
        <span class="form-error" id="pf-err-nombre"></span>
      </div>
      <div class="form-group">
        <label class="form-label required">Correo electrónico</label>
        <input type="email" id="pf-email" class="form-control" value="${prof?.email ?? ''}" required>
        <span class="form-error" id="pf-err-email"></span>
      </div>
      ${!isEdit ? `
      <div class="form-group">
        <label class="form-label required">Contraseña</label>
        <input type="password" id="pf-password" class="form-control" placeholder="Mínimo 6 caracteres" required>
        <span class="form-error" id="pf-err-password"></span>
      </div>` : ''}
      <div class="form-group">
        <label class="form-label required">Departamento</label>
        <input type="text" id="pf-departamento" class="form-control" value="${prof?.departamento ?? ''}" required>
        <span class="form-error" id="pf-err-departamento"></span>
      </div>
      <span class="form-error" id="pf-global-error" style="display:none"></span>
    </form>
  `, [
    { text: 'Cancelar', className: 'btn btn-ghost', onClick: hideModal },
    {
      text: isEdit ? 'Guardar cambios' : 'Crear Profesor',
      className: 'btn btn-primary',
      onClick: async (submitBtn) => {
        const nombre       = document.getElementById('pf-nombre').value.trim();
        const email        = document.getElementById('pf-email').value.trim();
        const password     = document.getElementById('pf-password')?.value ?? '';
        const departamento = document.getElementById('pf-departamento').value.trim();

        const setErr = (id, msg) => {
          const el = document.getElementById(id);
          if (!el) return;
          el.textContent = msg; el.style.display = msg ? 'block' : 'none';
        };

        setErr('pf-err-nombre', ''); setErr('pf-err-email', '');
        setErr('pf-err-password', ''); setErr('pf-err-departamento', '');
        document.getElementById('pf-global-error').style.display = 'none';

        let valid = true;
        if (!nombre)      { setErr('pf-err-nombre', 'El nombre es requerido.'); valid = false; }
        if (!email)       { setErr('pf-err-email', 'El correo es requerido.'); valid = false; }
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setErr('pf-err-email', 'Correo inválido.'); valid = false; }
        if (!isEdit && !password)     { setErr('pf-err-password', 'La contraseña es requerida.'); valid = false; }
        if (!isEdit && password.length < 6) { setErr('pf-err-password', 'Mínimo 6 caracteres.'); valid = false; }
        if (!departamento) { setErr('pf-err-departamento', 'El departamento es requerido.'); valid = false; }
        if (!valid) return;

        submitBtn.disabled = true;
        submitBtn.classList.add('btn-loading');

        try {
          if (isEdit) {
            await apiFetch(`/profesores/${prof.id}`, { method: 'PUT', body: { nombre, email, departamento } });
            showToast('Profesor actualizado.', 'success');
          } else {
            await apiFetch('/profesores', { method: 'POST', body: { nombre, email, password, departamento } });
            showToast('Profesor creado.', 'success');
          }
          hideModal();
          await loadProfesores(_currentPage);
        } catch (err) {
          const globalEl = document.getElementById('pf-global-error');
          globalEl.textContent = err.message;
          globalEl.style.display = 'block';
          submitBtn.disabled = false;
          submitBtn.classList.remove('btn-loading');
        }
      },
    },
  ]);
}
