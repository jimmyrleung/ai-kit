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

    def test_local_catalog_round_trip_and_freshness(self):
        self.doc.write_text("# Checkout\n\n## Risks\n\nUse `OrderId`.\n", encoding="utf-8")
        catalog = self.root / rv.CATALOG
        view = self.root / ".views/view.html"
        self.assertEqual(0, self.run_command("build"))
        self.assertNotIn('id="view-language"', view.read_text(encoding="utf-8"))
        self.assertFalse(catalog.exists())
        self.assertEqual(0, self.run_command("translations"))
        self.assertEqual(1, self.run_command("check"))
        entries = json.loads(catalog.read_text(encoding="utf-8"))
        self.assertEqual({"Checkout", "Risks", "Use"}, entries.keys())
        self.assertEqual(0, self.run_command("build"))
        self.assertEqual(1, self.run_command("check"))
        entries.update(Checkout="Finalização", Risks="Riscos", Use="Use", Obsolete="unused secret")
        catalog.write_text(json.dumps(entries), encoding="utf-8")
        self.assertEqual(0, self.run_command("build"))
        self.assertEqual(0, self.run_command("check"))
        html = view.read_text(encoding="utf-8")
        self.assertIn('id="view-language"', html)
        self.assertIn("Finalização", html)
        self.assertIn("Comentar em Riscos", html)
        self.assertNotIn("unused secret", html)
        self.assertFalse(Page(html).resources)
        entries["Checkout"] = "Pagamento"
        catalog.write_text(json.dumps(entries), encoding="utf-8")
        self.assertEqual(1, self.run_command("check"))
        self.assertEqual(0, self.run_command("build"))
        self.assertEqual(0, self.run_command("check"))
        catalog.unlink()
        self.assertEqual(1, self.run_command("check"))

    def test_translation_updates_keep_existing_entries(self):
        self.build("paid-race")
        self.run_command("translations")
        catalog = self.root / rv.CATALOG
        entries = json.loads(catalog.read_text(encoding="utf-8"))
        self.assertIn("Customer pays", entries)
        entries["Customer pays"] = "Cliente paga"
        catalog.write_text(json.dumps(entries), encoding="utf-8")
        self.doc.write_text("# Test\n\n## Job\n\nNew text.\n", encoding="utf-8")
        self.run_command("translations")
        merged = json.loads(catalog.read_text(encoding="utf-8"))
        self.assertEqual("Cliente paga", merged["Customer pays"])
        self.assertEqual("", merged["New text."])
        self.assertEqual("", merged["Batch behavior."])
        self.assertNotIn("Cliente paga", self.doc.read_text(encoding="utf-8"))

    def test_catalog_is_data_and_invalid_inputs_preserve_view(self):
        self.run_command("translations")
        catalog = self.root / rv.CATALOG
        attack = '</script><script src="unexpected.js"></script>'
        catalog.write_text(json.dumps({"Test": attack}), encoding="utf-8")
        self.assertEqual(0, self.run_command("build"))
        view = self.root / ".views/view.html"
        html = view.read_text(encoding="utf-8")
        self.assertNotIn(attack, html)
        self.assertFalse(Page(html).resources)
        for invalid in ["{", "[]", '{"Test": 42}', '{"Test": null}']:
            with self.subTest(invalid=invalid), contextlib.redirect_stderr(io.StringIO()):
                catalog.write_text(invalid, encoding="utf-8")
                self.assertEqual(2, self.run_command("build"))
                self.assertEqual(2, self.run_command("translations"))
                self.assertEqual(invalid, catalog.read_text(encoding="utf-8"))
                self.assertEqual(html, view.read_text(encoding="utf-8"))

    def test_translatable_code_pins_and_literal_code(self):
        language = rv.Language(self.root, prepare=True)
        language.feed('<pre><code><span>literal</span><span class="pin"><b>Title</b>'
                      'Explain <code>name</code></span><span>untouched</span></code></pre>')
        self.assertEqual({"Title", "Explain"}, language.missing.keys())

    def test_controls_and_labels_remain_data(self):
        payload = '<script src="fake.js"></script>'
        page = self.build("eligibility", data={"cases": [{"label": payload, "result": "Skip"}]})
        self.assertIn(payload, page.text)
        self.assertFalse(page.resources)

    def journey(self, *chapters):
        plan = self.ex.with_name("review.json")
        plan.write_text(json.dumps({"type": "journey", "doc": self.doc.name,
                                    "data": {"chapters": chapters}}), encoding="utf-8")
        self.assertEqual(0, self.run_command("build"))
        return (self.root / ".views/view.html").read_text(encoding="utf-8")

    def test_journey_keeps_one_live_figure_and_original_source_order(self):
        self.build("open-qs")
        html = self.journey(
            {"question": "How many?", "point": "One.", "sources": ["limits"]},
            {"question": "Which job?", "show": "test", "sources": ["job"]})
        self.assertEqual(1, html.count('data-exhibit="test"'))
        self.assertEqual(1, html.count('data-slot="test"'))
        self.assertEqual(1, html.count('data-decision="dec-test-Q1"'))
        self.assertIn('data-origin="job"', html)
        self.assertLess(html.index("How many?"), html.index("Which job?"))
        self.assertLess(html.index("Batch behavior."), html.index("Limit 1."))
        self.assertIn('href="#techspec__limits"', html)
        self.assertIn('id="techspec__journey__2"', html)
        self.assertEqual(0, self.run_command("check"))
        self.ex.with_name("review.json").unlink()
        self.assertEqual(1, self.run_command("check"))

    def test_stale_journey_exposes_new_unreferenced_material(self):
        self.build("run-cost")
        self.journey({"question": "Cost?", "show": "test", "sources": ["job"]})
        self.doc.write_text(self.doc.read_text() + "\n## Risk\n\nNew risk.\n", encoding="utf-8")
        self.assertEqual(0, self.run_command("build"))
        self.assertEqual(1, self.run_command("check"))
        html = (self.root / ".views/view.html").read_text(encoding="utf-8")
        self.assertNotIn('class="journey"', html)
        self.assertIn("New risk.", Page(html).text)

    def test_invalid_journey_falls_back_without_losing_evidence(self):
        self.build("run-cost")
        base = {"question": "What changed?", "show": "test", "sources": ["job"]}
        for change in [{"sources": []}, {"sources": ["missing"]}, {"sources": [{}]},
                       {"show": "missing"}, {"more": ["test"]}, {"more": "test"},
                       {"question": ""}, {"show": "review"}]:
            with self.subTest(change=change):
                html = self.journey(base | change)
                self.assertNotIn('class="journey"', html)
                self.assertIn("Batch behavior.", Page(html).text)
                self.assertEqual(1, self.run_command("check"))
        self.assertNotIn('class="journey"', self.journey(base, base))

    def test_build_reports_guided_and_missing_visual_fallback(self):
        self.build("run-cost")
        self.journey({"question": "Cost?", "show": "test", "sources": ["job"]})
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            self.assertEqual(0, rv.main(["build", str(self.root)]))
        self.assertIn("1/1 guided documents", output.getvalue())
        # The document title has an anchor but no section body to host an exhibit.
        data = json.loads(self.ex.read_text(encoding="utf-8"))
        data["anchor"] = "test"
        self.ex.write_text(json.dumps(data), encoding="utf-8")
        with contextlib.redirect_stdout(output):
            self.assertEqual(0, rv.main(["build", str(self.root)]))
        self.assertIn("techspec.md: section layout", output.getvalue())
        self.assertIn("could not display: test", output.getvalue())
        self.assertEqual(1, self.run_command("check"))

    def test_chapter_translation_and_escaping(self):
        self.build("run-cost")
        point = '<script src="bad.js"></script>'
        html = self.journey({"question": "Why recheck?", "point": point, "more": ["test"], "sources": ["job"]})
        self.assertFalse(Page(html).resources)
        self.assertIn('class="chapter-more"', html)
        self.assertEqual(0, self.run_command("translations"))
        catalog = json.loads((self.root / rv.CATALOG).read_text(encoding="utf-8"))
        self.assertIn("Why recheck?", catalog)
        self.assertIn(point, catalog)
        self.assertNotIn("Review open items", catalog)

    def test_grouped_scenario_only_accepts_explicit_complete_pairs(self):
        page = self.build("eligibility")
        self.assertIn("Send overdue notice", page.text)
        data = json.loads(self.ex.read_text())["data"]
        for rows in (data["cases"][:-1], data["cases"] + data["cases"][:1]):
            self.assertFalse(self.build("eligibility", data=data | {"cases": rows}).folded)
            self.assertEqual(1, self.run_command("check"))

    def test_experiment_validates_each_case_and_escapes_text(self):
        data = json.loads((FIXTURE / "exhibits/payment-window.json").read_text(encoding="utf-8"))["data"]
        case = data["cases"][0]
        case["why"] = '<script src="unexpected.js"></script>'
        page = self.build("payment-window", data=data)
        self.assertIn(case["why"], page.text)
        self.assertFalse(page.resources)
        self.assertEqual(3, page.text.count("Second check"))
        for change in ({"after": 3}, {"after": True}, {"label": data["cases"][1]["label"]},
                       {"states": ["One"]}, {"results": [{"text": "Skip"}]}, {"why": ""}):
            with self.subTest(change=change):
                invalid = data | {"cases": [case | change, *data["cases"][1:]]}
                self.assertFalse(self.build("payment-window", data=invalid).folded)
                self.assertEqual(1, self.run_command("check"))

    def test_followup_links_and_challenge_survive_translation(self):
        spec = self.root / "requirements.md"
        spec.write_text("# Spec\n\n## Promise\n\nNo duplicates.\n", encoding="utf-8")
        path = self.ex.with_name("review.json")
        chapter = {"question": "What if the job restarts?", "point": "One email was sent.",
                   "takeaway": "It could send twice.", "challenge": "Test the restart.", "sources": ["promise"]}
        link = {"doc": "techspec.md", "label": "Check the design"}
        plan = {"type": "journey", "doc": spec.name, "data": {"chapters": [chapter], "next": link}}
        path.write_text(json.dumps(plan), encoding="utf-8")
        self.assertEqual(0, self.run_command("build"))
        html = (self.root / ".views/view.html").read_text(encoding="utf-8")
        self.assertIn('class="chapter-action" href="#techspec"', html)
        self.assertEqual(0, self.run_command("translations"))
        catalog = json.loads((self.root / rv.CATALOG).read_text(encoding="utf-8"))
        self.assertIn(chapter["challenge"], catalog)
        self.assertIn(chapter["takeaway"], catalog)
        self.doc.unlink()
        self.assertEqual(0, self.run_command("build"))
        self.assertNotIn('class="journey"', (self.root / ".views/view.html").read_text(encoding="utf-8"))

    def test_topology_scenarios_toggle_hud_code_sync_and_validation(self):
        diff_ex = self.ex.with_name("patch.json")
        diff_ex.write_text(json.dumps({
            "id": "patch", "doc": "techspec.md", "anchor": "limits", "sources": ["limits"],
            "type": "diff", "title": "Save patch",
            "data": {"lang": "ts", "before": "send(a)\nmarkSaved()", "after": "send(a)\nflagPending()\nmarkSaved()"},
        }), encoding="utf-8")
        payload = '<script src="evil.js"></script>'
        topo = {
            "id": "test", "doc": "techspec.md", "anchor": "job", "sources": ["job"],
            "type": "topology", "title": "Save topology",
            "data": {
                "zones": [
                    {"id": "ui", "label": "UI Layer", "tone": "ui"},
                    {"id": "api", "label": "Remote API", "tone": "api"},
                ],
                "nodes": [
                    {"id": "form", "zone": "ui", "label": "Form", "sub": "handleSave()", "detail": payload},
                    {"id": "sms", "zone": "api", "label": "SMS API", "sub": "POST /sms"},
                ],
                "codeExhibit": "patch",
                "toggle": {"label": "Keep retry flag", "default": True},
                "scenarios": [
                    {
                        "id": "fail", "label": "SMS fails",
                        "steps": [
                            {
                                "from": "form", "to": "sms", "label": "Send SMS", "tone": "risk", "kind": "fail",
                                "detail": "Request rejected; flag kept.",
                                "state": {"pending": {"value": "true", "tone": "warn"}},
                                "lines": "2",
                                "pin": {"tone": "risk", "title": "Flag", "text": "Arms retry."},
                            },
                            {
                                "from": "sms", "to": "form", "label": "Retry ok", "tone": "ok", "kind": "reply",
                                "detail": "Retry succeeds.",
                                "state": {"pending": {"value": "false", "tone": "ok"}},
                                "lines": "3",
                            },
                        ],
                        "offSteps": [
                            {
                                "from": "form", "to": "sms", "label": "Send SMS", "tone": "risk", "kind": "fail",
                                "detail": "Flag lost without mitigation.",
                                "state": {"pending": {"value": "lost", "tone": "risk"}},
                            }
                        ],
                    }
                ],
            },
        }
        self.ex.write_text(json.dumps(topo), encoding="utf-8")
        self.assertEqual(0, self.run_command("build"))
        html = (self.root / ".views/view.html").read_text(encoding="utf-8")
        page = Page(html)
        self.assertFalse(page.resources)
        self.assertIn(payload, page.text)
        self.assertIn('data-code-exhibit="patch"', html)
        self.assertIn('data-tp-toggle', html)
        self.assertIn('class="state-hud"', html)
        self.assertIn('data-line="2"', html)
        self.assertIn("Arms retry.", page.text)
        self.assertEqual(0, self.run_command("check"))
        self.assertEqual(0, self.run_command("translations"))
        catalog = json.loads((self.root / rv.CATALOG).read_text(encoding="utf-8"))
        self.assertIn("Request rejected; flag kept.", catalog)
        self.assertIn("Arms retry.", catalog)
        for chrome in ("Live state", "Playback speed", "Click a node to inspect", "Synced code:"):
            self.assertNotIn(chrome, catalog)
        for bad in (
            {"zones": [], "nodes": topo["data"]["nodes"], "steps": topo["data"]["scenarios"][0]["steps"]},
            {"zones": topo["data"]["zones"], "nodes": [{"id": "a", "zone": "missing", "label": "A"}], "steps": [{"from": "a", "to": "a", "label": "go"}]},
            {"zones": topo["data"]["zones"], "nodes": topo["data"]["nodes"], "steps": [{"from": "form", "to": "ghost", "label": "go"}]},
            {"zones": topo["data"]["zones"], "nodes": topo["data"]["nodes"], "steps": [{"from": "form", "to": "sms", "label": "go", "lines": "bad"}]},
        ):
            with self.subTest(bad=bad):
                self.ex.write_text(json.dumps(topo | {"data": bad}), encoding="utf-8")
                self.assertEqual(0, self.run_command("build"))
                self.assertEqual(1, self.run_command("check"))

    def test_states_simulator_validates_coverage_and_translates(self):
        base = {
            "id": "test", "doc": "techspec.md", "anchor": "job", "sources": ["job"],
            "type": "states", "title": "Card modes",
            "data": {
                "initial": "none",
                "grid": [["none", "saved", "blocked"]],
                "states": [
                    {"id": "none", "tone": "neutral"},
                    {"id": "saved", "tone": "ok"},
                    {"id": "blocked", "tone": "risk"},
                ],
                "transitions": [
                    {"from": "none", "to": "saved", "label": "cards ok"},
                    {"from": "none", "to": "blocked", "label": "error"},
                ],
                "simulator": {
                    "inputs": [
                        {"id": "method", "label": "Method", "options": [{"value": "cc", "label": "CC"}, {"value": "po", "label": "PO"}]},
                        {"id": "wallet", "label": "Wallet", "options": [{"value": "ok", "label": "OK"}, {"value": "err", "label": "Error"}]},
                    ],
                    "rules": [
                        {
                            "when": {"method": "po"}, "state": "none", "tone": "neutral", "badge": "Non-CC",
                            "fields": [{"label": "Save", "value": "Existing rules", "tone": "ok"}],
                            "why": "Wallet query skipped for PO.",
                        },
                        {
                            "when": {"method": "cc", "wallet": "ok"}, "state": "saved", "tone": "ok", "badge": "Saved tiles",
                            "why": "Cards loaded cleanly.",
                        },
                        {
                            "when": {"method": "cc", "wallet": "err"}, "state": "blocked", "tone": "risk", "badge": "Blocked",
                            "why": "Cannot verify cardId on wallet failure.",
                        },
                    ],
                },
            },
        }
        self.ex.write_text(json.dumps(base), encoding="utf-8")
        self.assertEqual(0, self.run_command("build"))
        html = (self.root / ".views/view.html").read_text(encoding="utf-8")
        self.assertIn('class="sim-deck"', html)
        self.assertIn("Wallet query skipped for PO.", Page(html).text)
        self.assertEqual(0, self.run_command("check"))
        self.assertEqual(0, self.run_command("translations"))
        catalog = json.loads((self.root / rv.CATALOG).read_text(encoding="utf-8"))
        self.assertIn("Wallet query skipped for PO.", catalog)
        for chrome in ("Inputs", "Outcome", "Rule"):
            self.assertNotIn(chrome, catalog)
        incomplete = json.loads(json.dumps(base))
        incomplete["data"]["simulator"]["rules"].pop()
        self.ex.write_text(json.dumps(incomplete), encoding="utf-8")
        self.assertEqual(0, self.run_command("build"))
        self.assertEqual(1, self.run_command("check"))
        bad_state = json.loads(json.dumps(base))
        bad_state["data"]["simulator"]["rules"][0]["state"] = "unknown"
        self.ex.write_text(json.dumps(bad_state), encoding="utf-8")
        self.assertEqual(0, self.run_command("build"))
        self.assertEqual(1, self.run_command("check"))

    def test_diff_pins_and_graph_exhibit_host(self):
        diff_ex = self.ex.with_name("patch.json")
        diff_ex.write_text(json.dumps({
            "id": "patch", "doc": "techspec.md", "anchor": "limits", "sources": ["limits"],
            "type": "diff", "title": "Provider fix",
            "data": {
                "lang": "ts",
                "before": "if (loading) return spin()",
                "after": "if (isError) return retry()\nif (loading) return spin()",
                "pins": [{"line": 1, "tone": "ok", "title": "Error first", "text": "Prevents stuck spinner."}],
            },
        }), encoding="utf-8")
        graph_ex = {
            "id": "test", "doc": "techspec.md", "anchor": "job", "sources": ["job"],
            "type": "graph", "title": "Blast radius",
            "data": {
                "initial": "ppf",
                "grid": [["pay", "ppf"]],
                "nodes": [
                    {"id": "pay", "label": "PaymentSection", "mark": "changed"},
                    {"id": "ppf", "label": "PaymentProviderForm", "mark": "shared", "exhibit": "patch"},
                ],
                "edges": [{"from": "pay", "to": "ppf"}],
            },
        }
        self.ex.write_text(json.dumps(graph_ex), encoding="utf-8")
        self.assertEqual(0, self.run_command("build"))
        html = (self.root / ".views/view.html").read_text(encoding="utf-8")
        self.assertIn('class="dg-exhibit-host"', html)
        self.assertIn('data-exhibit-ref="patch"', html)
        self.assertIn('data-initial="ppf"', html)
        self.assertIn('data-kind="graph"', html)
        self.assertIn('class="has-ex-dot"', html)
        self.assertIn("Prevents stuck spinner.", Page(html).text)
        self.assertEqual(0, self.run_command("check"))
        self.assertEqual(0, self.run_command("translations"))
        catalog = json.loads((self.root / rv.CATALOG).read_text(encoding="utf-8"))
        self.assertIn("Prevents stuck spinner.", catalog)
        self.assertNotIn("Click a marked node to view its code or diff", catalog)


if __name__ == "__main__":
    unittest.main()
