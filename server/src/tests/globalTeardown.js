import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.resolve(__dirname, '../../.tmp-mongo-test');

export default async function globalTeardown() {
  if (globalThis.__MONGO_MEMORY_SERVER__) {
    await globalThis.__MONGO_MEMORY_SERVER__.stop();
  }
  fs.rmSync(dbPath, { recursive: true, force: true });
}
