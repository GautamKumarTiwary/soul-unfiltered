import { Router } from 'express';
import { uploadSingleMedia } from '../middleware/upload.js';
import { uploadLimiter } from '../middleware/rateLimiters.js';
import {
  findGridFsFile,
  openGridFsDownloadStream,
  storeMediaFile,
} from '../services/mediaService.js';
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

router.get('/file/:id', async (req, res, next) => {
  try {
    const fileDoc = await findGridFsFile(req.params.id);
    if (!fileDoc) {
      return res.status(404).json({ error: 'Media file not found.' });
    }

    const fileLength = fileDoc.length || 0;
    const contentType = fileDoc.metadata?.contentType || 'application/octet-stream';
    res.setHeader('Content-Type', contentType);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');

    const rangeHeader = req.headers.range;
    if (rangeHeader && fileLength > 0) {
      const match = rangeHeader.match(/bytes=(\d*)-(\d*)/);
      if (match) {
        const start = match[1] ? Number.parseInt(match[1], 10) : 0;
        const end = match[2] ? Math.min(Number.parseInt(match[2], 10), fileLength - 1) : fileLength - 1;

        if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= fileLength) {
          res.setHeader('Content-Range', `bytes */${fileLength}`);
          return res.status(416).end();
        }

        const chunkSize = end - start + 1;
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${fileLength}`);
        res.setHeader('Content-Length', chunkSize);

        // MongoDB GridFSBucket `end` is exclusive
        const stream = openGridFsDownloadStream(fileDoc._id, { start, end: end + 1 });
        stream.on('error', (err) => {
          if (!res.headersSent) next(err);
          else res.destroy(err);
        });
        return stream.pipe(res);
      }
    }

    res.setHeader('Content-Length', fileLength);
    const stream = openGridFsDownloadStream(fileDoc._id);
    stream.on('error', (err) => {
      if (!res.headersSent) next(err);
      else res.destroy(err);
    });
    return stream.pipe(res);
  } catch (err) {
    next(err);
  }
});

export default router;
