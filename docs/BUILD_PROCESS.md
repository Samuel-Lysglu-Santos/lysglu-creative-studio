# Product build process and agent operating model

## Phase 0 — Product framing

**Outcome:** an agreed product boundary and prioritized user journeys.

Primary users: independent creators and small production teams who develop stories, plan scenes, generate shots, review versions and deliver finished audiovisual assets.

Core job: move from project/story to a traceable, cost-controlled, reusable media deliverable without losing creative continuity or spending credits unintentionally.

Primary journey:
1. Create a workspace account.
2. Create a production project.
3. Break a project into scenes.
4. Connect a provider credential.
5. Write a model-compatible shot prompt and set output parameters.
6. Request a cost estimate and inspect its source/date.
7. Explicitly approve the exact estimate.
8. Submit to the queue and track provider task status.
9. Store the finished file in the studio library.
10. Revisit/download the asset through authenticated access.

## Phase 1 — UX/UI design

**Owner:** `ux-ui-designer`.

Deliverables before adding a new feature:
- user journey and task flow;
- information architecture and screen map;
- state matrix (idle, loading, empty, invalid, disabled, permission denied, processing, complete, failed, retry/unknown);
- interaction specification for keyboard, touch and desktop;
- semantic component contracts and design tokens;
- accessibility and responsive QA checklist.

The designer may use Higgsfield and Runway as workflow references, but must create original interaction patterns and original visual branding. No proprietary assets or pixel-copying.

## Phase 2 — System design

**Owner:** `fullstack-dev`, with UX handoff.

Deliverables:
- domain model and ownership diagram;
- OpenAPI/request-response contract;
- data retention and asset lifecycle assumptions;
- threat model for sessions, agent access and provider secrets;
- provider adapter state machine;
- migration plan and integration test outline.

## Phase 3 — Vertical slice

Do not build an entire screen collection disconnected from the backend. Choose one useful capability and connect every layer:

```text
UX flow -> React form -> FastAPI request validation -> ownership check
-> transaction/quote -> human approval -> Celery -> provider
-> task polling -> MinIO persistence -> Asset row -> authenticated download
```

Each layer has a contract. The Full-Stack Engineer owns correctness and security; the Product Designer owns comprehensibility and safe interaction; the primary developer checks the integrated result.

## Phase 4 — Verification

Every feature must include:
- successful path;
- invalid input and expired quote;
- cross-user access rejection;
- missing/invalid provider credential;
- provider timeout, rate limit and failed task;
- worker redelivery / duplicate submission checks;
- storage failure and missing output;
- keyboard and reduced-motion behavior;
- narrow viewport behavior;
- exact commands/results in `docs/VERIFICATION.md`.

## Phase 5 — Release gates

A feature is not production-ready until:
- migration has been applied to a clean database;
- backup and restore have been tested;
- observability and alerts exist;
- secrets are managed outside the repo and rotated;
- rate/usage controls and spend limits are in place;
- provider terms and commercial rights are reviewed;
- the deployment is exercised with real API credentials;
- security and accessibility checks pass.

## Agent roles

### Full-Stack Development Agent

Owns system architecture, backend, frontend implementation, database, migrations, authentication, tenant boundaries, queues, MCP, provider integrations, reliability, test strategy and deployment.

### UX/UI Product Design Agent

Owns user research, product framing, information architecture, task flows, design system, visual direction, interaction states, microcopy, responsive design, accessibility and visual QA.

### Collaboration contract

Before a cross-layer feature starts, both agents agree the user journey, API schema and error states. During implementation, the designer reviews running behavior against the flow; the engineer reviews ownership, state transitions and persistence. A screenshot or polished mock is not evidence of functional completion.

## Specialist subagents

The two principal agents can delegate bounded work to specialist Codex agents:

| Principal owner | Specialist subagents | Delegated responsibility |
|---|---|---|
| `fullstack-dev` | `backend-api-engineer`, `database-engineer`, `provider-integration-engineer`, `qa-security-engineer` | API contracts, schema/migrations, provider lifecycle and adversarial verification |
| `ux-ui-designer` | `product-researcher`, `interaction-designer`, `visual-system-designer`, `accessibility-qa` | Competitive/user research, flows/state matrix, design system and accessibility review |

The principal agent remains accountable for integration and acceptance. Specialist agents must return artifacts, decisions, test evidence and unresolved risks rather than claiming completion based only on their local task.


## Phase 6 — Agent-led product simulations

Before a candidate release, run the seven persona scenarios in `qa/agent-simulations/`. The Simulation Lead and persona agents are read-only; the implementation agents work only after triage. Each finding requires reproduction steps, expected/observed behavior, evidence, severity and acceptance criteria. Use synthetic accounts and mocked providers only. A simulation report is not proof of real-user analytics.

## Phase 7 — Iterative improvement and commit discipline

Work in small topic branches. One focused capability or defect per pull request/commit series. Never commit `.env`, provider tokens, local databases, `node_modules`, build output or private source media. Run `pytest -q`, the local-domain reference tests when touched, and the web builds. Update `CHANGELOG.md`, `docs/ROADMAP.md` and verification evidence with each meaningful release. Merge only after automated checks and human review.