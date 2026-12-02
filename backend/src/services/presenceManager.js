class PresenceManager {
  constructor() {
    this.visitors = new Map();
    this.socketToVisitor = new Map();
  }

  registerSocket({ socketId, visitorId, displayName }) {
    const previousVisitorId = this.socketToVisitor.get(socketId);
    if (previousVisitorId && previousVisitorId !== visitorId) {
      this.unregisterSocket(socketId);
    }

    this.socketToVisitor.set(socketId, visitorId);
    const now = Date.now();
    let entry = this.visitors.get(visitorId);

    if (!entry) {
      entry = {
        visitorId,
        displayName,
        sockets: new Set([socketId]),
        joinedAt: now,
        lastHeartbeat: now,
      };
      this.visitors.set(visitorId, entry);
    } else {
      entry.displayName = displayName;
      entry.sockets.add(socketId);
      entry.lastHeartbeat = now;
    }

    return this.getSnapshot();
  }

  heartbeat(visitorId) {
    const entry = this.visitors.get(visitorId);
    if (entry) {
      entry.lastHeartbeat = Date.now();
      return true;
    }
    return false;
  }

  unregisterSocket(socketId) {
    const visitorId = this.socketToVisitor.get(socketId);
    if (!visitorId) return null;

    this.socketToVisitor.delete(socketId);
    const entry = this.visitors.get(visitorId);
    if (!entry) return null;

    entry.sockets.delete(socketId);
    if (entry.sockets.size === 0) {
      this.visitors.delete(visitorId);
    }

    return {
      visitorId,
      displayName: entry.displayName,
      snapshot: this.getSnapshot(),
    };
  }

  sweepStale(ttlMs = 45_000) {
    const now = Date.now();
    let removed = false;

    for (const [visitorId, entry] of this.visitors.entries()) {
      if (now - entry.lastHeartbeat > ttlMs) {
        for (const sid of entry.sockets) {
          this.socketToVisitor.delete(sid);
        }
        this.visitors.delete(visitorId);
        removed = true;
      }
    }

    return removed ? this.getSnapshot() : null;
  }

  getSnapshot() {
    const users = Array.from(this.visitors.values())
      .map((v) => ({
        visitorId: v.visitorId,
        displayName: v.displayName,
        joinedAt: v.joinedAt,
      }))
      .sort((a, b) => a.displayName.localeCompare(b.displayName));

    return {
      onlineCount: users.length,
      users,
    };
  }
}

export const presenceManager = new PresenceManager();

