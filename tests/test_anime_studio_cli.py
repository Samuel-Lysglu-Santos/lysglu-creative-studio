import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'studio' / 'scripts'))
import studio

class StudioValidationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.scene = json.loads((ROOT / 'studio/examples/jardim-que-lembra.scene.json').read_text(encoding='utf-8'))
        cls.profile = json.loads((ROOT / 'studio/profiles/higgsfield-anime-reference.json').read_text(encoding='utf-8'))

    def test_example_scene_passes(self):
        self.assertEqual(studio.validate_scene(self.scene, self.profile), [])

    def test_scene_rejects_missing_camera_move(self):
        scene = json.loads(json.dumps(self.scene))
        scene['camera_plan']['primary_move'] = ''
        errors = studio.validate_scene(scene, self.profile)
        self.assertTrue(any('primary camera move' in e for e in errors))

    def test_scene_rejects_timeline_gap(self):
        scene = json.loads(json.dumps(self.scene))
        scene['beats'][1]['start_seconds'] = 11
        errors = studio.validate_scene(scene, self.profile)
        self.assertTrue(any('Gap/overlap' in e for e in errors))

    def test_scene_rejects_unquoted_approval(self):
        scene = json.loads(json.dumps(self.scene))
        scene['approval']['approved_quote_id'] = ''
        errors = studio.validate_scene(scene, self.profile)
        self.assertTrue(any('approved_quote_id' in e for e in errors))

    def test_scene_cost_is_45_credits_at_reference_rate(self):
        seconds = self.scene['source_duration_seconds']
        rate = self.profile['resolutions']['480p']['credits_per_second']
        self.assertEqual(seconds * rate, 45)

if __name__ == '__main__':
    unittest.main(verbosity=2)