import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { cloudinary, isCloudinaryConfigured } from '../config/cloudinary.js';
import { env } from '../config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = path.resolve(__dirname, '../../uploads');
const GRIDFS_BUCKET_NAME = 'chat_media';

function getExtension(mimeType, isVideo) {
  if (mimeType === 'image/png') return '.png';
  if (mimeType === 'image/webp') return '.webp';
  if (isVideo) return '.mp4';
  return '.jpg';
}

export function getGridFsBucket() {
  const db = mongoose.connection?.db;
  if (!db) {
    const err = new Error('Database connection is not ready for media storage.');
    err.statusCode = 503;
    throw err;
  }
  return new mongoose.mongo.GridFSBucket(db, { bucketName: GRIDFS_BUCKET_NAME });
}

function uploadBufferToCloudinary(buffer, options) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
      if (error) return reject(error);
      resolve(result);
    });
    stream.end(buffer);
  });
}

function uploadBufferToGridFs(buffer, { filename, mimeType }) {
  const bucket = getGridFsBucket();
  return new Promise((resolve, reject) => {
    const uploadStream = bucket.openUploadStream(filename, {
      metadata: { contentType: mimeType },
    });
    uploadStream.on('error', reject);
    uploadStream.on('finish', () => resolve(uploadStream.id));
    uploadStream.end(buffer);
  });
}

export async function findGridFsFile(fileId) {
  if (!mongoose.Types.ObjectId.isValid(fileId)) return null;
  const bucket = getGridFsBucket();
  const files = await bucket.find({ _id: new mongoose.Types.ObjectId(fileId) }).limit(1).toArray();
  return files[0] || null;
}

export function openGridFsDownloadStream(fileId, options) {
  const bucket = getGridFsBucket();
  return bucket.openDownloadStream(new mongoose.Types.ObjectId(fileId), options);
}

export async function storeMediaFile({ buffer, mimeType, originalName }) {
  const isVideo = mimeType === 'video/mp4';
  const resourceType = isVideo ? 'video' : 'image';
  const ext = getExtension(mimeType, isVideo);

  // Use Cloudinary only when explicitly configured with valid credentials
  if (env.storageDriver === 'cloudinary' && isCloudinaryConfigured()) {
    const safeBase =
      path
        .basename(originalName || 'media', path.extname(originalName || ''))
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 32) || 'upload';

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
      format: result.format || ext.slice(1),
      width: result.width || null,
      height: result.height || null,
      duration: typeof result.duration === 'number' ? Math.round(result.duration * 10) / 10 : null,
      sizeBytes: buffer.length,
    };
  }

  // Optional local disk mode for offline dev
  if (env.storageDriver === 'local') {
    await fs.mkdir(UPLOADS_DIR, { recursive: true });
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

  // Persistent MongoDB GridFS mode (works out of the box on Render/localhost with no extra service)
  const filename = `${Date.now()}-${crypto.randomUUID()}${ext}`;
  const fileId = await uploadBufferToGridFs(buffer, { filename, mimeType });
  const idStr = fileId.toString();

  return {
    url: `/api/media/file/${idStr}`,
    publicId: idStr,
    storage: 'mongodb',
    resourceType,
    format: ext.slice(1),
    width: null,
    height: null,
    duration: null,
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

  if (media.storage === 'mongodb') {
    if (mongoose.Types.ObjectId.isValid(media.publicId)) {
      const bucket = getGridFsBucket();
      await bucket.delete(new mongoose.Types.ObjectId(media.publicId)).catch(() => {});
    }
    return;
  }

  if (isCloudinaryConfigured()) {
    await cloudinary.uploader
      .destroy(media.publicId, { resource_type: media.resourceType === 'video' ? 'video' : 'image' })
      .catch(() => {});
  }
}
