# Changelog

## 0.4.0 — 2026-12-22

- Consolidated the FastAPI/PostgreSQL 0.3.0 vertical slice as the canonical production architecture.
- Preserved the 3.3.0 Node/SQLite creative domain runtime as isolated reference code; removed local databases, node_modules and build artifacts from the public-source package.
- Preserved selected v0.2 product and architecture research documents.
- Added a five-phase delivery roadmap covering foundation, production UX, intelligence/continuity, motion/QA and scale.
- Added seven user/operator personas and seven repeatable agent-simulation scenarios.
- Added Codex and Claude simulation agents plus an independent defect-triage agent.
- Added report templates, severity rubric, pack validator and tests.
- Added CI for Python tests, frontend builds and the isolated v3.3.0 domain reference.
- Added repository hygiene and secret-safety rules.

## 0.3.0 — 2026-12-21

- Replaced static prototype-only framing with a React/TypeScript + FastAPI vertical-slice application.
- Added PostgreSQL SQLAlchemy domain model and Alembic initial migration.
- Added Argon2id user/password and MCP personal-token hashing, JWT sessions, Fernet provider-credential encryption and per-user ownership checks.
- Added project/scene APIs, provider/model registry, quote/approval/submission APIs, Celery/Redis workers and MinIO object storage.
- Added Runway Dev Kling 4.5 text-to-video adapter.
- Added single-worker job claim, submission-unknown handling, bounded polling and stale-submission reconciliation.
- Added MCP tools and Codex/Claude agent definitions.
- Added responsive studio UI, unit tests, Docker Compose and operational docs.

## 0.2.0 — previous prototype

- Static production-console prototype and creative production workflow templates.