"""Offline behavior checks. Run directly from a checkout with Python 3.10+."""
import contextlib
import io
import json
import sys
import tempfile
import unittest
from html.parser import HTMLParser
from pathlib import Path

FIXTURE = Path(__file__).resolve().parent
sys.path.insert(0, str(FIXTURE.parents[2] / "skills/render-view/scripts"))
import render_view as rv


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.markers, self.rows, self.positions = [], [], []
        self.folded = []
        self.in_source = False
        self.text = []
        self.resources = []
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        props = dict(attrs)
        if "data-jump" in props:
            (self.rows if tag == "button" and "style" not in props else self.markers).append(props["data-jump"])
        if "data-at" in props:
            self.positions.append(float(props["data-at"]))
        if "source-block" in props.get("class", "").split():
            self.in_source = True
        if tag in ("script", "img", "link") and ("src" in props or "href" in props):
            self.resources.append(props)

    def handle_endtag(self, tag):
        if tag == "details":
            self.in_source = False

    def handle_data(self, text):
        self.text.append(text)
        if self.in_source:
            self.folded.append(text)


class RenderTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.doc = self.root / "techspec.md"
        self.doc.write_text("# Test\n\n## Job\n\nBatch behavior.\n\n### Limits\n\nLimit 1.\n", encoding="utf-8")
        self.ex = self.root / ".views/exhibits/test.json"
        self.ex.parent.mkdir(parents=True)

    def run_command(self, command):
        with contextlib.redirect_stdout(io.StringIO()):
            return rv.main([command, str(self.root)])

    def build(self, name, **extra):
        exhibit = json.loads((FIXTURE / "exhibits" / (name + ".json")).read_text(encoding="utf-8"))
        exhibit.update(id="test", anchor="job", sources=["job"], **extra)
        self.ex.write_text(json.dumps(exhibit), encoding="utf-8")
        self.assertEqual(0, self.run_command("build"))
        return Page((self.root / ".views/view.html").read_text(encoding="utf-8"))

    def test_replay_and_source_boundaries(self):
        page = self.build("paid-race")
        self.assertEqual(["0", "1", "2"], page.markers)
        self.assertEqual(page.markers, page.rows)
        self.assertEqual([0, 40, 100], page.positions)
        self.assertIn("Batch behavior.", page.folded)
        self.assertIn("Limit 1.", page.text)
        self.assertNotIn("Limit 1.", page.folded)
        self.assertFalse(page.resources)
        self.assertFalse(self.build("paid-race", fold=False).folded)

    def test_sequence_has_no_phantom_divider_step(self):
        page = self.build("save-flow")
        self.assertEqual([str(i) for i in range(6)], page.markers)
        self.assertEqual(page.rows, page.markers)
        self.assertIn("Paid or Void: skip", page.text)

    def test_stale_exhibit_exposes_source(self):
        self.build("paid-race")
        self.assertEqual(0, self.run_command("check"))
        self.doc.write_text("# Test\n\n## Job\n\nChanged behavior.", encoding="utf-8")
        self.assertEqual(1, self.run_command("check"))
        self.run_command("build")
        page = Page((self.root / ".views/view.html").read_text(encoding="utf-8"))
        self.assertIn("Changed behavior.", page.text)
        self.assertFalse(page.folded)

    def test_exhibit_edit_requires_rebuild(self):
        self.build("run-cost")
        data = json.loads(self.ex.read_text(encoding="utf-8"))
        data["data"]["bars"][0]["value"] = 0
        self.ex.write_text(json.dumps(data), encoding="utf-8")
        self.assertEqual(1, self.run_command("check"))
        self.run_command("build")
        self.assertEqual(0, self.run_command("check"))
        self.ex.unlink()
        self.assertEqual(1, self.run_command("check"))

    def test_invalid_cases_leave_source_available(self):
        for name, data in [
            ("paid-race", {"steps": [{"text": "Pay"}], "lanes": [{"label": "Job", "events": []}]}),
            ("preview", {"screens": [{"id": "a", "title": "A", "actions": [{"label": "Next", "to": "b"}]}]}),
            ("run-cost", {"bars": [{"value": -1, "label": "Duration"}]}),
            ("eligibility", {"cases": [{"label": "Unpaid"}]}),
            ("approaches", {"rows": [{"label": "Reads", "before": "One"}]}),
        ]:
            with self.subTest(name=name):
                self.assertFalse(self.build(name, data=data).folded)
                self.assertEqual(1, self.run_command("check"))

    def test_controls_and_labels_remain_data(self):
        payload = '<script src="fake.js"></script>'
        page = self.build("eligibility", data={"cases": [{"label": payload, "result": "Skip"}]})
        self.assertIn(payload, page.text)
        self.assertFalse(page.resources)


if __name__ == "__main__":
    unittest.main()
