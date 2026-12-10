import { pedir } from './api.js';

// ============================================================
// Constantes
// ============================================================

export const PRIORIDADES = {
  Alta: 'prio-alta',
  Media: 'prio-media',
  Baja: 'prio-baja'
};

export const COLUMNAS = {
  PORHACER: 'Por hacer',
  ENPROGRESO: 'En progreso',
  DONE: 'Cerrado'
};

const ORDEN_PRIORIDAD = { Alta: 0, Media: 1, Baja: 2 };

const LISTAS_TABLERO = [
  { status: 'PORHACER', lista: '#lista-porhacer', contador: '#contador-porhacer' },
  { status: 'ENPROGRESO', lista: '#lista-progreso', contador: '#contador-progreso' },
  { status: 'DONE', lista: '#lista-cerrado', contador: '#contador-cerrado' }
];

const NOMBRE_USUARIO = 'Soranny';
const MS_POR_DIA = 86400000;
const CLAVE_EXTRAS = 'task_extras';

// ============================================================
// Utilidades de texto y fechas
// ============================================================

// Evita que un texto del usuario se interprete como HTML
export function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// 5 -> '05'
function pad(n) {
  return String(n).padStart(2, '0');
}

// Date -> 'AAAA-MM-DD'
function toDateText(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// 'AAAA-MM-DD' -> Date en hora local
function parseDate(dateString) {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day);
}

// '2026-11-30' -> '30 nov'
function formatDate(dateString) {
  if (!dateString) return 'Sin fecha';
  return parseDate(dateString)
    .toLocaleDateString('es', { day: 'numeric', month: 'short' })
    .replace('.', '');
}

// Días que faltan (negativo = ya pasó, 0 = hoy)
function daysUntil(dueDate) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((parseDate(dueDate) - today) / MS_POR_DIA);
}

// Aviso de vencimiento de una tarea
export function getDueInfo(dueDate, status) {
  if (status === 'DONE') return { clave: 'hecha', texto: 'Completada', clase: 'venc-hecha', dias: null };
  if (!dueDate) return { clave: 'sinfecha', texto: 'Sin fecha', clase: 'venc-atiempo', dias: 999 };

  const dias = daysUntil(dueDate);
  if (dias < 0) return { clave: 'atrasada', texto: 'Atrasada', clase: 'venc-atrasada', dias };
  if (dias === 0) return { clave: 'hoy', texto: 'Vence hoy', clase: 'venc-hoy', dias };
  if (dias === 1) return { clave: 'manana', texto: 'Vence mañana', clase: 'venc-manana', dias };
  if (dias <= 3) return { clave: 'proxima', texto: 'Próxima a vencer', clase: 'venc-proxima', dias };
  return { clave: 'atiempo', texto: 'A tiempo', clase: 'venc-atiempo', dias };
}

// ============================================================
// Plantillas HTML
// ============================================================

function createMoveOptionsHtml(currentStatus) {
  return Object.entries(COLUMNAS)
    .filter(([status]) => status !== currentStatus)
    .map(([status, nombre]) => `
      <li><button type="button" class="dropdown-item move-button" data-status="${status}">
        <i class="bi bi-arrow-right-circle" aria-hidden="true"></i> Mover a ${nombre}
      </button></li>`)
    .join('');
}

function createStatusButtonHtml(isDone) {
  const clase = isDone ? 'undo-button' : 'done-button';
  const icono = isDone ? 'bi-arrow-counterclockwise' : 'bi-check2-circle';
  const texto = isDone ? 'Desmarcar' : 'Mark As Done';

  return `
    <button type="button" class="${clase} btn btn-completar w-100 mt-3">
      <i class="bi ${icono}" aria-hidden="true"></i> ${texto}
    </button>`;
}

