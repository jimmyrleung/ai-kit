## 2026-12-16 — Guided reviews in render-view

**Summary:** The user accepted the connected spec, techspec and decision walkthroughs for a trial, and both local skill installations resolve to the updated checkout.

**Next:** Use render-view on the next real spec, techspec, decision round or large PR. Check whether the reader can explain the change, identify a risk and name the evidence needed to approve it before opening Read. Note where the explanation loses them. Check the final layout in both themes and a narrow viewport.

**Blockers:** None. The work remains local and uncommitted. Preserve the new untracked guide and fixture inputs. The user handles local commits and pushes.

**Didn't work:** Adding visuals to every section and later regrouping them under questions still left the reader to connect the evidence. Removing too much context made that harder. The final browser pass was incomplete. Automated interaction checks passed.

**Artifacts:** [Summary](SUMMARY.md), [skill](../../skills/render-view/SKILL.md), [journey guide](../../skills/render-view/references/journeys.md), [fixture setup](../../specs/render-view-redesign/fixture/README.md), [tests](../../specs/render-view-redesign/fixture/test_render_view.py). Local previews are in `specs/render-view-redesign/fixture/.views/` as `spec.html`, `view.html` and `decisions.html`. To recreate a particular entry page, build the corresponding Markdown file with `--repo .` and `--out` pointing to its preview path.
