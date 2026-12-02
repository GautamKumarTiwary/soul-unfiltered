import { Router } from 'express';
import mongoose from 'mongoose';
import { Message } from '../models/Message.js';
import { CleanupLog } from '../models/CleanupLog.js';
import { requireAdmin } from '../middleware/requireAdmin.js';
import { adminLoginLimiter } from '../middleware/rateLimiters.js';
import { deleteMediaAsset } from '../services/mediaService.js';
import { presenceManager } from '../services/presenceManager.js';
import {
  isAdminConfigured,
  signAdminToken,
  verifyAdminPassword,
} from '../utils/adminAuth.js';

const router = Router();
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function getDayBounds(dateString, tzOffsetMinutes = 0) {
  const [year, month, day] = dateString.split('-').map((n) => Number.parseInt(n, 10));
  const offset = Number.isFinite(Number(tzOffsetMinutes))
    ? Math.max(-840, Math.min(840, Number(tzOffsetMinutes)))
    : 0;

  // Date.getTimezoneOffset() returns UTC - Local in minutes
  const startMs = Date.UTC(year, month - 1, day, 0, 0, 0, 0) + offset * 60 * 1000;
  const endMs = startMs + 24 * 60 * 60 * 1000;
  return {
    start: new Date(startMs),
    end: new Date(endMs),
  };
}

function getTodayDateString(tzOffsetMinutes = 0) {
  const offset = Number.isFinite(Number(tzOffsetMinutes))
    ? Math.max(-840, Math.min(840, Number(tzOffsetMinutes)))
    : 0;
  const localNow = new Date(Date.now() - offset * 60 * 1000);
  return localNow.toISOString().slice(0, 10);
}

async function deleteMessagesWithMedia(filter) {
  const messages = await Message.find(filter).select('_id media').lean();
  if (messages.length === 0) {
    return { deletedMessages: 0, deletedMedia: 0 };
  }

  let deletedMedia = 0;
  for (const msg of messages) {
    if (msg.media) {
      await deleteMediaAsset(msg.media);
      deletedMedia += 1;
    }
  }

  const result = await Message.deleteMany(filter);
  return {
    deletedMessages: result.deletedCount || 0,
    deletedMedia,
  };
}

router.post('/login', adminLoginLimiter, (req, res) => {
  if (!isAdminConfigured()) {
    return res.status(503).json({
      error: 'Admin password is not configured on the backend server.',
    });
  }

  const password = req.body?.password;
  if (!verifyAdminPassword(password)) {
    return res.status(403).json({ error: 'Access denied: invalid admin password.' });
  }

  const session = signAdminToken();
  return res.json({
    authenticated: true,
    token: session.token,
    expiresAt: session.expiresAt,
  });
});

router.use(requireAdmin);

router.get('/session', (req, res) => {
  res.json({
    authenticated: true,
    expiresAt: req.admin.exp,
  });
});

