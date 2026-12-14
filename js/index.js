import { TaskManager, escapeHtml, getDueInfo, PRIORIDADES, COLUMNAS, toDateText, addDays, formatDate } from './taskManager.js';

// ===== Instancia de TaskManager conectada al Backend =====
const taskManager = new TaskManager();

// ===== Conexión con el backend: carga inicial, aviso y reintento =====
const connectionAlert = document.querySelector('#alertaConexion');
const retryButton = document.querySelector('#btnReintentar');

function showConnection(type, message, withRetry) {
  connectionAlert.classList.remove('d-none', 'alert-info', 'alert-danger');
  connectionAlert.classList.add('alert-' + type);
  document.querySelector('#alertaConexion-texto').textContent = message;
  retryButton.classList.toggle('d-none', !withRetry);
}

async function loadTasks() {
  // Si tarda más de 3 segundos, el servidor probablemente se está despertando
  const slowTimer = setTimeout(() => {
    showConnection('info', 'Conectando con el servidor… la primera vez puede tardar un poco.', false);
  }, 3000);

  try {
    await taskManager.loadFromBackend();
    connectionAlert.classList.add('d-none');
  } catch (error) {
    showConnection('danger', error.message, true);
  } finally {
    clearTimeout(slowTimer);
  }
}

retryButton.addEventListener('click', loadTasks);
loadTasks();

// ===== Validación del formulario "Nueva tarea" =====
const modalElement = document.querySelector('#modalTarea');
const newTaskForm = document.querySelector('#newTaskForm');
const newTaskNameInput = document.querySelector('#newTaskNameInput');
const newTaskDescriptionInput = document.querySelector('#newTaskDescriptionInput');
const newTaskDueDateInput = document.querySelector('#newTaskDueDateInput');
const newTaskStatusSelect = document.querySelector('#newTaskStatusSelect');
const newTaskCategorySelect = document.querySelector('#newTaskCategorySelect');
const newTaskPrioritySelect = document.querySelector('#newTaskPrioritySelect');
const taskErrorAlert = document.querySelector('#taskErrorAlert');
const taskSuccessAlert = document.querySelector('#taskSuccessAlert');
let successTimer = null;
let apiErrorTimer = null;
const taskApiAlert = document.querySelector('#taskApiAlert');

function validFormFieldInput(data) {
    const errors = [];
    const today = toDateText(new Date());

    if (data.name.trim() === '') {
        errors.push({ field: 'name', message: 'El nombre de la tarea no puede estar vacío.' });
    }
    if (data.description.trim() === '') {
        errors.push({ field: 'description', message: 'La descripción no puede estar vacía.' });
    }
    if (data.dueDate === '') {
        errors.push({ field: 'dueDate', message: 'Debes elegir una fecha de entrega.' });
    } else if (data.dueDate < today) {
        errors.push({ field: 'dueDate', message: 'La fecha de entrega no puede ser anterior a hoy.' });
    }
    if (data.status === '') {
        errors.push({ field: 'status', message: 'Debes seleccionar un estado.' });
    }
    if (data.category === '') {
        errors.push({ field: 'category', message: 'Debes elegir una categoría.' });
    }
    if (data.priority === '') {
        errors.push({ field: 'priority', message: 'Debes elegir una prioridad.' });
    }
    return {
        isValid: errors.length === 0,
        errors: errors
    };
}


const fieldElements = {
  name: newTaskNameInput,
  description: newTaskDescriptionInput,
  dueDate: newTaskDueDateInput,
  status: newTaskStatusSelect,
  category: newTaskCategorySelect,
  priority: newTaskPrioritySelect
};

function showErrors(errors) {
  taskErrorAlert.innerHTML =
    '<strong>Revisa el formulario:</strong><ul class="mb-0">' +
    errors.map(function (e) { return '<li>' + e.message + '</li>'; }).join('') +
    '</ul>';
  taskErrorAlert.classList.remove('d-none');
}

function hideErrors() {
  taskErrorAlert.classList.add('d-none');
  taskErrorAlert.innerHTML = '';
  Object.values(fieldElements).forEach(function (el) {
    el.classList.remove('is-invalid');
  });
}

