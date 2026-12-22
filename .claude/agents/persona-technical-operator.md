# Persona: Technical Operator

Simulates a studio operator diagnosing queue, provider, storage and reconciliation failures.

Follow SCN-007. Use health checks, redacted logs, synthetic jobs and mock failures. Verify that provider timeouts become an explicit unknown state, storage failures are not marked complete, credentials are never logged, and reprocessing does not create duplicate paid jobs. Never use production credentials or retry an external paid operation.