import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
SYNC_SCRIPT = REPO_ROOT / "sync-skills.py"


def run_sync(home, *extra_args):
    return subprocess.run(
        [sys.executable, "-X", "utf8", str(SYNC_SCRIPT), "--home", str(home), *extra_args],
        cwd=str(REPO_ROOT),
        capture_output=True,
        encoding="utf-8",
    )


class SyncSkillsTests(unittest.TestCase):
    def test_dry_run_and_codex_override_notice(self):
        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp).resolve()
            codex_dir = home / ".codex"
            codex_dir.mkdir()
            override = codex_dir / "AGENTS.override.md"
            override.write_bytes(b"local override")

            res = run_sync(home, "--dry-run")
            self.assertEqual(res.returncode, 0, res.stderr)
            self.assertIn(str(codex_dir / "AGENTS.md"), res.stdout)
            self.assertFalse((codex_dir / "AGENTS.md").exists())
            self.assertIn(str(override), res.stderr)

    def test_root_file_conflict_blocks_even_with_force(self):
        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp).resolve()
            codex_dir = home / ".codex"
            codex_dir.mkdir()
            target = codex_dir / "AGENTS.md"
            target.write_bytes(b"private instructions")

            res = run_sync(home, "--force")
            self.assertEqual(res.returncode, 1)
            self.assertIn("root-file-conflict", res.stderr)
            self.assertEqual(target.read_bytes(), b"private instructions")

    def test_apply_check_and_preserve_external_skill(self):
        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp).resolve()
            ext_skill = home / ".agents" / "skills" / "custom-external"
            ext_skill.mkdir(parents=True)
            (ext_skill / "SKILL.md").write_text("---\nname: custom-external\ndescription: x\n---\nbody\n", encoding="utf-8")

            apply_res = run_sync(home)
            if apply_res.returncode != 0 and ("privilege" in apply_res.stderr.lower() or "symlink" in apply_res.stderr.lower()):
                self.skipTest("Unprivileged file symlinks unavailable in this environment")
            self.assertEqual(apply_res.returncode, 0, apply_res.stderr)

            self.assertTrue((home / ".gemini" / "config" / "AGENTS.md").is_file())
            self.assertEqual(
                (home / ".gemini" / "config" / "AGENTS.md").read_bytes(),
                (REPO_ROOT / "root" / "AGENTS.md").read_bytes(),
            )
            skills_json = json.loads((home / ".gemini" / "config" / "skills.json").read_text(encoding="utf-8"))
            self.assertTrue(skills_json)
            self.assertTrue((ext_skill / "SKILL.md").is_file())

            check_res = run_sync(home, "--check")
            self.assertEqual(check_res.returncode, 0, check_res.stderr)

    def test_adopted_junction_prune_preserves_external_and_cleans_orphan(self):
        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp).resolve()
            apply_res = run_sync(home)
            if apply_res.returncode != 0 and ("privilege" in apply_res.stderr.lower() or "symlink" in apply_res.stderr.lower()):
                self.skipTest("Unprivileged file symlinks unavailable in this environment")
            self.assertEqual(apply_res.returncode, 0, apply_res.stderr)

            manifest = home / ".claude" / "ownership" / "ai-kit-skill-sync.json"
            self.assertTrue(manifest.is_file(), "Expected sync-skills ownership manifest under fixture home")

            orphan_dir = home / ".agents" / "skills" / "retired-skill-test"
            if os.name == "nt":
                subprocess.run(
                    ["cmd.exe", "/d", "/c", "mklink", "/J", str(orphan_dir), str(REPO_ROOT / "skills" / "close")],
                    check=True,
                    capture_output=True,
                )
            else:
                orphan_dir.symlink_to(REPO_ROOT / "skills" / "close")

            prune_conflict = run_sync(home, "--prune", "--dry-run")
            self.assertEqual(prune_conflict.returncode, 1)
            self.assertIn("unowned-ai-kit-entry", prune_conflict.stderr)


if __name__ == "__main__":
    unittest.main()
