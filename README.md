# Workout Logger

A RESTful API and static web interface for logging workouts, built exclusively with **Node.js built-in modules** (`node:http`, `node:fs/promises`, `node:path`, `node:url`, `node:crypto`) — zero external dependencies.

## Features

- **Workout creation & retrieval**: add workouts via web UI or REST API, list all workouts, filter by `muscleGroup`, and inspect individual entries by ID.
- **Strict request validation**: validates required fields, types, numeric ranges, ISO calendar dates (`YYYY-MM-DD`), optional booleans, and string tag arrays.
- **Atomic JSON persistence**: writes to `data/workouts.json` safely using a temporary file and atomic `rename` to prevent corruption.
- **Request logging**: records every HTTP request with ISO timestamp, method, URL, status code, and duration in `logs/requests.log`.
- **Safe static file serving**: serves HTML, CSS, and JS from `public/` with path-traversal protection and proper `MIME` types.
- **Consistent HTTP error handling**: returns `400` (bad JSON/validation/size limit), `404` (missing ID or route), `405` (unsupported method with `Allow` header), and `500` (unexpected server errors).

## Tech Stack

- **Runtime**: Node.js (ES Modules, `"type": "module"`)
- **Built-in Modules**: `node:http`, `node:fs/promises`, `node:path`, `node:url`, `node:crypto`
- **Frontend**: Vanilla HTML5, CSS3, JavaScript (Fetch API)
- **Storage**: Local JSON file (`data/workouts.json`)
- **Testing**: Postman & browser UI

## Project Structure

```text
workout-logger/
├── data/
│   └── workouts.json      # Persistent JSON storage for workouts
├── logs/
│   └── requests.log       # HTTP request logs (auto-created)
├── modules/
│   ├── logger.js          # Request logging utility
│   ├── router.js          # API routing, validation, and static file server
│   └── storage.js         # Atomic JSON read/write layer
├── public/
│   ├── app.js             # Frontend logic and Fetch API calls
│   ├── index.html         # Web UI layout
│   └── style.css          # Responsive styling
├── package.json           # Project metadata and npm scripts
├── server.js              # HTTP server entry point and error boundary
└── README.md              # Project documentation
```

## Getting Started

### Prerequisites

- Node.js (v18 or later recommended)

### Run Locally

1. Clone the repository:
   ```bash
   git clone https://github.com/cnsjtsky/-wb-bak-assignment-1.git
   cd -wb-bak-assignment-1
   ```
2. Start the server:
   ```bash
   npm start
   ```
   Or run with auto-reload during development:
   ```bash
   npm run dev
   ```
3. Open your browser at:
   ```text
   http://localhost:3000
   ```

By default, the server listens on `127.0.0.1:3000`. You can override these using `HOST` and `PORT` environment variables.

## API Reference

| Method | Endpoint | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/workouts` | Retrieve all workouts | `200`, `500` |
| `GET` | `/api/workouts?muscleGroup=<name>` | Filter workouts by muscle group (case-insensitive) | `200`, `500` |
| `GET` | `/api/workouts/:id` | Retrieve a single workout by UUID | `200`, `400`, `404`, `500` |
| `POST` | `/api/workouts` | Create and validate a new workout | `201`, `400`, `500` |
| Any other | `/api/workouts`, `/api/workouts/:id` | Unsupported HTTP method | `405` |

### `POST /api/workouts` — Request Body

```json
{
  "exercise": "Squat",
  "muscleGroup": "legs",
  "weightKg": 80,
  "sets": 4,
  "reps": 8,
  "date": "2026-12-17",
  "completed": true,
  "tags": ["strength"]
}
```

#### Field Rules

- `exercise` (required): non-empty string, max 120 characters.
- `muscleGroup` (required): non-empty string, max 60 characters (stored in lowercase).
- `weightKg` (required): finite number between `0` and `1000`.
- `sets` (required): integer between `1` and `100`.
- `reps` (required): integer between `1` and `1000`.
- `date` (required): valid calendar date in `YYYY-MM-DD` format.
- `completed` (optional): boolean (defaults to `true`).
- `tags` (optional): array of strings (max 20 non-empty items, defaults to `[]`).

### `POST /api/workouts` — Example Response (`201 Created`)

```json
{
  "id": "9ab8e498-1a4a-4019-964b-84eb1398039c",
  "exercise": "Squat",
  "muscleGroup": "legs",
  "weightKg": 80,
  "sets": 4,
  "reps": 8,
  "date": "2026-12-17",
  "completed": true,
  "tags": ["strength"],
  "createdAt": "2026-12-17T18:02:57.731Z"
}
```

### Error Response Examples

- **Validation Error (`400 Bad Request`)**:
  ```json
  {
    "error": "Field \"exercise\" is required and must be a non-empty string"
  }
  ```
- **Not Found (`404 Not Found`)**:
  ```json
  {
    "error": "Workout with id \"unknown-id\" not found"
  }
  ```
- **Method Not Allowed (`405 Method Not Allowed`)**:
  ```json
  {
    "error": "Method DELETE not allowed on /api/workouts"
  }
  ```

## Request Logging

Every request is appended to `logs/requests.log` in the following format:

```text
[2026-12-17T18:02:57.731Z] POST /api/workouts -> 201 (10ms)
```

## Author

**Daniyar Abdusadykov** — [GitHub](https://github.com/cnsjtsky)
