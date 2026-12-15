const test = require("node:test");
const assert = require("node:assert/strict");
const { signJWT, verifyJWT } = require("./jwt");

test("signJWT and verifyJWT validate authentic HS256 tokens and reject tampered payloads", () => {
  const secret = "test-secret-123";
  const token = signJWT({ sub: "u-1", role: "operator" }, secret, { expiresInSec: 300, nowSec: () => 1000 });

  const claims = verifyJWT(token, secret, { nowSec: () => 1100 });
  assert.equal(claims.sub, "u-1");
  assert.equal(claims.role, "operator");
  assert.equal(claims.exp, 1300);

  // Tamper with payload segment
  const [h, , s] = token.split(".");
  const forgedPayload = Buffer.from(JSON.stringify({ sub: "u-1", role: "superadmin", exp: 1300 })).toString("base64url");
  assert.throws(() => verifyJWT(`${h}.${forgedPayload}.${s}`, secret, { nowSec: () => 1100 }), /Invalid JWT signature/);
});

test("verifyJWT enforces expiration timestamps and clock tolerance", () => {
  const secret = "test-secret-123";
  const token = signJWT({ sub: "u-2" }, secret, { expiresInSec: 60, nowSec: () => 2000 });

  assert.throws(() => verifyJWT(token, secret, { nowSec: () => 2060 }), /expired/);
  assert.equal(verifyJWT(token, secret, { nowSec: () => 2062, clockToleranceSec: 5 }).sub, "u-2");
});
