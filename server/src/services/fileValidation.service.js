import crypto from 'crypto';
import path from 'path';
import { fileTypeFromBuffer } from 'file-type';
import { ApiError } from '../middleware/errorHandler.js';
import { sanitizeFilename } from '../utils/sanitize.js';

const CATEGORY_MAP = {
  pdf: {
    exts: ['.pdf'],
    mimes: ['application/pdf'],
  },
  docx: {
    exts: ['.docx'],
    mimes: [
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/zip',
    ],
  },
  zip: {
    exts: ['.zip'],
    mimes: ['application/zip', 'application/x-zip-compressed'],
  },
  image: {
    exts: ['.png', '.jpg', '.jpeg', '.webp'],
    mimes: ['image/png', 'image/jpeg', 'image/webp'],
  },
  code: {
    exts: [
      '.js',
      '.jsx',
      '.ts',
      '.tsx',
      '.py',
      '.java',
      '.c',
      '.cpp',
      '.h',
      '.cs',
      '.go',
      '.rs',
      '.html',
      '.css',
      '.json',
      '.md',
      '.txt',
    ],
    mimes: ['text/plain', 'application/json', 'text/markdown', 'text/html', 'text/css'],
  },
};

function isLikelyPlainText(buffer) {
  if (!buffer || buffer.length === 0) return false;
  const sample = buffer.subarray(0, Math.min(buffer.length, 4096));
  for (let i = 0; i < sample.length; i += 1) {
    const byte = sample[i];
    if (byte === 0) return false; // NUL byte indicates binary payload
  }
  return true;
}

/**
 * Validates uploaded buffer against extension, file size, and real MIME type (magic bytes).
 */
export async function validateUploadedFile(file, { allowedCategories, maxFileSizeBytes }) {
  if (!file || !file.buffer) {
    throw new ApiError(400, 'INVALID_FILE', 'Uploaded file buffer is missing');
  }

  if (file.size > maxFileSizeBytes) {
    const maxMb = (maxFileSizeBytes / (1024 * 1024)).toFixed(1);
    throw new ApiError(
      400,
      'FILE_TOO_LARGE',
      `${file.originalname} exceeds maximum allowed file size of ${maxMb} MB`
    );
  }

  const safeName = sanitizeFilename(file.originalname);
  const ext = path.extname(safeName).toLowerCase();

  // Detect real MIME via magic bytes
  const detected = await fileTypeFromBuffer(file.buffer);
  let matchedCategory = null;
  let resolvedMime = detected?.mime || 'application/octet-stream';

  for (const category of allowedCategories) {
    const rule = CATEGORY_MAP[category];
    if (!rule) continue;

    if (!rule.exts.includes(ext)) continue;

    if (category === 'code') {
      // Code files have no magic bytes; reject if magic bytes show an executable/binary format
      if (!detected && isLikelyPlainText(file.buffer)) {
        matchedCategory = 'code';
        resolvedMime = ext === '.json' ? 'application/json' : 'text/plain';
        break;
      }
    } else if (detected && rule.mimes.includes(detected.mime)) {
      matchedCategory = category;
      resolvedMime =
        category === 'docx'
          ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
          : detected.mime;
      break;
    }
  }

  if (!matchedCategory) {
    throw new ApiError(
      400,
      'INVALID_FILE_TYPE',
      `File "${safeName}" is not a valid or permitted file type (expected: ${allowedCategories.join(', ')})`
    );
  }

  const sha256 = crypto.createHash('sha256').update(file.buffer).digest('hex');

  return {
    safeName,
    ext,
    mimeType: resolvedMime,
    category: matchedCategory,
    size: file.size,
    sha256,
    buffer: file.buffer,
  };
}
