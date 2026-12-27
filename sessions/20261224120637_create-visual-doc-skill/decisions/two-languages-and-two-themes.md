# ADR — Every visual document has two languages and two themes in one file

- **Date:** 2026-12-24
- **Status:** Accepted

## Context

The owner wants every document in English (en-US) and Brazilian Portuguese (pt-BR), and in a light and a dark theme, as
`render-view` has it. `render-view` translates with a catalog of text pieces. This fits pages that a program builds from
Markdown. It splits a sentence at each bold word, and a page that is built by hand would need its own lookup.

## Decision

1. Every document is complete in both languages and both themes, without being asked.
2. Both versions of each text stand in the page, side by side in the code, with `lang`. CSS hides one of them.
3. Each color has one name with two values, `light-dark(light, dark)`. The system decides on the first visit, and the page
   remembers the choice. Print uses the light theme.
4. A pilot has both themes and one language, because the choice is about the look.
5. Code, commands, error messages and messages to other people stay in their own language.

The tested code is in [languages and themes](../../../skills/create-visual-doc/references/languages-and-themes.md).

## Consequences

- **Positive:** a switch keeps the place on the page, the open parts, the typed values and the step of a figure. One file
  works offline, without a build.
- **Trade-offs:** each text is in the file two times, and the writing takes longer. A script that reads a text needs
  `innerText`, because `textContent` returns both versions.
- **Follow-ups:** `scripts/check-languages.js` finds texts with only one version. It cannot judge the language, so a person
  who speaks Portuguese must read each document. Nobody except the agent has done this yet.
