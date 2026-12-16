// Interactions stay local to the existing DOM. Only view.js owns review answers.
function setupExplorer(api) {
  "use strict";
  const { all, defs, state, reveal, flash, go, isOpenUnanswered } = api;

  const { language } = api;
  const { t } = language;
  // Determine review signals once, from the authoritative source in either reading mode.
  const flagged = new WeakSet();
  all(".tbl tbody tr td .tag, .sec-head > :first-child, h4").forEach(el => {
    const pattern = el.matches(".tag") ? /^(open|pending|blocked|fail(?:ed)?|deferred|no-go)\b/i
      : /\b(risks?|blockers?|open questions?|unresolved)\b/i;
    if (pattern.test(el.textContent.trim())) flagged.add(el);
  });
  const queue = document.querySelector(".review-list");
  const stage = document.querySelector(".stage");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let article, playing, restore;

  function button(label, action) {
    const control = document.createElement("button");
    control.type = "button";
    control.className = "tool";
    control.textContent = label;
    control.addEventListener("click", action);
    return control;
  }

  function visit(target) {
    if (playing) playing.pause();
    reveal(target);
    target.scrollIntoView({ block: "start" });
    flash(target);
    if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }

  // A review queue links into the same elements, so answers and comments never get cloned.
  function update(doc) {
    if (doc !== article && playing) playing.pause();
    article = doc;
    const guided = doc.classList.contains("guided") && document.body.dataset.mode === "explore";
    all("[data-action=collapse-all]").forEach(control => { control.hidden = guided; });
    const reviewing = document.body.dataset.mode === "review";
    queue.hidden = !reviewing;
    if (!reviewing) return;
    const entries = new Map();
    function add(target, reason, label) {
      if (!target) return;
      const title = label || target.dataset.ctitle || target.dataset.title || target.textContent.trim();
      entries.set(target, t(reason) + " · " + (title.length > 105 ? title.slice(0, 102) + "…" : title));
    }
    all(".card[data-ckey]", doc).forEach(card => {
      const premise = card.classList.contains("premise");
      if (premise && card.dataset.status === "open" && !state.premises[card.dataset.ckey]) add(card, "Confirm");
      else if (card.classList.contains("uses-wrong")) add(card, "Check premise");
      else if (!premise && isOpenUnanswered(card)) add(card, card.dataset.needs ? "Needs you" : "Open");
    });
    all("fieldset.decision", doc).forEach(field => {
      if (!state.touched[field.dataset.decision]) add(field, "Question", field.dataset.question);
    });
    all(".sec[data-step]:not(.is-reviewed)", doc).forEach(step => add(step, "Tour"));
    all(".tbl tbody tr", doc).forEach(row => {
      const status = row.querySelector("td .tag");
      if (status && flagged.has(status)) {
        add(row, status.textContent, Array.from(row.cells).filter(cell => !cell.contains(status)).map(cell => cell.textContent).join(" · "));
      }
    });
    all(".sec-head > :first-child, h4", doc).forEach(h => {
      if (h.nextElementSibling?.matches(".ex-decisions")) return;
      if (flagged.has(h)) add(h, "Check");
    });
    all(".is-stale, .ex-error, .pin.tone-risk, .card .c-foot .tag.warn", doc).forEach(el => add(el, "Check", el.querySelector(".ex-title")?.textContent));
    all(".has-comment", doc).forEach(host => add(host, "Comment"));
    const title = document.createElement("b");
    title.textContent = entries.size ? t("Review this document · ") + entries.size : t("No pending review items in this document");
    queue.replaceChildren(title);
    entries.forEach((label, target) => queue.append(button(label, () => visit(target))));
  }

  // Each figure has one home in Read and at most one slot in Explore. Move the
  // live node so playback, selected cases, translations and answers survive.
  const placements = [];
  let returnTo;
  function placeFigures(exploring) {
    placements.forEach(({ slot, figure, home }) => {
      if (exploring) slot.append(figure);
      else home.after(figure);
    });
  }
  function setupJourneys() {
    all(".journey").forEach(journey => {
      const doc = journey.closest(".doc");
      const slots = all("[data-slot]", journey);
      const figures = slots.map(slot => document.getElementById(doc.id + "__figure-" + slot.dataset.slot));
      if (figures.some(figure => !figure || figure.querySelector(".ex-error"))) return;
      doc.classList.add("guided");
      all("ol.outline").filter(list => list.dataset.doc === doc.id).forEach(list => list.classList.add("guided"));
      slots.forEach((slot, i) => {
        const figure = figures[i];
        const home = document.createComment("source position");
        figure.before(home);
        const title = figure.querySelector(".ex-title");
        const question = slot.closest(".chapter").querySelector("h2");
        if (!slot.matches(".primary-visual") || title?.textContent === question.lastChild.textContent) {
          slot.classList.add("has-title");
        }
        placements.push({ slot, figure, home });
      });
      journey.querySelector("[data-review]")?.addEventListener("click", () => {
        setMode("review");
        document.querySelector(".modes [data-mode=review]").focus();
        window.scrollTo(0, 0);
      });
    });
    placeFigures(true);
    window.addEventListener("beforeprint", () => placeFigures(false));
    window.addEventListener("afterprint", () => placeFigures(document.body.dataset.mode === "explore"));
  }

  // Each document has a compact map of its visuals or its implementation steps.
  function buildMaps() {
    all(".visual-map, .map-picker").forEach(map => map.remove());
    all("article.doc:not(.guided)").forEach(doc => {
      const tour = all(".sec[data-step]", doc);
      const figures = tour.length ? tour : all(".exhibit:not(.ex-claims)", doc);
      if (figures.length < 2) return;
      if (figures.length > 5 && !tour.length) {
        const label = document.createElement("label");
        label.className = "map-picker";
        const select = document.createElement("select");
        select.setAttribute("aria-label", t("Jump to a visual"));
        select.add(new Option(t("Explore ") + figures.length + t(" visuals"), ""));
        figures.forEach((figure, i) => select.add(new Option(figure.querySelector(".ex-title")?.textContent || figure.dataset.exhibit, String(i))));
        select.onchange = () => {
          if (select.value) visit(figures[Number(select.value)]);
          select.value = "";
        };
        label.append(select);
        doc.querySelector(".doc-head").after(label);
        return;
      }
      const map = document.createElement("nav");
      map.className = "visual-map";
      map.setAttribute("aria-label", tour.length ? t("Tour roadmap") : t("Visual overview"));
      figures.forEach((figure, i) => {
        const name = figure.dataset.title || figure.querySelector(".ex-title")?.textContent || figure.dataset.exhibit;
        const link = button(name, () => visit(figure));
        link.dataset.index = figure.dataset.step || String(i + 1);
        if (figure.dataset.step) link.textContent = name.replace(/^S\d+\s*[—–-]+\s*/, "");
        map.append(link);
      });
      doc.querySelector(".doc-head").after(map);
    });
  }
  function setMode(mode) {
    if (playing) playing.pause();
    closeStage();
    clearRelated();
    document.body.dataset.mode = mode;
    placeFigures(mode === "explore");
    all(".modes button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.mode === mode)));
    all(".source-block").forEach(block => { block.open = mode === "read"; });
    update(article);
    api.setPanel();
    language.fit(article);
  }
  all(".modes button").forEach(control => control.onclick = () => {
    const back = control.dataset.mode === "explore" && returnTo;
    setMode(control.dataset.mode);
    returnTo = null;
    if (back) {
      if (location.hash === "#" + back.id) go(location.hash);
      else location.hash = back.id;
    } else window.scrollTo(0, 0);
  });
  document.addEventListener("click", event => {
    const link = event.target.closest("a[href^='#']");
    if (!link) return;
    const chapter = link.closest(".chapter");
    if (chapter || link.matches(".doclink, .outline a")) returnTo = chapter?.querySelector("h2");
  }, true);
  function showTarget(element) {
    if (element.closest(".guided .source-document") && document.body.dataset.mode === "explore") {
      setMode("read");
    } else if (element.closest(".guided .journey") && document.body.dataset.mode !== "explore") {
      setMode("explore");
    }
  }

  // References land on the folded passage itself. Outline links still show the visual first.
  all(".source-block").forEach(block => {
    if (block.closest(".card")) return;
    let previous = block.previousElementSibling;
    while (previous?.matches(".exhibit")) previous = previous.previousElementSibling;
    const target = previous?.matches("h4,h5,h6") ? previous : block.closest(".sec")?.querySelector(".sec-head > :first-child") || block.closest(".doc");
    block.id = target.id + "__source";
  });
  all(".ex-origin a, .refs a").forEach(link => {
    const anchor = link.getAttribute("href");
    if (anchor.startsWith("#") && document.getElementById(anchor.slice(1) + "__source")) {
      link.setAttribute("href", anchor + "__source");
    }
  });

  // Show backlinks whenever an ID is followed. Include nodes and other documents.
  const ids = new Map(Object.entries(defs).map(([id, def]) => [def.t, id]));
  const tray = document.createElement("aside");
  tray.className = "related";
  tray.hidden = true;
  document.body.append(tray);
  let highlighted = [];
  function clearRelated() {
    highlighted.forEach(el => el.classList.remove("linked"));
    highlighted = [];
    tray.hidden = true;
    tray.replaceChildren();
  }
  function related(target) {
    clearRelated();
    const id = ids.get(target.id);
    if (!id) return;
    const links = all("article.doc a.idref").filter(link => link.dataset.id === id && !target.contains(link));
    if (!links.length) return;
    const picker = document.createElement("select");
    picker.setAttribute("aria-label", t("Related references"));
    picker.add(new Option(id + " · " + links.length + t(" references"), ""));
    links.forEach((link, i) => {
      const panel = link.closest("[data-inspect]");
      const node = panel && all(".dg [data-node]", panel.closest(".exhibit")).find(n => n.dataset.node === panel.dataset.inspect);
      const doc = link.closest(".doc");
      const context = node || link.closest(".step-list li, tr, .exhibit, .card") || link;
      highlighted.push(link, context);
      const name = node?.dataset.node || context.querySelector(".ex-title")?.textContent || link.closest(".sec")?.dataset.title || t("Introduction");
      picker.add(new Option(doc.querySelector("h1").textContent + " · " + name, String(i)));
    });
    highlighted.forEach(el => el.classList.add("linked"));
    picker.onchange = () => {
      if (!picker.value) return;
      const link = links[Number(picker.value)];
      const doc = link.closest(".doc");
      go("#" + doc.id);
      const panel = link.closest("[data-inspect]");
      if (panel) selectNode(panel.closest(".exhibit"), panel.dataset.inspect);
      const screen = link.closest("[data-screen]");
      if (screen) all("[data-screen]", screen.closest(".mock")).forEach(s => { s.hidden = s !== screen; });
      const bar = link.closest(".bars li");
      if (bar && bar.hidden) {
        const input = bar.closest(".exhibit").querySelector("input");
        input.value = "";
        input.dispatchEvent(new Event("input"));
      }
      const comparison = link.closest(".ex-compare");
      if (comparison) comparison.querySelector("[data-side=both]").click();
      const pair = link.closest("[data-pair]");
      const scenario = link.closest(".case-panel");
      if (scenario) {
        const experiment = scenario.closest(".ex-experiment");
        all(".case-picker button", experiment)[all(".case-panel", experiment).indexOf(scenario)].click();
      }
      if (pair) {
        const selected = pair.dataset.pair.split("-");
        all(".matrix fieldset", pair.closest(".exhibit")).forEach((field, i) => {
          all("button", field)[selected[i]].click();
        });
      }
      visit(link);
    };
    tray.append(picker, button(t("Close"), clearRelated));
    tray.hidden = false;
  }

  function closeStage() {
    if (!restore) return;
    if (stage.open) stage.close();
    restore();
    restore = null;
  }
  stage.querySelector("[data-close]").onclick = closeStage;
  window.addEventListener("beforeprint", closeStage);
  stage.addEventListener("cancel", event => { event.preventDefault(); closeStage(); });
  all("[data-expand]").forEach(control => control.onclick = () => {
    const figure = control.closest(".exhibit");
    const slot = document.createComment("expanded figure");
    figure.before(slot);
    restore = () => {
      slot.replaceWith(figure);
      control.focus({ preventScroll: true });
    };
    stage.append(figure);
    stage.showModal();
  });
  stage.addEventListener("click", event => { if (event.target.closest("a")) closeStage(); });

  // Numbered markers and rows use one time scale. No step text is swapped out.
  function setupPlayer(player) {
    const play = player.querySelector("[data-play]");
    const prev = player.querySelector("[data-prev]");
    const next = player.querySelector("[data-next]");
    const range = player.querySelector("input[type=range]");
    const rows = all(".step-list > li", player);
    const positions = rows.map(row => Number(row.dataset.at));
    const last = rows.length - 1;
    const duration = Number(player.dataset.duration) * 1000;
    const markers = all("[data-jump]", player);
    const events = all("[data-event]", player);
    const controls = player.querySelector(".transport");
    controls.hidden = !last;
    let index = -1, frame, position;
    const instance = { pause };
    function updateControls() {
      range.setAttribute("aria-valuetext", t("Step ") + (index + 1) + t(" of ") + rows.length);
      const caption = t(playing === instance ? "Pause" : position === 100 ? "Replay" : "Play");
      if (play.textContent !== caption) play.textContent = caption;
    }
    language.listen(updateControls);
    function draw(value) {
      position = Math.max(0, Math.min(100, value));
      range.value = position;
      player.style.setProperty("--pos", position + "%");
      let current = last;
      while (current && positions[current] > position) current--;
      if (current !== index) {
        index = current;
        rows.forEach((row, i) => row.classList.toggle("active", i === index));
        markers.forEach(marker => {
          if (Number(marker.dataset.jump) === index) marker.setAttribute("aria-current", "step");
          else marker.removeAttribute("aria-current");
        });
        events.forEach(event => event.classList.toggle("future", Number(event.dataset.event) > index));
        const marker = player.querySelector(".markers [aria-current], .dg [aria-current]");
        const wrap = marker?.closest(".track-wrap, .dg-wrap");
        if (wrap && wrap.scrollWidth > wrap.clientWidth) {
          const box = marker.getBoundingClientRect(), area = wrap.getBoundingClientRect();
          if (box.left < area.left || box.right > area.right) wrap.scrollLeft += box.left - area.left - 32;
        }
      }
      prev.disabled = position === 0;
      next.disabled = position === 100;
      updateControls();
    }
    function pause() {
      cancelAnimationFrame(frame);
      if (playing === instance) playing = null;
      draw(position);
    }
    function seek(value) {
      if (playing) playing.pause();
      draw(value);
    }
    play.onclick = () => {
      if (playing === instance) return pause();
      if (playing) playing.pause();
      playing = instance;
      if (position === 100) draw(0);
      const start = performance.now() - duration * position / 100;
      function tick(now) {
        if (document.hidden || !player.getClientRects().length) return pause();
        draw((now - start) / duration * 100);
        if (position === 100) pause();
        else frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    };
    prev.onclick = () => seek(positions[Math.max(0, position > positions[index] ? index : index - 1)]);
    next.onclick = () => seek(positions[Math.min(last, index + 1)]);
    range.oninput = () => seek(Number(range.value));
    rows.forEach((row, i) => row.onclick = event => {
      if (!event.target.closest("a")) seek(positions[i]);
    });
    markers.filter(m => !m.closest(".step-list")).forEach(marker => {
      marker.onclick = () => seek(positions[Number(marker.dataset.jump)]);
    });
    draw(100);
  }
  all(".player").forEach(setupPlayer);
  function motionChange() {
    if (reduced.matches && playing) playing.pause();
    all("[data-play]").forEach(control => { control.hidden = reduced.matches; });
  }
  reduced.addEventListener("change", motionChange);
  motionChange();
  document.addEventListener("visibilitychange", () => { if (document.hidden && playing) playing.pause(); });

  function selectNode(figure, id) {
    const neighbors = new Set([id]);
    const inspector = figure.querySelector(".inspector");
    all(".edge[data-from]", figure).forEach(edge => {
      const connected = edge.dataset.from === id || (!inspector.dataset.initial && edge.dataset.to === id);
      edge.classList.toggle("selected", connected);
      if (connected) {
        neighbors.add(edge.dataset.from);
        neighbors.add(edge.dataset.to);
      }
    });
    all("[data-node]", figure).forEach(node => {
      node.setAttribute("aria-pressed", String(node.dataset.node === id));
      node.classList.toggle("dim", !!id && !neighbors.has(node.dataset.node));
    });
    all("[data-inspect]", inspector).forEach(panel => { panel.hidden = panel.dataset.inspect !== id; });
    inspector.querySelector(".hint").hidden = !!id;
    figure.classList.toggle("inspecting", !!id);
  }
  all(".inspector").forEach(inspector => {
    const figure = inspector.closest(".exhibit");
    const nodes = all(".dg [data-node]", figure);
    nodes.forEach(node => {
      node.setAttribute("role", "button");
      node.setAttribute("aria-label", node.textContent);
      language.listen(() => node.setAttribute("aria-label", node.textContent));
      node.onclick = () => selectNode(figure, node.dataset.node);
    });
    all("[data-follow]", figure).forEach(control => control.onclick = () => {
      selectNode(figure, control.dataset.follow);
      nodes.find(n => n.dataset.node === control.dataset.follow)?.focus();
    });
    inspector.querySelector("[data-reset-node]").onclick = () => selectNode(figure, inspector.dataset.initial);
    selectNode(figure, inspector.dataset.initial);
  });
  document.addEventListener("keydown", event => {
    const node = event.target.closest(".dg [role=button]");
    if (node && ["Enter", " "].includes(event.key)) {
      event.preventDefault();
      node.onclick();
    }
  });

  all(".ex-chart").forEach(figure => {
    const bars = figure.querySelector(".bars");
    if (!bars) return;
    const original = all("li", bars);
    const sort = figure.querySelector("[data-sort]");
    sort.onclick = () => {
      const sorted = sort.getAttribute("aria-pressed") !== "true";
      sort.setAttribute("aria-pressed", String(sorted));
      bars.replaceChildren(...(sorted ? original.slice().sort((a, b) => b.dataset.value - a.dataset.value) : original));
    };
    const filter = figure.querySelector("input");
    language.listen(() => filter.dispatchEvent(new Event("input")));
    filter.oninput = event => {
      const term = event.target.value.trim().toLowerCase();
      original.forEach(bar => { bar.hidden = !bar.firstElementChild.textContent.toLowerCase().includes(term); });
      figure.querySelector(".no-bars").hidden = original.some(bar => !bar.hidden);
    };
  });
  all(".compare-controls").forEach(group => {
    all("button", group).forEach(control => control.onclick = () => {
      group.closest(".ex-compare").dataset.side = control.dataset.side;
      all("button", group).forEach(b => b.setAttribute("aria-pressed", String(b === control)));
    });
  });
  all(".case-picker").forEach(picker => {
    const buttons = all("button", picker);
    const cases = all(".case-panel", picker.closest(".exhibit"));
    buttons.forEach((control, index) => control.onclick = () => {
      buttons.forEach(b => b.setAttribute("aria-pressed", String(b === control)));
      cases.forEach((panel, i) => { panel.hidden = i !== index; });
    });
  });
  all(".scenario select").forEach(select => {
    const cases = all(".cases li", select.closest(".exhibit"));
    select.onchange = () => cases.forEach((row, i) => row.classList.toggle("active", i === select.selectedIndex));
    select.onchange();
  });
  all(".scenario.matrix").forEach(matrix => {
    const axes = all("fieldset", matrix).map(field => all("button", field));
    const cases = all("[data-pair]", matrix.closest(".exhibit"));
    function showPair() {
      const pair = axes.map(axis => axis.findIndex(b => b.getAttribute("aria-pressed") === "true")).join("-");
      cases.forEach(row => row.classList.toggle("active", row.dataset.pair === pair));
    }
    axes.forEach(axis => axis.forEach(control => control.onclick = () => {
      axis.forEach(b => b.setAttribute("aria-pressed", String(b === control)));
      showPair();
    }));
    showPair();
  });
  all(".mock").forEach(mock => {
    const show = id => all("[data-screen]", mock).forEach(screen => { screen.hidden = screen.dataset.screen !== id; });
    all("[data-screen-to]", mock).forEach(control => control.onclick = () => {
      show(control.dataset.screenTo);
      mock.querySelector(".screen:not([hidden])").tabIndex = -1;
      mock.querySelector(".screen:not([hidden])").focus({ preventScroll: true });
    });
    show(mock.dataset.start);
  });
  setupJourneys();
  buildMaps();
  language.listen(buildMaps);
  return { update, related, clearRelated, closeStage, showTarget };
}
