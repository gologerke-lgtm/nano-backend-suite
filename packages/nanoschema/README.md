# NanoSchema v1.0.0

Zero-dependency Node.js runtime schema validator, type coercer, and JSON Schema exporter validating **140,514+ objects/sec**.

## Features
- **Fluent Schema Builder (`s.object`, `s.string`, `s.number`, `s.boolean`, `s.array`):** Supports `.trim()`, `.email()`, `.coerce()`, `.int()`, `.min()`, `.max()`, `.default()`, `.optional()`, and `.refine()`.
- **Structured Path Error Reporting:** Collects field-level validation paths (e.g. `items[0]`) via `safeParse()` or throws structured issues via `parse()`.
- **JSON Schema Export (`.toJsonSchema()`):** Generates standard OpenAPI / JSON Schema definitions directly from runtime validators.

## Quick Start
    npm test
    npm run bench
