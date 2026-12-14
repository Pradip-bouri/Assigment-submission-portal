import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { ApiError } from '../middleware/errorHandler.js';

/**
 * Storage provider abstraction so local disk can be swapped for S3/Cloudinary.
 */
class LocalStorageProvider {
  constructor(rootDir) {
    this.rootDir = path.resolve(rootDir);
  }

  async ensureRoot() {
    await fsp.mkdir(this.rootDir, { recursive: true });
  }

  resolveSafePath(storageKey) {
    const cleanKey = path.basename(String(storageKey));
    if (!cleanKey || cleanKey !== storageKey || cleanKey.includes('..')) {
      throw new ApiError(400, 'INVALID_FILE_KEY', 'Invalid storage key');
    }
    const resolved = path.resolve(this.rootDir, cleanKey);
    if (!resolved.startsWith(this.rootDir + path.sep)) {
      throw new ApiError(403, 'PATH_TRAVERSAL_BLOCKED', 'Invalid file path');
    }
    return resolved;
  }

  async saveBuffer(buffer, ext) {
    await this.ensureRoot();
    const safeExt = ext.startsWith('.') ? ext : `.${ext}`;
    const storageKey = `${crypto.randomUUID()}${safeExt}`;
    const destPath = this.resolveSafePath(storageKey);
    await fsp.writeFile(destPath, buffer);
    return { storageKey, size: buffer.length };
  }

  async exists(storageKey) {
    try {
      const target = this.resolveSafePath(storageKey);
      await fsp.access(target, fs.constants.R_OK);
      return true;
    } catch {
      return false;
    }
  }

  createReadStream(storageKey) {
    const target = this.resolveSafePath(storageKey);
    return fs.createReadStream(target);
  }

  async deleteFile(storageKey) {
    try {
      const target = this.resolveSafePath(storageKey);
      await fsp.unlink(target);
    } catch {
      // Ignore missing files on cleanup
    }
  }
}

export const storageService = new LocalStorageProvider(env.resolvedUploadDir);
