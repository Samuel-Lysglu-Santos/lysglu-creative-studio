# Provider integration matrix

| Provider / model family | Credential contract | Execution in this build | Why |
|---|---|---|---|
| Runway Dev / Kling 4.5 | User-supplied Runway Dev API key | **Implemented: text-to-video** | Request, task retrieval, output URL handling and official pricing are mapped and tested at adapter level. Requires API access/credits on the user's Runway Dev project. |
| Kling AI Open Platform | Direct Kling key | **Disabled / pending** | Direct API auth, model-specific request, task status, moderation/error and result lifecycle are not implemented here. |
| Higgsfield API | Key ID + Key Secret (to be verified against current exact API docs during adapter work) | **Disabled / pending** | No credential form or provider task adapter is enabled. The existence of a model catalog/API is not enough to claim a working generation lifecycle. |
| Other models exposed by Runway Dev | Runway Dev API key | **Catalog roadmap** | Expand only after each model has an explicit request schema, limits, price table and tests. |

## Kling 4.5 through Runway Dev

Official docs (checked 2026-12-21):

- Models, task-specific inputs and pixel-ratio options: https://docs.dev.runwayml.com/guides/models/
- Input constraints: https://docs.dev.runwayml.com/assets/inputs/
- API reference: https://docs.dev.runwayml.com/api/
- Output format and ephemeral URL warning: https://docs.dev.runwayml.com/assets/outputs/
- Price table: https://docs.dev.runwayml.com/guides/pricing/
- API version: https://docs.dev.runwayml.com/api-details/api-version/

Implementation facts:
- Model ID: `kling_4_5`.
- Endpoint: `POST /v1/text_to_video`.
- Task polling: `GET /v1/tasks/{id}`.
- Request headers include Bearer authentication and `X-Runway-Version: 2024-11-06`.
- Text-to-video duration: 3–45 seconds.
- Output includes native audio, controlled by the model (no `audio` toggle in this adapter).
- Text prompt limit is 52,000 English characters or 22,000 non-English characters; schema uses a conservative 22,000 character maximum.
- The `ratio` field is a pixel-dimension string, not an abstract aspect ratio. For example, 16:9 maps to `854:480` in 480p and `1920:1080` in 1080p.
- No generic `resolution` field is sent for Kling 4.5 text-to-video; output quality is represented by the pixel ratio.
- 480p draft rates: 6.6 credits/sec, rounded up, 20-credit minimum at 3 seconds.
- 1080p direct rates: 24.6 credits/sec, rounded up, 74-credit minimum at 3 seconds.
- Runway Dev states credits cost US$0.01 each; the application calculates a **published-rate estimate**, not a live account quote.
- Successful task output URLs expire and must be copied to owned storage. The worker does so before marking the asset completed.

## Adapter completion checklist

An adapter must not be marked active until it has authenticated against a real test project and all of these are true: supported model IDs; allowed operations and input media; parameter schema; request id; statuses and terminal states; cancellation semantics (if supported); retries/backoff; cost calculation; output expiry; storage persistence; and tests. The first live billing request also requires human approval in Studio.