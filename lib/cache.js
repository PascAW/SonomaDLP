'use strict';

class TtlCache {
  constructor(ttlMs = 5 * 60 * 1000, now = () => Date.now()) {
    this.ttlMs = Math.max(1, Number(ttlMs) || 5 * 60 * 1000);
    this.now = typeof now === 'function' ? now : () => Date.now();
    this.entries = new Map();
  }

  get(key) {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (this.now() - entry.at > this.ttlMs) {
      this.entries.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key, value) {
    this.entries.set(key, { value, at: this.now() });
    return value;
  }

  has(key) {
    return this.get(key) !== undefined;
  }

  delete(key) {
    this.entries.delete(key);
  }

  clear() {
    this.entries.clear();
  }
}

module.exports = {
  TtlCache,
};
