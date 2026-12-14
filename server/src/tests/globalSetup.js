import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { MongoMemoryServer } from 'mongodb-memory-server';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.resolve(__dirname, '../../.tmp-mongo-test');

export default async function globalSetup() {
  fs.rmSync(dbPath, { recursive: true, force: true });
  fs.mkdirSync(dbPath, { recursive: true });
  const mongo = await MongoMemoryServer.create({
    instance: { dbPath },
  });
  process.env.MONGO_TEST_URI = mongo.getUri();
  globalThis.__MONGO_MEMORY_SERVER__ = mongo;
}
