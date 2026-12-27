(() => {
  const SENTENCE = 12;
  const BREAK = 140;
  const SKIP = 'h1, h2, h3, h4, h5, h6, nav, header, footer, select, textarea, script, style, noscript, template, pre, svg, canvas, table, [role=tooltip]';
  const countWords = text => (text.match(/[\p{L}\p{N}]+/gu) || []).length;
  const page = document.documentElement;
  const screens = page.scrollHeight / innerHeight;
  const read = new Set();
  const blocks = [];

  for (const el of document.body.querySelectorAll('*')) {
    if (read.has(el.parentElement)) {
      read.add(el);
      continue;
    }
    if (el.closest(SKIP) || !el.checkVisibility({ visibilityProperty: true })) continue;
    if (![...el.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.data.trim())) continue;
    read.add(el);
    const rect = el.getBoundingClientRect();
    const words = countWords(el.innerText);
    if (rect.width < 2 || rect.height < 2 || words < SENTENCE) continue;
    blocks.push({ words, top: rect.top + scrollY, bottom: rect.bottom + scrollY, starts: el.innerText.trim().slice(0, 50) });
  }

  const stretches = [];
  for (const { words, top, bottom, starts } of blocks.sort((a, b) => a.top - b.top)) {
    const last = stretches.at(-1);
    if (last && top - last.bottom < BREAK) {
      last.words += words;
      last.bottom = Math.max(last.bottom, bottom);
      last.blocks.push(starts);
    } else {
      stretches.push({ words, top, bottom, blocks: [starts] });
    }
  }
  stretches.sort((a, b) => b.words - a.words);

  const h1 = document.querySelector('h1');
  const h2 = document.querySelector('h2');
  const rootFontPx = Number(parseFloat(getComputedStyle(page).fontSize).toFixed(1));
  const bodyFontPx = Number(parseFloat(getComputedStyle(document.body).fontSize).toFixed(1));
  const h1Px = h1 ? Number(parseFloat(getComputedStyle(h1).fontSize).toFixed(1)) : 0;
  const h2Px = h2 ? Number(parseFloat(getComputedStyle(h2).fontSize).toFixed(1)) : 0;
  const collapsedDetails = document.querySelectorAll('details:not([open])').length;
  const nestedDetails = document.querySelectorAll('details details').length;

  return {
    viewport: `${innerWidth}x${innerHeight}`,
    screens: Number(screens.toFixed(1)),
    rootFontPx,
    bodyFontPx,
    h1Px,
    h2Px,
    longestProseStretch: stretches[0]?.words ?? 0,
    textPerScreen: Math.round(stretches.reduce((sum, stretch) => sum + stretch.words, 0) / screens),
    collapsedDetails,
    nestedDetails,
    scrollsSideways: page.scrollWidth > page.clientWidth,
    stretches: stretches
      .slice(0, 3)
      .map(({ words, top, blocks }) => ({ words, atScreen: Number((top / innerHeight).toFixed(1)), blocks }))
  };
})()
