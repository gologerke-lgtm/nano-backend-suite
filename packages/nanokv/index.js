const fs = require('fs');
const path = require('path');

class NanoKV {
  constructor(filePath = null) {
    this.filePath = filePath ? path.resolve(filePath) : null;
    this.store = new Map();
    if (this.filePath && fs.existsSync(this.filePath)) {
      this._replay();
    }
  }

  _replay() {
    const lines = fs.readFileSync(this.filePath, 'utf8').split(/\r?\n/);
    const now = Date.now();
    for (const line of lines) {
      if (!line.trim()) continue;
      const record = JSON.parse(line);
      if (record.op === 'SET') {
        if (record.exp && record.exp <= now) {
          this.store.delete(record.k);
        } else {
          this.store.set(record.k, { v: record.v, exp: record.exp || null });
        }
      } else if (record.op === 'DEL') {
        this.store.delete(record.k);
      }
    }
  }

  _append(record) {
    if (!this.filePath) return;
    fs.appendFileSync(this.filePath, JSON.stringify(record) + '\n');
  }

  set(key, value, ttlMs = 0) {
    const exp = ttlMs > 0 ? Date.now() + ttlMs : null;
    this.store.set(key, { v: value, exp });
    this._append({ op: 'SET', k: key, v: value, exp });
    return true;
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (entry.exp && entry.exp <= Date.now()) {
      this.del(key);
      return undefined;
    }
    return entry.v;
  }

  has(key) {
    return this.get(key) !== undefined;
  }

  del(key) {
    const existed = this.store.delete(key);
    if (existed) this._append({ op: 'DEL', k: key });
    return existed;
  }

  size() {
    const now = Date.now();
    for (const [k, entry] of this.store.entries()) {
      if (entry.exp && entry.exp <= now) this.store.delete(k);
    }
    return this.store.size;
  }

  compact() {
    if (!this.filePath) return 0;
    const now = Date.now();
    const lines = [];
    for (const [k, entry] of this.store.entries()) {
      if (entry.exp && entry.exp <= now) {
        this.store.delete(k);
        continue;
      }
      lines.push(JSON.stringify({ op: 'SET', k, v: entry.v, exp: entry.exp }));
    }
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, lines.length ? lines.join('\n') + '\n' : '');
    fs.renameSync(tmpPath, this.filePath);
    return lines.length;
  }
}

module.exports = { NanoKV };