function showSuccess(message) {
  taskSuccessAlert.textContent = message;
  taskSuccessAlert.classList.remove('d-none');
  clearTimeout(successTimer);
  successTimer = setTimeout(function () {
    taskSuccessAlert.classList.add('d-none');
  }, 4000);
}

// Aviso flotante cuando la API falla en una acción (mover, completar, eliminar...)
function showApiError(message) {
  taskApiAlert.textContent = message;
  taskApiAlert.classList.remove('d-none');
  clearTimeout(apiErrorTimer);
  apiErrorTimer = setTimeout(function () {
    taskApiAlert.classList.add('d-none');
  }, 6000);
}

// Ejecuta una acción; si la API falla avisa y deja la pantalla como estaba
async function run(action) {
  try {
    await action();
  } catch (error) {
    showApiError(error.message);
    taskManager.render();
  }
}

let editingTaskId = null;
const formTitle = document.querySelector('#titulo-formulario');
const saveButton = document.querySelector('#btnGuardarTarea');

function openTaskForm(task = null, presetStatus = 'PORHACER', presetDate = '') {
    hideErrors();
    newTaskForm.reset();
    newTaskDueDateInput.min = toDateText(new Date());

  if (task) {
    editingTaskId = task.id;
    formTitle.textContent = 'Editar tarea';
    saveButton.textContent = 'Guardar cambios';
    newTaskNameInput.value = task.name;
    newTaskDescriptionInput.value = task.description;
    newTaskDueDateInput.value = task.dueDate;
    newTaskStatusSelect.value = task.status;
    newTaskCategorySelect.value = task.category;
    newTaskPrioritySelect.value = task.priority;
  } else {
    editingTaskId = null;
    formTitle.textContent = 'Nueva tarea';
    saveButton.textContent = 'Guardar tarea';
    newTaskStatusSelect.value = presetStatus;
    newTaskDueDateInput.value = presetDate; // por ejemplo, el día elegido en el calendario
  }
  bootstrap.Modal.getOrCreateInstance(modalElement).show();
}

document.querySelector('#btnNuevaTarea').addEventListener('click', () => openTaskForm());

newTaskForm.addEventListener('submit', async function (event) {
  event.preventDefault();

  const data = {
    name: newTaskNameInput.value,
    description: newTaskDescriptionInput.value,
    dueDate: newTaskDueDateInput.value,
    status: newTaskStatusSelect.value,
    category: newTaskCategorySelect.value,
    priority: newTaskPrioritySelect.value
  };

  const result = validFormFieldInput(data);
  hideErrors();

  if (!result.isValid) {
    result.errors.forEach(function (e) {
      fieldElements[e.field].classList.add('is-invalid');
    });
    showErrors(result.errors);
    return;
  }

  const name = data.name.trim();
  const description = data.description.trim();

  // Editar: la ventana se cierra al instante y el cambio se ve enseguida;
  // el servidor lo confirma en segundo plano (si falla, se deshace y se avisa).
  if (editingTaskId !== null) {
    const taskId = editingTaskId;
    bootstrap.Modal.getOrCreateInstance(modalElement).hide();
    run(async () => {
      await taskManager.updateTask(taskId, name, description, data.dueDate, data.status, data.category, data.priority);
      showSuccess('La tarea "' + name + '" se actualizó correctamente.');
    });
    return;
  }

  // Crear: hay que esperar al servidor porque es quien asigna el id.
  // Mientras tanto el botón queda bloqueado y muestra "Guardando…".
  saveButton.disabled = true;
  saveButton.textContent = 'Guardando…';
  try {
    await taskManager.addTask(name, description, data.dueDate, data.status, data.category, data.priority);
    showSuccess('La tarea "' + name + '" se registró correctamente.');
    newTaskForm.reset();
    bootstrap.Modal.getOrCreateInstance(modalElement).hide();
  } catch (error) {
    showErrors([{ message: error.message }]);
  } finally {
    saveButton.disabled = false;
    saveButton.textContent = 'Guardar tarea';
  }
});

