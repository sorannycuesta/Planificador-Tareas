# Planificador de Tareas

Aplicación web para organizar tareas personales. Muestra un dashboard con resumen, un tablero de tareas por columnas (Por hacer, En progreso y Cerrado), calendario, progreso y Focus Time. Las tareas se pueden **crear, marcar como completadas y eliminar**, y se conservan en el navegador gracias a `localStorage`.

Proyecto individual hecho con HTML5, CSS3, Bootstrap 5 y JavaScript.

## Enlaces

- **Trello:** [pega aquí el enlace de tu tablero]
- **Figma (wireframe):** [pega aquí el enlace de tu archivo]
- **Demo / Deploy (GitHub Pages):** [pega aquí el enlace publicado]

## Qué puede hacer

- **Crear tareas:** botón "Nueva tarea" con formulario validado (nombre, descripción, fecha y estado obligatorios).
- **Mark As Done:** cada tarea pendiente tiene un botón que cambia su estado a `DONE` y la pasa a la columna Cerrado. Con "Desmarcar" vuelve a su estado anterior.
- **Eliminar:** cada tarjeta tiene un botón "Eliminar".
- **Persistencia:** las tareas y el `currentId` se guardan en `localStorage` (claves `tasks` y `currentId`); al recargar la página siguen ahí, conservan su estado `DONE` y la numeración continúa.
- **Resumen y progreso:** los contadores y la barra de progreso se actualizan solos.

La primera vez que se abre, la app carga 5 tareas de ejemplo. Para volver a empezar de cero, borra los datos del sitio desde las herramientas del navegador (pestaña Application, Local Storage).

## Avance por sprint

- **Sprint 1:** interfaz con Bootstrap, tarjetas de tarea y formulario con validación.
- **Sprint 2:**
  - Tarea 4: clase `TaskManager` y botón de completada.
  - Tarea 5: método `addTask()` con `currentId`, conectado al formulario.
  - Tarea 6: método `deleteTask()`, botón "Eliminar", `save()`, `load()` y `render()`.
- **Sprint 3 · Tarea 7:** botón "Mark As Done" (`done-button`), método `getTaskById()` y cambio de `status` a `DONE`.
- **Sprint 3 · Tarea 8:** persistencia en `localStorage` con `save()` y `load()` (claves `tasks` y `currentId`).



- **Trello:** [Ver tablero del proyecto](https://trello.com/invite/b/6abd3b8b1f4d3551327f2894/ATTIb85126cc858129ecabef1be2271ea49f89E2A24A/planificador-tareas)
- **Figma:** [Ver diseño del proyecto](https://www.figma.com/design/En7AhjZkIX5QQf7UUTJnJK/Planificador-Tareas?node-id=0-1&t=Jym8lBuYhzi46o2g-1)
- **Demo:** [Ver demo](https://sorannycuesta.github.io/Planificador-Tareas/)









