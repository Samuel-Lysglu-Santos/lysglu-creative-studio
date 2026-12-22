from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PACK = ROOT / "qa" / "agent-simulations"


def validate_pack(pack: Path = PACK) -> list[str]:
    errors: list[str] = []
    personas: dict[str, dict] = {}
    for path in sorted((pack / "personas").glob("*.json")):
        try:
            item = json.loads(path.read_text(encoding="utf-8"))
        except Exception as exc:  # pragma: no cover - diagnostic path
            errors.append(f"{path.name}: invalid JSON: {exc}")
            continue
        for field in ("id", "name", "primary_goal", "tasks", "evaluate", "constraints"):
            if field not in item or not item[field]:
                errors.append(f"{path.name}: missing required field {field}")
        if item.get("id") in personas:
            errors.append(f"duplicate persona id: {item.get('id')}")
        personas[item.get("id")] = item

    scenario_ids: set[str] = set()
    scenarios = sorted((pack / "scenarios").glob("*.json"))
    for path in scenarios:
        try:
            item = json.loads(path.read_text(encoding="utf-8"))
        except Exception as exc:  # pragma: no cover - diagnostic path
            errors.append(f"{path.name}: invalid JSON: {exc}")
            continue
        for field in ("id", "persona_id", "goal", "steps", "acceptance_criteria", "paid_execution_allowed"):
            if field not in item:
                errors.append(f"{path.name}: missing required field {field}")
        sid = item.get("id")
        if sid in scenario_ids:
            errors.append(f"duplicate scenario id: {sid}")
        scenario_ids.add(sid)
        if item.get("persona_id") not in personas:
            errors.append(f"{path.name}: unknown persona_id {item.get('persona_id')}")
        if item.get("paid_execution_allowed") is not False:
            errors.append(f"{path.name}: paid_execution_allowed must be false")
        if not item.get("steps") or not item.get("acceptance_criteria"):
            errors.append(f"{path.name}: steps and acceptance_criteria must be non-empty")

    rubric_path = pack / "rubric.json"
    try:
        rubric = json.loads(rubric_path.read_text(encoding="utf-8"))
        if not rubric.get("dimensions") or not rubric.get("finding_required_fields"):
            errors.append("rubric.json: dimensions and finding_required_fields are required")
    except Exception as exc:  # pragma: no cover - diagnostic path
        errors.append(f"rubric.json: invalid JSON: {exc}")

    if not personas:
        errors.append("no persona files found")
    if not scenarios:
        errors.append("no scenario files found")
    return errors


if __name__ == "__main__":
    failures = validate_pack()
    if failures:
        print("Agent simulation pack: INVALID")
        for failure in failures:
            print(f"- {failure}")
        raise SystemExit(1)
    print(f"Agent simulation pack: OK ({len(list((PACK / 'personas').glob('*.json')))} personas, {len(list((PACK / 'scenarios').glob('*.json')))} scenarios)")