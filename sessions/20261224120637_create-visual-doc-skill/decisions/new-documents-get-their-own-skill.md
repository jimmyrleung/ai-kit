# ADR — New visual documents get their own skill

- **Date:** 2026-12-23
- **Status:** Accepted

## Context

`render-view` turns an existing Markdown document into a page that its owner can review. The owner gave it an idea for a
new document, and got a review page. The page did not fit: a new document needs a purpose, a reader and a form of its
own. It also needs more freedom than one style guide for every page.

## Decision

1. `create-visual-doc` builds a new document from an idea, a topic or rough notes. The HTML file is the document, and no
   Markdown source stands behind it.
2. `render-view` stays for reviews of a spec, a plan, a decision round or a pull request. Its text sends new documents to
   the new skill.
3. The new skill works in this order: interview, references and facts, three directions with a small pilot each, the
   choice of the user, the full build, the checks.
4. It has no house style. The reader and the subject decide the form and the look.

Not chosen: a second mode in `render-view`. It would give one skill two jobs.

## Consequences

- **Positive:** the user compares real pilots before the expensive part. Each document can get its own form.
- **Trade-offs:** more steps and more cost. The first full run on an invented topic took about 104 minutes.
- **Follow-ups:** both skills are about HTML pages, so their descriptions must keep the border clear. The real trigger
  test with `claude -p` is possible after 2027-01-01.
