---
name: anime-production-control
description: Manage animation production readiness, provider capabilities, model settings, exact quotes, approval gates, credit ledgers and job tracking.
---

# Production Control

1. Read provider capabilities; never infer model support from a marketing description.
2. Split finished runtime from billable source seconds and trim allowance.
3. Price all missing assets and requested outputs. Include resolution, duration, batch count, model, image references, audio, music, upscaling and export where charged.
4. Use live provider quote tools when available. Label internal calculations as estimates.
5. Persist quote ID, exact params, model/version, quote timestamp and total.
6. Require explicit approval for the same scope and total. A modified quote needs fresh approval.
7. Submit the exact quoted params. Persist job ID, request index, destination, payment source and response.
8. On timeout or uncertain outcome, reconcile by job ID/idempotency before retrying.
9. Do not retry failed, refused or completed requests automatically. Explain the failure and request fresh approval for paid changes.
10. Reconcile quoted versus actual spend and update the ledger.

States: `draft → planned → quoted → awaiting_approval → approved → submitted → processing → completed | failed | blocked → reviewed → delivered`.

A quote is not approval. Approval is not submission. Submission is not completion. Completion is not QA acceptance.