// Tarjeta de una tarea en el tablero
function createTaskHtml({ id, name, description, dueDate, status, category, priority }) {
  const isDone = status === 'DONE';
  const venc = getDueInfo(dueDate, status);

  const chipPrioridad = priority
    ? `<span class="prioridad ${PRIORIDADES[priority] || ''}">${escapeHtml(priority)}</span>`
    : '';
  const iconoEstado = isDone ? '<i class="bi bi-check-circle-fill" aria-hidden="true"></i> ' : '';
  const chipEstado = `<span class="vencimiento ${venc.clase}">${iconoEstado}${venc.texto}</span>`;

  const clasePrioridad = priority ? ` prio-card-${priority.toLowerCase()}` : '';
  const claseCompletada = isDone ? ' completada' : '';
  const meta = formatDate(dueDate) + (category ? ` · ${escapeHtml(category)}` : '');

  return `
    <article class="card tarjeta-tarea${claseCompletada}${clasePrioridad}" data-task-id="${id}" draggable="true">
      <div class="card-body">
        <div class="d-flex align-items-center gap-2 mb-2">
          ${chipPrioridad}
          ${chipEstado}
          <div class="dropdown ms-auto">
            <button type="button" class="btn btn-icono btn-icono-sm" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Más opciones: ${escapeHtml(name)}">
              <i class="bi bi-three-dots-vertical" aria-hidden="true"></i>
            </button>
            <ul class="dropdown-menu dropdown-menu-end menu-tarea">
              <li><button type="button" class="dropdown-item details-button"><i class="bi bi-eye" aria-hidden="true"></i> Ver detalles</button></li>
              <li><button type="button" class="dropdown-item edit-button"><i class="bi bi-pencil" aria-hidden="true"></i> Editar</button></li>
              <li><hr class="dropdown-divider"></li>
              ${createMoveOptionsHtml(status)}
              <li><hr class="dropdown-divider"></li>
              <li><button type="button" class="dropdown-item text-danger delete-button" aria-label="Eliminar tarea: ${escapeHtml(name)}"><i class="bi bi-trash3" aria-hidden="true"></i> Eliminar</button></li>
            </ul>
          </div>
        </div>
        <h3 class="titulo-pequeno tarea-titulo">${escapeHtml(name)}</h3>
        <p class="texto-suave">${escapeHtml(description)}</p>
        <div class="tarea-meta"><i class="bi bi-calendar3" aria-hidden="true"></i> ${meta}</div>
        ${createStatusButtonHtml(isDone)}
      </div>
    </article>`;
}

// Texto de una tarea en "Mi día", "Recordatorios" y la campana
function createReminderTextHtml({ task, info }) {
  const prioridad = task.priority ? ` · Prioridad ${escapeHtml(task.priority.toLowerCase())}` : '';

  return `
    <div>${escapeHtml(task.name)}</div>
    <small class="${info.clase}">${info.texto}${prioridad}</small>`;
}

function createReminderHtml(item) {
  return `<li>${createReminderTextHtml(item)}</li>`;
}

// "Mi día" además lleva el botón "Hecha" (lo escucha index.js)
function createMyDayHtml(item) {
  return `
    <li class="mi-dia-item d-flex align-items-center gap-2" data-task-id="${item.task.id}">
      <div class="me-auto">${createReminderTextHtml(item)}</div>
      <button type="button" class="mi-dia-hecho btn btn-borde btn-sm">Hecha</button>
    </li>`;
}

// ============================================================
// Gestor de tareas (conectado al backend)
// ============================================================

export class TaskManager {
  constructor() {
    this.tasks = [];
    this.searchText = '';  // texto del buscador, en minúsculas
    this.monthOffset = 0;  // 0 = este mes, -1 = el anterior
  }

  // ---------- Datos extra en localStorage ----------

  _getExtras() {
    return JSON.parse(localStorage.getItem(CLAVE_EXTRAS) || '{}');
  }

  _saveExtra(id, category, priority, previousStatus = '') {
    const extras = this._getExtras();
    extras[id] = { category, priority, previousStatus };
    localStorage.setItem(CLAVE_EXTRAS, JSON.stringify(extras));
  }

  // Une la tarea del backend con los datos que solo viven en el navegador
  _buildTask(task, { category, priority, previousStatus } = {}) {
    return {
      ...task,
      description: task.description || '',
      category: category || '',
      priority: priority || '',
      previousStatus: previousStatus || 'PORHACER'
    };
  }

