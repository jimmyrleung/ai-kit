(() => {
  const countWords = text => (text.match(/[\p{L}\p{N}]+/gu) || []).length;
  const page = document.documentElement;
  const body = document.body;
  const h1 = document.querySelector('h1');
  const h2 = document.querySelector('h2');
  const rootFontPx = Number(parseFloat(getComputedStyle(page).fontSize).toFixed(1));
  const bodyFontPx = Number(parseFloat(getComputedStyle(body).fontSize).toFixed(1));
  const h1Px = h1 ? Number(parseFloat(getComputedStyle(h1).fontSize).toFixed(1)) : 0;
  const h2Px = h2 ? Number(parseFloat(getComputedStyle(h2).fontSize).toFixed(1)) : 0;

  const beats = [...document.querySelectorAll('[data-beat], .beat, .slide, main > section')];
  const visibleBeats = beats.filter(el => el.checkVisibility({ visibilityProperty: true }));
  const report = visibleBeats.map((el, index) => {
    const rect = el.getBoundingClientRect();
    const prose = [...el.querySelectorAll('p, li')]
      .filter(node => node.checkVisibility({ visibilityProperty: true }) && !node.closest('svg, [data-notes], .notes'))
      .reduce((sum, node) => sum + countWords(node.innerText), 0);
    return {
      index: index + 1,
      id: el.id || el.dataset.beat || null,
      heightPx: Math.round(rect.height),
      exceedsViewport: rect.height > innerHeight + 4,
      visibleWords: prose
    };
  });

  const clippedSvgTexts = [];
  for (const svg of document.querySelectorAll('svg')) {
    if (!svg.checkVisibility({ visibilityProperty: true })) continue;
    const box = svg.getBoundingClientRect();
    for (const text of svg.querySelectorAll('text')) {
      if (!text.checkVisibility({ visibilityProperty: true })) continue;
      const r = text.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.left < box.left - 2 || r.right > box.right + 2 || r.top < box.top - 2 || r.bottom > box.bottom + 2) {
        clippedSvgTexts.push(text.textContent.trim().slice(0, 40));
      }
    }
  }

  return {
    viewport: `${innerWidth}x${innerHeight}`,
    rootFontPx,
    bodyFontPx,
    h1Px,
    h2Px,
    totalBeats: beats.length,
    visibleBeats: visibleBeats.length,
    scrollsSideways: page.scrollWidth > page.clientWidth,
    beatsOverflowingViewport: report.filter(item => item.exceedsViewport).length,
    maxWordsOnVisibleBeat: Math.max(0, ...report.map(item => item.visibleWords)),
    clippedSvgTexts: clippedSvgTexts.slice(0, 10),
    beats: report
  };
})()
