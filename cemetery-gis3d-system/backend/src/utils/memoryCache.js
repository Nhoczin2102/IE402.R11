/**
 * Bộ nhớ đệm LRU + TTL nhẹ hỗ trợ:
 * - Tự động xóa cache theo tiền tố (prefix invalidation) khi dữ liệu thay đổi.
 * - Gộp request đang chạy (in-flight deduplication) để tránh cạn Connection Pool khi nhiều request tới cùng lúc.
 */
class MemoryLruCache {
  constructor({ maxEntries = 200, defaultTtlMs = 30000 } = {}) {
    this.maxEntries = maxEntries;
    this.defaultTtlMs = defaultTtlMs;
    this.store = new Map();
    this.inFlight = new Map();
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) return undefined;

    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }

    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  set(key, value, ttlMs = this.defaultTtlMs) {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }

    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
  }

  async getOrLoad(key, loader, ttlMs = this.defaultTtlMs) {
    const cached = this.get(key);
    if (cached !== undefined) {
      return { value: cached, hit: true };
    }

    if (this.inFlight.has(key)) {
      const value = await this.inFlight.get(key);
      return { value, hit: true };
    }

    const promise = Promise.resolve()
      .then(loader)
      .then((value) => {
        this.set(key, value, ttlMs);
        return value;
      })
      .finally(() => {
        this.inFlight.delete(key);
      });

    this.inFlight.set(key, promise);
    const value = await promise;
    return { value, hit: false };
  }

  invalidatePrefix(prefix) {
    let removed = 0;
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
        removed += 1;
      }
    }
    return removed;
  }

  clear() {
    this.store.clear();
    this.inFlight.clear();
  }

  size() {
    return this.store.size;
  }
}

const spatialCache = new MemoryLruCache({
  maxEntries: 200,
  defaultTtlMs: Number(process.env.CACHE_TTL_MS) || 30000,
});

module.exports = {
  MemoryLruCache,
  spatialCache,
};
