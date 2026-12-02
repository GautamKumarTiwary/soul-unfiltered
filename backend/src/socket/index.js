import mongoose from 'mongoose';
import { Message } from '../models/Message.js';
import { createPersistedMessage } from '../routes/messages.js';
import { deleteMediaAsset } from '../services/mediaService.js';
import { presenceManager } from '../services/presenceManager.js';
import {
  ALLOWED_REACTIONS,
  validateDisplayName,
  validateVisitorId,
} from '../utils/validators.js';

export function registerSocketHandlers(io) {
  const typingTimers = new Map();

  const clearTyping = (socket) => {
    const key = socket.id;
    if (typingTimers.has(key)) {
      clearTimeout(typingTimers.get(key));
      typingTimers.delete(key);
    }
    if (socket.data.visitorId && socket.data.displayName) {
      socket.broadcast.emit('typing:update', {
        visitorId: socket.data.visitorId,
        displayName: socket.data.displayName,
        isTyping: false,
      });
    }
  };

  io.on('connection', (socket) => {
    // Send live presence immediately (supports welcome screen online count)
    socket.emit('presence:update', presenceManager.getSnapshot());

    socket.on('presence:get', (ack) => {
      const snapshot = presenceManager.getSnapshot();
      if (typeof ack === 'function') ack(snapshot);
      else socket.emit('presence:update', snapshot);
    });

    socket.on('session:join', (payload = {}, ack) => {
      const { visitorId, displayName } = payload;
      if (!validateVisitorId(visitorId)) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Invalid session ID.' });
        return;
      }

      const nameCheck = validateDisplayName(displayName);
      if (!nameCheck.valid) {
        if (typeof ack === 'function') ack({ ok: false, error: nameCheck.error });
        return;
      }

      socket.data.visitorId = visitorId;
      socket.data.displayName = nameCheck.value;

      const snapshot = presenceManager.registerSocket({
        socketId: socket.id,
        visitorId,
        displayName: nameCheck.value,
      });

      io.emit('presence:update', snapshot);
      if (typeof ack === 'function') {
        ack({ ok: true, displayName: nameCheck.value, ...snapshot });
      }
    });

    socket.on('session:leave', (ack) => {
      clearTyping(socket);
      const result = presenceManager.unregisterSocket(socket.id);
      socket.data.visitorId = null;
      socket.data.displayName = null;
      if (result) {
        io.emit('presence:update', result.snapshot);
      }
      if (typeof ack === 'function') ack({ ok: true });
    });

    socket.on('presence:heartbeat', (payload = {}) => {
      const vid = payload.visitorId || socket.data.visitorId;
      if (vid && validateVisitorId(vid)) {
        const exists = presenceManager.heartbeat(vid);
        if (!exists && socket.data.displayName) {
          const snapshot = presenceManager.registerSocket({
            socketId: socket.id,
            visitorId: vid,
            displayName: socket.data.displayName,
          });
          io.emit('presence:update', snapshot);
        }
      }
    });

    socket.on('typing:start', (payload = {}) => {
      const visitorId = payload.visitorId || socket.data.visitorId;
      const displayName = socket.data.displayName || payload.displayName;
      if (!validateVisitorId(visitorId)) return;
      const check = validateDisplayName(displayName);
      if (!check.valid) return;

      socket.broadcast.emit('typing:update', {
        visitorId,
        displayName: check.value,
        isTyping: true,
      });

      if (typingTimers.has(socket.id)) {
        clearTimeout(typingTimers.get(socket.id));
      }
      const timer = setTimeout(() => {
        socket.broadcast.emit('typing:update', {
          visitorId,
          displayName: check.value,
          isTyping: false,
        });
        typingTimers.delete(socket.id);
      }, 3500);
      typingTimers.set(socket.id, timer);
    });

    socket.on('typing:stop', (payload = {}) => {
      const visitorId = payload.visitorId || socket.data.visitorId;
      const displayName = socket.data.displayName || payload.displayName;
      if (!visitorId || !displayName) return;
      clearTyping(socket);
    });

    socket.on('message:send', async (payload = {}, ack) => {
      try {
        clearTyping(socket);
        const message = await createPersistedMessage({
          visitorId: payload.visitorId || socket.data.visitorId,
          senderName: payload.senderName || socket.data.displayName,
          text: payload.text,
          media: payload.media,
          replyToId: payload.replyToId,
        });

        io.emit('message:new', message);
        if (typeof ack === 'function') ack({ ok: true, message });
      } catch (err) {
        if (typeof ack === 'function') {
          ack({ ok: false, error: err.message || 'Failed to send message.' });
        }
      }
    });

    socket.on('message:delete', async (payload = {}, ack) => {
      try {
        const { messageId, visitorId } = payload;
        const vid = visitorId || socket.data.visitorId;

        if (!mongoose.Types.ObjectId.isValid(messageId) || !validateVisitorId(vid)) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Invalid request.' });
          return;
        }

        const message = await Message.findById(messageId);
        if (!message) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Message not found.' });
          return;
        }

        if (message.visitorId !== vid) {
          if (typeof ack === 'function') {
            ack({ ok: false, error: 'You can only delete your own messages during this session.' });
          }
          return;
        }

        if (message.media) {
          await deleteMediaAsset(message.media);
        }

        await message.deleteOne();
        io.emit('message:deleted', { messageId });
        if (typeof ack === 'function') ack({ ok: true, messageId });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    });

    socket.on('message:like', async (payload = {}, ack) => {
      try {
        const { messageId, visitorId } = payload;
        const vid = visitorId || socket.data.visitorId;
        if (!mongoose.Types.ObjectId.isValid(messageId) || !validateVisitorId(vid)) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Invalid request.' });
          return;
        }

        const message = await Message.findById(messageId);
        if (!message) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Message not found.' });
          return;
        }

        const idx = message.likes.indexOf(vid);
        if (idx >= 0) message.likes.splice(idx, 1);
        else message.likes.push(vid);

        await message.save();
        const updated = message.toObject();
        io.emit('message:updated', updated);
        if (typeof ack === 'function') ack({ ok: true, message: updated });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    });

    socket.on('message:react', async (payload = {}, ack) => {
      try {
        const { messageId, visitorId, emoji } = payload;
        const vid = visitorId || socket.data.visitorId;
        if (
          !mongoose.Types.ObjectId.isValid(messageId) ||
          !validateVisitorId(vid) ||
          !ALLOWED_REACTIONS.includes(emoji)
        ) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Invalid reaction request.' });
          return;
        }

        const message = await Message.findById(messageId);
        if (!message) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Message not found.' });
          return;
        }

        let bucket = message.reactions.find((r) => r.emoji === emoji);
        if (!bucket) {
          message.reactions.push({ emoji, visitorIds: [vid] });
        } else {
          const idx = bucket.visitorIds.indexOf(vid);
          if (idx >= 0) bucket.visitorIds.splice(idx, 1);
          else bucket.visitorIds.push(vid);
          message.reactions = message.reactions.filter((r) => r.visitorIds.length > 0);
        }

        await message.save();
        const updated = message.toObject();
        io.emit('message:updated', updated);
        if (typeof ack === 'function') ack({ ok: true, message: updated });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    });

    socket.on('disconnect', () => {
      clearTyping(socket);
      const result = presenceManager.unregisterSocket(socket.id);
      if (result) {
        io.emit('presence:update', result.snapshot);
      }
    });
  });

  // Heartbeat sweep: remove stale sessions whose tabs crashed or lost network without clean disconnect
  const sweepInterval = setInterval(() => {
    const updatedSnapshot = presenceManager.sweepStale(45_000);
    if (updatedSnapshot) {
      io.emit('presence:update', updatedSnapshot);
    }
  }, 15_000);

  if (typeof sweepInterval.unref === 'function') {
    sweepInterval.unref();
  }
}

