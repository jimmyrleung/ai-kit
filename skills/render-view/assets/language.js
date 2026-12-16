// Localize the original nodes in place. Never rebuild forms or translate reader input.
function setupLanguage(manifest) {
  "use strict";
  const picker = document.getElementById("view-language");
  if (!picker) return { t: text => text, listen() {}, start() {}, fit() {} };

  const { words, attributes } = JSON.parse(document.getElementById("view-translations").textContent);
  const key = manifest.viewKey + ":language";
  const englishTitle = document.title;
  const listeners = [];
  const bindings = [];
  const known = text => Object.prototype.hasOwnProperty.call(words, text);
  const t = text => picker.value === "pt-BR" && known(text) ? words[text] : text;
  function listen(callback) {
    listeners.push(callback);
  }

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const original = node.data;
    const text = original.trim();
    if (!known(text)) continue;
    const el = node.parentElement;
    if (el.closest("script, style, textarea, [translate=no], #view-language, .translation-note, .idref, .cid")) continue;
    if (el.closest("code, pre") && !el.closest(".pin") || el.closest(".pin code")) continue;
    bindings.push(() => { node.data = original.replace(text, () => t(text)); });
  }
  for (const attr of attributes) {
    document.querySelectorAll("[" + attr + "]").forEach(el => {
      const value = el.getAttribute(attr);
      if (known(value)) bindings.push(() => el.setAttribute(attr, t(value)));
    });
  }

  // Only visible SVGs can be measured. Recheck on navigation and on opening a disclosure.
  function fit(root) {
    if (!root) return;
    root.querySelectorAll("svg .actor text, svg [data-node] text, svg [data-tp-node] text, svg .note text").forEach(label => {
      const rect = label.parentNode.querySelector("rect");
      if (!rect) return;
      label.removeAttribute("textLength");
      label.removeAttribute("lengthAdjust");
      const max = rect.width.baseVal.value - 12;
      if (picker.value === "pt-BR" && max > 0 && label.getComputedTextLength() > max) {
        label.setAttribute("textLength", max);
        label.setAttribute("lengthAdjust", "spacingAndGlyphs");
      }
    });
  }

  function apply() {
    document.documentElement.lang = picker.value;
    picker.setAttribute("aria-label", t("Language"));
    bindings.forEach(render => render());
    const main = document.getElementById(manifest.mainDoc);
    document.title = picker.value === "pt-BR" ? main.querySelector("h1").textContent : englishTitle;
    listeners.forEach(render => render());
    fit(document.querySelector("article.doc:not([hidden])"));
  }
  function start() {
    try {
      if (localStorage.getItem(key) === "pt-BR") picker.value = "pt-BR";
    } catch (error) { /* storage unavailable on some file URLs */ }
    if (picker.value === "pt-BR") apply();
  }
  picker.onchange = () => {
    const top = document.querySelector(".topbar").getBoundingClientRect().bottom + 10;
    const anchor = document.elementsFromPoint(innerWidth / 2, top).find(el =>
      el.closest("article.doc") && el.matches("li, tr, p, h1, h2, h3, figure, fieldset, .sec, .card"));
    const offset = anchor?.getBoundingClientRect().top;
    apply();
    try { localStorage.setItem(key, picker.value); } catch (error) { /* session only */ }
    if (anchor?.isConnected) window.scrollBy(0, anchor.getBoundingClientRect().top - offset);
  };
  return { t, listen, start, fit };
}
