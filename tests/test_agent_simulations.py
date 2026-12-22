from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from validate_agent_simulations import PACK, validate_pack  # noqa: E402


def test_agent_simulation_pack_is_valid_and_safe():
    assert validate_pack(PACK) == []


def test_simulation_pack_contains_expected_persona_and_scenario_coverage():
    personas = list((PACK / "personas").glob("*.json"))
    scenarios = list((PACK / "scenarios").glob("*.json"))
    assert len(personas) >= 6
    assert len(scenarios) >= 6


def test_codex_and_claude_have_simulation_orchestrator_and_persona_agents():
    expected = [
        "studio-simulation-lead",
        "persona-first-time-creator",
        "persona-anime-showrunner",
        "persona-motion-designer",
        "persona-post-production-editor",
        "persona-studio-producer",
        "persona-client-reviewer",
        "persona-technical-operator",
        "defect-triage",
    ]
    for agent in expected:
        assert (ROOT / ".codex" / "agents" / f"{agent}.toml").is_file()
    assert (ROOT / ".claude" / "agents" / "studio-simulation-lead.md").is_file()
    assert (ROOT / ".claude" / "agents" / "defect-triage.md").is_file()
    for agent in expected[1:8]:
        assert (ROOT / ".claude" / "agents" / f"{agent}.md").is_file()