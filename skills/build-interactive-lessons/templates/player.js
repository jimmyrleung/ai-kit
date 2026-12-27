(function (global) {
  'use strict';
  const clone = value => structuredClone(value);
  const VALID_LANGS = ['en-US', 'pt-BR'];
  const VALID_THEMES = ['system', 'light', 'dark'];
  const UI = {
    'en-US': {
      next: 'Continue',
      finish: 'End of lesson',
      back: 'Back',
      replay: 'Replay step',
      sources: 'Sources',
      close: 'Close',
      answer: 'Choose an answer',
      index: 'Lesson progress',
      slide: 'Screen',
      keys: 'or use → and ←',
      failed: 'Could not prepare the lesson',
      none: 'This screen does not depend on an external source.',
      langLegend: 'Language',
      themeLegend: 'Theme',
      themeAuto: 'Auto',
      themeLight: 'Light',
      themeDark: 'Dark'
    },
    'pt-BR': {
      next: 'Continuar',
      finish: 'Fim da aula',
      back: 'Voltar',
      replay: 'Rever passo',
      sources: 'Fontes',
      close: 'Fechar',
      answer: 'Escolha uma resposta',
      index: 'Progresso da aula',
      slide: 'Tela',
      keys: 'ou use → e ←',
      failed: 'Não foi possível preparar a aula',
      none: 'Esta tela não depende de fonte externa.',
      langLegend: 'Idioma',
      themeLegend: 'Tema',
      themeAuto: 'Auto',
      themeLight: 'Claro',
      themeDark: 'Escuro'
    }
  };

  function resolveText(value, lang) {
    if (value == null) return '';
    if (typeof value === 'string') return value;
    return lang === 'pt-BR'
      ? (value.pt ?? value['pt-BR'] ?? value.en ?? value['en-US'] ?? '')
      : (value.en ?? value['en-US'] ?? value.pt ?? value['pt-BR'] ?? '');
  }

  function normalizeLang(lang) {
    if (lang === 'pt' || lang === 'pt-BR') return 'pt-BR';
    if (lang === 'en' || lang === 'en-US') return 'en-US';
    return null;
  }

  function create({ root, title, slides, sources = [], defaultLang = 'en-US', defaultTheme = 'system', preset = 'paper', resources = [] }) {
    root = typeof root === 'string' ? document.querySelector(root) : root;
    if (!root || !slides?.length) throw new Error('A mount element and at least one slide are required');
    const ids = new Set();
    slides.forEach(slide => {
      if (!slide.id || ids.has(slide.id)) throw new Error('Slide IDs must be unique');
      ids.add(slide.id);
      if (typeof slide.render !== 'function' || !slide.steps?.length) throw new Error(`Invalid slide ${slide.id}`);
      const stepIds = new Set();
      slide.steps.forEach(step => {
        if (!step.id || stepIds.has(step.id) || !Number.isFinite(step.duration) || step.duration < 0) {
          throw new Error(`Invalid step in ${slide.id}`);
        }
        stepIds.add(step.id);
      });
      for (const sid of slide.sources || []) {
        if (!sources.some(src => src.id === sid)) throw new Error(`Unknown source ${sid} in ${slide.id}`);
      }
    });

    const esc = global.LessonMotion.escape;
    const htmlEl = document.documentElement;
    if (preset && !htmlEl.dataset.preset) htmlEl.dataset.preset = preset;
    const initialLang = normalizeLang(htmlEl.lang) || normalizeLang(defaultLang) || 'en-US';
    const initialTheme = VALID_THEMES.includes(htmlEl.dataset.theme) ? htmlEl.dataset.theme : (VALID_THEMES.includes(defaultTheme) ? defaultTheme : 'system');
    htmlEl.lang = initialLang;
    htmlEl.dataset.theme = initialTheme;

    const $ = role => root.querySelector(`[data-player="${role}"]`);
    let state = { slide: 0, step: 0, time: 0, inputs: {}, lang: initialLang, theme: initialTheme };
    let playing = false;
    let sequence = false;
    let clock = 0;
    let raf = 0;
    let renderedSlide = -1;
    const drafts = new Map();
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const ui = () => UI[state.lang] || UI['en-US'];
    const t = (en, pt) => (state.lang === 'pt-BR' ? pt : en);

    root.innerHTML = `<div class="lp" data-kind="">
<header class="lp-top">
  <p class="lp-course" data-player="course"></p>
  <nav class="lp-progress" data-player="index"></nav>
  <div class="lp-tools">
    <fieldset class="lp-switch" data-player="lang-switch">
      <legend data-player="lang-legend"></legend>
      <label><input type="radio" name="lesson-lang" value="en-US"><span>EN</span></label>
      <label><input type="radio" name="lesson-lang" value="pt-BR"><span>PT</span></label>
    </fieldset>
    <fieldset class="lp-switch" data-player="theme-switch">
      <legend data-player="theme-legend"></legend>
      <label><input type="radio" name="lesson-theme" value="system"><span data-player="theme-auto"></span></label>
      <label><input type="radio" name="lesson-theme" value="light"><span data-player="theme-light"></span></label>
      <label><input type="radio" name="lesson-theme" value="dark"><span data-player="theme-dark"></span></label>
    </fieldset>
    <button class="lp-sources-btn" type="button" data-command="sources" data-player="sources-btn" aria-expanded="false"></button>
  </div>
</header>
<main class="lp-stage">
  <div class="lp-head">
    <p class="lp-kicker" data-player="chapter"></p>
    <h1 data-player="title" data-qa-text="lesson-title"></h1>
  </div>
  <section class="lp-scene" data-player="scene" data-qa-boundary="scene" aria-live="off"></section>
  <p class="lp-voice" data-player="caption" aria-live="polite"></p>
  <section class="lp-inputs" data-player="inputs"></section>
</main>
<footer class="lp-bar">
  <button class="lp-ghost lp-back" type="button" data-command="back" data-player="back"></button>
  <div class="lp-narration"><div class="lp-dots" data-player="steps" aria-hidden="true"></div></div>
  <button class="lp-ghost lp-replay" type="button" data-command="replay" data-player="replay">↺</button>
  <div class="lp-go">
    <button class="lp-primary" type="button" data-command="continue" data-player="continue"></button>
    <span class="lp-keys" data-player="keys"></span>
  </div>
</footer>
<aside class="lp-drawer" data-player="drawer" hidden>
  <div class="lp-drawer-head">
    <h2 data-player="drawer-title"></h2>
    <button class="lp-ghost" type="button" data-command="sources" data-player="drawer-close"></button>
  </div>
  <div data-player="sources"></div>
</aside></div>`;

    function defaults(i) {
      return clone(slides[i].initialInputs || {});
    }

    function normalizeInputs(i, inputs) {
      const result = { ...defaults(i), ...clone(inputs) };
      for (const control of slides[i].controls || []) {
        const key = control.key;
        if (control.type === 'range' || control.type === 'number') {
          const val = Number(result[key]);
          if (!Number.isFinite(val)) throw new Error(`Invalid numeric input ${key}`);
          result[key] = Math.max(control.min, Math.min(control.max, val));
        }
        if (control.options && !control.options.some(o => String(o.value) === String(result[key])) && result[key] !== '') {
          throw new Error(`Invalid option ${key}`);
        }
      }
      return result;
    }

    function getState() {
      return clone(state);
    }

    function duration() {
      return slides[state.slide].steps[state.step].duration;
    }

    const lastStep = () => state.step === slides[state.slide].steps.length - 1;
    const lastSlide = () => state.slide === slides.length - 1;
    const blocked = () => !playing && slides[state.slide].ready?.(getState()) === false;

    function syncChrome() {
      const labels = ui();
      const titleText = resolveText(title, state.lang);
      document.title = titleText;
      $('course').textContent = titleText;
      $('index').setAttribute('aria-label', labels.index);
      $('index').innerHTML = slides.map((s, i) =>
        `<button type="button" data-slide="${i}" class="${i < state.slide ? 'done' : ''}"${i === state.slide ? ' aria-current="step"' : ''} aria-label="${esc(labels.slide)} ${i + 1}: ${esc(resolveText(s.title, state.lang))}"><span></span></button>`
      ).join('');
      $('lang-legend').textContent = labels.langLegend;
      $('theme-legend').textContent = labels.themeLegend;
      $('theme-auto').textContent = labels.themeAuto;
      $('theme-light').textContent = labels.themeLight;
      $('theme-dark').textContent = labels.themeDark;
      $('sources-btn').textContent = labels.sources;
      $('back').textContent = `← ${labels.back}`;
      $('replay').setAttribute('aria-label', labels.replay);
      $('replay').setAttribute('title', labels.replay);
      $('keys').textContent = labels.keys;
      $('drawer-title').textContent = labels.sources;
      $('drawer-close').textContent = labels.close;
      root.querySelectorAll('input[name="lesson-lang"]').forEach(el => { el.checked = el.value === state.lang; });
      root.querySelectorAll('input[name="lesson-theme"]').forEach(el => { el.checked = el.value === state.theme; });
    }

    function pause() {
      playing = false;
      cancelAnimationFrame(raf);
      $('caption')?.setAttribute('aria-live', 'polite');
      if ($('continue')) updateBar();
    }

    function updateBar() {
      const labels = ui();
      const slide = slides[state.slide];
      const step = slide.steps[state.step];
      const go = $('continue');
      const wait = blocked();
      go.disabled = wait || (!playing && lastStep() && lastSlide());
      const following = lastStep() ? null : slide.steps[state.step + 1];
      const cta = following?.cta ? resolveText(following.cta, state.lang) : '';
      go.textContent = wait
        ? (resolveText(slide.waitLabel, state.lang) || labels.answer)
        : !playing && !following && lastSlide()
          ? labels.finish
          : `${(!playing && cta) || labels.next} →`;
      $('back').disabled = state.slide === 0 && state.step === 0;
      $('replay').hidden = !(step.duration > 0);
    }

    function mountInputs() {
      const controls = slides[state.slide].controls || [];
      $('inputs').hidden = !controls.length;
      $('inputs').innerHTML = controls.map(c => {
        const id = `input-${state.slide}-${c.key}`;
        const value = state.inputs[c.key];
        const labelText = resolveText(c.label, state.lang);
        if (c.type === 'choice') {
          return `<div class="lp-choices" role="group" aria-label="${esc(labelText)}"><span class="lp-label">${esc(labelText)}</span>${c.options.map(o => `<button class="lp-choice" type="button" data-choice="${esc(c.key)}" data-value="${esc(o.value)}" aria-pressed="false">${esc(resolveText(o.label, state.lang))}</button>`).join('')}</div>`;
        }
        if (c.type === 'select') {
          return `<div class="lp-control"><label class="lp-label" for="${id}">${esc(labelText)}</label><select id="${id}" data-input="${esc(c.key)}">${c.options.map(o => `<option value="${esc(o.value)}"${String(value) === String(o.value) ? ' selected' : ''}>${esc(resolveText(o.label, state.lang))}</option>`).join('')}</select></div>`;
        }
        if (c.type === 'textarea') {
          return `<div class="lp-control"><label class="lp-label" for="${id}">${esc(labelText)}</label><textarea id="${id}" data-input="${esc(c.key)}">${esc(value)}</textarea></div>`;
        }
        const output = c.type === 'range' ? `<output for="${id}" class="lp-value" data-output="${esc(c.key)}"></output>` : '';
        return `<div class="lp-control"><label class="lp-label" for="${id}">${esc(labelText)}</label><input id="${id}" data-input="${esc(c.key)}" type="${c.type === 'range' ? 'range' : 'number'}" min="${c.min}" max="${c.max}" step="${c.step || 1}" value="${esc(value)}">${output}</div>`;
      }).join('');
    }

    function mountSources() {
      const labels = ui();
      const slide = slides[state.slide];
      const own = slide.sources || [];
      const item = s => {
        const st = resolveText(s.title, state.lang);
        const sn = resolveText(s.note, state.lang);
        return `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(st)}</a>${sn ? `<p>${esc(sn)}</p>` : ''}</li>`;
      };
      $('sources').innerHTML = `<h3>${esc(resolveText(slide.title, state.lang))}</h3>${own.length ? `<ul>${sources.filter(s => own.includes(s.id)).map(item).join('')}</ul>` : `<p>${esc(labels.none)}</p>`}${sources.length ? `<h3>${esc(labels.sources)}</h3><ul>${sources.map(item).join('')}</ul>` : ''}`;
    }

    function mountSlide() {
      const slide = slides[state.slide];
      root.querySelector('.lp').dataset.kind = slide.kind || '';
      $('title').textContent = resolveText(slide.title, state.lang);
      $('chapter').textContent = resolveText(slide.kicker || slide.chapter || '', state.lang);
      $('index').querySelectorAll('button').forEach((btn, i) => {
        btn.className = i < state.slide ? 'done' : '';
        if (i === state.slide) btn.setAttribute('aria-current', 'step');
        else btn.removeAttribute('aria-current');
      });
      mountInputs();
      mountSources();
    }

    function render() {
      const slide = slides[state.slide];
      const step = slide.steps[state.step];
      const ctx = {
        state: getState(),
        slide,
        step,
        time: state.time,
        progress: step.duration ? Math.min(1, state.time / step.duration) : 1,
        motion: global.LessonMotion,
        lang: state.lang,
        theme: state.theme,
        t
      };
      const output = slide.render(ctx);
      const scrolled = renderedSlide === state.slide
        ? [...$('scene').querySelectorAll('[data-qa-scroll]')].map(e => [e.scrollLeft, e.scrollTop])
        : [];
      $('scene').innerHTML = typeof output === 'string' ? output : output.html;
      $('scene').querySelectorAll('[data-qa-scroll]').forEach((e, i) => {
        if (scrolled[i]) [e.scrollLeft, e.scrollTop] = scrolled[i];
      });
      renderedSlide = state.slide;
      root.querySelector('.lp').dataset.voice = $('scene').querySelector('[data-voice="scene"]') ? 'scene' : 'bar';
      const fallbackCaption = resolveText(step.label, state.lang);
      const rawCaption = typeof output === 'string' ? fallbackCaption : (output.caption ?? fallbackCaption);
      const caption = resolveText(rawCaption, state.lang);
      if ($('caption').textContent !== caption) $('caption').textContent = caption;
      $('steps').innerHTML = slide.steps.length > 1
        ? slide.steps.map((_, i) => `<i class="${i < state.step ? 'done' : i === state.step ? 'now' : ''}"></i>`).join('')
        : '';
      root.querySelectorAll('[data-output]').forEach(o => {
        const ctrl = (slide.controls || []).find(c => c.key === o.dataset.output);
        if (!ctrl) return;
        o.textContent = ctrl.format
          ? ctrl.format(state.inputs[ctrl.key], state.lang)
          : `${state.inputs[ctrl.key]}${ctrl.unit || ''}`;
      });
      root.querySelectorAll('[data-choice]').forEach(b => {
        b.setAttribute('aria-pressed', String(String(state.inputs[b.dataset.choice]) === b.dataset.value));
      });
      updateBar();
    }

    function setLanguage(nextLang, { persist = true } = {}) {
      const normalized = normalizeLang(nextLang);
      if (!normalized) throw new Error(`Unsupported language ${nextLang}`);
      state.lang = normalized;
      htmlEl.lang = normalized;
      if (persist) {
        try { localStorage.setItem('lesson-language', normalized); } catch {}
      }
      syncChrome();
      mountSlide();
      render();
      return getState();
    }

    function setTheme(nextTheme, { persist = true } = {}) {
      if (!VALID_THEMES.includes(nextTheme)) throw new Error(`Unsupported theme ${nextTheme}`);
      state.theme = nextTheme;
      htmlEl.dataset.theme = nextTheme;
      if (persist) {
        try { localStorage.setItem('lesson-theme', nextTheme); } catch {}
      }
      root.querySelectorAll('input[name="lesson-theme"]').forEach(el => { el.checked = el.value === nextTheme; });
      return getState();
    }

    function seek(query = {}) {
      pause();
      if (query.lang !== undefined) {
        const normalized = normalizeLang(query.lang);
        if (!normalized) throw new Error(`Unsupported language ${query.lang}`);
        state.lang = normalized;
        htmlEl.lang = normalized;
      }
      if (query.theme !== undefined) {
        if (!VALID_THEMES.includes(query.theme)) throw new Error(`Unsupported theme ${query.theme}`);
        state.theme = query.theme;
        htmlEl.dataset.theme = query.theme;
      }
      const i = query.slide ?? 0;
      if (!Number.isInteger(i) || i < 0 || i >= slides.length) throw new Error('Slide index out of range');
      const k = query.step ?? 0;
      if (!Number.isInteger(k) || k < 0 || k >= slides[i].steps.length) throw new Error('Step index out of range');
      const time = query.time ?? slides[i].steps[k].duration;
      if (!Number.isFinite(time) || time < 0) throw new Error('Invalid local time');
      state = {
        slide: i,
        step: k,
        time: Math.min(time, slides[i].steps[k].duration),
        inputs: normalizeInputs(i, query.inputs || {}),
        lang: state.lang,
        theme: state.theme
      };
      syncChrome();
      mountSlide();
      render();
      return getState();
    }

    function updateInputs(patch) {
      pause();
      state.inputs = normalizeInputs(state.slide, { ...state.inputs, ...patch });
      render();
      return getState();
    }

    function tick(now) {
      if (!playing) return;
      state.time = Math.min(duration(), (now - clock) / 1000);
      render();
      if (state.time >= duration()) {
        if (sequence && !lastStep()) {
          state.step++;
          state.time = 0;
          clock = now;
        } else {
          pause();
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    }

    function start(wholeScene) {
      sequence = wholeScene;
      if (media.matches || duration() === 0) {
        state.time = duration();
        pause();
        render();
        return;
      }
      playing = true;
      $('caption').setAttribute('aria-live', 'off');
      clock = performance.now() - state.time * 1000;
      raf = requestAnimationFrame(tick);
    }

    function nextStep({ animate = true } = {}) {
      pause();
      if (lastStep()) return getState();
      state.step++;
      state.time = animate && !media.matches ? 0 : duration();
      render();
      if (animate && !media.matches) start(false);
      return getState();
    }

    function previousStep() {
      pause();
      state.step = Math.max(0, state.step - 1);
      state.time = duration();
      render();
      return getState();
    }

    function reset() {
      pause();
      state.step = 0;
      state.time = 0;
      render();
      start(false);
      return getState();
    }

    function play() {
      pause();
      if (state.time >= duration()) {
        if (lastStep()) {
          state.step = 0;
          state.time = 0;
        } else {
          state.step++;
          state.time = 0;
        }
      }
      start(true);
    }

    function replay() {
      pause();
      state.time = 0;
      render();
      start(false);
    }

    function goToSlide(i, { atEnd = false } = {}) {
      i = Math.max(0, Math.min(slides.length - 1, i));
      drafts.set(state.slide, state.inputs);
      const step = atEnd ? slides[i].steps.length - 1 : 0;
      seek({ slide: i, step, time: atEnd ? undefined : 0, inputs: drafts.get(i) || {} });
      if (!atEnd) start(false);
    }

    function proceed() {
      if (playing) {
        pause();
        state.time = duration();
        render();
        return getState();
      }
      if (blocked()) return getState();
      if (!lastStep()) return nextStep();
      if (!lastSlide()) goToSlide(state.slide + 1);
      return getState();
    }

    function back() {
      if (playing || state.step > 0) return previousStep();
      if (state.slide > 0) goToSlide(state.slide - 1, { atEnd: true });
      return getState();
    }

    function toggleSources(force) {
      const drawer = $('drawer');
      const open = force ?? drawer.hidden;
      drawer.hidden = !open;
      $('sources-btn').setAttribute('aria-expanded', String(open));
    }

    const commands = {
      continue: proceed,
      back,
      replay,
      sources: () => toggleSources(),
      nextStep,
      previousStep,
      reset,
      play,
      pause
    };

    root.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || !root.contains(button) || button.disabled) return;
      if (button.dataset.slide !== undefined) goToSlide(Number(button.dataset.slide));
      else if (button.dataset.choice) updateInputs({ [button.dataset.choice]: button.dataset.value });
      else if (commands[button.dataset.command]) commands[button.dataset.command]();
    });

    root.addEventListener('change', event => {
      if (event.target.name === 'lesson-lang') setLanguage(event.target.value);
      else if (event.target.name === 'lesson-theme') setTheme(event.target.value);
    });

    root.addEventListener('input', event => {
      const key = event.target.dataset.input;
      if (key) {
        updateInputs({
          [key]: event.target.type === 'range' || event.target.type === 'number'
            ? Number(event.target.value)
            : event.target.value
        });
      }
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !$('drawer').hidden) {
        toggleSources(false);
        return;
      }
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        document.querySelector('dialog[open]') ||
        event.target.closest('input,textarea,select,[contenteditable="true"]')
      ) {
        return;
      }
      const action = { ArrowRight: proceed, ArrowLeft: back, PageDown: proceed, PageUp: back }[event.key];
      if (action) {
        event.preventDefault();
        action();
      }
      if (event.code === 'Space' && !event.target.closest('button,a,summary')) {
        event.preventDefault();
        proceed();
      }
    });

    const api = {
      ready: false,
      seek,
      getState,
      updateInputs,
      setLanguage,
      setTheme,
      nextStep,
      previousStep,
      reset,
      play,
      pause,
      replay,
      proceed,
      back,
      get playing() { return playing; },
      getManifest: () => ({
        title: resolveText(title, state.lang),
        titleByLang: { 'en-US': resolveText(title, 'en-US'), 'pt-BR': resolveText(title, 'pt-BR') },
        langs: [...VALID_LANGS],
        themes: [...VALID_THEMES],
        lang: state.lang,
        theme: state.theme,
        sources: clone(sources),
        slides: slides.map(s => ({
          id: s.id,
          kind: s.kind || '',
          kicker: resolveText(s.kicker || s.chapter || '', state.lang),
          title: resolveText(s.title, state.lang),
          titleByLang: { 'en-US': resolveText(s.title, 'en-US'), 'pt-BR': resolveText(s.title, 'pt-BR') },
          sources: clone(s.sources || []),
          auditDefault: s.auditDefault !== false,
          steps: s.steps.map(step => ({
            id: step.id,
            duration: step.duration,
            labelByLang: { 'en-US': resolveText(step.label, 'en-US'), 'pt-BR': resolveText(step.label, 'pt-BR') }
          })),
          initialInputs: clone(s.initialInputs || {}),
          auditCases: clone(s.auditCases || [])
        }))
      }),
      getCaptureRoot: () => $('scene')
    };

    syncChrome();
    api.readyPromise = Promise.all([
      document.fonts.ready,
      ...resources.map(src => new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = resolve;
        img.onerror = () => reject(new Error(`Asset failed: ${src.slice(0, 100)}`));
        img.src = src;
      }))
    ]).then(() => {
      seek({ slide: 0, step: 0, time: 0 });
      start(false);
      api.ready = true;
      return api;
    }).catch(error => {
      api.error = error.message;
      $('scene').textContent = `${ui().failed}: ${error.message}`;
      throw error;
    });

    return api;
  }

  global.LessonPlayer = Object.freeze({ create, resolveText });
})(window);
