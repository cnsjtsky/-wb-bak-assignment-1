import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOG_DIR = path.resolve(__dirname, '..', 'logs');
const LOG_FILE = path.join(LOG_DIR, 'requests.log');

export async function logRequest(method, url, statusCode, durationMs = 0) {
  const timestamp = new Date().toISOString();
  const safeUrl = String(url || '/').replace(/[\r\n]/g, ' ');
  const line = `[${timestamp}] ${method} ${safeUrl} -> ${statusCode} (${Math.round(durationMs)}ms)\n`;

  try {
    await fs.mkdir(LOG_DIR, { recursive: true });
    await fs.appendFile(LOG_FILE, line, 'utf-8');
  } catch (err) {
    console.error('Failed to write request log:', err.message);
  }
}