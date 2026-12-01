/**
 * Lightweight In-Memory TTL Cache with Prefix Invalidation
 * Optimizes read-heavy master & public endpoints while ensuring immediate
 * cache busting after chairman/admin updates.
 */
class MemoryCacheStore {
  constructor() {
    this.store = new Map();
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  set(key, value, ttlMs = 60_000) {
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
    return value;
  }

  del(key) {
    return this.store.delete(key);
  }

  invalidatePrefix(prefix) {
    let removed = 0;
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
        removed++;
      }
    }
    return removed;
  }

  clear() {
    this.store.clear();
  }

  async wrap(key, ttlMs, loaderFn) {
    const cached = this.get(key);
    if (cached !== null) return cached;
    const fresh = await loaderFn();
    this.set(key, fresh, ttlMs);
    return fresh;
  }

  stats() {
    const now = Date.now();
    let activeKeys = 0;
    for (const [k, v] of this.store.entries()) {
      if (v.expiresAt > now) activeKeys++;
      else this.store.delete(k);
    }
    return { activeKeys };
  }
}

export const cache = new MemoryCacheStore();
export default cache;
