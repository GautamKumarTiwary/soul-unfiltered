import { Router } from 'express';
import { uploadSingleMedia } from '../middleware/upload.js';
import { uploadLimiter } from '../middleware/rateLimiters.js';
import { storeMediaFile } from '../services/mediaService.js';
import { validateVisitorId } from '../utils/validators.js';

const router = Router();

router.post('/upload', uploadLimiter, uploadSingleMedia, async (req, res, next) => {
  try {
    const visitorId = req.body?.visitorId || req.headers['x-visitor-id'];
    if (!validateVisitorId(visitorId)) {
      return res.status(400).json({ error: 'Invalid session visitor ID.' });
    }

    const media = await storeMediaFile({
      buffer: req.file.buffer,
      mimeType: req.file.mimetype,
      originalName: req.file.originalname,
    });

    if (media.resourceType === 'video' && media.duration === null && req.parsedVideoDuration) {
      media.duration = Math.round(req.parsedVideoDuration * 10) / 10;
    }

    return res.status(201).json({ media });
  } catch (err) {
    next(err);
  }
});

export default router;

