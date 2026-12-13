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

// Título y subtítulo de cada vista (el Inicio usa el saludo)
const TITULOS_VISTA = {
  'mi-dia': ['Mi día', 'Lo que vence hoy, lo atrasado y lo que viene esta semana.'],
  'mis-tareas': ['Mis tareas', 'Arrastra las tarjetas entre columnas o filtra por prioridad y categoría.'],
  'calendario': ['Calendario', 'Elige un día para ver sus tareas o agregar una nueva.']
};
const MS_POR_DIA = 86400000;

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
export function toDateText(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// 'AAAA-MM-DD' -> Date en hora local
export function parseDate(dateString) {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day);
}

// Suma (o resta) días a una fecha 'AAAA-MM-DD'
export function addDays(dateString, days) {
  const date = parseDate(dateString);
  date.setDate(date.getDate() + days);
  return toDateText(date);
}

// '2026-11-30' -> '30 nov'
export function formatDate(dateString) {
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

// Tarjeta de una tarea en el tablero
function createTaskHtml({ id, name, description, dueDate, status, category, priority, pending = false }) {
  const isDone = status === 'DONE';
  const venc = getDueInfo(dueDate, status);

  const chipPrioridad = priority
    ? `<span class="prioridad ${PRIORIDADES[priority] || ''}">${escapeHtml(priority)}</span>`
    : '';
  const iconoEstado = isDone ? '<i class="bi bi-check-circle-fill" aria-hidden="true"></i> ' : '';
  const chipEstado = `<span class="vencimiento ${venc.clase}">${iconoEstado}${venc.texto}</span>`;

  const clasePrioridad = priority ? ` prio-card-${priority.toLowerCase()}` : '';
  const claseCompletada = isDone ? ' completada' : '';
  const clasePendiente = pending ? ' sincronizando' : '';
  const meta = formatDate(dueDate) + (category ? ` · ${escapeHtml(category)}` : '');

  return `
    <article class="card tarjeta-tarea${claseCompletada}${clasePrioridad}${clasePendiente}" data-task-id="${id}" draggable="${!pending}">
      <div class="card-body">
        <div class="d-flex align-items-center gap-2 mb-2">
          ${chipPrioridad}
          ${chipEstado}
          <div class="ms-auto d-flex align-items-center gap-2">
            <input type="checkbox" class="form-check-input done-check" ${isDone ? 'checked' : ''}
              aria-label="${isDone ? 'Desmarcar' : 'Completar'} tarea: ${escapeHtml(name)}">
          <div class="dropdown">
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
        </div>
        <h3 class="titulo-pequeno tarea-titulo">${escapeHtml(name)}</h3>
        <p class="texto-suave">${escapeHtml(description)}</p>
        <div class="tarea-meta"><i class="bi bi-calendar3" aria-hidden="true"></i> ${meta}</div>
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

// Fila de una tarea con acciones rápidas (vistas "Mi día" y "Calendario")
function createDayRowHtml({ task, info }) {
  const isDone = task.status === 'DONE';
  const nombre = escapeHtml(task.name);
  const clasePrioridad = task.priority ? ` prio-card-${task.priority.toLowerCase()}` : '';
  const meta = [
    formatDate(task.dueDate),
    task.category && escapeHtml(task.category),
    task.priority && `Prioridad ${escapeHtml(task.priority.toLowerCase())}`
  ].filter(Boolean).join(' · ');
  const chip = isDone
    ? '<span class="vencimiento venc-hecha">Completada</span>'
    : `<span class="vencimiento ${info.clase}">${info.texto}</span>`;

  const botonesPendiente = `
      <button type="button" class="fila-hecha btn btn-borde btn-sm" aria-label="Marcar como hecha: ${nombre}"><i class="bi bi-check2" aria-hidden="true"></i> Hecha</button>
      <button type="button" class="fila-posponer btn btn-borde btn-sm" aria-label="Posponer un día: ${nombre}" title="Pasa la fecha al día siguiente (a mañana si ya venció)"><i class="bi bi-arrow-right" aria-hidden="true"></i> Posponer</button>`;

  return `
    <li class="fila-tarea${clasePrioridad}" data-task-id="${task.id}">
      <div class="fila-texto">
        <div class="fw-medium${isDone ? ' fila-texto-hecha' : ''}">${nombre}</div>
        <small class="texto-suave">${meta}</small>
      </div>
      ${chip}
      <div class="fila-acciones">${isDone ? '' : botonesPendiente}
        <button type="button" class="fila-editar btn btn-borde btn-sm" aria-label="Editar: ${nombre}"><i class="bi bi-pencil" aria-hidden="true"></i></button>
      </div>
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
    this.isLoading = false;  // true mientras se piden las tareas al backend
    this.loadFailed = false; // true si la última carga falló
    this.pendingIds = new Set(); // tareas con un cambio todavía sin confirmar por el servidor
    this.vista = 'inicio';       // vista activa: inicio, mi-dia, mis-tareas o calendario
    this.selectedDate = toDateText(new Date()); // día elegido en la vista Calendario
    this.filters = { priority: '', category: '' }; // filtros de la vista Mis tareas
  }

  // ---------- CRUD (habla con el backend) ----------

  // Completa los datos opcionales que el backend puede devolver vacíos
  _buildTask(task) {
    return {
      ...task,
      description: task.description || '',
      category: task.category || '',
      priority: task.priority || '',
      previousStatus: task.previousStatus || 'PORHACER'
    };
  }

  async loadFromBackend() {
    this.isLoading = true;
    this.loadFailed = false;
    this.renderBoard();

    try {
      const data = await pedir();
      this.tasks = (data || []).map(task => this._buildTask(task));
    } catch (error) {
      this.loadFailed = true;
      throw error;
    } finally {
      this.isLoading = false;
      this.render();
    }
  }

  async addTask(name, description, dueDate, status, category = '', priority = '') {
    const savedTask = await pedir('', {
      metodo: 'POST',
      cuerpo: {
        name, description, dueDate,
        status: status || 'PORHACER',
        category: category || null,
        priority: priority || null
      }
    });

    this.tasks.push(this._buildTask(savedTask));
    this.render();
  }

  getTaskById(taskId) {
    return this.tasks.find(task => task.id === taskId);
  }

  // Editar / mover / completar: el cambio se ve AL INSTANTE y el servidor lo confirma
  // en segundo plano. Si el servidor falla, se deshace y se lanza el error.
  async updateTask(taskId, name, description, dueDate, status, category, priority) {
    const existing = this.getTaskById(taskId);
    if (!existing) return;
    if (this.pendingIds.has(taskId)) {
      throw new Error('Esta tarea se está guardando. Inténtalo de nuevo en un momento.');
    }

    const backup = { ...existing };

    // Al completarla recordamos de dónde venía, para poder desmarcarla después
    const seCompleta = status === 'DONE' && existing.status !== 'DONE';
    const previousStatus = seCompleta ? existing.status : existing.previousStatus || 'PORHACER';

    // 1. Se aplica el cambio en pantalla
    Object.assign(existing, {
      name, description, dueDate, status, previousStatus,
      category: category || '',
      priority: priority || ''
    });
    this.pendingIds.add(taskId);
    this.render();

    // 2. Se confirma con el servidor
    try {
      const updatedTask = await pedir(`/${taskId}`, {
        metodo: 'PUT',
        cuerpo: {
          name, description, dueDate, status, previousStatus,
          category: category || null,
          priority: priority || null
        }
      });
      Object.assign(existing, this._buildTask(updatedTask));
    } catch (error) {
      Object.assign(existing, backup); // algo falló: la tarea vuelve a como estaba
      throw error;
    } finally {
      this.pendingIds.delete(taskId);
      this.render();
    }
  }

  // Eliminar: la tarjeta desaparece al instante; si el servidor falla, vuelve a su sitio
  async deleteTask(taskId) {
    const index = this.tasks.findIndex(task => task.id === taskId);
    if (index === -1) return;
    if (this.pendingIds.has(taskId)) {
      throw new Error('Esta tarea se está guardando. Inténtalo de nuevo en un momento.');
    }

    const [removed] = this.tasks.splice(index, 1);
    this.render();

    try {
      await pedir(`/${taskId}`, { metodo: 'DELETE' });
    } catch (error) {
      // 404 = ya no existía en el servidor, así que el resultado es el que se quería
      if (error.status !== 404) {
        this.tasks.push(removed);
        this.tasks.sort((a, b) => a.id - b.id);
        throw error;
      }
    } finally {
      this.render();
    }
  }

  // ---------- Consultas ----------

  // ¿La tarea se muestra en el tablero? (buscador y, en "Mis tareas", los filtros)
  matchesSearch(task) {
    if (this.vista === 'mis-tareas') {
      if (this.filters.priority && task.priority !== this.filters.priority) return false;
      if (this.filters.category && task.category !== this.filters.category) return false;
    }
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
    this.renderNavBadges();
    this.renderMyDayView();
    this.renderCalendarView();
  }

  renderBoard() {
    for (const { status, lista, contador } of LISTAS_TABLERO) {
      const contenedor = document.querySelector(lista);
      const scroll = contenedor.scrollTop;
      const tareas = this.tasks.filter(task => task.status === status && this.matchesSearch(task));

      let mensaje = 'No hay tareas';
      if (this.isLoading) mensaje = 'Cargando tareas…';
      else if (this.loadFailed) mensaje = 'No se pudieron cargar las tareas';

      contenedor.innerHTML = tareas.length
        ? tareas.map(task => createTaskHtml({ ...task, pending: this.pendingIds.has(task.id) })).join('')
        : `<p class="columna-vacia">${mensaje}</p>`;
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

    const [titulo, subtitulo] = TITULOS_VISTA[this.vista] || [`${saludo}, ${NOMBRE_USUARIO}`, detalle];
    this._setText('#saludo', titulo);
    this._setText('#saludo-detalle', subtitulo);
  }

  renderMyDay() {
    const urgentes = this.getUpcoming(0);

    this._setText('#mi-dia-contador', urgentes.length);
    document.querySelector('#mi-dia').classList.toggle('mi-dia-vacio', urgentes.length === 0);
    this._setText('#mi-dia-resumen', urgentes.length ? '' : '· Todo al día, sin urgencias');
    document.querySelector('#mi-dia-lista').innerHTML = urgentes.map(createMyDayHtml).join('');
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

  // Números del menú lateral: tareas urgentes y tareas pendientes
  renderNavBadges() {
    this._setBadge('#nav-contador-mi-dia', this.getUpcoming(0).length);
    this._setBadge('#nav-contador-mis-tareas', this.tasks.filter(task => task.status !== 'DONE').length);
  }

  // Vista "Mi día": para hoy (atrasadas y de hoy) y próximos 7 días
  renderMyDayView() {
    const hoy = this.getUpcoming(0);
    const proximos = this.getUpcoming(7).filter(({ info }) => info.dias > 0);

    this._setText('#vd-hoy-contador', hoy.length);
    this._setText('#vd-proximos-contador', proximos.length);
    document.querySelector('#vd-hoy-lista').innerHTML = hoy.length
      ? hoy.map(createDayRowHtml).join('')
      : '<li class="columna-vacia">No tienes nada urgente por hoy. ¡Buen trabajo!</li>';
    document.querySelector('#vd-proximos-lista').innerHTML = proximos.length
      ? proximos.map(createDayRowHtml).join('')
      : '<li class="columna-vacia">No hay tareas para los próximos 7 días.</li>';
  }

  // Cambia de mes en los dos calendarios (delta: -1, +1 o 0 para volver a este mes)
  changeMonth(delta) {
    this.monthOffset = delta === 0 ? 0 : this.monthOffset + delta;
    const hoy = new Date();
    this.selectedDate = this.monthOffset === 0
      ? toDateText(hoy)
      : toDateText(new Date(hoy.getFullYear(), hoy.getMonth() + this.monthOffset, 1));
    this.renderCalendar();
    this.renderCalendarView();
  }

  // Vista "Calendario": mes grande con las tareas de cada día y detalle del día elegido
  renderCalendarView() {
    const hoy = new Date();
    const hoyTexto = toDateText(hoy);
    const mes = new Date(hoy.getFullYear(), hoy.getMonth() + this.monthOffset, 1);
    const year = mes.getFullYear();
    const month = mes.getMonth();
    const mayuscula = texto => texto.charAt(0).toUpperCase() + texto.slice(1);

    this._setText('#cal-titulo', mayuscula(mes.toLocaleDateString('es', { month: 'long', year: 'numeric' })));

    const porFecha = {};
    for (const task of this.tasks) {
      if (task.dueDate) (porFecha[task.dueDate] ||= []).push(task);
    }

    const huecosIniciales = (mes.getDay() + 6) % 7;  // la semana empieza en lunes
    const diasDelMes = new Date(year, month + 1, 0).getDate();
    let celdas = '<span class="cal-hueco"></span>'.repeat(huecosIniciales);

    for (let dia = 1; dia <= diasDelMes; dia++) {
      const fecha = toDateText(new Date(year, month, dia));
      const tareas = porFecha[fecha] || [];
      const visibles = tareas.slice(0, 2);
      const restantes = tareas.length - visibles.length;

      const clases = ['cal-dia'];
      if (tareas.length) clases.push('cal-con-tareas');
      if (fecha === hoyTexto) clases.push('cal-hoy');
      if (fecha === this.selectedDate) clases.push('cal-seleccionado');

      const chips = visibles.map(task => {
        const prioridad = task.priority ? ` cal-chip-${task.priority.toLowerCase()}` : '';
        const hecha = task.status === 'DONE' ? ' cal-chip-hecha' : '';
        return `<span class="cal-chip${prioridad}${hecha}">${escapeHtml(task.name)}</span>`;
      }).join('');
      const mas = restantes > 0 ? `<span class="cal-mas">+${restantes} más</span>` : '';
      const resumen = `${dia}: ${tareas.length} ${tareas.length === 1 ? 'tarea' : 'tareas'}`;

      celdas += `<button type="button" class="${clases.join(' ')}" data-fecha="${fecha}" aria-label="${resumen}" aria-pressed="${fecha === this.selectedDate}"><span class="cal-numero">${dia}</span>${chips}${mas}</button>`;
    }
    document.querySelector('#cal-cuerpo').innerHTML = celdas;

    // Detalle del día elegido: primero las pendientes, por prioridad
    const orden = task => (task.status === 'DONE' ? 10 : 0) + (ORDEN_PRIORIDAD[task.priority] ?? 3);
    const delDia = (porFecha[this.selectedDate] || [])
      .sort((a, b) => orden(a) - orden(b))
      .map(task => ({ task, info: getDueInfo(task.dueDate, task.status) }));
    const fechaLarga = mayuscula(parseDate(this.selectedDate)
      .toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' }));

    this._setText('#cal-dia-titulo', this.selectedDate === hoyTexto ? `${fechaLarga} · hoy` : fechaLarga);
    this._setText('#cal-dia-contador', delDia.length);
    document.querySelector('#cal-dia-lista').innerHTML = delDia.length
      ? delDia.map(createDayRowHtml).join('')
      : '<li class="columna-vacia">No hay tareas para este día.</li>';
  }

  _setBadge(selector, cantidad) {
    const badge = document.querySelector(selector);
    badge.textContent = cantidad;
    badge.classList.toggle('d-none', cantidad === 0);
  }

  _setText(selector, text) {
    document.querySelector(selector).textContent = text;
  }
}