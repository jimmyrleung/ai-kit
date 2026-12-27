# Languages and themes

Every presentation is complete in English (`en-US`) and Brazilian Portuguese (`pt-BR`), and in Light, Dark
and System (`Auto`) themes, inside one offline HTML file. Two compact switches in the slim edge bar control
them, and the deck remembers both choices in `localStorage`.

A pilot may carry only the opening language until a stage direction is chosen, while still implementing
both themes. When a pilot is single-language, leave out the language switch, its `localStorage` read in
`<head>`, and the `lang` hiding rule so a saved preference from another file cannot hide all text.

## The switches

Place this first in `<head>` so the presentation opens directly in the saved language and theme without
flashing. `lang` on `<html>` sets the opening language.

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
:root { color-scheme: light dark; --stage: light-dark(#f8f9fc, #0a0d14); --text: light-dark(#141926, #f1f4fb); }
:root[data-theme="light"] { color-scheme: light; }
:root[data-theme="dark"] { color-scheme: dark; }
@media print { :root, :root[data-theme] { color-scheme: light; } }
:root[lang="en-US"] [lang="pt-BR"], :root[lang="pt-BR"] [lang="en-US"] { display: none !important; }
.switch { display: flex; margin: 0; padding: 0; border: 0; }
.switch legend { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.switch input { position: absolute; opacity: 0; }
.switch label > span { cursor: pointer; }
.switch input:checked + span { background: var(--text); color: var(--stage); }
.switch input:focus-visible + span { outline: 2px solid var(--text); }
```

In the slim edge bar:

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

Switching mid-presentation without losing the active beat, reveal step or Q&A toggle:

```js
const titles = { 'en-US': 'Presentation title', 'pt-BR': 'Título da apresentação' };

function syncDynamicLanguage(language) {
  document.title = titles[language];
  document.querySelectorAll('[data-placeholder-en][data-placeholder-pt]').forEach(el => {
    el.placeholder = el.dataset[language === 'pt-BR' ? 'placeholderPt' : 'placeholderEn'];
  });
}

function switchLanguage(language) {
  root.lang = language;
  syncDynamicLanguage(language);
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

## Write both languages for the stage

- **Keep headlines punchy in both languages:** Brazilian Portuguese often runs 20–40% longer than English.
  Write tight, natural Portuguese stage headlines rather than literal translations that wrap to three lines
  and push diagrams off the viewport.
- **Keep tech terms natural:** keep words Brazilian teams use in meetings (deploy, merge, pull request,
  stack, pipeline, webhook, pod) and keep code, commands, error strings and product names unchanged.
- **Test SVG bounds in both languages:** verify every stage diagram at `1366×768` in both `en-US` and
  `pt-BR` so longer Portuguese labels never clip or break beat fit.
- **Sync off-stage notes and jump overview:** both the beat overview (`G`) and optional speaker notes (`N`)
  must contain complete `en-US` and `pt-BR` versions.

## Design both themes for projection and screen-share

Dark mode often feels dramatic for demos and engineering talks; Light mode is essential for bright meeting
rooms, projectors and print handouts. Design both with equal care:

| In Dark mode | In Light mode |
| --- | --- |
| Rich deep canvas, luminous active strokes and controlled radial glow | Crisp bright canvas, high-contrast ink (≥4.5:1) and darker saturated accents |
| Bright travelling signal packets with soft halo | Bold colored packets on clean muted rails so they pop on projectors |
| Subtle elevated cards with hairline borders | Clean subtle drop-shadows and soft tinted fills |

- Use explicit color tokens for inactive/dimmed parts instead of low `opacity` so faded diagram layers
  remain legible on bright conference-room screens.
- Printing always forces Light mode and expands every beat cleanly as handout pages.
