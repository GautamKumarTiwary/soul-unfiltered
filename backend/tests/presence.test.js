import test from 'node:test';
import assert from 'node:assert/strict';
import { presenceManager } from '../src/services/presenceManager.js';

test('presenceManager deduplicates multiple sockets for the same visitorId', () => {
  presenceManager.registerSocket({
    socketId: 'sock-1',
    visitorId: 'visitor-abc-12345',
    displayName: 'AlphaFan',
  });
  const snapAfterSecondTab = presenceManager.registerSocket({
    socketId: 'sock-2',
    visitorId: 'visitor-abc-12345',
    displayName: 'AlphaFan',
  });

  assert.equal(snapAfterSecondTab.onlineCount, 1);

  const afterFirstClose = presenceManager.unregisterSocket('sock-1');
  assert.equal(afterFirstClose.snapshot.onlineCount, 1);

  const afterSecondClose = presenceManager.unregisterSocket('sock-2');
  assert.equal(afterSecondClose.snapshot.onlineCount, 0);
});

test('presenceManager sweepStale removes expired sessions', () => {
  presenceManager.registerSocket({
    socketId: 'sock-stale',
    visitorId: 'visitor-stale-12345',
    displayName: 'StaleUser',
  });

  // Force stale timestamp
  const entry = presenceManager.visitors.get('visitor-stale-12345');
  entry.lastHeartbeat = Date.now() - 60_000;

  const updated = presenceManager.sweepStale(45_000);
  assert.ok(updated);
  assert.equal(updated.onlineCount, 0);
});

