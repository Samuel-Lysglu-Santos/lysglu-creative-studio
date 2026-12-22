# Provider API contracts (verified 2026-12-21)

## Runway Dev: Kling 4.5 text-to-video

**Status:** implemented as the only enabled video-generation adapter in this build. The user must provide an API key with Kling 4.5 entitlement. A ChatGPT OAuth/MCP connection is not an API key for this independent service.

### Submit

- Method: `POST`
- Path: `/v1/text_to_video`
- Host: `https://api.dev.runwayml.com`
- Headers: `Authorization: Bearer <user API key>`, `X-Runway-Version: 2024-11-06`, `Content-Type: application/json`.
- Body fields implemented: `model: kling_4_5`, `promptText`, `duration` (3–45 seconds), and `ratio` (pixel dimensions chosen from the model's documented dimension map).
- The model API encodes the output dimensions in `ratio`; this implementation does not send a generic `resolution` field.

### Poll

- Method: `GET`
- Path: `/v1/tasks/{task_id}`
- Header: same authorization and version headers.
- The worker maps provider task status and copies the first successful output URL into MinIO/S3 before the Studio marks the generation complete. Provider output URLs are temporary and are not exposed as permanent Studio assets.

### Pricing snapshot

| Output | Rate | Minimum |
|---|---:|---:|
| 480p draft | 6.6 credits/second | 20 credits |
| 1080p | 24.6 credits/second | 74 credits |

Runway Dev lists one API credit at US$0.01. The Studio estimate rounds the per-second total up and applies the minimum. This is a published-rate snapshot, not a live provider quote or account balance. Confirm prices and entitlement in the user's current Runway Dev workspace before production use.

### Operational handling

- User approval is required for the exact canonical request hash before queue submission.
- A PAT (MCP agent token) can quote and submit an already-approved quote, but cannot approve a quote, manage provider credentials, or create/revoke PATs.
- Workers claim a queued generation once before calling the paid endpoint.
- A network failure during submission is marked `submission_unknown`; the system does not automatically re-submit a potentially billable request.
- Poll retries are bounded. Expired provider output URLs are copied to owned object storage as soon as a task is successful.

## Not enabled in this version

- **Direct Kling AI API:** no production adapter is enabled. A separate official API credential, exact auth contract, task polling, output and error lifecycle, plus conformance tests must be completed first.
- **Higgsfield API:** no production adapter is enabled. The existence of a provider API does not imply that this application has implemented it. Auth, endpoint contracts, asynchronous job lifecycle and storage handling need to be verified and tested independently.
- **Runway image-to-video:** the first slice is text-to-video. Reference-image upload, file validation and provider media registration are a separate implementation milestone.

## Source documentation

- Runway API model catalogue and Kling 4.5 input parameters: https://docs.dev.runwayml.com/guides/models/
- Runway API reference: https://docs.dev.runwayml.com/api/
- Runway API pricing: https://docs.dev.runwayml.com/guides/pricing/
- Runway API output formats and task results: https://docs.dev.runwayml.com/guides/outputs/