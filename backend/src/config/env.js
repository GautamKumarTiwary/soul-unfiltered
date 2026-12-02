import dotenv from 'dotenv';

dotenv.config();

const toInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

export const env = {
  port: toInt(process.env.PORT, 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/soul_unfiltered',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  storageDriver: (process.env.STORAGE_DRIVER || 'mongodb').trim().toLowerCase(),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  maxImageSizeBytes: toInt(process.env.MAX_IMAGE_SIZE_MB, 10) * 1024 * 1024,
  maxVideoSizeBytes: toInt(process.env.MAX_VIDEO_SIZE_MB, 30) * 1024 * 1024,
  maxVideoDurationSec: toInt(process.env.MAX_VIDEO_DURATION_SEC, 30),
  maxMessageLength: toInt(process.env.MAX_MESSAGE_LENGTH, 1000),
  adminPassword: process.env.ADMIN_PASSWORD || '',
  adminSessionSecret: process.env.ADMIN_SESSION_SECRET || '',
};