  // ---------- CRUD ----------

  async loadFromBackend() {
    const data = await pedir();
    const extras = this._getExtras();

    this.tasks = (data || []).map(task => this._buildTask(task, extras[task.id]));
    this.render();
  }

  async addTask(name, description, dueDate, status, category = '', priority = '') {
    const savedTask = await pedir('', {
      metodo: 'POST',
      cuerpo: { name, description, dueDate, status: status || 'PORHACER' }
    });

    this._saveExtra(savedTask.id, category, priority);
    this.tasks.push(this._buildTask(savedTask, { category, priority }));
    this.render();
  }

  getTaskById(taskId) {
    return this.tasks.find(task => task.id === taskId);
  }

  async updateTask(taskId, name, description, dueDate, status, category, priority) {
    const existing = this.getTaskById(taskId);
    if (!existing) return;

    const seCompleta = status === 'DONE' && existing.status !== 'DONE';
    const previousStatus = seCompleta ? existing.status : existing.previousStatus || 'PORHACER';

    const updatedTask = await pedir(`/${taskId}`, {
      metodo: 'PUT',
      cuerpo: { name, description, dueDate, status }
    });

    this._saveExtra(taskId, category, priority, previousStatus);

    const index = this.tasks.findIndex(task => task.id === taskId);
    if (index !== -1) {
      this.tasks[index] = this._buildTask(updatedTask, { category, priority, previousStatus });
    }
    this.render();
  }

  async deleteTask(taskId) {
    await pedir(`/${taskId}`, { metodo: 'DELETE' });
    this.tasks = this.tasks.filter(task => task.id !== taskId);
    this.render();
  }

  // ---------- Consultas ----------

  matchesSearch(task) {
    if (!this.searchText) return true;
    const text = `${task.name} ${task.description} ${task.category}`.toLowerCase();
    return text.includes(this.searchText);
  }

  countByStatus(status) {
    return this.tasks.filter(task => task.status === status).length;
  }

  // Pendientes que vencen en máximo "maxDias", ordenadas por fecha y prioridad
  getUpcoming(maxDias) {
    const orden = task => ORDEN_PRIORIDAD[task.priority] ?? 3;

    return this.tasks
      .filter(task => task.status !== 'DONE')
      .map(task => ({ task, info: getDueInfo(task.dueDate, task.status) }))
      .filter(({ info }) => info.dias <= maxDias)
      .sort((a, b) => a.info.dias - b.info.dias || orden(a.task) - orden(b.task));
  }

  // ---------- Pintado en pantalla ----------

  render() {
    this.renderBoard();
    this.renderSummary();
    this.renderGreeting();
    this.renderMyDay();
    this.renderReminders();
    this.renderCalendar();
  }

  renderBoard() {
    for (const { status, lista, contador } of LISTAS_TABLERO) {
      const contenedor = document.querySelector(lista);
      const scroll = contenedor.scrollTop;
      const tareas = this.tasks.filter(task => task.status === status && this.matchesSearch(task));

      contenedor.innerHTML = tareas.length
        ? tareas.map(createTaskHtml).join('')
        : 'No hay tareas';
      contenedor.scrollTop = scroll;
      document.querySelector(contador).textContent = tareas.length;
    }
  }

  renderSummary() {
    const total = this.tasks.length;
    const completadas = this.countByStatus('DONE');
    const porcentaje = total === 0 ? 0 : Math.round((completadas / total) * 100);

    this._setText('#resumen-total', total);
    this._setText('#resumen-completadas', completadas);
    this._setText('#resumen-progreso', this.countByStatus('ENPROGRESO'));
    this._setText('#resumen-porhacer', this.countByStatus('PORHACER'));
    this._setText('#progreso-porcentaje', `${porcentaje}%`);
    this._setText('#progreso-texto', `${completadas} de ${total} tareas completadas`);

    document.querySelector('#progreso-barra').style.width = `${porcentaje}%`;
    document.querySelector('#progreso-contenedor').setAttribute('aria-valuenow', porcentaje);
  }