modalElement.addEventListener('hidden.bs.modal', function () {
  editingTaskId = null;
  hideErrors();
  newTaskForm.reset();
});

// ===== Acciones sobre las tarjetas (conectadas al backend) =====

async function markAsDone(taskId) {
  const task = taskManager.getTaskById(taskId);
  if (!task) return;
  await taskManager.updateTask(task.id, task.name, task.description, task.dueDate, 'DONE', task.category, task.priority);
}

async function undoDone(taskId) {
  const task = taskManager.getTaskById(taskId);
  if (!task) return;
  const targetStatus = task.previousStatus && task.previousStatus !== 'DONE' ? task.previousStatus : 'PORHACER';
  await taskManager.updateTask(task.id, task.name, task.description, task.dueDate, targetStatus, task.category, task.priority);
}

async function moveTask(taskId, newStatus) {
  const task = taskManager.getTaskById(taskId);
  if (!task || task.status === newStatus) return;
  await taskManager.updateTask(task.id, task.name, task.description, task.dueDate, newStatus, task.category, task.priority);
}

// ----- Eliminar con confirmación -----
const modalConfirmar = document.querySelector('#modalConfirmar');
let taskToDeleteId = null;

function askToDelete(taskId) {
  const task = taskManager.getTaskById(taskId);
  if (!task) return;
  taskToDeleteId = taskId;
  document.querySelector('#confirmar-texto').textContent =
    '¿Seguro que quieres eliminar la tarea "' + task.name + '"? Esta acción no se puede deshacer.';
  bootstrap.Modal.getOrCreateInstance(modalConfirmar).show();
}

document.querySelector('#btnConfirmarEliminar').addEventListener('click', () => {
  if (taskToDeleteId === null) return; // ya se está eliminando: ignora clics repetidos

  const taskId = taskToDeleteId;
  const task = taskManager.getTaskById(taskId);
  const name = task ? task.name : '';
  taskToDeleteId = null;

  // La ventana se cierra y la tarjeta desaparece al instante; el servidor confirma después
  bootstrap.Modal.getOrCreateInstance(modalConfirmar).hide();
  run(async () => {
    await taskManager.deleteTask(taskId);
    showSuccess('La tarea "' + name + '" se eliminó.');
  });
});

// ----- Panel lateral con los detalles -----
const panelDetalle = document.querySelector('#panelDetalle');
const detalleContenido = document.querySelector('#detalle-contenido');

function showDetails(taskId) {
  const task = taskManager.getTaskById(taskId);
  if (!task) return;

  const isDone = task.status === 'DONE';
  const venc = getDueInfo(task.dueDate, task.status);
  let fecha = 'Sin fecha';
  if (task.dueDate) {
    const p = task.dueDate.split('-');
    fecha = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]))
      .toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  detalleContenido.dataset.taskId = task.id;
  detalleContenido.innerHTML = `
    <h3 class="titulo-seccion">${escapeHtml(task.name)}</h3>
    <div class="d-flex flex-wrap gap-2 mt-2">
      ${task.priority ? '<span class="prioridad ' + (PRIORIDADES[task.priority] || '') + '">Prioridad ' + escapeHtml(task.priority.toLowerCase()) + '</span>' : ''}
      <span class="vencimiento ${isDone ? 'venc-hecha' : venc.clase}">${isDone ? 'Completada' : venc.texto}</span>
    </div>
    <dl class="detalle-lista">
      <dt>Descripción</dt><dd>${escapeHtml(task.description)}</dd>
      <dt>Fecha de entrega</dt><dd>${fecha}</dd>
      <dt>Categoría</dt><dd>${escapeHtml(task.category || 'Sin categoría')}</dd>
      <dt>Estado</dt><dd>${COLUMNAS[task.status] || task.status}</dd>
    </dl>
    <div class="d-grid gap-2 mt-4">
      <button type="button" class="btn btn-primario panel-editar"><i class="bi bi-pencil" aria-hidden="true"></i> Editar</button>
      <button type="button" class="btn btn-borde panel-estado">${isDone ? 'Desmarcar' : 'Completar'}</button>
      <button type="button" class="btn btn-eliminar panel-eliminar"><i class="bi bi-trash3" aria-hidden="true"></i> Eliminar</button>
    </div>`;
  bootstrap.Offcanvas.getOrCreateInstance(panelDetalle).show();
}

