# Changelog

## 3.3.0 — 2026-12-21
- Added the narrative-aware Sequence Planner with no-cut-inside-beat policy, model duration validation, handoff states and owner approval contracts.
- Exposed the Sequence Planner through the HTTP API and a new MCP tool.
- Added the Sequence Planner UI to the Shot Graph / Timeline workspace.
- Added tests for Kling 4.5 one-take, Kling 3.0 Omni segment boundaries, Seedance 2.6 max duration, and Veo/Luma exact-duration incompatibilities.
- Test suite: 34/34 local tests passing with mocked provider transports.

## 3.2.0 — 2026-12-21
- Consolidated the supplied archive into one canonical source tree.
- Added clean-room reverse-engineering study and official provider capability matrix.
- Added architecture, routing policy and staged product roadmap.
- Corrected Kling 3.0 Omni endpoint and request envelope to the documented `/omni-video/kling-3.0-omni` schema.
- Added model-aware 15-second segmentation for Kling 3.0 Omni, six-shot limit, 512-character shot limit, exact shot-duration sum, typed first/last/reference-image inputs and feature-video audio restrictions.
- Added request-compiler regression tests for Kling 3.0 Omni.
- Updated README, package metadata and MCP server version.
- Test suite at 3.2.0: 29/29 local tests passing after updates.
- External provider generation remains unverified; tests use mocked transport.