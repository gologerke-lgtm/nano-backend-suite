const test = require('node:test');
const assert = require('node:assert/strict');
const { s } = require('../index');

test('validates nested objects, trims strings, coerces numbers, and applies defaults', () => {
  const UserSchema = s.object({
    email: s.string().trim().email(),
    age: s.number().coerce().int().min(18),
    role: s.string().default('member'),
    tags: s.array(s.string().min(2))
  });

  const parsed = UserSchema.parse({
    email: '  dev@example.com  ',
    age: '24',
    tags: ['nodejs', 'sqlite']
  });

  assert.deepEqual(parsed, {
    email: 'dev@example.com',
    age: 24,
    role: 'member',
    tags: ['nodejs', 'sqlite']
  });
});

test('collects structured path errors and exports valid JSON Schema', () => {
  const OrderSchema = s.object({
    id: s.number().int(),
    items: s.array(s.string().min(3))
  });

  const res = OrderSchema.safeParse({ id: 'abc', items: ['ok'] });
  assert.equal(res.ok, false);
  assert.equal(res.errors.length, 2);
  assert.equal(res.errors[0].path, 'id');
  assert.equal(res.errors[1].path, 'items[0]');

  const jsonSchema = OrderSchema.toJsonSchema();
  assert.equal(jsonSchema.type, 'object');
  assert.deepEqual(jsonSchema.required, ['id', 'items']);
});
