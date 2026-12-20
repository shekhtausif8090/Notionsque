# Notionesque

Notionesque is a task manager with list and Kanban views. The Next.js app reads and writes tasks through API route handlers backed by PostgreSQL, using Drizzle ORM and the Neon serverless HTTP driver.

> **Authentication status:** Authentication and per-user access control are not implemented. All clients connected to the same database share the same task board, and the task API is unauthenticated. Do not expose a production deployment without adding authentication and authorization.

## Features

- List and Kanban views
- Create, edit, view, and delete tasks, individually or in bulk
- Task status, priority, description, and JSONB-backed custom fields
- Search by title or description; filter by status and priority
- List sorting and client-side pagination (10 tasks per page)
- Drag-and-drop ordering within and between priority columns
- Optimistic Kanban updates with rollback on request failure
- Light/dark theme toggle

The list view sends its filters and sort settings to the API. Kanban loads the full ordered task set and filters it in the browser so drag-and-drop keeps hidden tasks in their correct positions.

## Tech stack

- Next.js 16 App Router, React 19, TypeScript
- Redux Toolkit and RTK Query for server data and client UI state
- PostgreSQL (configured for Neon) and Drizzle ORM
- `@neondatabase/serverless` using the HTTP driver
- Tailwind CSS v4
- `@hello-pangea/dnd` for drag-and-drop
- Zod request validation
- Radix Dialog and AlertDialog; lucide-react icons

## Getting started

### Requirements

- Node.js 20.9 or later
- npm
- A PostgreSQL database and its connection URL (Neon is supported)

### Install dependencies

```bash
git clone https://github.com/shekhtausif8090/Notionsque.git
cd Notionsque
npm ci
```

### Configure the database

Copy `.env.example` to `.env` and set `DATABASE_URL` to your PostgreSQL connection URL:

```dotenv
DATABASE_URL=postgresql://user:password@host/database?sslmode=require
```

Keep `.env` private; it is ignored by Git. The database connection is used only by server-side code.

Apply the committed migrations:

```bash
npm run db:migrate
```

For local development, `npm run db:push` can apply the current Drizzle schema directly. Use migrations for schema changes you intend to commit:

```bash
npm run db:generate
npm run db:migrate
```

### Run the app

```bash
npm run dev
```

Open <http://localhost:3000>.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Create a production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript without emitting files |
| `npm run db:generate` | Generate a migration from the Drizzle schema |
| `npm run db:migrate` | Apply committed migrations |
| `npm run db:push` | Push the current schema directly to the database |
| `npm run db:studio` | Open Drizzle Studio |

There is currently no automated test script configured.

## Architecture

```text
Next.js client components
  ├─ RTK Query (task data and API cache)
  └─ Redux UI slice (filters, dialogs, selections)
       ↓
Next.js route handlers (/api/tasks)
       ↓
Drizzle ORM → Neon PostgreSQL over HTTP
```

Task data is stored in PostgreSQL and fetched through RTK Query; it is not persisted in browser local storage. UI-only state such as open dialogs and filters remains in Redux.

## API

All task endpoints are under `/api/tasks`. Successful responses contain the task or result directly. Errors use a JSON object with an `error` message and optional `details`.

| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/api/tasks` | List tasks. Optional query parameters: `status`, `priority`, `search`, `sortBy`, and `sortDir`. |
| `POST` | `/api/tasks` | Create a task; the server assigns its position. |
| `GET` | `/api/tasks/[id]` | Fetch one task. |
| `PATCH` | `/api/tasks/[id]` | Update task fields; `destinationIndex` supports cross-priority drag-and-drop. |
| `DELETE` | `/api/tasks/[id]` | Delete one task. |
| `POST` | `/api/tasks/bulk` | Create multiple tasks. |
| `PATCH` | `/api/tasks/bulk` | Update status and/or priority for multiple task IDs. |
| `DELETE` | `/api/tasks/bulk` | Delete multiple task IDs. |
| `PATCH` | `/api/tasks/reorder` | Reorder IDs within a priority bucket. |
| `PATCH` | `/api/tasks/[id]/custom-fields` | Set or remove one JSONB custom-field key. |

Statuses accepted by the API are `not started`, `in progress`, and `completed`. Priorities are `none`, `low`, `medium`, `high`, and `urgent`. Database status enum values use underscores and are mapped at the API boundary.

## Ordering and database notes

- Tasks are ordered by integer `position` within each priority bucket; the database has an index on `(priority, position)`.
- Reordering uses one parameterized SQL update. Multi-statement position operations use Drizzle `db.batch` on the Neon HTTP driver.
- The database driver supports non-interactive batches, not interactive transactions.
- API input is validated with Zod; task IDs use UUIDs.

## Project structure

```text
src/
├── app/
│   ├── (views)/              # List, Kanban, and shared layout
│   └── api/tasks/            # Task route handlers
├── components/               # Layout, views, and dialogs
├── db/                       # Drizzle schema and server-only client
├── features/
│   ├── tasks/tasksApi.ts     # RTK Query endpoints and cache updates
│   └── ui/uiSlice.ts         # Client-only UI state
├── lib/api/                  # Validation, enum mapping, and serialization
└── types/                    # Shared TypeScript types
```

The `@/*` TypeScript alias points to `src/*`.