function closePanelThen(action) {
  panelDetalle.addEventListener('hidden.bs.offcanvas', action, { once: true });
  bootstrap.Offcanvas.getOrCreateInstance(panelDetalle).hide();
}

detalleContenido.addEventListener('click', async (event) => {
  const taskId = Number(detalleContenido.dataset.taskId);
  const task = taskManager.getTaskById(taskId);
  if (!task) return;

  if (event.target.closest('.panel-editar')) {
    closePanelThen(() => openTaskForm(task));
  } else if (event.target.closest('.panel-estado')) {
    await run(() => (task.status === 'DONE' ? undoDone(taskId) : markAsDone(taskId)));
    showDetails(taskId);
  } else if (event.target.closest('.panel-eliminar')) {
    closePanelThen(() => askToDelete(taskId));
  }
});

// ----- EventListener de clic en la lista de tareas -----
const tasksList = document.querySelector('#lista-tareas');

tasksList.addEventListener('click', (event) => {
  const addButton = event.target.closest('.add-task-button');
  if (addButton) {
    openTaskForm(null, addButton.dataset.status);
    return;
  }
  const parentTask = event.target.closest('.tarjeta-tarea');
  if (!parentTask) return;
  const taskId = Number(parentTask.dataset.taskId);
  const doneCheck = event.target.closest('.done-check');
  if (doneCheck) {
    run(() => (doneCheck.checked ? markAsDone(taskId) : undoDone(taskId)));
  } else if (event.target.closest('.delete-button')) {
    askToDelete(taskId);
  } else if (event.target.closest('.edit-button')) {
    openTaskForm(taskManager.getTaskById(taskId));
  } else if (event.target.closest('.move-button')) {
    run(() => moveTask(taskId, event.target.closest('.move-button').dataset.status));
  } else if (event.target.closest('.details-button')) {
    showDetails(taskId);
  } else if (!event.target.closest('button, .dropdown')) {
    showDetails(taskId);
  }
});
// ----- Arrastrar y soltar entre columnas -----
function quitarResaltado() {
  document.querySelectorAll('.columna-activa').forEach((c) => c.classList.remove('columna-activa'));
}
tasksList.addEventListener('dragstart', (event) => {
  const card = event.target.closest('.tarjeta-tarea');
  if (!card) return;
  event.dataTransfer.setData('text/plain', card.dataset.taskId);
  event.dataTransfer.effectAllowed = 'move';
  card.classList.add('arrastrando');
});
tasksList.addEventListener('dragend', (event) => {
  const card = event.target.closest('.tarjeta-tarea');
  if (card) card.classList.remove('arrastrando');
  quitarResaltado();
});
tasksList.addEventListener('dragover', (event) => {
  const columna = event.target.closest('.columna');
  if (!columna) return;
  event.preventDefault();
  quitarResaltado();
  columna.classList.add('columna-activa');
});
tasksList.addEventListener('drop', (event) => {
  const columna = event.target.closest('.columna');
  if (!columna) return;
  event.preventDefault();
  quitarResaltado();
  const taskId = Number(event.dataTransfer.getData('text/plain'));
  run(() => moveTask(taskId, columna.dataset.status));
});
// ===== Mi día: botón "Hecha" =====
document.querySelector('#mi-dia-lista').addEventListener('click', (event) => {
  const boton = event.target.closest('.mi-dia-hecho');
  if (!boton) return;
  run(() => markAsDone(Number(boton.closest('.mi-dia-item').dataset.taskId)));
});
// ===== Buscador =====
document.querySelector('#formBuscar').addEventListener('submit', (event) => event.preventDefault());
document.querySelector('#buscar').addEventListener('input', (event) => {
  taskManager.searchText = event.target.value.trim().toLowerCase();
  taskManager.render();
});
// ===== Calendarios (el pequeño del Inicio y el grande de la vista Calendario) =====
document.querySelector('#mes-anterior').addEventListener('click', () => taskManager.changeMonth(-1));
document.querySelector('#mes-siguiente').addEventListener('click', () => taskManager.changeMonth(1));
document.querySelector('#cal-anterior').addEventListener('click', () => taskManager.changeMonth(-1));
document.querySelector('#cal-siguiente').addEventListener('click', () => taskManager.changeMonth(1));
document.querySelector('#cal-hoy').addEventListener('click', () => taskManager.changeMonth(0));

