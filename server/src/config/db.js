import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { env } from './env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const devMongoDir = path.resolve(__dirname, `../../.tmp-mongo-dev-${process.pid}`);
let memoryServer = null;

function maskMongoUri(uri) {
  return String(uri).replace(/\/\/([^:]+):([^@]+)@/, '//$1:***@');
}

function isPlaceholderUri(uri) {
  return /<username>|<password>|<cluster-url>/i.test(uri);
}

/**
 * Connects to MongoDB Atlas (or any configured MONGO_URI).
 * Only falls back to in-memory MongoDB if DEV_IN_MEMORY_FALLBACK=true is explicitly set.
 */
export async function connectDB() {
  if (env.DEV_IN_MEMORY_FALLBACK === 'true' && isPlaceholderUri(env.MONGO_URI)) {
    return startInMemoryMongo();
  }

  if (isPlaceholderUri(env.MONGO_URI)) {
    throw new Error(
      'MONGO_URI still contains placeholder values (<username>, <password>, <cluster-url>). Please set your MongoDB Atlas connection string in .env.'
    );
  }

  try {
    await mongoose.connect(env.MONGO_URI, {
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    });
    console.log(`MongoDB connected: ${maskMongoUri(env.MONGO_URI)}`);
    return { inMemory: false };
  } catch (err) {
    if (env.isDev && env.DEV_IN_MEMORY_FALLBACK === 'true') {
      console.warn(
        `MongoDB not reachable (${err.message}). Starting mongodb-memory-server because DEV_IN_MEMORY_FALLBACK=true...`
      );
      return startInMemoryMongo();
    }
    throw err;
  }
}

async function startInMemoryMongo() {
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  fs.rmSync(devMongoDir, { recursive: true, force: true });
  fs.mkdirSync(devMongoDir, { recursive: true });
  memoryServer = await MongoMemoryServer.create({
    instance: { dbPath: devMongoDir },
  });
  const uri = memoryServer.getUri();
  await mongoose.connect(uri);
  console.log(`In-memory MongoDB started at ${uri}`);
  return { inMemory: true };
}

/**
 * Disconnects Mongoose and shuts down any in-memory MongoDB instance.
 */
export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
    fs.rmSync(devMongoDir, { recursive: true, force: true });
  }
}
