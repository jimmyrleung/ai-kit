## [2026-12-24] — create-visual-doc: first version, then the balance between beautiful and useful

**Summary:** The skill is written and tested, its pages flow in two languages and two themes, and the owner now wants them more useful and less big.

**Next:** Start here: read `specs/tweak-create-visual-docs/prompt.md`, a local file of the owner. Open the two pages that the owner finds more useful, both copies beside the prompt (`a-line.html` and `b-pager.html`), and pilot F. Say for each page what its reader can do with it. Then agree with the owner which rules of the skill change. The numbers are in [SUMMARY.md](SUMMARY.md), under "Measured for the next session".

Suspects in the text of the skill. The numbers support 1 and 2. Nobody has tested 3 to 5:

1. "On a shared screen, text and figures grow with the window." This makes the reading text big.
2. The limits of 120 and 100 words. A page that the owner finds more useful has 653 and 116.
3. "One large figure", "full width", and a space that makes each idea "feel like a new screen".
4. No glossary, and no other place to look up a name again.
5. No check, before the choice, that asks if a pilot helps its reader to do the job.

The owner does not want one standard layout. Keep the freedom of form, and write down what to avoid.

**Blockers:** None for this step. The full build of the real guide waits for it. Its own record is in the private knowledge base.

**Didn't work:** Everything on one screen. Pictures from everyday life for engineers. Counting the things to click. The trigger test with `claude -p`: the usage limit blocks it until 2027-01-01 00:00 UTC.

**Artifacts:** [SKILL.md](../../skills/create-visual-doc/SKILL.md), [forms and figures](../../skills/create-visual-doc/references/forms.md), [languages and themes](../../skills/create-visual-doc/references/languages-and-themes.md), decisions: [own skill](decisions/new-documents-get-their-own-skill.md), [flow](decisions/the-page-flows.md), [languages and themes](decisions/two-languages-and-two-themes.md).

**Before a commit:** `specs/tweak-create-visual-docs/prompt.md` has paths of a private knowledge base, and this repository is public. After the commit, install the skill with `uv run --no-project python sync-skills.py`.
