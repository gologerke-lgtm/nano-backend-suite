# NanoJWT — Zero-Dependency Node.js HS256 JSON Web Token Engine

ARFC 7519-compliant JSON Web Token (JWT) signer and verifier in pure Node.js featuring Base64URL encoding, constant-time `crypto.timingSafeEqual` HMAC-SHA256 signature verification, and `exp`/`nbf` claim validation with clock-skew tolerance.

## Architecture & Modules
- **JWT Codec & Verifier (`jwt.js`)**: `signJWT()` and `verifyJWT()` with strict algorithm header validation (`HS256`), constant-time digest comparison, and injectable monotonic clock checks.
- **Automated Regression Suite (`jwt.test.js`)**: `node:test` verification covering valid claim decoding, payload tampering rejection, and expiration/clock-skew enforcement.