  renderGreeting() {
    const hora = new Date().getHours();
    const saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';

    const urgentes = this.getUpcoming(0);
    const atrasadas = urgentes.filter(({ info }) => info.clave === 'atrasada').length;
    const hoy = urgentes.length - atrasadas;

    let detalle = 'No tienes tareas urgentes por hoy.';
    if (urgentes.length > 0) {
      detalle = `Tienes ${hoy} ${hoy === 1 ? 'tarea' : 'tareas'} para hoy`;
      if (atrasadas > 0) {
        detalle += ` y ${atrasadas} ${atrasadas === 1 ? 'atrasada' : 'atrasadas'}`;
      }
      detalle += '.';
    }

    this._setText('#saludo', `${saludo}, ${NOMBRE_USUARIO}`);
    this._setText('#saludo-detalle', detalle);
  }

  renderMyDay() {
    const urgentes = this.getUpcoming(0);

    this._setText('#mi-dia-contador', urgentes.length);
    document.querySelector('#mi-dia-lista').innerHTML = urgentes.length
      ? urgentes.map(createMyDayHtml).join('')
      : '<li>No tienes nada urgente por hoy. ¡Buen trabajo!</li>';
  }

  renderReminders() {
    const proximas = this.getUpcoming(3);
    const html = proximas.length
      ? proximas.map(createReminderHtml).join('')
      : '<li>No tienes recordatorios pendientes.</li>';

    document.querySelector('#recordatorios-lista').innerHTML = html;
    document.querySelector('#campana-lista').innerHTML = html;
    this._setText('#recordatorios-contador', proximas.length);
    this._setText('#campana-contador', proximas.length);
    document.querySelector('#campana-contador').classList.toggle('d-none', proximas.length === 0);
  }

  renderCalendar() {
    const hoy = new Date();
    const mes = new Date(hoy.getFullYear(), hoy.getMonth() + this.monthOffset, 1);
    const year = mes.getFullYear();
    const month = mes.getMonth();

    const titulo = mes.toLocaleDateString('es', { month: 'long', year: 'numeric' });
    this._setText('#titulo-calendario', titulo.charAt(0).toUpperCase() + titulo.slice(1));

    const pendientesPorFecha = {};
    for (const { status, dueDate } of this.tasks) {
      if (status !== 'DONE' && dueDate) {
        pendientesPorFecha[dueDate] = (pendientesPorFecha[dueDate] || 0) + 1;
      }
    }

    const hoyTexto = toDateText(hoy);
    const huecosIniciales = (mes.getDay() + 6) % 7;  // la semana empieza en lunes
    const diasDelMes = new Date(year, month + 1, 0).getDate();
    const celdas = Array(huecosIniciales).fill('<td></td>');

    for (let dia = 1; dia <= diasDelMes; dia++) {
      const fecha = toDateText(new Date(year, month, dia));
      const pendientes = pendientesPorFecha[fecha] || 0;
      let atributos = '';

      if (pendientes > 0) {
        const clase = fecha < hoyTexto ? 'dia-atrasada' : 'dia-con-tarea';
        const texto = pendientes === 1 ? 'tarea pendiente' : 'tareas pendientes';
        atributos = ` class="${clase}" title="${pendientes} ${texto}"`;
      }

      // REVISAR: la clase "dia-hoy" debe coincidir con la de tu CSS
      const numero = fecha === hoyTexto ? `<span class="dia-hoy">${dia}</span>` : dia;
      celdas.push(`<td${atributos}>${numero}</td>`);
    }

    while (celdas.length % 7 !== 0) celdas.push('<td></td>');

    let filas = '';
    for (let i = 0; i < celdas.length; i += 7) {
      filas += `<tr>${celdas.slice(i, i + 7).join('')}</tr>`;
    }
    document.querySelector('#calendario-cuerpo').innerHTML = filas;
  }

  _setText(selector, text) {
    document.querySelector(selector).textContent = text;
  }
}