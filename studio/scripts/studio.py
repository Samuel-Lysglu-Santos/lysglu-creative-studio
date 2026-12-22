#!/usr/bin/env python3
"""LYSGLU Anime Studio local helper CLI. Standard library only; never submits paid jobs."""
from __future__ import annotations

import argparse
import json
import re
import shutil
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
TEMPLATES = ROOT / "studio" / "templates"


def read_json(path: Path) -> Any:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise ValueError(f"File not found: {path}")
    except json.JSONDecodeError as exc:
        raise ValueError(f"Invalid JSON in {path}: {exc}")


def write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def cmd_init(args: argparse.Namespace) -> int:
    slug = args.slug
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{1,62}", slug):
        raise ValueError("Project slug must be 2–63 lowercase letters, digits or hyphens, starting with a letter or digit.")
    target = Path(args.output).resolve() / slug
    if target.exists() and any(target.iterdir()):
        raise ValueError(f"Target already exists and is not empty: {target}")
    for folder in ["script", "bible", "episodes/ep-001/scenes", "episodes/ep-001/sources", "episodes/ep-001/exports", "deliverables"]:
        (target / folder).mkdir(parents=True, exist_ok=True)
    brief = (TEMPLATES / "project-brief.md").read_text(encoding="utf-8").replace("{{PROJECT_TITLE}}", args.title)
    (target / "brief.md").write_text(brief, encoding="utf-8")
    (target / "script" / "screenplay.md").write_text(f"# {args.title}\n\n## Episódio 01\n\n### Cena 01\n\n[Descreva a cena.]\n", encoding="utf-8")
    (target / "bible" / "visual-style.md").write_text("# Visual Style Bible\n\n- Art direction: pending\n- Line/shadow rules: pending\n- Palette and lighting: pending\n- Camera language: pending\n", encoding="utf-8")
    (target / "bible" / "audio-style.md").write_text("# Audio Style Bible\n\n- Voice language: pending\n- Voice identities: pending\n- Ambience: pending\n- Foley/effects: pending\n- Music: pending\n- Mix notes: pending\n", encoding="utf-8")
    for filename, default in [("characters.json", []), ("locations.json", []), ("props.json", [])]:
        write_json(target / "bible" / filename, default)
    project = {
        "schema_version": "1.0.0",
        "project_id": slug,
        "title": args.title,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "status": "development",
        "canonical_style": None,
        "episodes": [{"episode_id": "ep-001", "title": "Episode 01", "status": "planned", "scene_order": []}],
        "provider_policy": {"require_live_quote": True, "require_explicit_approval": True, "automatic_paid_retry": False}
    }
    write_json(target / "project.json", project)
    write_json(target / "production-ledger.json", {"schema_version": "1.0.0", "project_id": slug, "events": [], "quotes": [], "approvals": [], "jobs": [], "reviews": [], "deliverables": []})
    print(f"Project initialized: {target}")
    print("Next: fill brief.md and bible/, then add scene manifests under episodes/ep-001/scenes/.")
    return 0


