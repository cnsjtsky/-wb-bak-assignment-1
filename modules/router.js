import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { readWorkouts, writeWorkouts } from './storage.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');
const MAX_BODY_BYTES = 1024 * 1024; // 1 MB

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function sendJson(res, statusCode, payload) {
  if (res.headersSent) return;
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body, 'utf-8'),
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(body);
}

function sendHtml(res, statusCode, html) {
  if (res.headersSent) return;
  res.writeHead(statusCode, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': Buffer.byteLength(html, 'utf-8'),
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(html);
}

async function readJsonBody(req) {
  const chunks = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > MAX_BODY_BYTES) {
      return { error: 'Request body exceeds size limit (1 MB)' };
    }
    chunks.push(chunk);
  }

  const rawBody = Buffer.concat(chunks).toString('utf-8').trim();
  if (!rawBody) {
    return { error: 'Request body is required' };
  }

  try {
    return { data: JSON.parse(rawBody) };
  } catch {
    return { error: 'Invalid JSON body' };
  }
}

function isValidIsoDate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function validateWorkoutPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Request body must be a JSON object' };
  }

  const exercise = typeof body.exercise === 'string' ? body.exercise.trim() : '';
  const muscleGroup = typeof body.muscleGroup === 'string' ? body.muscleGroup.trim() : '';
  const date = typeof body.date === 'string' ? body.date.trim() : '';

  if (!exercise) {
    return { error: 'Field "exercise" is required and must be a non-empty string' };
  }
  if (exercise.length > 120) {
    return { error: 'Field "exercise" must be at most 120 characters' };
  }

  if (!muscleGroup) {
    return { error: 'Field "muscleGroup" is required and must be a non-empty string' };
  }
  if (muscleGroup.length > 60) {
    return { error: 'Field "muscleGroup" must be at most 60 characters' };
  }

  if (
    typeof body.weightKg !== 'number' ||
    !Number.isFinite(body.weightKg) ||
    body.weightKg < 0 ||
    body.weightKg > 1000
  ) {
    return { error: 'Field "weightKg" must be a finite number between 0 and 1000' };
  }

  if (
    typeof body.sets !== 'number' ||
    !Number.isInteger(body.sets) ||
    body.sets < 1 ||
    body.sets > 100
  ) {
    return { error: 'Field "sets" must be an integer between 1 and 100' };
  }

  if (
    typeof body.reps !== 'number' ||
    !Number.isInteger(body.reps) ||
    body.reps < 1 ||
    body.reps > 1000
  ) {
    return { error: 'Field "reps" must be an integer between 1 and 1000' };
  }

  if (!isValidIsoDate(date)) {
    return { error: 'Field "date" must be a valid calendar date in YYYY-MM-DD format' };
  }

  let completed = true;
  if (body.completed !== undefined) {
    if (typeof body.completed !== 'boolean') {
      return { error: 'Field "completed" must be a boolean' };
    }
    completed = body.completed;
  }

  let tags = [];
  if (body.tags !== undefined) {
    if (!Array.isArray(body.tags) || body.tags.some((t) => typeof t !== 'string')) {
      return { error: 'Field "tags" must be an array of strings' };
    }
    tags = body.tags.map((t) => t.trim()).filter(Boolean).slice(0, 20);
  }

  const nowIso = new Date().toISOString();

  return {
    workout: {
      id: crypto.randomUUID(),
      exercise,
      muscleGroup: muscleGroup.toLowerCase(),
      weightKg: Number(body.weightKg.toFixed(2)),
      sets: body.sets,
      reps: body.reps,
      date,
      completed,
      tags,
      createdAt: nowIso
    }
  };
}

