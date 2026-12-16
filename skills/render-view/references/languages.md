# Reading a spec in English and Brazilian Portuguese

Use this workflow when the user requests both languages or the spec already has
`.views/languages/pt-BR.json`. English (en-US) is the source language. The page embeds the
Brazilian Portuguese (pt-BR) translations and remembers the reader’s choice per spec when
local storage is available. The language switch works offline.

## Prepare and translate

1. Finish the exhibits first. Run `render_view.py translations <spec> [--repo <code root>]`
   with the same target and repositories as the build. This creates or extends
   `<spec>/.views/languages/pt-BR.json`. The command extracts English strings and gives
   new entries empty values. The agent supplies the translations. No translation service,
   model installation, or browser extension is required.
2. Read each document and its exhibits for context. Fill the empty values with natural
   Brazilian Portuguese. Keep keys and previously reviewed translations intact. For example,
   `{"Check the order.": "Confira o pedido."}`. Edit this JSON as data. Use plain text.
   Keep the catalog local to the spec. Never copy client text into the skill or upload
   it to a translation service.
3. Match the source’s meaning, including requirements, uncertainty, exceptions and risks.
   Preserve identifiers, amounts, units, timestamps, paths, and product names. Keep
   diagram labels short. Inline links, emphasis, code and IDs can split a sentence into
   several strings. Review the fragments together in the rendered paragraph. A key is shared
   wherever the exact text recurs. For a name that should stay unchanged, use the same text
   as the value. The renderer supplies the common controls from its own catalog.
4. Run `render_view.py build <spec>` and `render_view.py check <spec>`. Repeat extraction and
   translation for any gaps. Blank or missing entries display English and make the check
   fail. Invalid JSON fails the build. The renderer retains old entries locally for reuse
   and embeds only current strings. The original Markdown, code and diffs remain authoritative.

## Check the switch

Switch EN-US → PT-BR → EN-US while reading a section. Verify the outline, folded text, source
links, table headings, diagram labels and controls. Check a narrow screen and both themes.
Confirm that the selected example, comment text, decisions, stable option values and review
progress survive switching. Use an isolated browser session for test answers. Compare
Respond before and after switching back. A language change alone must never answer a question.
When applicable, set `translationNote` in `.views/config.json` to a short Portuguese note about
translation provenance or limitations. It appears in the Portuguese footer.

## Rebuild

`plan` and `build` detect the local catalog. When a source or exhibit changes, rerun
`translations`, fill any new blanks, then rebuild. `check` also detects edits, additions and
removal of the catalog. If a reader reports a translation error, correct the Portuguese
value and rebuild. A request to change the underlying spec still belongs to its owning skill.