def validate_scene(data: dict[str, Any], provider_profile: dict[str, Any] | None = None) -> list[str]:
    errors: list[str] = []
    required = ["scene_id", "title", "premise", "runtime_seconds", "production", "characters", "location", "camera_plan", "beats", "sound_plan", "final_frame", "continuity", "approval"]
    for key in required:
        if key not in data:
            errors.append(f"Missing required field: {key}")
    if errors:
        return errors
    runtime = data.get("runtime_seconds")
    source_duration = data.get("source_duration_seconds", runtime)
    if not isinstance(runtime, (int, float)) or runtime <= 0:
        errors.append("runtime_seconds must be a positive number")
    if not isinstance(source_duration, (int, float)) or source_duration <= 0:
        errors.append("source_duration_seconds must be a positive number")
    if isinstance(runtime, (int, float)) and isinstance(source_duration, (int, float)) and source_duration < runtime:
        errors.append("source_duration_seconds cannot be shorter than runtime_seconds (trim room is not negative)")

    production = data.get("production", {})
    if not isinstance(production, dict):
        errors.append("production must be an object")
        production = {}
    for key in ["provider_id", "model_id", "resolution", "fps", "aspect_ratio"]:
        if not production.get(key):
            errors.append(f"production.{key} is required")

    if provider_profile:
        duration_cfg = provider_profile.get("duration_seconds", {})
        if source_duration and duration_cfg:
            if source_duration < duration_cfg.get("min", 1) or source_duration > duration_cfg.get("max", 900):
                errors.append(f"source duration {source_duration}s is outside provider profile range {duration_cfg.get('min')}–{duration_cfg.get('max')}s")
        if production.get("resolution") not in provider_profile.get("resolutions", {}):
            errors.append(f"Resolution {production.get('resolution')} is not listed in provider profile")
        if production.get("fps") not in provider_profile.get("fps_options", []):
            errors.append(f"FPS {production.get('fps')} is not listed in provider profile")
        if production.get("aspect_ratio") not in provider_profile.get("aspect_ratios", []):
            errors.append(f"Aspect ratio {production.get('aspect_ratio')} is not listed in provider profile")

    beats = data.get("beats", [])
    if not isinstance(beats, list) or not beats:
        errors.append("beats must be a non-empty array")
    else:
        try:
            ordered = sorted(beats, key=lambda b: b["start_seconds"])
            if ordered[0]["start_seconds"] != 0:
                errors.append("First beat must start at 0 seconds")
            for i, beat in enumerate(ordered):
                start, end = beat["start_seconds"], beat["end_seconds"]
                if end <= start:
                    errors.append(f"Beat {i+1} has end_seconds <= start_seconds")
                if i and abs(start - ordered[i-1]["end_seconds"]) > 0.001:
                    errors.append(f"Gap/overlap between beats {i} and {i+1}: previous ends at {ordered[i-1]['end_seconds']}, next starts at {start}")
            if isinstance(source_duration, (int, float)) and abs(ordered[-1]["end_seconds"] - source_duration) > 0.001:
                errors.append(f"Last beat must end at source_duration_seconds ({source_duration}s); currently {ordered[-1]['end_seconds']}s")
        except (KeyError, TypeError) as exc:
            errors.append(f"Invalid beat shape: {exc}")

    camera = data.get("camera_plan", {})
    if camera.get("take_type") not in ["one_take", "multi_shot"]:
        errors.append("camera_plan.take_type must be 'one_take' or 'multi_shot'")
    if camera.get("take_type") == "one_take" and not camera.get("primary_move"):
        errors.append("A one_take scene needs one explicit primary camera move")
    if not data.get("final_frame", {}).get("description"):
        errors.append("final_frame.description is required")
    hold = data.get("final_frame", {}).get("hold_seconds", 0)
    if hold > runtime:
        errors.append("final_frame.hold_seconds cannot exceed the scene runtime")
    approval = data.get("approval", {})
    if approval.get("status") == "approved":
        if not approval.get("approved_quote_id"):
            errors.append("Approved scene must reference approved_quote_id")
        if approval.get("approved_credits") is None:
            errors.append("Approved scene must record approved_credits")
    generation = data.get("generation", {})
    if generation.get("status") in ["submitted", "processing", "completed"] and not generation.get("job_id"):
        errors.append("Submitted/processing/completed generation must have a job_id")
    return errors


def cmd_validate(args: argparse.Namespace) -> int:
    data = read_json(Path(args.scene))
    profile = read_json(Path(args.profile)) if args.profile else None
    errors = validate_scene(data, profile)
    if errors:
        print("SCENE VALIDATION: FAILED")
        for e in errors:
            print(f"- {e}")
        return 1
    print("SCENE VALIDATION: PASS")
    print(f"Scene: {data['scene_id']} — {data['title']}")
    print(f"Runtime: {data['runtime_seconds']}s | Source: {data.get('source_duration_seconds', data['runtime_seconds'])}s")
    if data.get("approval", {}).get("status") == "approved" and data.get("generation", {}).get("status") == "blocked":
        print("Note: user approval is recorded, but generation is blocked/not submitted. This CLI will not submit jobs.")
    return 0


