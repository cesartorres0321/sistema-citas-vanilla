/* ===== MODAL ===== */

let _modalResolve = null;

export function showModal(title, bodyHTML, buttons = []) {
  const overlay = document.getElementById('modal-overlay');
  const titleEl = document.getElementById('modal-title');
  const bodyEl  = document.getElementById('modal-body');
  const footerEl = document.getElementById('modal-footer');
  const closeBtn = document.getElementById('modal-close');

  titleEl.textContent = title;
  bodyEl.innerHTML = bodyHTML;

  // Render action buttons
  footerEl.innerHTML = '';
  buttons.forEach(({ text, className = 'btn btn-primary', onClick, type = 'button' }) => {
    const btn = document.createElement('button');
    btn.textContent = text;
    btn.className = className;
    btn.type = type;
    btn.addEventListener('click', () => onClick?.(btn));
    footerEl.appendChild(btn);
  });

  overlay.style.display = 'flex';
  document.body.style.overflow = 'hidden';

  // Close on X button
  closeBtn.onclick = hideModal;

  // Close on backdrop click
  overlay.onclick = (e) => {
    if (e.target === overlay) hideModal();
  };

  // Close on Escape
  const escHandler = (e) => {
    if (e.key === 'Escape') { hideModal(); document.removeEventListener('keydown', escHandler); }
  };
  document.addEventListener('keydown', escHandler);
}

export function hideModal() {
  const overlay = document.getElementById('modal-overlay');
  overlay.style.display = 'none';
  document.body.style.overflow = '';
  if (_modalResolve) { _modalResolve(false); _modalResolve = null; }
}

/* ===== TOAST ===== */

export function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const icons = { success: '✓', error: '✕', info: 'ℹ' };
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${icons[type] ?? 'ℹ'}</span>
    <span class="toast-message">${message}</span>
    <button class="toast-dismiss" aria-label="Cerrar">&times;</button>
  `;

  container.appendChild(toast);

  toast.querySelector('.toast-dismiss').addEventListener('click', () => removeToast(toast));

  setTimeout(() => removeToast(toast), 3500);
}

function removeToast(toast) {
  if (!toast.parentNode) return;
  toast.style.opacity = '0';
  toast.style.transform = 'translateX(30px)';
  toast.style.transition = 'opacity 0.25s, transform 0.25s';
  setTimeout(() => toast.remove(), 280);
}

/* ===== SPINNER ===== */

let _spinnerCount = 0;

export function showSpinner() {
  _spinnerCount++;
  document.getElementById('global-spinner').style.display = 'flex';
}

export function hideSpinner() {
  _spinnerCount = Math.max(0, _spinnerCount - 1);
  if (_spinnerCount === 0) {
    document.getElementById('global-spinner').style.display = 'none';
  }
}

/* ===== CONFIRM DIALOG ===== */

/**
 * Shows a browser confirm dialog. Returns Promise<boolean>.
 */
export function confirm(message) {
  return Promise.resolve(window.confirm(message));
}

/* ===== PAGINATION ===== */

/**
 * Renders pagination controls inside `container`.
 * @param {HTMLElement} container
 * @param {{ page: number, totalPages: number, total: number }} meta
 * @param {(page: number) => void} onPageChange
 */
export function renderPagination(container, meta, onPageChange) {
  container.innerHTML = '';
  if (!meta || meta.totalPages <= 1) return;

  const { page, totalPages } = meta;

  const wrap = document.createElement('div');
  wrap.className = 'pagination';

  const mkBtn = (label, targetPage, disabled = false, active = false) => {
    const btn = document.createElement('button');
    btn.className = 'pagination-btn' + (active ? ' active' : '');
    btn.textContent = label;
    btn.disabled = disabled;
    btn.addEventListener('click', () => !disabled && onPageChange(targetPage));
    return btn;
  };

  wrap.appendChild(mkBtn('«', 1, page === 1));
  wrap.appendChild(mkBtn('‹', page - 1, page === 1));

  // Page window: show at most 5 pages centred on current
  const start = Math.max(1, Math.min(page - 2, totalPages - 4));
  const end   = Math.min(totalPages, start + 4);
  for (let p = start; p <= end; p++) {
    wrap.appendChild(mkBtn(String(p), p, false, p === page));
  }

  wrap.appendChild(mkBtn('›', page + 1, page === totalPages));
  wrap.appendChild(mkBtn('»', totalPages, page === totalPages));

  const info = document.createElement('span');
  info.className = 'pagination-info';
  info.textContent = `Página ${page} de ${totalPages}`;
  wrap.appendChild(info);

  container.appendChild(wrap);
}

/* ===== AVATAR HELPER ===== */

/**
 * Returns an <img> or initials <span> suitable for use inside an .avatar element.
 * @param {{ nombre?: string, foto?: string }} user
 * @returns {string} HTML string
 */
export function avatarHTML(user = {}) {
  if (user.foto) {
    const src = user.foto.startsWith('data:') ? user.foto : `data:image/jpeg;base64,${user.foto}`;
    return `<img src="${src}" alt="Avatar de ${user.nombre ?? ''}" />`;
  }
  const initials = (user.nombre ?? '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() ?? '')
    .join('');
  return `<span>${initials}</span>`;
}
