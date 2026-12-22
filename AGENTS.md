# LYSGLU Studio | Engineering Operating Rules

You are working on a real multi-tenant audiovisual production product, not a showcase page.

## Product target

A browser-based AI production studio for organizing stories, projects, scenes, characters, assets, generation requests, approvals, provider tasks and final media. The platform owns orchestration, production data, asset persistence, workflow state and user experience. External providers own model inference.

## Required stack

- Web: React, TypeScript, Vite, accessible component system.
- API: FastAPI, Pydantic, SQLAlchemy 2.
- Database: PostgreSQL, Alembic migrations. SQLite is only a local fallback for development/tests.
- Async work: Celery + Redis.
- Media: S3-compatible storage (MinIO locally).
- Agent interface: dedicated stdio MCP server with scoped personal access tokens.
- Providers: server-side adapters; never call paid video-provider APIs from the browser.

## Core workflow invariants

1. The user owns every project, scene, asset, provider credential, generation and agent token. Check ownership on every read/write.
2. A paid generation must first create a quote. The user approves the exact quote in the web application. The submission must match the quote's canonical request hash and must be unexpired.
3. An MCP agent can create a quote and inspect status, but cannot approve a quote, change provider credentials, or manage personal access tokens. Human-only actions explicitly reject agent PATs at the API layer.
4. Provider API credentials are encrypted at rest and never returned to the web client, MCP output or logs.
5. Provider output URLs may expire. Copy the finished media into the studio's own object storage before marking a generation completed.
6. Never guess provider endpoints, task statuses, model IDs, pricing or limits. Keep adapters disabled until their full request, task polling, errors and output lifecycle are verified against official documentation.
7. Never represent a local estimate as a live provider quote. Show source, snapshot date and the live-quote flag.
8. Never expose secrets in logs, tests, fixtures, screenshots or repository history.

## Real build process

1. Product brief and user journeys.
2. UX information architecture, flow maps, interaction states and design tokens.
3. Domain model and API contracts.
4. Threat model and tenant/secret boundaries.
5. Database schema + migration.
6. Vertical slice across UI -> API -> database -> queue -> provider -> storage -> UI.
7. Automated tests, accessibility checks and failure-path verification.
8. Deployment, observability, backup/restore and operational documentation.

## Definition of done

A feature is not done because a button renders. It must work end-to-end through the real application and must include:
- typed input/output contracts;
- loading, empty, error, success and disabled states;
- permission and ownership checks;
- database migration where required;
- tests for normal and failure paths;
- logs and useful operational messages without secrets;
- docs and environment variable changes;
- the exact verification command and result.

## Agent collaboration

- `fullstack-dev` owns software architecture, API, database, infrastructure, integrations, tests and implementation quality.
- `ux-ui-designer` owns research, information architecture, journeys, interaction design, design system, visual QA and accessibility.
- The two agents must agree on an API contract and user journey before implementing a cross-layer feature. Neither agent may mark the other layer complete without testing the integrated flow.
- The primary agent acts as product owner/technical lead and owns final acceptance.

## Current honest scope

The initial vertical slice targets Runway Dev's Kling 4.5 text-to-video path. Direct Kling API and Higgsfield API adapters remain disabled until their exact authentication and asynchronous task contracts are implemented and tested. Image-to-video, character/asset upload, multi-shot assembly, timeline editing, payments, team collaboration and public deployment are not part of this initial slice.


## Product simulation rules

- Persona/simulation agents are read-only observers. They do not modify code, project canon, credentials or provider settings.
- Use synthetic accounts, synthetic assets and mock/dry-run providers for simulations. No external paid generation is permitted in a simulation run.
- Report observed behavior with reproducible steps and evidence; label known limitation, hypothesis and confirmed defect separately.
- Defect triage assigns P0–P3, an owner and testable acceptance criteria. Do not turn a missing feature into a claimed bug if the roadmap explicitly marks it as planned, but report its user impact.
- Implementation agents must rerun affected persona scenarios after fixes. The Simulation Lead does not mark a release ready while any P0/P1 remains unresolved.

## Repository and release discipline

- FastAPI/PostgreSQL is the canonical production architecture. `reference/v3.3.0-local-domain-runtime` is preserved reference code, not a second live backend.
- Never commit `.env`, API keys, local databases, `node_modules`, build caches or private user media.
- Use topic branches and focused commits. Never force-push shared branches or merge without tests and human review.
- Keep `README.md`, `CHANGELOG.md`, `docs/ROADMAP.md` and `docs/VERIFICATION.md` aligned with the actual code.