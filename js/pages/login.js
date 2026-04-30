import apiFetch from '../api.js';
import { setToken, getUserRole } from '../auth.js';
import { showToast } from '../components.js';

export async function render(container) {
  container.innerHTML = `
    <div class="auth-page">
      <div class="auth-card">
        <div class="auth-card-header">
          <h1>&#128197; Sistema de Citas</h1>
          <p>Inicia sesión para continuar</p>
        </div>
        <div class="auth-card-body">
          <form id="login-form" novalidate>
            <div class="form-group">
              <label class="form-label required" for="login-email">Correo electrónico</label>
              <input type="email" id="login-email" class="form-control" placeholder="correo@ejemplo.com" autocomplete="email" required>
              <span class="form-error" id="email-error"></span>
            </div>
            <div class="form-group">
              <label class="form-label required" for="login-password">Contraseña</label>
              <input type="password" id="login-password" class="form-control" placeholder="Tu contraseña" autocomplete="current-password" required>
              <span class="form-error" id="password-error"></span>
            </div>
            <div class="form-error mb-3" id="login-error" style="display:none"></div>
            <button type="submit" class="btn btn-orange btn-block btn-lg" id="login-btn">
              Iniciar Sesión
            </button>
          </form>
          <div class="auth-footer-link">
            ¿No tienes cuenta? <a href="#/register">Regístrate aquí</a>
          </div>
        </div>
      </div>
    </div>
  `;

  // Override main-content padding for auth page
  container.style.padding = '0';
  container.style.maxWidth = '100%';

  const form       = document.getElementById('login-form');
  const emailInput = document.getElementById('login-email');
  const passInput  = document.getElementById('login-password');
  const loginBtn   = document.getElementById('login-btn');
  const globalErr  = document.getElementById('login-error');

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
    ['email-error', 'password-error'].forEach(id => setError(id, ''));
    globalErr.style.display = 'none';
    globalErr.textContent = '';
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearErrors();

    const email    = emailInput.value.trim();
    const password = passInput.value;

    let valid = true;
    if (!email) { setError('email-error', 'El correo es requerido.'); valid = false; }
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError('email-error', 'Ingresa un correo válido.'); valid = false; }
    if (!password) { setError('password-error', 'La contraseña es requerida.'); valid = false; }
    if (!valid) return;

    loginBtn.disabled = true;
    loginBtn.classList.add('btn-loading');

    try {
      const result = await apiFetch('/auth/login', {
        method: 'POST',
        body: { email, password },
        skipAuth: true,
      });

      const token = result?.token ?? result;
      setToken(token);

      const role = getUserRole();
      showToast('¡Bienvenido/a!', 'success');

      setTimeout(() => {
        window.location.hash = role === 'alumno' ? '#/alumno'
          : role === 'profesor' ? '#/profesor'
          : '#/admin';
      }, 200);
    } catch (err) {
      globalErr.textContent = err.message || 'Credenciales incorrectas.';
      globalErr.style.display = 'block';
    } finally {
      loginBtn.disabled = false;
      loginBtn.classList.remove('btn-loading');
    }
  });
}
