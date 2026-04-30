import apiFetch from '../api.js';
import { getUserId } from '../auth.js';

export async function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1>Estadísticas</h1>
    </div>
    <div id="stats-loading" class="text-center text-muted mt-8">Cargando estadísticas...</div>
    <div id="stats-content" style="display:none"></div>
  `;

  const profesorId = getUserId();

  try {
    const stats = await apiFetch(`/profesores/${profesorId}/estadisticas`);

    document.getElementById('stats-loading').style.display = 'none';
    const content = document.getElementById('stats-content');
    content.style.display = '';

    const cards = [
      {
        label: 'Total de Citas',
        value: stats.total ?? 0,
        icon: '📅',
        cls: 'stat-blue',
        desc: 'Todas las citas registradas',
      },
      {
        label: 'Citas Agendadas',
        value: stats.agendada ?? 0,
        icon: '🕐',
        cls: 'stat-orange',
        desc: 'Pendientes de realizarse',
      },
      {
        label: 'Citas Completadas',
        value: stats.completada ?? 0,
        icon: '✅',
        cls: 'stat-green',
        desc: 'Finalizadas exitosamente',
      },
      {
        label: 'Citas Canceladas',
        value: stats.cancelada ?? 0,
        icon: '❌',
        cls: 'stat-red',
        desc: 'Canceladas por alumno o profesor',
      },
    ];

    content.innerHTML = `
      <div class="grid-4 mb-6">
        ${cards.map(c => `
          <div class="stat-card ${c.cls}">
            <div class="stat-card-icon">${c.icon}</div>
            <div class="stat-card-value">${c.value}</div>
            <div class="stat-card-label">${c.label}</div>
            <div class="text-xs text-muted mt-1">${c.desc}</div>
          </div>`).join('')}
      </div>

      ${stats.total > 0 ? `
      <div class="card" style="max-width:500px">
        <h3 class="mb-4">Distribución de Citas</h3>
        ${renderBar('Completadas', stats.completada ?? 0, stats.total, '#22C55E')}
        ${renderBar('Agendadas',   stats.agendada   ?? 0, stats.total, '#2563EB')}
        ${renderBar('Canceladas',  stats.cancelada  ?? 0, stats.total, '#EF4444')}
      </div>` : ''}
    `;
  } catch (err) {
    document.getElementById('stats-loading').textContent = 'Error al cargar estadísticas: ' + err.message;
  }
}

function renderBar(label, value, total, color) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return `
    <div class="mb-3">
      <div class="flex justify-between text-sm mb-1">
        <span>${label}</span>
        <span class="font-semibold">${value} (${pct}%)</span>
      </div>
      <div style="background:var(--color-gray-100);border-radius:9999px;height:10px;overflow:hidden">
        <div style="background:${color};height:100%;width:${pct}%;border-radius:9999px;transition:width 0.6s ease"></div>
      </div>
    </div>`;
}
