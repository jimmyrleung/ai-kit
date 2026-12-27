# Languages and themes

Every document is complete in English (`en-US`) and Brazilian Portuguese (`pt-BR`), and in Light, Dark and
System (`Auto`) themes. One offline file holds everything. Two switches in the slim top bar change them, and
the page remembers both choices in `localStorage`.

A pilot may carry only the opening language until a direction is chosen, while still implementing both
themes. When a pilot is single-language, leave out the language switch, its `localStorage` read in `<head>`,
and the `lang` hiding rule so a saved preference from another document cannot hide all text.

## The switches

Place this first in `<head>` so the page opens directly in the saved language and theme without flashing.
`lang` on `<html>` sets the opening language.

```html
<script>
  try {
    const { 'visual-doc-language': language, 'visual-doc-theme': theme } = localStorage;
    if (language === 'en-US' || language === 'pt-BR') document.documentElement.lang = language;
    if (theme === 'light' || theme === 'dark' || theme === 'system') document.documentElement.dataset.theme = theme;
  } catch {}
</script>
```

Core styles:

```css
:root { color-scheme: light dark; --page: light-dark(#f7f8fa, #0d1117); --text: light-dark(#151b26, #edf2f7); }
:root[data-theme="light"] { color-scheme: light; }
:root[data-theme="dark"] { color-scheme: dark; }
@media print { :root, :root[data-theme] { color-scheme: light; } }
:root[lang="en-US"] [lang="pt-BR"], :root[lang="pt-BR"] [lang="en-US"] { display: none !important; }
.switch { display: flex; margin: 0; padding: 0; border: 0; }
.switch legend { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.switch input { position: absolute; opacity: 0; }
.switch label > span { cursor: pointer; }
.switch input:checked + span { background: var(--text); color: var(--page); }
.switch input:focus-visible + span { outline: 2px solid var(--text); }
```

In the slim top bar:

```html
<fieldset class="switch"><legend><span lang="en-US">Language</span><span lang="pt-BR">Idioma</span></legend>
  <label><input type="radio" name="language" value="en-US"><span>EN</span></label>
  <label><input type="radio" name="language" value="pt-BR"><span>PT</span></label></fieldset>
<fieldset class="switch"><legend><span lang="en-US">Theme</span><span lang="pt-BR">Tema</span></legend>
  <label><input type="radio" name="theme" value="system"><span><b lang="en-US">Auto</b><b lang="pt-BR">Auto</b></span></label>
  <label><input type="radio" name="theme" value="light"><span><b lang="en-US">Light</b><b lang="pt-BR">Claro</b></span></label>
  <label><input type="radio" name="theme" value="dark"><span><b lang="en-US">Dark</b><b lang="pt-BR">Escuro</b></span></label></fieldset>
```

Helper for scripted DOM generation:

```js
const root = document.documentElement;
const both = ([en, pt], tag = 'span') => `<${tag} lang="en-US">${en}</${tag}><${tag} lang="pt-BR">${pt}</${tag}>`;
```

Switching without scroll jumps, while syncing dynamic text (title, search placeholders, tooltips, dynamic
SVG labels):

```js
const titles = { 'en-US': 'Guide title', 'pt-BR': 'Título do guia' };

function syncDynamicLanguage(language) {
  document.title = titles[language];
  document.querySelectorAll('[data-placeholder-en][data-placeholder-pt]').forEach(el => {
    el.placeholder = el.dataset[language === 'pt-BR' ? 'placeholderPt' : 'placeholderEn'];
  });
}

function switchLanguage(language) {
  const seen = [...document.body.querySelectorAll(`[lang="${root.lang}"]`)].find(el => el.getBoundingClientRect().bottom > 80);
  const twin = seen && [seen.nextElementSibling, seen.previousElementSibling].find(el => el?.getAttribute('lang') === language);
  const top = seen?.getBoundingClientRect().top;
  root.lang = language;
  syncDynamicLanguage(language);
  if (twin) scrollBy({ top: twin.getBoundingClientRect().top - top, behavior: 'instant' });
}

syncDynamicLanguage(root.lang);
document.querySelectorAll('.switch input').forEach(input => {
  input.checked = input.value === (input.name === 'language' ? root.lang : root.dataset.theme ?? 'system');
});
document.addEventListener('change', ({ target: { name, value } }) => {
  if (name === 'language') switchLanguage(value);
  else if (name === 'theme') root.dataset.theme = value;
  else return;
  try { localStorage.setItem(`visual-doc-${name}`, value); } catch {}
});
```

Three common traps:

- **Scroll jump on switch:** use `scroll-margin-top` on anchor sections rather than `scroll-padding-top` on
  `html`.
- **Stale placeholders and tooltips:** `<input placeholder>` and dynamic JS popovers cannot hold child
  `<span lang>` nodes — always sync them via `data-placeholder-en` / `data-placeholder-pt` (and re-render any
  active popover or scripted SVG label) inside `syncDynamicLanguage()`.
- **Descendant `span` selectors:** write `.group > span`, not `.group span`, so styles do not collide with
  language wrapper spans.

## Write both languages naturally

- **Keep both versions in the DOM and toggle with CSS** so switching preserves scroll position, typed
  inputs, simulator steps and active selections. In SVG, use `both(text, 'tspan')` or paired `<g lang>`.
- **Write idiomatic Brazilian tech Portuguese**, not stiff word-by-word translation. Keep English terms
  Brazilian engineers naturally use at work: deploy, merge, pull request, stack, pod, label, runbook,
  commit, pipeline.
- **Keep unchanged in both languages:** CLI commands, code blocks, exact error strings, product/tool names,
  UI button labels of external tools, and outreach messages written in the recipient's language.
- **Size SVG labels for the longer language:** Portuguese labels can run 30–60% longer than English
  ("database" → "banco de dados"). Check SVG bounding boxes in both languages.
- **Use `innerText` when copying visible text** (never `textContent`, which concatenates both hidden and
  visible languages).

## Design both themes with equal craft

One theme may inspire the visual mood, and the other gets the exact same polish. Keep silhouettes, icons,
typography and semantic color meanings consistent across both themes via CSS tokens (`light-dark(light, dark)`
or `[data-theme]` overrides).

| In Dark mode | In Light mode |
| --- | --- |
| Luminous accent strokes and controlled glow on the active element only | Richer, darker accents meeting ≥4.5:1 contrast for text and labels |
| Deep layered surfaces with subtle hairline borders and soft radial stage wash | Crisp drafting/paper surfaces with subtle elevation drop-shadows and gentle tinted fills |
| Bright travelling signal packets with soft halo | High-contrast colored packets along clean dark/muted rails |
| High-contrast dark code wells | Clean dark or high-contrast tinted code blocks (≥4.5:1 token contrast) |

- Dim inactive diagram parts with explicit muted surface/ink tokens rather than low `opacity`, so labels stay
  legible on white paper and dark slate alike.
- Redraw `<canvas>` elements on theme `change` if used. Printing always forces Light mode.
