const fs = require('node:fs');
const path = require('node:path');

class JsonStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.items = new Map();
    this._load();
  }

  _load() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    if (!fs.existsSync(this.filePath)) {
      this._save();
      return;
    }
    const raw = fs.readFileSync(this.filePath, 'utf8');
    const parsed = JSON.parse(raw || '[]');
    for (const item of parsed) {
      this.items.set(item.id, item);
    }
  }

  _save() {
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(Array.from(this.items.values()), null, 2));
    fs.renameSync(tmp, this.filePath);
  }

  list() {
    return Array.from(this.items.values());
  }

  get(id) {
    return this.items.get(id) || null;
  }

  create(item) {
    this.items.set(item.id, item);
    this._save();
    return item;
  }

  update(id, patch) {
    const existing = this.items.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...patch, updatedAt: new Date().toISOString() };
    this.items.set(id, updated);
    this._save();
    return updated;
  }

  delete(id) {
    const deleted = this.items.delete(id);
    if (deleted) this._save();
    return deleted;
  }
}

module.exports = { JsonStore };
