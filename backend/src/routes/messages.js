import { Router } from 'express';
import mongoose from 'mongoose';
import { Message } from '../models/Message.js';
import { messageLimiter } from '../middleware/rateLimiters.js';
import { deleteMediaAsset } from '../services/mediaService.js';
import { spamGuard } from '../services/spamGuard.js';
import {
  ALLOWED_REACTIONS,
  validateDisplayName,
  validateMessageText,
  validateVisitorId,
} from '../utils/validators.js';

const router = Router();

export async function createPersistedMessage({ visitorId, senderName, text, media, replyToId }) {
  if (!validateVisitorId(visitorId)) {
    const err = new Error('Invalid session ID. Please rejoin the chat.');
    err.statusCode = 400;
    throw err;
  }

  const nameCheck = validateDisplayName(senderName);
  if (!nameCheck.valid) {
    const err = new Error(nameCheck.error);
    err.statusCode = 400;
    throw err;
  }

  const hasMedia = Boolean(media && media.url);
  const textCheck = validateMessageText(text, hasMedia);
  if (!textCheck.valid) {
    const err = new Error(textCheck.error);
    err.statusCode = 400;
    throw err;
  }

  const spamCheck = spamGuard.checkMessageAllowed(visitorId, textCheck.value);
  if (!spamCheck.allowed) {
    const err = new Error(spamCheck.reason);
    err.statusCode = 429;
    throw err;
  }

  let replyTo = null;
  if (replyToId && mongoose.Types.ObjectId.isValid(replyToId)) {
    const parent = await Message.findById(replyToId).lean();
    if (parent) {
      replyTo = {
        messageId: parent._id,
        senderName: parent.senderName,
        textPreview: parent.text ? parent.text.slice(0, 120) : parent.media ? `[${parent.media.resourceType}]` : '',
        mediaType: parent.media?.resourceType || null,
      };
    }
  }

  let cleanMedia = null;
  if (hasMedia) {
    if (!['image', 'video'].includes(media.resourceType)) {
      const err = new Error('Invalid media resource type.');
      err.statusCode = 400;
      throw err;
    }
    const allowedStorage = new Set(['cloudinary', 'local', 'mongodb']);
    cleanMedia = {
      url: String(media.url),
      publicId: String(media.publicId || ''),
      storage: allowedStorage.has(media.storage) ? media.storage : 'mongodb',
      resourceType: media.resourceType,
      format: String(media.format || ''),
      width: typeof media.width === 'number' ? media.width : null,
      height: typeof media.height === 'number' ? media.height : null,
      duration: typeof media.duration === 'number' ? media.duration : null,
      sizeBytes: typeof media.sizeBytes === 'number' ? media.sizeBytes : 0,
    };
  }

  const doc = await Message.create({
    visitorId,
    senderName: nameCheck.value,
    text: textCheck.value,
    media: cleanMedia,
    replyTo,
  });

  return doc.toObject();
}

router.get('/', async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 40, 1), 100);
    const query = {};

    if (req.query.before) {
      const beforeDate = new Date(req.query.before);
      if (!Number.isNaN(beforeDate.getTime())) {
        query.createdAt = { $lt: beforeDate };
      } else if (mongoose.Types.ObjectId.isValid(req.query.before)) {
        const cursorMsg = await Message.findById(req.query.before).select('createdAt').lean();
        if (cursorMsg) {
          query.createdAt = { $lt: cursorMsg.createdAt };
        }
      }
    }

    const docs = await Message.find(query)
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .lean();

    const hasMore = docs.length > limit;
    const sliced = hasMore ? docs.slice(0, limit) : docs;
    const messages = sliced.reverse();
    const nextCursor = hasMore && messages.length > 0 ? messages[0].createdAt.toISOString() : null;

    res.json({
      messages,
      hasMore,
      nextCursor,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', messageLimiter, async (req, res, next) => {
  try {
    const message = await createPersistedMessage({
      visitorId: req.body?.visitorId,
      senderName: req.body?.senderName,
      text: req.body?.text,
      media: req.body?.media,
      replyToId: req.body?.replyToId,
    });

    const io = req.app.get('io');
    if (io) {
      io.emit('message:new', message);
    }

    res.status(201).json({ message });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const visitorId = req.body?.visitorId || req.headers['x-visitor-id'];

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid message ID.' });
    }
    if (!validateVisitorId(visitorId)) {
      return res.status(400).json({ error: 'Invalid session ID.' });
    }

    const message = await Message.findById(id);
    if (!message) {
      return res.status(404).json({ error: 'Message not found.' });
    }

    if (message.visitorId !== visitorId) {
      return res.status(403).json({ error: 'You can only delete your own messages during this session.' });
    }

    if (message.media) {
      await deleteMediaAsset(message.media);
    }

    await message.deleteOne();

    const io = req.app.get('io');
    if (io) {
      io.emit('message:deleted', { messageId: id });
    }

    res.json({ deleted: true, messageId: id });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/like', async (req, res, next) => {
  try {
    const { id } = req.params;
    const visitorId = req.body?.visitorId || req.headers['x-visitor-id'];

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid message ID.' });
    }
    if (!validateVisitorId(visitorId)) {
      return res.status(400).json({ error: 'Invalid session ID.' });
    }

    const message = await Message.findById(id);
    if (!message) {
      return res.status(404).json({ error: 'Message not found.' });
    }

    const idx = message.likes.indexOf(visitorId);
    if (idx >= 0) {
      message.likes.splice(idx, 1);
    } else {
      message.likes.push(visitorId);
    }

    await message.save();
    const updated = message.toObject();

    const io = req.app.get('io');
    if (io) {
      io.emit('message:updated', updated);
    }

    res.json({ message: updated });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/react', async (req, res, next) => {
  try {
    const { id } = req.params;
    const visitorId = req.body?.visitorId || req.headers['x-visitor-id'];
    const emoji = req.body?.emoji;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid message ID.' });
    }
    if (!validateVisitorId(visitorId)) {
      return res.status(400).json({ error: 'Invalid session ID.' });
    }
    if (!ALLOWED_REACTIONS.includes(emoji)) {
      return res.status(400).json({ error: 'Unsupported reaction emoji.' });
    }

    const message = await Message.findById(id);
    if (!message) {
      return res.status(404).json({ error: 'Message not found.' });
    }

    let bucket = message.reactions.find((r) => r.emoji === emoji);
    if (!bucket) {
      message.reactions.push({ emoji, visitorIds: [visitorId] });
    } else {
      const idx = bucket.visitorIds.indexOf(visitorId);
      if (idx >= 0) {
        bucket.visitorIds.splice(idx, 1);
      } else {
        bucket.visitorIds.push(visitorId);
      }
      message.reactions = message.reactions.filter((r) => r.visitorIds.length > 0);
    }

    await message.save();
    const updated = message.toObject();

    const io = req.app.get('io');
    if (io) {
      io.emit('message:updated', updated);
    }

    res.json({ message: updated });
  } catch (err) {
    next(err);
  }
});

export default router;

