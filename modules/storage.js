import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const DATA_FILE = path.join(DATA_DIR, 'workouts.json');

export async function readWorkouts() {
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf-8');
    if (!raw.trim()) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new Error('workouts.json must contain a JSON array');
    }
    return parsed;
  } catch (err) {
    if (err.code === 'ENOENT') {
      await writeWorkouts([]);
      return [];
    }
    throw err;
  }
}

export async function writeWorkouts(workouts) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tempFile = path.join(
    DATA_DIR,
    `.workouts.tmp.${process.pid}.${Date.now()}.json`
  );
  const serialized = `${JSON.stringify(workouts, null, 2)}\n`;
  await fs.writeFile(tempFile, serialized, 'utf-8');
  await fs.rename(tempFile, DATA_FILE);
}