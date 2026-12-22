# LYSGLU Anime Studio — Engineering Contract

## Product mission
Build an original anime production studio. Learn from public workflows and official API contracts; do not copy proprietary code, private internals, UI assets, brand assets, or bypass account controls.

## Non-negotiable rules
1. Canon is versioned and locked. A changed character, costume, prop, location, or invariant requires an explicit unlock, revision, validation, and relock.
2. Reference files are bound to a canon asset and scene. Validate MIME magic bytes, size, checksum, and explicit rights confirmation before external use.
3. Planning, quoting/compiling, enqueueing, external submission, polling, archival, QA, and approval are distinct states.
4. A paid external submission is never initiated by an agent. Only the owner UI/API may submit after scene approval and a second explicit confirmation.
5. Network uncertainty after a paid POST becomes `submission_unknown`. Never retry automatically.
6. A provider result is a candidate. It never updates the canon or becomes approved without human review.
7. Never report a provider as connected unless required credentials and the external-submit policy are present.
8. Never expose credentials, signed media URLs, raw provider secrets, or internal auth tokens in frontend state, logs, MCP output, or exports.
9. Use provider capability contracts rather than assuming model features from product marketing.
10. No silent scene splitting. If runtime exceeds a model's limit, show a segment plan and preserve continuity handoffs for owner review.

## Architecture boundaries
- `src/`: React UI only; no provider secrets and no direct provider calls.
- `server/studio-core.mjs`: SQLite domain logic, policy gates, jobs, approvals, reference rights.
- `server/providers.mjs`: provider request compilers, auth header construction, external status normalization.
- `server/director-engine.mjs`: original canon, shot graph, continuity, prompt pack, model router.
- `mcp/server.mjs`: read/plan/QA/export tools for coding agents. It must not expose owner approval, rights confirmation, credential changes, or paid submission.
- `src/data/model-capabilities.json`: source-controlled capabilities with URLs and review date. Record uncertainty and account requirements explicitly.

## Change process
1. Read `docs/reverse-engineering-study.md`, `docs/provider-matrix.md`, and the existing tests.
2. Write/update a capability contract before writing an adapter.
3. Add pure adapter tests with mocked transport before endpoint integration.
4. Add domain/API tests for policy gates and state transitions.
5. Update docs, `.env.example`, and provider matrix whenever config or API semantics change.
6. Run `npm test`, syntax checks, and `npm run build` when dependencies are available.
7. Report exactly what passed and which external credentials/account tests remain unverified.

## Agent collaboration
- `fullstack-dev` owns domain/API/infrastructure/security and merges changes across services.
- `ux-ui-designer` owns interaction architecture, visual system, accessibility, and UI verification.
- Specialist subagents may propose changes but must not bypass the two principal agents' review and the tests.

## Code style
Use JavaScript ES modules, TypeScript strict mode, small explicit provider adapters, readable error messages in Portuguese for UI paths, ISO timestamps, stable IDs, idempotent operations, and no hidden global state in tests.