import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { cloudinary, isCloudinaryConfigured } from '../config/cloudinary.js';
import { env } from '../config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = path.resolve(__dirname, '../../uploads');

function uploadBufferToCloudinary(buffer, options) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
      if (error) return reject(error);
      resolve(result);
    });
    stream.end(buffer);
  });
}

export async function storeMediaFile({ buffer, mimeType, originalName }) {
  const isVideo = mimeType === 'video/mp4';
  const resourceType = isVideo ? 'video' : 'image';

  if (env.storageDriver === 'local') {
    await fs.mkdir(UPLOADS_DIR, { recursive: true });
    const ext = mimeType === 'image/png' ? '.png' : mimeType === 'image/webp' ? '.webp' : isVideo ? '.mp4' : '.jpg';
    const filename = `${Date.now()}-${crypto.randomUUID()}${ext}`;
    const fullPath = path.join(UPLOADS_DIR, filename);
    await fs.writeFile(fullPath, buffer);

    return {
      url: `/uploads/${filename}`,
      publicId: filename,
      storage: 'local',
      resourceType,
      format: ext.slice(1),
      width: null,
      height: null,
      duration: null,
      sizeBytes: buffer.length,
    };
  }

  if (!isCloudinaryConfigured()) {
    const err = new Error(
      'Cloudinary credentials are not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in backend/.env (or set STORAGE_DRIVER=local for local development).'
    );
    err.statusCode = 500;
    throw err;
  }

  const safeBase = path.basename(originalName || 'media', path.extname(originalName || '')).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'upload';

  const result = await uploadBufferToCloudinary(buffer, {
    folder: 'soul-unfiltered',
    resource_type: resourceType,
    public_id: `${Date.now()}-${safeBase}-${crypto.randomBytes(4).toString('hex')}`,
  });

  if (isVideo && typeof result.duration === 'number' && result.duration > env.maxVideoDurationSec + 0.5) {
    await cloudinary.uploader.destroy(result.public_id, { resource_type: 'video' }).catch(() => {});
    const err = new Error(`Videos must be ${env.maxVideoDurationSec} seconds or shorter.`);
    err.statusCode = 400;
    throw err;
  }

  return {
    url: result.secure_url,
    publicId: result.public_id,
    storage: 'cloudinary',
    resourceType,
    format: result.format || '',
    width: result.width || null,
    height: result.height || null,
    duration: typeof result.duration === 'number' ? Math.round(result.duration * 10) / 10 : null,
    sizeBytes: buffer.length,
  };
}

export async function deleteMediaAsset(media) {
  if (!media || !media.publicId) return;

  if (media.storage === 'local') {
    const filePath = path.join(UPLOADS_DIR, path.basename(media.publicId));
    await fs.unlink(filePath).catch(() => {});
    return;
  }

  if (isCloudinaryConfigured()) {
    await cloudinary.uploader
      .destroy(media.publicId, { resource_type: media.resourceType === 'video' ? 'video' : 'image' })
      .catch(() => {});
  }
}

