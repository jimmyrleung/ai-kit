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
  const slotted = new Set();
  const hostedHomes = new Map();
  const activeHosts = new Map();
  const hostRefreshers = [];
  let returnTo;
  function releaseHost(host) {
    const figure = activeHosts.get(host);
    if (!figure) return;
    const home = hostedHomes.get(figure);
    if (home) home.after(figure);
    activeHosts.delete(host);
    host.hidden = true;
    const fallback = host.previousElementSibling;
    if (fallback?.classList.contains("tp-code-fallback")) fallback.hidden = false;
  }
  function releaseAllHosts() {
    Array.from(activeHosts.keys()).forEach(releaseHost);
  }
  function hostInto(host, doc, exhibitId, exploring) {
    releaseHost(host);
    const allow = exploring === undefined ? document.body.dataset.mode === "explore" : exploring;
    if (!allow || !exhibitId || !doc || !doc.classList.contains("guided")) return false;
    const figure = document.getElementById(doc.id + "__figure-" + exhibitId);
    if (!figure || slotted.has(figure) || figure.querySelector(".ex-error")) return false;
    activeHosts.forEach((mounted, otherHost) => {
      if (mounted === figure) releaseHost(otherHost);
    });
    if (!hostedHomes.has(figure)) {
      const home = document.createComment("hosted source position");
      figure.before(home);
      hostedHomes.set(figure, home);
    }
    host.append(figure);
    host.hidden = false;
    activeHosts.set(host, figure);
    language.fit(figure);
    return true;
  }
  function refreshHosts(exploring) {
    hostRefreshers.forEach(fn => fn(exploring));
  }
  function placeFigures(exploring) {
    if (!exploring) releaseAllHosts();
    placements.forEach(({ slot, figure, home }) => {
      if (exploring) slot.append(figure);
      else home.after(figure);
    });
    refreshHosts(exploring);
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
        slotted.add(figure);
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
      const simCard = link.closest(".sim-card[data-sim-why], .sim-card[data-sim-rule]");
      if (simCard) {
        const deck = simCard.closest(".sim-deck");
        const idx = Number(simCard.dataset.simWhy ?? simCard.dataset.simRule);
        const rules = JSON.parse(deck.querySelector(".sim-rules").textContent);
        const when = rules[idx]?.when || {};
        Object.entries(when).forEach(([k, v]) => {
          deck.querySelector(`[data-sim-input="${CSS.escape(k)}"][data-sim-val="${CSS.escape(v)}"]`)?.click();
        });
      }
      const tpRow = link.closest(".tp-rail li[data-tp-step]");
      if (tpRow) {
        const topo = tpRow.closest(".topology");
        const runKey = tpRow.closest(".tp-rail").dataset.tpRailRun;
        if (topo?._selectRunStep) topo._selectRunStep(runKey, Number(tpRow.dataset.tpStep));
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
    const countEl = player.querySelector("[data-player-count]");
    const speedBtns = all("[data-speed]", player);
    const huds = all("[data-hud-step]", player);
    const seqPacket = player.querySelector(".seq-packet");
    const rows = all(".step-list > li", player);
    const positions = rows.map(row => Number(row.dataset.at));
    const last = rows.length - 1;
    const baseDuration = Number(player.dataset.duration) * 1000;
    const markers = all("[data-jump]", player);
    const events = all("[data-event]", player);
    const controls = player.querySelector(".transport");
    controls.hidden = !last;
    let index = -1, frame, seqFrame, position, speed = 1;
    const instance = { pause };
    function stopPacket() {
      cancelAnimationFrame(seqFrame);
      if (seqPacket) seqPacket.setAttribute("hidden", "");
    }
    function animateSeqPacket(stepIdx) {
      if (!seqPacket || reduced.matches) return;
      stopPacket();
      const group = player.querySelector(`.dg [data-jump="${stepIdx}"]`);
      const shape = group?.querySelector(".msg:not(.m-removed) > line, .msg:not(.m-removed) > path:not(.x)");
      if (!shape) return;
      const isLine = shape.tagName.toLowerCase() === "line";
      const x1 = isLine ? Number(shape.getAttribute("x1")) : 0;
      const y1 = isLine ? Number(shape.getAttribute("y1")) : 0;
      const x2 = isLine ? Number(shape.getAttribute("x2")) : 0;
      const y2 = isLine ? Number(shape.getAttribute("y2")) : 0;
      let total = 0;
      if (!isLine) {
        try { total = shape.getTotalLength(); } catch (e) { return; }
        if (!total) return;
      }
      seqPacket.removeAttribute("hidden");
      const dur = Math.round(420 / speed);
      const t0 = performance.now();
      function stepAnim(now) {
        const u = Math.min(1, (now - t0) / dur);
        const eased = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        let px, py;
        if (isLine) {
          px = x1 + (x2 - x1) * eased;
          py = y1 + (y2 - y1) * eased;
        } else {
          const pt = shape.getPointAtLength(total * eased);
          px = pt.x;
          py = pt.y;
        }
        seqPacket.setAttribute("transform", `translate(${px.toFixed(1)} ${py.toFixed(1)})`);
        if (u < 1) seqFrame = requestAnimationFrame(stepAnim);
        else seqPacket.setAttribute("hidden", "");
      }
      seqFrame = requestAnimationFrame(stepAnim);
    }
    function updateControls() {
      range.setAttribute("aria-valuetext", t("Step ") + (index + 1) + t(" of ") + rows.length);
      if (countEl) countEl.textContent = (index + 1) + " / " + rows.length;
      const caption = t(playing === instance ? "Pause" : position === 100 ? "Replay" : "Play");
      if (play.textContent !== caption) play.textContent = caption;
    }
    language.listen(updateControls);
    function draw(value, withMotion) {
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
        huds.forEach(hud => { hud.hidden = Number(hud.dataset.hudStep) !== index; });
        if (withMotion) animateSeqPacket(index);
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
      stopPacket();
      if (playing === instance) playing = null;
      draw(position, false);
    }
    function seek(value, withMotion) {
      if (playing) playing.pause();
      draw(value, Boolean(withMotion));
    }
    let playStart = 0;
    play.onclick = () => {
      if (playing === instance) return pause();
      if (playing) playing.pause();
      playing = instance;
      if (position === 100) draw(0, true);
      playStart = performance.now() - (baseDuration / speed) * position / 100;
      function tick(now) {
        if (document.hidden || !player.getClientRects().length) return pause();
        draw((now - playStart) / (baseDuration / speed) * 100, true);
        if (position === 100) pause();
        else frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    };
    speedBtns.forEach(btn => {
      btn.onclick = () => {
        speed = Number(btn.dataset.speed) || 1;
        speedBtns.forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
        if (playing === instance) playStart = performance.now() - (baseDuration / speed) * position / 100;
      };
    });
    prev.onclick = () => seek(positions[Math.max(0, position > positions[index] ? index : index - 1)], true);
    next.onclick = () => seek(positions[Math.min(last, index + 1)], true);
    range.oninput = () => seek(Number(range.value), false);
    rows.forEach((row, i) => row.onclick = event => {
      if (!event.target.closest("a")) seek(positions[i], true);
    });
    markers.filter(m => !m.closest(".step-list")).forEach(marker => {
      marker.onclick = () => seek(positions[Number(marker.dataset.jump)], true);
    });
    draw(100, false);
  }
  all(".player").forEach(setupPlayer);
  function motionChange() {
    if (reduced.matches && playing) playing.pause();
    all("[data-play], [data-tp-play]").forEach(control => { control.hidden = reduced.matches; });
  }
  reduced.addEventListener("change", motionChange);
  motionChange();
  document.addEventListener("visibilitychange", () => { if (document.hidden && playing) playing.pause(); });

  function selectNode(figure, id) {
    const neighbors = new Set([id]);
    const inspector = figure.querySelector(".inspector");
    if (!inspector) return;
    const isStates = inspector.dataset.kind === "states" || (!inspector.dataset.kind && Boolean(inspector.dataset.initial));
    all(".edge[data-from]", figure).forEach(edge => {
      const connected = edge.dataset.from === id || (!isStates && edge.dataset.to === id);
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
    let wantedExhibit = "";
    all("[data-inspect]", inspector).forEach(panel => {
      const active = panel.dataset.inspect === id;
      panel.hidden = !active;
      if (active && panel.dataset.exhibitRef) wantedExhibit = panel.dataset.exhibitRef;
    });
    inspector.querySelector(".hint").hidden = !!id;
    figure.classList.toggle("inspecting", !!id);
    const host = figure.querySelector(".dg-exhibit-host");
    if (host) {
      host.dataset.wantedExhibit = wantedExhibit;
      const doc = figure.closest(".doc");
      const hosted = hostInto(host, doc, wantedExhibit);
      all("[data-inspect] .ex-jump", inspector).forEach(link => {
        link.hidden = hosted && link.closest("[data-inspect]")?.dataset.inspect === id;
      });
    }
  }
  all(".inspector").forEach(inspector => {
    const figure = inspector.closest(".exhibit");
    const nodes = all(".dg [data-node]", figure);
    const host = figure.querySelector(".dg-exhibit-host");
    if (host) {
      hostRefreshers.push(exploring => {
        const doc = figure.closest(".doc");
        const wanted = host.dataset.wantedExhibit || "";
        const hosted = hostInto(host, doc, wanted, exploring);
        all("[data-inspect] .ex-jump", inspector).forEach(link => {
          link.hidden = hosted && !link.closest("[data-inspect]").hidden;
        });
      });
    }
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

  function setupSimulator(deck) {
    const figure = deck.closest(".exhibit");
    const rules = JSON.parse(deck.querySelector(".sim-rules").textContent);
    const fields = all(".sim-field", deck);
    const outcomes = all("[data-sim-rule]", deck);
    const reasons = all("[data-sim-why]", deck);
    function evaluate() {
      const vals = {};
      fields.forEach(field => {
        const active = field.querySelector("[aria-pressed=true]");
        if (active) vals[active.dataset.simInput] = active.dataset.simVal;
      });
      let match = rules.findIndex(rule => Object.entries(rule.when).every(([k, v]) => vals[k] === v));
      if (match < 0) match = 0;
      outcomes.forEach((el, i) => { el.hidden = i !== match; });
      reasons.forEach((el, i) => { el.hidden = i !== match; });
      if (rules[match]?.state) selectNode(figure, rules[match].state);
    }
    fields.forEach(field => {
      const buttons = all("button[data-sim-input]", field);
      buttons.forEach(btn => {
        btn.onclick = () => {
          buttons.forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
          evaluate();
        };
      });
    });
    evaluate();
  }
  all(".sim-deck").forEach(setupSimulator);

  function setupTopology(topo) {
    const figure = topo.closest(".exhibit");
    const meta = JSON.parse(topo.querySelector(".tp-meta").textContent);
    const uid = meta.uid;
    const svg = topo.querySelector("svg.dg-topology");
    const wireEls = new Map(all(".tp-wire", svg).map(el => [el.dataset.wire, el]));
    const nodeEls = all(".tp-node", svg);
    const pinGroups = all(".tp-run-pins", svg);
    const packet = svg.querySelector(".tp-packet");
    const pktLbl = packet?.querySelector(".pkt-lbl");
    const scBtns = all("[data-tp-scenario]", topo);
    const toggleWrap = topo.querySelector(".tp-toggle");
    const toggleInput = topo.querySelector("[data-tp-toggle]");
    const playBtn = topo.querySelector("[data-tp-play]");
    const prevBtn = topo.querySelector("[data-tp-prev]");
    const nextBtn = topo.querySelector("[data-tp-next]");
    const range = topo.querySelector("[data-tp-range]");
    const countEl = topo.querySelector("[data-tp-count]");
    const speedBtns = all("[data-tp-speed]", topo);
    const hudRuns = all(".tp-hud-run", topo);
    const detailPanels = all(".tp-step-summary", topo);
    const railRuns = all(".tp-rail", topo);
    const inspWrap = topo.querySelector(".tp-inspector");
    const inspPanels = all(".tp-node-panel", topo);
    const pinsStore = topo.querySelector(".tp-pins-store");
    const codeSlot = topo.querySelector(".tp-code-slot");
    const codeFallback = topo.querySelector(".tp-code-fallback");
    const codeExhibitId = topo.dataset.codeExhibit || "";

    let activeRun = meta.initial;
    let activeScenario = activeRun.split(":")[0];
    let stepIndex = (meta.runs[activeRun]?.length || 1) - 1;
    let speed = 1;
    let selectedNode = null;
    let pktFrame = null;
    let playTimer = null;
    let mountedPin = null;
    const instance = { pause };

    function positionPins() {
      all(".tp-pin", svg).forEach(pin => {
        const wire = wireEls.get(pin.dataset.wire);
        if (!wire) return;
        try {
          const total = wire.getTotalLength();
          if (!total) return;
          const pt = wire.getPointAtLength(total * Number(pin.dataset.t || 0.5));
          pin.setAttribute("transform", `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
        } catch (e) { }
      });
    }
    positionPins();

    function stopPacket() {
      cancelAnimationFrame(pktFrame);
      if (packet) packet.setAttribute("hidden", "");
    }

    function pause() {
      clearTimeout(playTimer);
      playTimer = null;
      stopPacket();
      if (playing === instance) playing = null;
      updateTransport();
    }

    function updateTransport() {
      const steps = meta.runs[activeRun] || [];
      const last = Math.max(0, steps.length - 1);
      if (range) {
        range.max = String(last);
        range.value = String(stepIndex);
        range.setAttribute("aria-valuetext", t("Step ") + (stepIndex + 1) + t(" of ") + steps.length);
      }
      if (countEl) countEl.textContent = (stepIndex + 1) + " / " + steps.length;
      if (prevBtn) prevBtn.disabled = stepIndex <= 0;
      if (nextBtn) nextBtn.disabled = stepIndex >= last;
      if (playBtn) {
        const caption = t(playing === instance ? "Pause" : stepIndex >= last ? "Replay" : "Play");
        if (playBtn.textContent !== caption) playBtn.textContent = caption;
      }
    }
    language.listen(updateTransport);

    function clearSyncedCode() {
      if (mountedPin && pinsStore) {
        pinsStore.append(mountedPin);
        mountedPin = null;
      }
      if (!codeExhibitId) return;
      const doc = figure.closest(".doc");
      const targetFig = codeSlot?.querySelector(".exhibit") || (doc && document.getElementById(doc.id + "__figure-" + codeExhibitId));
      if (!targetFig) return;
      all(".sync-hl, .sync-ok, .sync-risk, .sync-warn", targetFig).forEach(el => {
        el.classList.remove("sync-hl", "sync-ok", "sync-risk", "sync-warn");
      });
    }

    function applySyncedCode(step) {
      clearSyncedCode();
      if (!codeExhibitId || !step) return;
      const doc = figure.closest(".doc");
      if (codeSlot && codeSlot.hidden && document.body.dataset.mode === "explore" && doc?.classList.contains("guided")) {
        const hosted = hostInto(codeSlot, doc, codeExhibitId, true);
        if (codeFallback) codeFallback.hidden = hosted;
      }
      const targetFig = codeSlot?.querySelector(".exhibit") || (doc && document.getElementById(doc.id + "__figure-" + codeExhibitId));
      if (!targetFig) return;
      const lineSet = new Set(step.lines || []);
      if (!lineSet.size) return;
      const toneCls = step.tone === "ok" ? "sync-ok" : step.tone === "risk" ? "sync-risk" : step.tone === "warn" ? "sync-warn" : "sync-hl";
      let lastRow = null;
      all("[data-line]", targetFig).forEach(row => {
        if (lineSet.has(Number(row.dataset.line))) {
          row.classList.add("sync-hl", toneCls);
          lastRow = row;
        }
      });
      if (step.hasPin && lastRow && pinsStore) {
        const pin = pinsStore.querySelector(`[data-tp-pin-run="${CSS.escape(activeRun)}"][data-tp-pin-step="${stepIndex}"]`);
        if (pin) {
          lastRow.after(pin);
          mountedPin = pin;
        }
      }
    }

    function animatePacket(step) {
      stopPacket();
      if (!packet || reduced.matches || !step) return;
      const wire = wireEls.get(step.wire);
      if (!wire) return;
      let total = 0;
      try { total = wire.getTotalLength(); } catch (e) { return; }
      if (!total) return;
      const activeSummary = detailPanels.find(p => p.dataset.tpDetailRun === activeRun && Number(p.dataset.tpDetailStep) === stepIndex);
      if (pktLbl) pktLbl.textContent = activeSummary?.querySelector(".tp-step-label")?.textContent || "";
      packet.classList.remove("t-ok", "t-risk", "t-warn");
      if (step.tone === "ok" || step.tone === "risk" || step.tone === "warn") packet.classList.add("t-" + step.tone);
      packet.removeAttribute("hidden");
      const dur = Math.round(700 / speed);
      const t0 = performance.now();
      function tick(now) {
        const u = Math.min(1, (now - t0) / dur);
        const eased = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        const pt = wire.getPointAtLength(total * eased);
        packet.setAttribute("transform", `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
        if (u < 1) pktFrame = requestAnimationFrame(tick);
      }
      pktFrame = requestAnimationFrame(tick);
    }

    function renderStep(idx, withMotion) {
      const steps = meta.runs[activeRun] || [];
      if (!steps.length) return;
      stepIndex = Math.max(0, Math.min(steps.length - 1, idx));
      const cur = steps[stepIndex];
      const usedWires = new Set(steps.map(s => s.wire));
      const doneWires = new Set(steps.slice(0, stepIndex).map(s => s.wire));
      const runNodes = new Set();
      steps.forEach(s => { runNodes.add(s.from); runNodes.add(s.to); });

      wireEls.forEach((el, key) => {
        el.classList.remove("on", "done", "hot", "ok", "fail", "ret");
        let head = "";
        if (key === cur.wire) {
          const isFail = cur.tone === "risk" || cur.kind === "fail" || cur.kind === "lost";
          const isOk = cur.tone === "ok";
          el.classList.add(isFail ? "fail" : isOk ? "ok" : "hot");
          if (cur.kind === "reply") el.classList.add("ret");
          head = isFail ? "-del" : isOk ? "-new" : "-sig";
        } else if (doneWires.has(key)) {
          el.classList.add("done");
          head = "-sig";
        } else if (usedWires.has(key)) {
          el.classList.add("on");
        }
        el.setAttribute("marker-end", `url(#${uid}-head${head})`);
      });

      nodeEls.forEach(node => {
        const nid = node.dataset.tpNode;
        const isFail = cur.tone === "risk" || cur.kind === "fail" || cur.kind === "lost";
        node.classList.toggle("active", nid === cur.from || (nid === cur.to && !isFail));
        node.classList.toggle("err", isFail && nid === cur.to);
        node.classList.toggle("dim", !runNodes.has(nid));
      });

      pinGroups.forEach(grp => {
        const isRun = grp.dataset.tpPinsRun === activeRun;
        grp.toggleAttribute("hidden", !isRun);
        if (!isRun) return;
        all(".tp-pin", grp).forEach(pin => {
          const pi = Number(pin.dataset.tpPin);
          pin.classList.toggle("done", pi < stepIndex);
          pin.classList.toggle("hot", pi === stepIndex);
          if (pi === stepIndex) pin.setAttribute("aria-current", "step");
          else pin.removeAttribute("aria-current");
        });
      });

      hudRuns.forEach(hr => {
        const isRun = hr.dataset.tpHudRun === activeRun;
        hr.hidden = !isRun;
        if (!isRun) return;
        all("[data-hud-step]", hr).forEach(h => { h.hidden = Number(h.dataset.hudStep) !== stepIndex; });
      });

      detailPanels.forEach(panel => {
        panel.hidden = !(panel.dataset.tpDetailRun === activeRun && Number(panel.dataset.tpDetailStep) === stepIndex);
      });

      railRuns.forEach(rail => {
        const isRun = rail.dataset.tpRailRun === activeRun;
        rail.hidden = !isRun;
        if (!isRun) return;
        all("li[data-tp-step]", rail).forEach(row => {
          row.classList.toggle("active", Number(row.dataset.tpStep) === stepIndex);
        });
      });

      applySyncedCode(cur);
      if (withMotion) animatePacket(cur);
      else stopPacket();
      updateTransport();
    }

    function setRun(runKey, targetStep) {
      pause();
      if (!meta.runs[runKey]) return;
      activeRun = runKey;
      const parts = runKey.split(":");
      activeScenario = parts[0];
      scBtns.forEach(btn => {
        const active = btn.dataset.tpScenario === activeScenario;
        btn.setAttribute("aria-pressed", String(active));
        if (active && toggleWrap) toggleWrap.hidden = !btn.dataset.hasOff;
      });
      if (toggleInput && parts[1]) toggleInput.checked = parts[1] !== "off";
      const steps = meta.runs[activeRun];
      renderStep(targetStep === undefined ? steps.length - 1 : targetStep, false);
    }

    topo._selectRunStep = (runKey, idx) => setRun(runKey, idx);

    function startPlay() {
      if (playing === instance) return pause();
      if (playing) playing.pause();
      playing = instance;
      const steps = meta.runs[activeRun] || [];
      const last = steps.length - 1;
      if (stepIndex >= last) renderStep(0, true);
      else renderStep(stepIndex, true);
      function advance() {
        if (playing !== instance || document.hidden || !topo.getClientRects().length) return pause();
        if (stepIndex >= last) return pause();
        renderStep(stepIndex + 1, true);
        playTimer = setTimeout(advance, Math.round(1350 / speed));
      }
      playTimer = setTimeout(advance, Math.round(1350 / speed));
    }

    scBtns.forEach(btn => {
      btn.onclick = () => {
        const sid = btn.dataset.tpScenario;
        const wantOff = toggleInput && !toggleInput.checked && Boolean(btn.dataset.hasOff);
        setRun(sid + (wantOff ? ":off" : ":on"));
      };
    });
    if (toggleInput) {
      toggleInput.onchange = () => {
        const candidate = activeScenario + (toggleInput.checked ? ":on" : ":off");
        if (meta.runs[candidate]) setRun(candidate);
      };
    }
    if (playBtn) playBtn.onclick = startPlay;
    if (prevBtn) prevBtn.onclick = () => { pause(); renderStep(stepIndex - 1, true); };
    if (nextBtn) nextBtn.onclick = () => { pause(); renderStep(stepIndex + 1, true); };
    if (range) range.oninput = () => { pause(); renderStep(Number(range.value), false); };
    speedBtns.forEach(btn => {
      btn.onclick = () => {
        speed = Number(btn.dataset.tpSpeed) || 1;
        speedBtns.forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
      };
    });
    all(".tp-pin", svg).forEach(pin => {
      pin.onclick = () => { pause(); renderStep(Number(pin.dataset.tpPin), true); };
    });
    railRuns.forEach(rail => {
      all("li[data-tp-step]", rail).forEach(row => {
        row.onclick = event => {
          if (event.target.closest("a")) return;
          pause();
          renderStep(Number(row.dataset.tpStep), true);
        };
      });
    });

    function inspectNode(nid) {
      selectedNode = selectedNode === nid ? null : nid;
      nodeEls.forEach(n => n.classList.toggle("sel", n.dataset.tpNode === selectedNode));
      if (!inspWrap) return;
      inspWrap.hidden = !selectedNode;
      inspPanels.forEach(p => { p.hidden = p.dataset.tpInspect !== selectedNode; });
    }
    nodeEls.forEach(node => {
      node.onclick = () => inspectNode(node.dataset.tpNode);
    });
    topo.querySelector("[data-tp-close-inspect]")?.addEventListener("click", () => inspectNode(null));

    if (codeSlot && codeExhibitId) {
      hostRefreshers.push(exploring => {
        const doc = figure.closest(".doc");
        const hosted = hostInto(codeSlot, doc, codeExhibitId, exploring);
        if (codeFallback) codeFallback.hidden = hosted;
        if (hosted) applySyncedCode((meta.runs[activeRun] || [])[stepIndex]);
        else clearSyncedCode();
      });
    }
    renderStep(stepIndex, false);
  }
  all(".topology").forEach(setupTopology);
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
