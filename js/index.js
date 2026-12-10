import { TaskManager, escapeHtml, getDueInfo, PRIORIDADES, COLUMNAS } from './taskManager.js';

// ===== Instancia de TaskManager conectada al Backend =====
const taskManager = new TaskManager();

// Carga inicial desde Spring Boot + PostgreSQL
taskManager.loadFromBackend().catch((error) => {
  console.error('Error al cargar las tareas desde el backend:', error);
});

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

function validFormFieldInput(data) {
  const errors = [];

  if (data.name.trim() === '') {
    errors.push({ field: 'name', message: 'El nombre de la tarea no puede estar vacío.' });
  }
  if (data.description.trim() === '') {
    errors.push({ field: 'description', message: 'La descripción no puede estar vacía.' });
  }
  if (data.dueDate === '') {
    errors.push({ field: 'dueDate', message: 'Debes elegir una fecha de entrega.' });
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

  return { isValid: errors.length === 0, errors: errors };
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

let editingTaskId = null;
const formTitle = document.querySelector('#titulo-formulario');
const saveButton = document.querySelector('#btnGuardarTarea');

function openTaskForm(task = null, presetStatus = 'PORHACER') {
  hideErrors();
  newTaskForm.reset();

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

  try {
    let message;
    if (editingTaskId === null) {
      await taskManager.addTask(data.name.trim(), data.description.trim(), data.dueDate, data.status, data.category, data.priority);
      message = 'La tarea "' + data.name.trim() + '" se registró correctamente.';
    } else {
      await taskManager.updateTask(editingTaskId, data.name.trim(), data.description.trim(), data.dueDate, data.status, data.category, data.priority);
      message = 'La tarea "' + data.name.trim() + '" se actualizó correctamente.';
    }

    showSuccess(message);
    newTaskForm.reset();
    bootstrap.Modal.getOrCreateInstance(modalElement).hide();
  } catch (error) {
    showErrors([{ message: error.message }]);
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

document.querySelector('#btnConfirmarEliminar').addEventListener('click', async () => {
  const task = taskManager.getTaskById(taskToDeleteId);
  const name = task ? task.name : '';
  await taskManager.deleteTask(taskToDeleteId);
  taskToDeleteId = null;
  bootstrap.Modal.getOrCreateInstance(modalConfirmar).hide();
  showSuccess('La tarea "' + name + '" se eliminó.');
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
      <button type="button" class="btn btn-borde panel-estado">${isDone ? 'Desmarcar' : 'Mark As Done'}</button>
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
    if (task.status === 'DONE') { await undoDone(taskId); } else { await markAsDone(taskId); }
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
  if (event.target.closest('.done-button')) {
    markAsDone(taskId);
  } else if (event.target.closest('.undo-button')) {
    undoDone(taskId);
  } else if (event.target.closest('.delete-button')) {
    askToDelete(taskId);
  } else if (event.target.closest('.edit-button')) {
    openTaskForm(taskManager.getTaskById(taskId));
  } else if (event.target.closest('.move-button')) {
    moveTask(taskId, event.target.closest('.move-button').dataset.status);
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
  moveTask(taskId, columna.dataset.status);
});
// ===== Mi día: botón "Hecha" =====
document.querySelector('#mi-dia-lista').addEventListener('click', (event) => {
  const boton = event.target.closest('.mi-dia-hecho');
  if (!boton) return;
  markAsDone(Number(boton.closest('.mi-dia-item').dataset.taskId));
});
// ===== Buscador =====
document.querySelector('#formBuscar').addEventListener('submit', (event) => event.preventDefault());
document.querySelector('#buscar').addEventListener('input', (event) => {
  taskManager.searchText = event.target.value.trim().toLowerCase();
  taskManager.render();
});
// ===== Calendario =====
document.querySelector('#mes-anterior').addEventListener('click', () => {
  taskManager.monthOffset--;
  taskManager.renderCalendar();
});
document.querySelector('#mes-siguiente').addEventListener('click', () => {
  taskManager.monthOffset++;
  taskManager.renderCalendar();
});
// ===== Menú lateral =====
const enlacesMenu = document.querySelectorAll('.sidebar .nav-link');
enlacesMenu.forEach((enlace) => {
  enlace.addEventListener('click', () => {
    enlacesMenu.forEach((e) => { e.classList.remove('active'); e.removeAttribute('aria-current'); });
    enlace.classList.add('active');
    enlace.setAttribute('aria-current', 'page');
  });
});