def cmd_estimate(args: argparse.Namespace) -> int:
    data = read_json(Path(args.scene))
    profile = read_json(Path(args.profile))
    errors = validate_scene(data, profile)
    if errors:
        raise ValueError("Scene must pass validation before estimation:\n" + "\n".join(f"- {e}" for e in errors))
    resolution = data["production"]["resolution"]
    rate = profile["resolutions"][resolution]["credits_per_second"]
    seconds = data.get("source_duration_seconds", data["runtime_seconds"])
    count = args.count
    exact = seconds * rate * count
    result = {
        "estimate_type": "reference_rate_estimate" if profile.get("profile_type") == "reference_only" else "profile_estimate_not_live_quote",
        "provider_profile": profile.get("profile_name"),
        "model_id": data["production"]["model_id"],
        "resolution": resolution,
        "billable_seconds_per_take": seconds,
        "take_count": count,
        "credits_per_second": rate,
        "estimated_credits_exact": exact,
        "estimated_credits_rounded_up": int(exact) if exact == int(exact) else int(exact) + 1,
        "runtime_seconds": data["runtime_seconds"],
        "source_duration_seconds": seconds,
        "includes": ["video generation only, according to the supplied profile"],
        "excludes": ["new character/location/prop images", "separate speech/music generation", "upscaling/finalization", "editing/export", "taxes or provider plan fees"],
        "live_quote_required_before_submit": True,
        "generated": False
    }
    print(json.dumps(result, indent=2, ensure_ascii=False))
    return 0


def cmd_sequence(args: argparse.Namespace) -> int:
    data = read_json(Path(args.sequence))
    scenes = data.get("scenes", [])
    errors: list[str] = []
    seen: set[str] = set()
    total = 0
    previous_exit: dict[str, Any] | None = None
    previous_id: str | None = None
    for i, scene in enumerate(scenes):
        sid = scene.get("scene_id")
        if not sid or sid in seen:
            errors.append(f"Scene {i+1}: missing or duplicate scene_id {sid!r}")
        seen.add(sid)
        total += scene.get("runtime_ms", 0)
        entry = scene.get("entry_state", {})
        deps = scene.get("depends_on", [])
        if i and previous_exit is not None and previous_id in deps:
            for key, value in entry.items():
                if key in previous_exit and previous_exit[key] != value:
                    errors.append(f"{sid}: continuity mismatch for '{key}': entry={value!r}, previous exit={previous_exit[key]!r}")
        previous_exit = scene.get("exit_state", {})
        previous_id = sid
    target = data.get("target_runtime_ms")
    if target is not None and total != target:
        errors.append(f"Runtime mismatch: scenes total {total}ms, target {target}ms, delta {total-target}ms")
    if errors:
        print("SEQUENCE CHECK: FAILED")
        for e in errors:
            print(f"- {e}")
        return 1
    print("SEQUENCE CHECK: PASS")
    print(f"Scenes: {len(scenes)} | Total runtime: {total}ms ({total/1000:.2f}s)")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="LYSGLU Anime Studio helper. This CLI never generates media or spends credits.")
    sub = parser.add_subparsers(dest="command", required=True)
    p_init = sub.add_parser("init", help="Initialize a project folder")
    p_init.add_argument("slug")
    p_init.add_argument("--title", required=True)
    p_init.add_argument("--output", default="projects")
    p_init.set_defaults(func=cmd_init)
    p_val = sub.add_parser("validate-scene", help="Validate a scene manifest")
    p_val.add_argument("scene")
    p_val.add_argument("--profile")
    p_val.set_defaults(func=cmd_validate)
    p_est = sub.add_parser("estimate", help="Estimate credits from a local provider profile; no live quote")
    p_est.add_argument("scene")
    p_est.add_argument("--profile", required=True)
    p_est.add_argument("--count", type=int, default=1)
    p_est.set_defaults(func=cmd_estimate)
    p_seq = sub.add_parser("check-sequence", help="Check scene order, dependencies and handoff state")
    p_seq.add_argument("sequence")
    p_seq.set_defaults(func=cmd_sequence)
    return parser


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()
    try:
        if getattr(args, "count", 1) < 1:
            raise ValueError("count must be at least 1")
        return args.func(args)
    except (ValueError, KeyError, TypeError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())