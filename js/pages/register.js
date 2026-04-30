import apiFetch from '../api.js';
import { showToast } from '../components.js';

export async function render(container) {
  container.innerHTML = `
    <div class="auth-page">
      <div class="auth-card" style="max-width:460px">
        <div class="auth-card-header">
          <h1>&#128197; Sistema de Citas</h1>
          <p>Crea tu cuenta nueva</p>
        </div>
        <div class="auth-card-body">
          <form id="register-form" novalidate>
            <div class="form-group">
              <label class="form-label required" for="reg-nombre">Nombre completo</label>
              <input type="text" id="reg-nombre" class="form-control" placeholder="Juan Pérez" required>
              <span class="form-error" id="err-nombre"></span>
            </div>
            <div class="form-group">
              <label class="form-label required" for="reg-email">Correo electrónico</label>
              <input type="email" id="reg-email" class="form-control" placeholder="correo@ejemplo.com" autocomplete="email" required>
              <span class="form-error" id="err-email"></span>
            </div>
            <div class="form-group">
              <label class="form-label required" for="reg-password">Contraseña</label>
              <input type="password" id="reg-password" class="form-control" placeholder="Mínimo 6 caracteres" autocomplete="new-password" required>
              <span class="form-error" id="err-password"></span>
            </div>
            <div class="form-group">
              <label class="form-label required" for="reg-role">Tipo de cuenta</label>
              <select id="reg-role" class="form-control" required>
                <option value="">Selecciona un tipo...</option>
                <option value="alumno">Alumno</option>
                <option value="profesor">Profesor</option>
              </select>
              <span class="form-error" id="err-role"></span>
            </div>
            <div class="form-group" id="field-matricula" style="display:none">
              <label class="form-label required" for="reg-matricula">Matrícula</label>
              <input type="text" id="reg-matricula" class="form-control" placeholder="A12345678">
              <span class="form-error" id="err-matricula"></span>
            </div>
            <div class="form-group" id="field-departamento" style="display:none">
              <label class="form-label required" for="reg-departamento">Departamento</label>
              <input type="text" id="reg-departamento" class="form-control" placeholder="Ciencias de la Computación">
              <span class="form-error" id="err-departamento"></span>
            </div>
            <div class="form-error mb-3" id="global-error" style="display:none"></div>
            <button type="submit" class="btn btn-orange btn-block btn-lg" id="reg-btn">
              Crear cuenta
            </button>
          </form>
          <div class="auth-footer-link">
            ¿Ya tienes cuenta? <a href="#/login">Inicia sesión</a>
          </div>
        </div>
      </div>
    </div>
  `;

  container.style.padding = '0';
  container.style.maxWidth = '100%';

  const form         = document.getElementById('register-form');
  const roleSelect   = document.getElementById('reg-role');
  const fieldMatric  = document.getElementById('field-matricula');
  const fieldDepto   = document.getElementById('field-departamento');
  const regBtn       = document.getElementById('reg-btn');
  const globalErr    = document.getElementById('global-error');

  // Show/hide conditional fields
  roleSelect.addEventListener('change', () => {
    const role = roleSelect.value;
    fieldMatric.style.display = role === 'alumno'   ? '' : 'none';
    fieldDepto.style.display  = role === 'profesor' ? '' : 'none';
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

  const clearErrors = () => {
    ['err-nombre','err-email','err-password','err-role','err-matricula','err-departamento']
      .forEach(id => setError(id, ''));
    globalErr.style.display = 'none';
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearErrors();

    const nombre      = document.getElementById('reg-nombre').value.trim();
    const email       = document.getElementById('reg-email').value.trim();
    const password    = document.getElementById('reg-password').value;
    const role        = roleSelect.value;
    const matricula   = document.getElementById('reg-matricula').value.trim();
    const departamento= document.getElementById('reg-departamento').value.trim();

    let valid = true;
    if (!nombre)       { setError('err-nombre', 'El nombre es requerido.'); valid = false; }
    if (!email)        { setError('err-email', 'El correo es requerido.'); valid = false; }
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError('err-email', 'Ingresa un correo válido.'); valid = false; }
    if (!password)     { setError('err-password', 'La contraseña es requerida.'); valid = false; }
    else if (password.length < 6) { setError('err-password', 'Mínimo 6 caracteres.'); valid = false; }
    if (!role)         { setError('err-role', 'Selecciona un tipo de cuenta.'); valid = false; }
    if (role === 'alumno'   && !matricula)    { setError('err-matricula', 'La matrícula es requerida.'); valid = false; }
    if (role === 'profesor' && !departamento) { setError('err-departamento', 'El departamento es requerido.'); valid = false; }
    if (!valid) return;

    const body = { nombre, email, password, role };
    if (role === 'alumno')   body.matricula    = matricula;
    if (role === 'profesor') body.departamento = departamento;

    regBtn.disabled = true;
    regBtn.classList.add('btn-loading');

    try {
      await apiFetch('/auth/register', { method: 'POST', body, skipAuth: true });
      showToast('Cuenta creada exitosamente. Inicia sesión.', 'success');
      window.location.hash = '#/login';
    } catch (err) {
      globalErr.textContent = err.message || 'Error al registrar. Intenta de nuevo.';
      globalErr.style.display = 'block';
    } finally {
      regBtn.disabled = false;
      regBtn.classList.remove('btn-loading');
    }
  });
}