async function serveStaticFile(res, relativePath) {
  let decodedPath = '';
  try {
    decodedPath = decodeURIComponent(relativePath);
  } catch {
    sendHtml(res, 400, '<h1>400 Bad Request</h1><p>Invalid URL encoding.</p>');
    return 400;
  }

  const strippedPath = decodedPath.replace(/^[/\\]+/, '');
  const normalizedPath = path.normalize(strippedPath).replace(/^(\.\.[/\\])+/, '');
  const fullPath = path.resolve(PUBLIC_DIR, normalizedPath);

  if (fullPath !== PUBLIC_DIR && !fullPath.startsWith(`${PUBLIC_DIR}${path.sep}`)) {
    sendHtml(res, 403, '<h1>403 Forbidden</h1><p>Access denied.</p>');
    return 403;
  }

  try {
    const stat = await fs.stat(fullPath);
    if (!stat.isFile()) {
      sendHtml(res, 404, '<h1>404 Not Found</h1><p>Resource not found.</p>');
      return 404;
    }

    const content = await fs.readFile(fullPath);
    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': content.length,
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(content);
    return 200;
  } catch (err) {
    if (err.code === 'ENOENT' || err.code === 'ENAMETOOLONG') {
      sendHtml(res, 404, '<h1>404 Not Found</h1><p>Page not found.</p>');
      return 404;
    }
    throw err;
  }
}

export async function routeRequest(req, res) {
  const host = req.headers.host || 'localhost:3000';
  const parsedUrl = new URL(req.url || '/', `http://${host}`);
  const pathname = parsedUrl.pathname;
  const method = (req.method || 'GET').toUpperCase();

  if (pathname === '/api/workouts') {
    if (method === 'GET') {
      const workouts = await readWorkouts();
      const muscleGroupParam = parsedUrl.searchParams.get('muscleGroup');

      if (muscleGroupParam !== null && muscleGroupParam.trim() !== '') {
        const targetGroup = muscleGroupParam.trim().toLowerCase();
        const filtered = workouts.filter(
          (w) => String(w.muscleGroup || '').toLowerCase() === targetGroup
        );
        sendJson(res, 200, filtered);
        return 200;
      }

      sendJson(res, 200, workouts);
      return 200;
    }

    if (method === 'POST') {
      const { data, error } = await readJsonBody(req);
      if (error) {
        sendJson(res, 400, { error });
        return 400;
      }

      const validation = validateWorkoutPayload(data);
      if (validation.error) {
        sendJson(res, 400, { error: validation.error });
        return 400;
      }

      const workouts = await readWorkouts();
      workouts.push(validation.workout);
      await writeWorkouts(workouts);

      sendJson(res, 201, validation.workout);
      return 201;
    }

    res.setHeader('Allow', 'GET, POST');
    sendJson(res, 405, { error: `Method ${method} not allowed on /api/workouts` });
    return 405;
  }

  const singleWorkoutMatch = pathname.match(/^\/api\/workouts\/([^/]+)$/);
  if (singleWorkoutMatch) {
    let workoutId = '';
    try {
      workoutId = decodeURIComponent(singleWorkoutMatch[1]).trim();
    } catch {
      sendJson(res, 400, { error: 'Invalid workout ID encoding' });
      return 400;
    }

    if (!workoutId) {
      sendJson(res, 400, { error: 'Workout ID is required' });
      return 400;
    }

    if (method === 'GET') {
      const workouts = await readWorkouts();
      const workout = workouts.find((w) => w.id === workoutId);

      if (!workout) {
        sendJson(res, 404, { error: `Workout with id "${workoutId}" not found` });
        return 404;
      }

      sendJson(res, 200, workout);
      return 200;
    }

    res.setHeader('Allow', 'GET');
    sendJson(res, 405, { error: `Method ${method} not allowed on /api/workouts/:id` });
    return 405;
  }

  if (pathname.startsWith('/api/')) {
    sendJson(res, 404, { error: `API route ${pathname} not found` });
    return 404;
  }

  if (method !== 'GET' && method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    sendHtml(res, 405, '<h1>405 Method Not Allowed</h1><p>Only GET and HEAD are allowed.</p>');
    return 405;
  }

  const targetFile = pathname === '/' ? 'index.html' : pathname;
  return serveStaticFile(res, targetFile);
}