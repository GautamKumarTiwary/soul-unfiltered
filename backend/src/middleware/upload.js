import multer from 'multer';
import { env } from '../config/env.js';
import { parseMp4DurationSeconds, validateMagicBytes } from '../utils/validators.js';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: Math.max(env.maxImageSizeBytes, env.maxVideoSizeBytes),
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      const err = new Error('Only JPG, PNG, WebP images and MP4 videos are allowed.');
      err.statusCode = 400;
      return cb(err);
    }
    cb(null, true);
  },
});

export const uploadSingleMedia = (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          error: `File is too large. Max size is ${Math.round(env.maxVideoSizeBytes / (1024 * 1024))}MB for videos and ${Math.round(env.maxImageSizeBytes / (1024 * 1024))}MB for images.`,
        });
      }
      return res.status(err.statusCode || 400).json({ error: err.message });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'No media file provided.' });
    }

    const { buffer, mimetype, size } = req.file;
    const isVideo = mimetype === 'video/mp4';

    if (!isVideo && size > env.maxImageSizeBytes) {
      return res.status(400).json({
        error: `Image exceeds maximum allowed size of ${Math.round(env.maxImageSizeBytes / (1024 * 1024))}MB.`,
      });
    }

    if (isVideo && size > env.maxVideoSizeBytes) {
      return res.status(400).json({
        error: `Video exceeds maximum allowed size of ${Math.round(env.maxVideoSizeBytes / (1024 * 1024))}MB.`,
      });
    }

    if (!validateMagicBytes(buffer, mimetype)) {
      return res.status(400).json({
        error: 'File contents do not match the declared media type.',
      });
    }

    if (isVideo) {
      const duration = parseMp4DurationSeconds(buffer);
      if (duration !== null && duration > env.maxVideoDurationSec + 0.5) {
        return res.status(400).json({
          error: `Video duration (${Math.round(duration)}s) exceeds the ${env.maxVideoDurationSec}-second limit.`,
        });
      }
      req.parsedVideoDuration = duration;
    }

    next();
  });
};