router.get('/stats', async (req, res, next) => {
  try {
    const tzOffsetMinutes = Number.parseInt(req.query.tzOffsetMinutes, 10) || 0;
    const todayStr = getTodayDateString(tzOffsetMinutes);
    const { start, end } = getDayBounds(todayStr, tzOffsetMinutes);

    const [
      totalMessages,
      messagesToday,
      mediaAggregation,
      cleanupHistory,
    ] = await Promise.all([
      Message.countDocuments(),
      Message.countDocuments({ createdAt: { $gte: start, $lt: end } }),
      Message.aggregate([
        {
          $group: {
            _id: null,
            imagesCount: {
              $sum: { $cond: [{ $eq: ['$media.resourceType', 'image'] }, 1, 0] },
            },
            videosCount: {
              $sum: { $cond: [{ $eq: ['$media.resourceType', 'video'] }, 1, 0] },
            },
            totalMediaBytes: {
              $sum: { $ifNull: ['$media.sizeBytes', 0] },
            },
            totalLikes: {
              $sum: { $size: { $ifNull: ['$likes', []] } },
            },
          },
        },
      ]),
      CleanupLog.find().sort({ createdAt: -1 }).limit(25).lean(),
    ]);

    let dbStats = {
      databaseName: mongoose.connection.name,
      dataSizeBytes: 0,
      storageSizeBytes: 0,
      indexSizeBytes: 0,
      avgObjSizeBytes: 0,
    };

    try {
      const collStats = await mongoose.connection.db.command({
        collStats: Message.collection.name,
      });
      dbStats = {
        databaseName: mongoose.connection.name,
        dataSizeBytes: collStats.size || 0,
        storageSizeBytes: collStats.storageSize || 0,
        indexSizeBytes: collStats.totalIndexSize || 0,
        avgObjSizeBytes: Math.round(collStats.avgObjSize || 0),
      };
    } catch {
      // Fallback if Atlas shared tier restricts collStats command
    }

    const agg = mediaAggregation[0] || {
      imagesCount: 0,
      videosCount: 0,
      totalMediaBytes: 0,
      totalLikes: 0,
    };

    const presence = presenceManager.getSnapshot();

    res.json({
      stats: {
        totalMessages,
        messagesToday,
        todayDate: todayStr,
        imagesCount: agg.imagesCount,
        videosCount: agg.videosCount,
        totalMediaCount: agg.imagesCount + agg.videosCount,
        totalMediaBytes: agg.totalMediaBytes,
        totalLikes: agg.totalLikes,
        onlineCount: presence.onlineCount,
        dbStats,
      },
      cleanupHistory,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/cleanup/today', async (req, res, next) => {
  try {
    const tzOffsetMinutes = Number.parseInt(req.body?.tzOffsetMinutes, 10) || 0;
    const todayStr = getTodayDateString(tzOffsetMinutes);
    const { start, end } = getDayBounds(todayStr, tzOffsetMinutes);

    const { deletedMessages, deletedMedia } = await deleteMessagesWithMedia({
      createdAt: { $gte: start, $lt: end },
    });

    const log = await CleanupLog.create({
      action: 'clear_today',
      targetDate: todayStr,
      deletedMessages,
      deletedMedia,
      note: `Cleared today's chat (${todayStr})`,
    });

    const io = req.app.get('io');
    if (io) {
      io.emit('chat:cleared', {
        scope: 'today',
        date: todayStr,
        startIso: start.toISOString(),
        endIso: end.toISOString(),
      });
    }

    res.json({
      ok: true,
      deletedMessages,
      deletedMedia,
      log: log.toObject(),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/cleanup/date', async (req, res, next) => {
  try {
    const date = req.body?.date;
    const tzOffsetMinutes = Number.parseInt(req.body?.tzOffsetMinutes, 10) || 0;

    if (typeof date !== 'string' || !DATE_REGEX.test(date)) {
      return res.status(400).json({ error: 'Valid date in YYYY-MM-DD format is required.' });
    }

    const { start, end } = getDayBounds(date, tzOffsetMinutes);
    if (Number.isNaN(start.getTime())) {
      return res.status(400).json({ error: 'Invalid calendar date.' });
    }

    const { deletedMessages, deletedMedia } = await deleteMessagesWithMedia({
      createdAt: { $gte: start, $lt: end },
    });

    const log = await CleanupLog.create({
      action: 'clear_date',
      targetDate: date,
      deletedMessages,
      deletedMedia,
      note: `Cleared chat for ${date}`,
    });

    const io = req.app.get('io');
    if (io) {
      io.emit('chat:cleared', {
        scope: 'date',
        date,
        startIso: start.toISOString(),
        endIso: end.toISOString(),
      });
    }

    res.json({
      ok: true,
      deletedMessages,
      deletedMedia,
      log: log.toObject(),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/cleanup/all', async (req, res, next) => {
  try {
    if (req.body?.confirmText !== 'CLEAR ALL') {
      return res.status(400).json({
        error: 'Confirmation text "CLEAR ALL" is required to wipe all chat messages.',
      });
    }

    const { deletedMessages, deletedMedia } = await deleteMessagesWithMedia({});

    const log = await CleanupLog.create({
      action: 'clear_all',
      targetDate: null,
      deletedMessages,
      deletedMedia,
      note: 'Cleared entire community chat history',
    });

    const io = req.app.get('io');
    if (io) {
      io.emit('chat:cleared', { scope: 'all' });
    }

    res.json({
      ok: true,
      deletedMessages,
      deletedMedia,
      log: log.toObject(),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
