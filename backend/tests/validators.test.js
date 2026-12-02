import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseMp4DurationSeconds,
  validateDisplayName,
  validateMagicBytes,
  validateMessageText,
  validateVisitorId,
} from '../src/utils/validators.js';
import { spamGuard } from '../src/services/spamGuard.js';

test('validateDisplayName allows valid fan names and blocks impersonation', () => {
  assert.deepEqual(validateDisplayName('  Soul   Fan_07 '), {
    valid: true,
    value: 'Soul Fan_07',
  });

  assert.equal(validateDisplayName('A').valid, false);
  assert.equal(validateDisplayName('Admin').valid, false);
  assert.equal(validateDisplayName('SOUL_Moderator').valid, false);
  assert.equal(validateDisplayName('Official Support').valid, false);
  assert.equal(validateDisplayName('bad<script>name').valid, false);
});

test('validateVisitorId checks session ID format', () => {
  assert.equal(validateVisitorId('550e8400-e29b-41d4-a716-446655440000'), true);
  assert.equal(validateVisitorId('short'), false);
  assert.equal(validateVisitorId('bad id with spaces'), false);
});

test('validateMessageText enforces length and non-empty check', () => {
  assert.equal(validateMessageText('', false).valid, false);
  assert.equal(validateMessageText('', true).valid, true);
  assert.equal(validateMessageText('x'.repeat(1001), false).valid, false);
  assert.deepEqual(validateMessageText('  GG SOUL!  ', false), {
    valid: true,
    value: 'GG SOUL!',
  });
});

test('validateMagicBytes verifies JPEG, PNG, WebP, and MP4 signatures', () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const webp = Buffer.from('RIFF1234WEBP', 'ascii');
  const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 20]), Buffer.from('ftypisom', 'ascii'), Buffer.alloc(8)]);

  assert.equal(validateMagicBytes(jpeg, 'image/jpeg'), true);
  assert.equal(validateMagicBytes(png, 'image/png'), true);
  assert.equal(validateMagicBytes(webp, 'image/webp'), true);
  assert.equal(validateMagicBytes(mp4, 'video/mp4'), true);
  assert.equal(validateMagicBytes(jpeg, 'image/png'), false);
});

test('parseMp4DurationSeconds extracts duration from moov -> mvhd v0 box', () => {
  const mvhdPayload = Buffer.alloc(24);
  mvhdPayload.writeUInt8(0, 0); // version 0
  mvhdPayload.writeUInt32BE(1000, 12); // timescale = 1000
  mvhdPayload.writeUInt32BE(24500, 16); // duration = 24.5s

  const mvhdBox = Buffer.alloc(8 + mvhdPayload.length);
  mvhdBox.writeUInt32BE(mvhdBox.length, 0);
  mvhdBox.write('mvhd', 4, 'ascii');
  mvhdPayload.copy(mvhdBox, 8);

  const moovBox = Buffer.alloc(8 + mvhdBox.length);
  moovBox.writeUInt32BE(moovBox.length, 0);
  moovBox.write('moov', 4, 'ascii');
  mvhdBox.copy(moovBox, 8);

  const ftypBox = Buffer.alloc(16);
  ftypBox.writeUInt32BE(16, 0);
  ftypBox.write('ftyp', 4, 'ascii');

  const fullMp4 = Buffer.concat([ftypBox, moovBox]);
  const duration = parseMp4DurationSeconds(fullMp4);
  assert.equal(duration, 24.5);
});

test('spamGuard blocks rapid duplicate messages', () => {
  const vid = 'visitor-test-spam-1234';
  assert.equal(spamGuard.checkMessageAllowed(vid, 'Let us go SOUL!').allowed, true);
  assert.equal(spamGuard.checkMessageAllowed(vid, 'Let us go SOUL!').allowed, false);
});

