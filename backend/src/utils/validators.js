import { env } from '../config/env.js';

const RESERVED_EXACT = new Set([
  'admin',
  'administrator',
  'mod',
  'moderator',
  'staff',
  'official',
  'system',
  'support',
  'owner',
  'founder',
  'souladmin',
  'soulmod',
  'soulofficial',
  'soulstaff',
  'teamsoul',
  'soulteam',
  'bot',
]);

const RESERVED_PHRASES = [
  'admin',
  'moderator',
  'official',
  'staff',
  'system',
];

const UUID_OR_ID_REGEX = /^[a-zA-Z0-9_-]{8,100}$/;
const DISPLAY_NAME_REGEX = /^[a-zA-Z0-9 _.-]+$/;

export function sanitizeDisplayName(rawName) {
  if (typeof rawName !== 'string') return '';
  return rawName.trim().replace(/\s+/g, ' ');
}

export function validateDisplayName(rawName) {
  const cleaned = sanitizeDisplayName(rawName);
  if (cleaned.length < 2 || cleaned.length > 24) {
    return {
      valid: false,
      error: 'Display name must be between 2 and 24 characters.',
    };
  }

  if (!DISPLAY_NAME_REGEX.test(cleaned)) {
    return {
      valid: false,
      error: 'Display name can only include letters, numbers, spaces, dots, underscores, and hyphens.',
    };
  }

  const collapsed = cleaned.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (RESERVED_EXACT.has(collapsed)) {
    return {
      valid: false,
      error: 'That display name is reserved and cannot be used.',
    };
  }

  const words = cleaned.toLowerCase().split(/[\s._-]+/).filter(Boolean);
  const hasReservedToken = words.some((word) => RESERVED_PHRASES.includes(word));
  if (hasReservedToken) {
    return {
      valid: false,
      error: 'Display names cannot include admin, moderator, staff, official, or system labels.',
    };
  }

  return { valid: true, value: cleaned };
}

export function validateVisitorId(visitorId) {
  return typeof visitorId === 'string' && UUID_OR_ID_REGEX.test(visitorId);
}

export function validateMessageText(rawText, hasMedia = false) {
  if (rawText !== undefined && rawText !== null && typeof rawText !== 'string') {
    return { valid: false, error: 'Message text must be a string.' };
  }

  const text = (rawText || '').trim();
  if (!text && !hasMedia) {
    return { valid: false, error: 'Please enter a message or attach media.' };
  }

  if (text.length > env.maxMessageLength) {
    return {
      valid: false,
      error: `Message cannot exceed ${env.maxMessageLength} characters.`,
    };
  }

  return { valid: true, value: text };
}

export function validateMagicBytes(buffer, mimeType) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return false;
  }

  switch (mimeType) {
    case 'image/jpeg':
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case 'image/png':
      return (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    case 'image/webp':
      return (
        buffer.toString('ascii', 0, 4) === 'RIFF' &&
        buffer.toString('ascii', 8, 12) === 'WEBP'
      );
    case 'video/mp4':
      return buffer.toString('ascii', 4, 8) === 'ftyp';
    default:
      return false;
  }
}

/**
 * Parses top-level MP4 boxes to locate `moov -> mvhd` and compute duration in seconds.
 * Returns null if the MP4 header cannot be parsed.
 */
export function parseMp4DurationSeconds(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 16) return null;

  const readBoxes = (start, end, targetType) => {
    let offset = start;
    while (offset + 8 <= end) {
      let size = buffer.readUInt32BE(offset);
      const type = buffer.toString('ascii', offset + 4, offset + 8);
      let headerSize = 8;

      if (size === 1) {
        if (offset + 16 > end) break;
        const bigSize = Number(buffer.readBigUInt64BE(offset + 8));
        size = bigSize;
        headerSize = 16;
      } else if (size === 0) {
        size = end - offset;
      }

      if (size < headerSize || offset + size > end) break;

      if (type === targetType) {
        return {
          dataStart: offset + headerSize,
          dataEnd: offset + size,
        };
      }

      offset += size;
    }
    return null;
  };

  const moov = readBoxes(0, buffer.length, 'moov');
  if (!moov) return null;

  const mvhd = readBoxes(moov.dataStart, moov.dataEnd, 'mvhd');
  if (!mvhd || mvhd.dataStart + 20 > mvhd.dataEnd) return null;

  const version = buffer.readUInt8(mvhd.dataStart);
  if (version === 0) {
    if (mvhd.dataStart + 20 > mvhd.dataEnd) return null;
    const timescale = buffer.readUInt32BE(mvhd.dataStart + 12);
    const duration = buffer.readUInt32BE(mvhd.dataStart + 16);
    if (!timescale) return null;
    return duration / timescale;
  }

  if (version === 1) {
    if (mvhd.dataStart + 32 > mvhd.dataEnd) return null;
    const timescale = buffer.readUInt32BE(mvhd.dataStart + 20);
    const duration = Number(buffer.readBigUInt64BE(mvhd.dataStart + 24));
    if (!timescale) return null;
    return duration / timescale;
  }

  return null;
}

export const ALLOWED_REACTIONS = ['🔥', '❤️', '😂', '🏆', '👏', '💀'];