// Elegir un día del calendario grande
document.querySelector('#cal-cuerpo').addEventListener('click', (event) => {
  const dia = event.target.closest('.cal-dia');
  if (!dia) return;
  taskManager.selectedDate = dia.dataset.fecha;
  taskManager.renderCalendarView();
});

// Crear una tarea para el día elegido (la fecha ya viene puesta en el formulario)
document.querySelector('#cal-anadir').addEventListener('click', () => {
  openTaskForm(null, 'PORHACER', taskManager.selectedDate);
});

// ===== Acciones rápidas de las filas (vista Mi día y detalle del día del calendario) =====
function handleRowAction(event) {
  const fila = event.target.closest('.fila-tarea');
  if (!fila) return;

  const taskId = Number(fila.dataset.taskId);
  const task = taskManager.getTaskById(taskId);
  if (!task) return;

  if (event.target.closest('.fila-hecha')) {
    run(() => markAsDone(taskId));
  } else if (event.target.closest('.fila-posponer')) {
    // Pasa al día siguiente de su fecha; si ya venció, a mañana
    const hoy = toDateText(new Date());
    const nuevaFecha = addDays(task.dueDate < hoy ? hoy : task.dueDate, 1);
    run(async () => {
      await taskManager.updateTask(taskId, task.name, task.description, nuevaFecha, task.status, task.category, task.priority);
      showSuccess('La tarea "' + task.name + '" pasó al ' + formatDate(nuevaFecha) + '.');
    });
  } else if (event.target.closest('.fila-editar')) {
    openTaskForm(task);
  }
}
['#vd-hoy-lista', '#vd-proximos-lista', '#cal-dia-lista'].forEach((selector) => {
  document.querySelector(selector).addEventListener('click', handleRowAction);
});

// ===== Filtros de la vista "Mis tareas" =====
const filtroPrioridad = document.querySelector('#filtroPrioridad');
const filtroCategoria = document.querySelector('#filtroCategoria');

filtroPrioridad.addEventListener('change', () => {
  taskManager.filters.priority = filtroPrioridad.value;
  taskManager.render();
});
filtroCategoria.addEventListener('change', () => {
  taskManager.filters.category = filtroCategoria.value;
  taskManager.render();
});
document.querySelector('#btnLimpiarFiltros').addEventListener('click', () => {
  filtroPrioridad.value = '';
  filtroCategoria.value = '';
  taskManager.filters = { priority: '', category: '' };
  taskManager.render();
});

// ===== Menú lateral: cada opción es una vista (la dirección cambia: #inicio, #mi-dia...) =====
const VISTAS = ['inicio', 'mi-dia', 'mis-tareas', 'calendario'];
const contenido = document.querySelector('main');
const menuLateral = document.querySelector('#menuLateral');

function showView() {
  const nombre = location.hash.slice(1);
  const vista = VISTAS.includes(nombre) ? nombre : 'inicio';

  contenido.dataset.vista = vista; // el CSS muestra y oculta las secciones según este valor
  taskManager.vista = vista;
  taskManager.render();

  document.querySelectorAll('.sidebar .nav-link').forEach((enlace) => {
    const activo = enlace.dataset.vista === vista;
    enlace.classList.toggle('active', activo);
    if (activo) {
      enlace.setAttribute('aria-current', 'page');
    } else {
      enlace.removeAttribute('aria-current');
    }
  });

  window.scrollTo(0, 0);
  const menu = bootstrap.Offcanvas.getInstance(menuLateral); // en celular, cierra el menú
  if (menu) menu.hide();
}

window.addEventListener('hashchange', showView);
showView();