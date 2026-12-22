# Architecture

## 1. Boundaries

The platform is split into four trust domains:

1. **Browser:** renders the production workspace and submits authenticated commands. It never has provider API keys.
2. **Application API:** enforces identity, ownership, workflow policy, quote approvals and typed contracts.
3. **Async execution:** Celery workers call provider APIs and copy completed outputs to owned storage. Provider execution cannot be performed by React.
4. **Agent interface:** MCP tools use a revocable personal access token and call the same HTTP API. Agents inherit tenant boundaries and cannot approve paid quotes.

## 2. Runtime components

| Layer | Component | Responsibility |
|---|---|---|
| Web | React + TypeScript + Vite | Projects, scene planning, prompt composer, quote review, queue, media library, provider/MCP settings |
| API | FastAPI | REST contracts, authentication, ownership checks, validation, approval state machine |
| Persistence | PostgreSQL + SQLAlchemy 2 | Durable users, production records, provider credentials, quotes, generations, assets, audit records |
| Migrations | Alembic | Versioned schema evolution |
| Queue | Redis + Celery | Long-running generation submission, polling, reconciliation |
| Media | MinIO / S3 | Durable storage under user/project keys |
| Agents | stdio MCP server | Tool-level integration for Codex and Claude Code |
| Provider | Runway Dev API | Initial Kling 4.5 text-to-video integration |

## 3. Domain model

- `User` owns projects, provider credentials, agent tokens and all resulting records.
- `Project` groups a story, creative format and scenes.
- `Scene` stores synopsis and prompt foundation within one project.
- `ProviderCredential` stores an encrypted provider secret, never its plaintext.
- `GenerationQuote` stores canonical request JSON, SHA-256 request hash, source snapshot, estimated credits/USD, status and expiration.
- `Generation` records the queue/provider task lifecycle and durable result path.
- `Asset` stores the owned object-storage key and media metadata.
- `AuditLog` is the extension point for immutable operational events.

## 4. Generation state machine

```text
quote requested
   -> quoted (10-minute expiration)
   -> approved (authenticated human action)
   -> submitted (API verifies request hash and approval)
   -> queued (Redis/Celery)
   -> submitting (single worker claim)
   -> processing (provider task ID persisted)
   -> completed (file copied to MinIO and Asset row committed)
```

Terminal/error states: `failed`, `canceled`, `timed_out`, `queue_error`, `submission_unknown`.

The quote approval is a server-side status change. The MCP server exposes quote creation and submission, but no approval tool. A submission must match the same canonical JSON hash as the approved quote. The unique `Generation.quote_id` prevents two generation rows from consuming one quote.

A worker claims a queued row through a conditional database update before contacting the paid endpoint. If a network timeout occurs during provider submission, the state becomes `submission_unknown`: the request might have reached the provider, so an automatic retry could create a second billable job. A scheduled reconciliation task surfaces workers lost during the claim/submit boundary. Polling uses bounded attempts and backoff.

## 5. Provider adapter contract

Every adapter must implement a coherent lifecycle, not just a POST:

- credential shape and safe storage;
- model/operation/input compatibility validation;
- request construction from the provider's official schema;
- submission and provider task ID extraction;
- polling or webhook verification;
- transient and terminal error mapping;
- result URL extraction;
- durable download and content type handling;
- cost estimator or live quote with explicit provenance;
- unit tests for success, invalid request, auth failure, rate limit and task failure.

`RunwayDevProvider` is the only live adapter in this version. Kling Direct and Higgsfield are present as disabled roadmap entries; their cards must not accept provider credentials or generation requests until a full adapter passes the contract.

## 6. Security controls already present

- Argon2id password hashing.
- HS256 access tokens with expiration.
- MCP personal access tokens stored as Argon2id hashes and revocable by record ID.
- Fernet encryption for provider credentials at rest.
- User ownership predicates on project, scene, quote, generation, asset and provider-credential access.
- Provider calls only on backend workers.
- Human cost approval plus canonical request binding.
- Expiring provider output URLs copied into studio-owned object storage before completion.
- Production startup rejects missing/default signing and Fernet secrets.

## 7. Deployment topology

Docker Compose runs PostgreSQL, Redis, MinIO, a migration-gated FastAPI process, Celery worker, Celery Beat and an Nginx-served React build. The stdio MCP process is run by the local agent host and connects to the API through localhost; it is not exposed as an unauthenticated HTTP service.

## 8. Deliberate non-goals in V0.3

No direct Kling API or Higgsfield API execution yet; no image-to-video, reference upload, video-to-video, character bible CRUD, shot timeline, audio generation, multi-shot assembly, team roles, subscription/payment, public multi-region service, or production operations/SLO guarantee. These are product roadmap items rather than mocked controls.