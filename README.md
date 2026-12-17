\# Workout Logger



RESTful API and static web interface for logging workouts, built exclusively with Node.js built-in modules (`node:http`, `node:fs/promises`, `node:path`, `node:url`, `node:crypto`).



\## Project Structure



\- `server.js` — HTTP server entry point, error boundary, and request log orchestration.

\- `modules/router.js` — API routing, payload validation, HTTP status handling, and safe static file serving.

\- `modules/storage.js` — persistent JSON storage (`data/workouts.json`) with atomic writes.

\- `modules/logger.js` — request logging to `logs/requests.log`.

\- `public/` — static frontend (`index.html`, `style.css`, `app.js`).

\- `data/workouts.json` — persisted workouts data store.



\## Run Locally



```bash

npm start

