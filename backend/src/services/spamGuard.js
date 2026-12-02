class SpamGuard {
  constructor() {
    this.buckets = new Map();
    this.lastMessages = new Map();

    // Clean up stale tracking records every 60 seconds
    this.cleanupTimer = setInterval(() => {
      const now = Date.now();
      for (const [key, timestamps] of this.buckets.entries()) {
        const fresh = timestamps.filter((t) => now - t < 15_000);
        if (fresh.length === 0) {
          this.buckets.delete(key);
        } else {
          this.buckets.set(key, fresh);
        }
      }
      for (const [key, info] of this.lastMessages.entries()) {
        if (now - info.timestamp > 30_000) {
          this.lastMessages.delete(key);
        }
      }
    }, 60_000);

    if (typeof this.cleanupTimer.unref === 'function') {
      this.cleanupTimer.unref();
    }
  }

  checkMessageAllowed(visitorId, text = '') {
    const now = Date.now();
    const recent = (this.buckets.get(visitorId) || []).filter((t) => now - t < 10_000);

    if (recent.length >= 6) {
      return {
        allowed: false,
        reason: 'You are sending messages too fast. Please wait a few seconds.',
      };
    }

    const normalized = text.trim().toLowerCase();
    const previous = this.lastMessages.get(visitorId);
    if (
      normalized.length > 0 &&
      previous &&
      previous.text === normalized &&
      now - previous.timestamp < 4_000
    ) {
      return {
        allowed: false,
        reason: 'Duplicate message detected. Please wait a moment before sending again.',
      };
    }

    recent.push(now);
    this.buckets.set(visitorId, recent);
    if (normalized.length > 0) {
      this.lastMessages.set(visitorId, { text: normalized, timestamp: now });
    }

    return { allowed: true };
  }
}

export const spamGuard = new SpamGuard();

