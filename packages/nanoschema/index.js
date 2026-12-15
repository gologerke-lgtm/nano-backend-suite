class BaseSchema {
  constructor(type) {
    this._type = type;
    this._optional = false;
    this._default = undefined;
    this._hasDefault = false;
    this._checks = [];
  }

  optional() {
    this._optional = true;
    return this;
  }

  default(val) {
    this._optional = true;
    this._default = val;
    this._hasDefault = true;
    return this;
  }

  refine(fn, message = 'Validation failed') {
    this._checks.push({ fn, message });
    return this;
  }

  _parse(val, path = 'root') {
    if (val === undefined || val === null) {
      if (this._hasDefault) {
        return { ok: true, value: typeof this._default === 'function' ? this._default() : this._default };
      }
      if (this._optional) return { ok: true, value: val };
      return { ok: false, errors: [{ path, message: `Expected ${this._type}, received ${val}` }] };
    }

    const base = this._validateBase(val, path);
    if (!base.ok) return base;

    for (const check of this._checks) {
      if (!check.fn(base.value)) {
        return { ok: false, errors: [{ path, message: check.message }] };
      }
    }
    return base;
  }

  safeParse(val) {
    return this._parse(val, 'root');
  }

  parse(val) {
    const res = this.safeParse(val);
    if (!res.ok) {
      const err = new Error(res.errors.map((e) => `${e.path}: ${e.message}`).join('; '));
      err.issues = res.errors;
      throw err;
    }
    return res.value;
  }
}

class StringSchema extends BaseSchema {
  constructor() {
    super('string');
    this._trim = false;
    this._min = null;
    this._max = null;
  }
  trim() { this._trim = true; return this; }
  min(n) { this._min = n; return this; }
  max(n) { this._max = n; return this; }
  email() {
    return this.refine((s) => s.includes('@') && s.indexOf('.', s.indexOf('@')) > s.indexOf('@') + 1, 'Invalid email format');
  }
  _validateBase(val, path) {
    if (typeof val !== 'string') return { ok: false, errors: [{ path, message: `Expected string, got ${typeof val}` }] };
    const v = this._trim ? val.trim() : val;
    if (this._min !== null && v.length < this._min) return { ok: false, errors: [{ path, message: `Minimum length is ${this._min}` }] };
    if (this._max !== null && v.length > this._max) return { ok: false, errors: [{ path, message: `Maximum length is ${this._max}` }] };
    return { ok: true, value: v };
  }
  toJsonSchema() {
    const s = { type: 'string' };
    if (this._min !== null) s.minLength = this._min;
    if (this._max !== null) s.maxLength = this._max;
    return s;
  }
}

class NumberSchema extends BaseSchema {
  constructor() {
    super('number');
    this._coerce = false;
    this._min = null;
    this._max = null;
    this._int = false;
  }
  coerce() { this._coerce = true; return this; }
  int() { this._int = true; return this; }
  min(n) { this._min = n; return this; }
  max(n) { this._max = n; return this; }
  _validateBase(val, path) {
    const num = this._coerce && typeof val === 'string' && val.trim() !== '' ? Number(val) : val;
    if (typeof num !== 'number' || Number.isNaN(num)) {
      return { ok: false, errors: [{ path, message: `Expected number, got ${typeof val}` }] };
    }
    if (this._int && !Number.isInteger(num)) return { ok: false, errors: [{ path, message: 'Expected integer' }] };
    if (this._min !== null && num < this._min) return { ok: false, errors: [{ path, message: `Minimum value is ${this._min}` }] };
    if (this._max !== null && num > this._max) return { ok: false, errors: [{ path, message: `Maximum value is ${this._max}` }] };
    return { ok: true, value: num };
  }
  toJsonSchema() {
    const s = { type: this._int ? 'integer' : 'number' };
    if (this._min !== null) s.minimum = this._min;
    if (this._max !== null) s.maximum = this._max;
    return s;
  }
}

class BooleanSchema extends BaseSchema {
  constructor() { super('boolean'); }
  _validateBase(val, path) {
    if (typeof val !== 'boolean') return { ok: false, errors: [{ path, message: `Expected boolean, got ${typeof val}` }] };
    return { ok: true, value: val };
  }
  toJsonSchema() { return { type: 'boolean' }; }
}

class ArraySchema extends BaseSchema {
  constructor(itemSchema) {
    super('array');
    this.itemSchema = itemSchema;
  }
  _validateBase(val, path) {
    if (!Array.isArray(val)) return { ok: false, errors: [{ path, message: 'Expected array' }] };
    const out = [];
    const errors = [];
    for (let i = 0; i < val.length; i++) {
      const res = this.itemSchema._parse(val[i], `${path}[${i}]`);
      if (!res.ok) errors.push(...res.errors);
      else out.push(res.value);
    }
    return errors.length ? { ok: false, errors } : { ok: true, value: out };
  }
  toJsonSchema() {
    return { type: 'array', items: this.itemSchema.toJsonSchema() };
  }
}

class ObjectSchema extends BaseSchema {
  constructor(shape) {
    super('object');
    this.shape = shape;
  }
  _validateBase(val, path) {
    if (typeof val !== 'object' || val === null || Array.isArray(val)) {
      return { ok: false, errors: [{ path, message: 'Expected object' }] };
    }
    const out = {};
    const errors = [];
    for (const [key, schema] of Object.entries(this.shape)) {
      const childPath = path === 'root' ? key : `${path}.${key}`;
      const res = schema._parse(val[key], childPath);
      if (!res.ok) errors.push(...res.errors);
      else if (res.value !== undefined) out[key] = res.value;
    }
    return errors.length ? { ok: false, errors } : { ok: true, value: out };
  }
  toJsonSchema() {
    const properties = {};
    const required = [];
    for (const [k, s] of Object.entries(this.shape)) {
      properties[k] = s.toJsonSchema();
      if (!s._optional) required.push(k);
    }
    return { type: 'object', properties, required };
  }
}

const s = {
  string: () => new StringSchema(),
  number: () => new NumberSchema(),
  boolean: () => new BooleanSchema(),
  array: (item) => new ArraySchema(item),
  object: (shape) => new ObjectSchema(shape)
};

module.exports = { s };
