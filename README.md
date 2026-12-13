# Planificador de Tareas

Aplicación web para organizar tareas: tablero Kanban (Por hacer, En progreso y Cerrado) con arrastrar y soltar, "Mi día", recordatorios automáticos por fecha de entrega, calendario, buscador y panel de detalles. Los datos viven en una base de datos PostgreSQL, a la que se llega a través de una API REST hecha con Spring Boot.

**Tecnologías:** HTML5, CSS3, Bootstrap 5 y JavaScript (frontend) · Java, Spring Boot, Spring Data JPA y PostgreSQL (backend).

## Enlaces

- **Trello:** [Ver tablero del proyecto](https://trello.com/invite/b/6abd3b8b1f4d3551327f2894/ATTIb85126cc858129ecabef1be2271ea49f89E2A24A/planificador-tareas)
- **Figma:** [Ver diseño del proyecto](https://www.figma.com/design/En7AhjZkIX5QQf7UUTJnJK/Planificador-Tareas?node-id=0-1&t=Jym8lBuYhzi46o2g-1)
- **Demo:** [Ver demo](https://sorannycuesta.github.io/Planificador-Tareas/)

- **API (backend publicado):** https://backplanificador.onrender.com/api/tasks

## Qué puede hacer

- **Menú con 4 vistas** (la dirección cambia a `#inicio`, `#mi-dia`, `#mis-tareas` y `#calendario`, y el botón "atrás" del navegador funciona):
  - **Inicio:** resumen, Mi día resumido, tablero y panel lateral.
  - **Mi día:** lo de hoy y lo atrasado, y los próximos 7 días, con acciones rápidas *Hecha*, *Posponer* y *Editar*.
  - **Mis tareas:** el tablero a todo el ancho, con filtros por prioridad y categoría.
  - **Calendario:** mes grande con las tareas de cada día; al elegir un día se ven sus tareas y se puede añadir una con esa fecha.
- **CRUD completo:** crear (también con "+ Añadir tarea" en cada columna), ver detalles, editar y eliminar con confirmación.
- **Tablero:** arrastra una tarjeta entre columnas o usa el menú ⋮ → "Mover a". Los contadores, las estadísticas y el progreso se actualizan al instante.
- **Completar:** casilla en la esquina de cada tarjeta; al desmarcarla vuelve a su columna anterior.
- **Mi día y recordatorios:** avisan según la fecha (Atrasada, Vence hoy, Vence mañana, Próxima a vencer) y también aparecen en la campana.
- **Validación:** el formulario revisa los campos antes de enviar, y el backend vuelve a validarlos.
- **Rápida y con avisos claros:** editar, completar, mover y eliminar se ven al instante y el servidor las confirma en segundo plano (si falla, se deshacen y se avisa). Si el servidor tarda o no responde al abrir, la app lo indica y permite reintentar.

## Cómo ejecutarlo

**Backend** (necesita Java, Maven y una base de datos PostgreSQL):

1. Define las variables de entorno que usa `application.properties` (la dirección, el usuario y la contraseña de la base de datos).
2. Ejecuta `mvn spring-boot:run`. Queda en `http://localhost:8080/api/tasks`.
3. Opcionales: `CORS_ORIGINS` (páginas que pueden llamar a la API, separadas por coma), `SEED_DEMO_DATA=false` (no cargar tareas de ejemplo) y `SHOW_SQL=false`.

**Frontend:** abre la carpeta `frontend` con **Live Server** (VS Code). No funciona con doble clic en `index.html`, porque usa módulos de JavaScript. En localhost se conecta a `http://localhost:8080`; publicado, usa la API de Render (ver `js/config.js`).

## API

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/api/tasks` | Lista las tareas (ordenadas por id) |
| POST | `/api/tasks` | Crea una tarea |
| PUT | `/api/tasks/{id}` | Actualiza una tarea |
| DELETE | `/api/tasks/{id}` | Elimina una tarea |

Campos de una tarea: `name`, `description`, `dueDate` (AAAA-MM-DD), `status` (`PORHACER`, `ENPROGRESO` o `DONE`), `category`, `priority` (`Alta`, `Media` o `Baja`) y `previousStatus`. Los errores de validación responden `400` con `{ "message": "..." }`.

## Estructura

```
frontend/   index.html · css/styles.css · js/ (index, taskManager, api, config)
backend/    src/main/java/com/planificador/tareas/
            model · repository · controller · exception · config
```