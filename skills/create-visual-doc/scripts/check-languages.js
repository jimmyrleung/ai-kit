(() => {
  const [first, second] = ['en-US', 'pt-BR'];
  const tidy = text => text.replace(/\s+/g, ' ').trim();
  const twin = (el, language) => [el.nextElementSibling, el.previousElementSibling].find(other => other?.getAttribute('lang') === language);
  const all = language => [...document.body.querySelectorAll(`[lang="${language}"]`)];
  const kept = el => [...(tidy(el.textContent).match(/\d+/g) ?? []), ...[...el.querySelectorAll('code')].map(code => tidy(code.textContent))].sort().join(' | ');

  const pairs = all(first).map(el => [el, twin(el, second)]).filter(([, other]) => other);
  const alone = [...all(first).filter(el => !twin(el, second)), ...all(second).filter(el => !twin(el, first))];

  const same = new Set(pairs.map(([a, b]) => [tidy(a.textContent), tidy(b.textContent)]).filter(([a, b]) => a === b).map(([a]) => a));
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node; (node = walker.nextNode());) {
    const el = node.parentElement;
    if (/\p{L}{2}/u.test(node.data) && !el.closest('body [lang], code, pre, script, style, template')) same.add(tidy(node.data));
  }
  for (const name of ['aria-label', 'title', 'alt', 'placeholder']) {
    for (const el of document.body.querySelectorAll(`[${name}]`)) {
      if (name === 'placeholder' && el.dataset.placeholderEn && el.dataset.placeholderPt) {
        if (tidy(el.dataset.placeholderEn) === tidy(el.dataset.placeholderPt)) same.add(`placeholder: ${tidy(el.dataset.placeholderEn)}`);
        continue;
      }
      if (!el.closest('body [lang]')) same.add(`${name}: ${tidy(el.getAttribute(name))}`);
    }
  }

  return {
    pairs: pairs.length,
    missing: alone.map(el => tidy(el.textContent)),
    different: pairs.filter(([a, b]) => kept(a) !== kept(b)).map(([a, b]) => [tidy(a.textContent), tidy(b.textContent)]),
    sameInBoth: [...same].sort((a, b) => b.length - a.length)
  };
})()
