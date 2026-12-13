const DEFAULT_TTL_MS = 60 * 1000; // 60 detik
const MAX_CACHE_ENTRIES = 200;

/**
 * Cache dalam memori dengan TTL dan batas jumlah entri agar penggunaan RAM tetap terkendali.
 */
class InMemoryTtlCache {
  constructor({ ttlMs = DEFAULT_TTL_MS, maxEntries = MAX_CACHE_ENTRIES } = {}) {
    this.ttlMs = ttlMs;
    this.maxEntries = maxEntries;
    this.store = new Map();
  }

  buildKey(prefix, params = {}) {
    const normalizedEntries = Object.entries(params)
      .filter(([, val]) => val !== undefined && val !== null && val !== '')
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${String(v)}`);
    return `${prefix}:${normalizedEntries.join('&')}`;
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) return undefined;

    if (Date.now() >= entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }

    return entry.value;
  }

  set(key, value, ttlMs = this.ttlMs) {
    const now = Date.now();

    if (!this.store.has(key) && this.store.size >= this.maxEntries) {
      // Bersihkan entri kedaluwarsa terlebih dahulu
      for (const [k, entry] of this.store.entries()) {
        if (now >= entry.expiresAt) {
          this.store.delete(k);
        }
      }
      // Jika masih penuh, hapus entri paling lama
      if (this.store.size >= this.maxEntries) {
        const oldestKey = this.store.keys().next().value;
        if (oldestKey !== undefined) {
          this.store.delete(oldestKey);
        }
      }
    }

    this.store.set(key, {
      value,
      expiresAt: now + ttlMs,
    });
  }

  clear() {
    this.store.clear();
  }

  size() {
    return this.store.size;
  }
}

const publicCache = new InMemoryTtlCache();

module.exports = {
  InMemoryTtlCache,
  publicCache,
};
