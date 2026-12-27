(function (global) {
  'use strict';
  const M = global.LessonMotion;
  const esc = M.escape;
  const op = v => `opacity="${M.clamp(v).toFixed(3)}"`;
  const rise = e => `opacity="${e.opacity.toFixed(3)}" transform="translate(0 ${e.y.toFixed(2)})"`;

  const ROLES = {
    blue: ['var(--role-blue-stroke)', 'var(--role-blue-bg)', 'var(--role-blue-ink)'],
    amber: ['var(--role-amber-stroke)', 'var(--role-amber-bg)', 'var(--role-amber-ink)'],
    red: ['var(--role-red-stroke)', 'var(--role-red-bg)', 'var(--role-red-ink)'],
    green: ['var(--role-green-stroke)', 'var(--role-green-bg)', 'var(--role-green-ink)'],
    plum: ['var(--role-plum-stroke)', 'var(--role-plum-bg)', 'var(--role-plum-ink)'],
    accent: ['var(--accent)', 'var(--accent-soft)', 'var(--accent-ink)']
  };

  const ICONS = {
    client: '<rect x="3" y="4" width="14" height="10" rx="2"/><path d="M1 16h18"/>',
    api: '<path d="M7 5L2 10l5 5M13 5l5 5-5 5M11 4l-2 12"/>',
    queue: '<rect x="2" y="5" width="4" height="10" rx="1"/><rect x="8" y="5" width="4" height="10" rx="1"/><rect x="14" y="5" width="4" height="10" rx="1"/>',
    worker: '<circle cx="10" cy="10" r="3"/><path d="M10 2v2.5M10 15.5V18M2 10h2.5M15.5 10H18M4.3 4.3l1.8 1.8M13.9 13.9l1.8 1.8M15.7 4.3l-1.8 1.8M6.1 13.9l-1.8 1.8"/>',
    db: '<ellipse cx="10" cy="4.5" rx="7" ry="2.5"/><path d="M3 4.5v11c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-11"/><path d="M3 10c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5"/>',
    shield: '<path d="M10 2l7 3v5c0 4.2-3 7-7 8-4-1-7-3.8-7-8V5l7-3z"/>',
    clock: '<circle cx="10" cy="10" r="7.5"/><path d="M10 6v4l3 2"/>',
    doc: '<path d="M5 2h7l4 4v12H5z"/><path d="M12 2v4h4M8 10h5M8 13.5h5"/>',
    terminal: '<rect x="2" y="3" width="16" height="14" rx="2"/><path d="M5.5 8.5L8.5 11l-3 2.5M10.5 13.5h4"/>',
    bolt: '<path d="M11 2L4 11h5l-1 7 7-9h-5z"/>'
  };

  function pickRole(role) {
    return ROLES[role] || ROLES.accent;
  }

  function resolveText(value, lang) {
    if (value == null) return '';
    if (typeof value === 'string') return value;
    return lang === 'pt-BR' ? (value.pt ?? value['pt-BR'] ?? value.en ?? '') : (value.en ?? value['en-US'] ?? value.pt ?? '');
  }

  function diagram(body, { w = 1040, h = 440, view = '', camera = false, scroll = false, defs = '', narrow = null, hud = '' } = {}) {
    const one = (content, box, cls) =>
      `<svg class="${cls}" viewBox="${box}" preserveAspectRatio="xMidYMid meet" role="img"${camera ? ' data-qa-camera="camera frames focus"' : ''}>${defs}${content}</svg>`;
    const wide = one(body, view || `0 0 ${w} ${h}`, narrow ? 'sc-only-wide' : '');
    const tall = narrow ? one(narrow.body, narrow.view || `0 0 ${narrow.w} ${narrow.h}`, 'sc-only-narrow') : '';
    const scrollAttrs = scroll ? ' sc-wide" data-qa-scroll="horizontal diagram scroll on mobile' : '';
    return `<div class="sc-full${scrollAttrs}">${hud}${wide}${tall}</div>`;
  }

  function split({ kicker = '', say = '', sub = '', read = '', visual = '' }) {
    return `<div class="sc-split" data-voice="scene"><div class="sc-copy">${kicker ? `<p class="sc-label">${kicker}</p>` : ''}<p class="sc-say" data-qa-text="say">${say}</p>${sub ? `<p class="sc-sub" data-qa-text="sub">${sub}</p>` : ''}${read ? `<p class="sc-read" data-qa-text="read">${read}</p>` : ''}</div><div class="sc-visual">${visual}</div></div>`;
  }

  function hero({ big = '', say = '', sub = '', badge = '', style = '' }) {
    return `<div class="sc-center" data-voice="scene"${style ? ` style="${style}"` : ''}>${badge ? `<p class="sc-label">${esc(badge)}</p>` : ''}${big ? `<p class="sc-big" data-qa-text="big">${big}</p>` : ''}${say ? `<p class="sc-say" data-qa-text="say">${say}</p>` : ''}${sub ? `<p class="sc-sub" data-qa-text="sub">${sub}</p>` : ''}</div>`;
  }

  function stateHud(entries = []) {
    if (!entries.length) return '';
    return `<div class="sc-hud">${entries.map(item => {
      const roleAttr = item.role ? ` data-role="${esc(item.role)}"` : '';
      const changedCls = item.changed ? ' is-changed' : '';
      return `<div class="sc-hud-item${changedCls}"${roleAttr}><span class="sc-hud-k">${esc(item.key)}</span><span class="sc-hud-v" data-qa-text="hud-${esc(item.key)}">${esc(item.value)}</span></div>`;
    }).join('')}</div>`;
  }

  function terminal(state, time, script, { title = 'terminal', prompt = '$ ', badge = '' } = {}) {
    const simBadge = badge || (state.lang === 'pt-BR' ? 'Simulação' : 'Simulation');
    let out = '';
    script.forEach((lines, k) => {
      if (k > state.step) return;
      const t = k < state.step ? 1e9 : time;
      for (const line of lines) {
        if (t < line.at) continue;
        if (line.type) {
          const slice = M.typed(line.text, t, line.at, line.cps || 30);
          const typing = slice.length < line.text.length;
          out += `<span class="p">${esc(line.prompt ?? prompt)}</span><span class="k">${esc(slice)}</span>${typing ? '<span class="cursor"></span>' : ''}\n`;
        } else {
          const e = M.enter(t, line.at, 0.35, 6);
          const hl = line.hl !== undefined && t >= line.hl && (k === state.step || line.keep);
          out += `<span class="${line.cls || ''}${hl ? ' hl' : ''}" style="${e.style};display:inline-block">${esc(line.text)}</span>\n`;
        }
      }
    });
    return `<div class="sc-center"><div class="mock" data-qa-mock="terminal" data-qa-text="terminal"><div class="mock-bar"><i></i><i></i><i></i><span>${esc(title)}</span><em>${esc(simBadge)}</em></div><pre>${out}</pre></div></div>`;
  }

  function codeCutaway({ title = 'code', meta = '', badge = '', lines = [], highlight = [], pins = [], lang = 'en-US', compact = false } = {}) {
    const simBadge = badge || (lang === 'pt-BR' ? 'Simulação' : 'Simulation');
    const hlSet = new Set(highlight);
    const byLine = new Map();
    for (const pin of pins) {
      const list = byLine.get(pin.line) || [];
      list.push(pin);
      byLine.set(pin.line, list);
    }
    const rows = lines.map((lineText, idx) => {
      const ln = idx + 1;
      const pinHtml = (byLine.get(ln) || []).map(pin =>
        `<div class="code-cut-pin${pin.role ? ` role-${esc(pin.role)}` : ''}">${pin.title ? `<strong>${esc(pin.title)}</strong>` : ''}${esc(pin.text)}</div>`
      ).join('');
      return `<div class="code-cut-line${hlSet.has(ln) ? ' is-hl' : ''}"><span class="code-cut-ln">${ln}</span><span>${esc(lineText)}</span></div>${pinHtml}`;
    }).join('');
    return `<div class="sc-center"><div class="mock${compact ? ' is-compact' : ''}" data-qa-mock="code" data-qa-text="code"><div class="mock-bar"><i></i><i></i><i></i><span>${esc(title)}${meta ? ` · ${esc(meta)}` : ''}</span><em>${esc(simBadge)}</em></div><div class="code-cut-lines">${rows}</div></div></div>`;
  }

  function app({ title, body, badge = '', note = '', lang = 'en-US' }) {
    const simBadge = badge || (lang === 'pt-BR' ? 'Simulação' : 'Simulation');
    return `<div class="sc-center"><div class="mock-app" data-qa-mock="app" data-qa-text="app"><div class="mock-app-bar"><b>${esc(title)}</b><em>${esc(simBadge)}</em></div><div class="mock-app-body">${body}</div></div>${note ? `<p class="sc-note">${esc(note)}</p>` : ''}</div>`;
  }

  function quiz({ id, kicker = '', title, question, hint = '', options, correct, feedback, sources }) {
    for (const option of options) {
      if (!feedback[option.value]) throw new Error(`Quiz ${id}: missing feedback for ${option.value}`);
    }
    const firstWrong = options.find(option => option.value !== correct);
    if (!firstWrong) throw new Error(`Quiz ${id}: requires at least one wrong option`);
    return {
      id,
      kind: 'practice',
      kicker,
      title,
      sources,
      initialInputs: { a: '' },
      auditDefault: false,
      controls: [{ key: 'a', type: 'choice', label: { en: 'Answer', pt: 'Resposta' }, options }],
      auditCases: [
        { id: 'right', inputs: { a: correct } },
        { id: 'wrong', inputs: { a: firstWrong.value } }
      ],
      ready: s => s.step > 0 || s.inputs.a !== '',
      waitLabel: { en: 'Choose an answer', pt: 'Escolha uma resposta' },
      steps: [
        { id: 'prompt', label: { en: 'Choose an answer below.', pt: 'Escolha uma resposta abaixo.' }, duration: 0.55 },
        { id: 'feedback', label: { en: 'Review the causal explanation.', pt: 'Veja a explicação causal.' }, duration: 0.55, cta: { en: 'Check', pt: 'Conferir' } }
      ],
      render({ state, time, lang, t }) {
        const answer = state.inputs.a;
        const enterCopy = M.enter(state.step === 0 ? time : 9, 0, 0.45);
        const enterFb = M.enter(state.step === 1 ? time : 0, 0.05, 0.45);
        const qText = resolveText(question, lang);
        const hText = resolveText(hint, lang);
        const fbMap = Object.fromEntries(Object.entries(feedback).map(([k, v]) => [k, resolveText(v, lang)]));
        const longest = Object.values(fbMap).reduce((a, b) => (b.length > a.length ? b : a), '');
        const fbMarkup = state.step === 1 && answer
          ? `<p class="sc-feedback${answer === correct ? '' : ' wrong'}" style="${enterFb.style}" data-qa-text="feedback">${esc(fbMap[answer])}</p>`
          : `<p class="sc-feedback" style="visibility:hidden" aria-hidden="true">${esc(longest)}</p>`;
        const caption = state.step === 0 || !answer
          ? (answer ? t('Ready. Check your answer.', 'Pronto. Confira sua resposta.') : t('Choose an answer below.', 'Escolha uma resposta abaixo.'))
          : answer === correct
            ? t('Right. Continue when ready.', 'Certo. Continue quando quiser.')
            : t('Read what changed the outcome.', 'Veja o que muda o resultado.');
        return {
          html: `<div class="sc-center"><div class="sc-question" data-voice="scene" style="${enterCopy.style}"><p class="sc-say" data-qa-text="question">${esc(qText)}</p>${hText ? `<p class="sc-sub" data-qa-text="hint">${esc(hText)}</p>` : ''}${fbMarkup}</div></div>`,
          caption
        };
      }
    };
  }

  function cards(items, time) {
    return `<div class="sc-cards">${items.map((item, idx) =>
      `<div class="sc-card" style="${M.enter(time, 0.08 + idx * 0.14, 0.5).style}" data-qa-text="card-${idx}">${item.tag ? `<b class="sc-card-k">${esc(item.tag)}</b>` : ''}<p>${item.text}</p>${item.sub ? `<span>${item.sub}</span>` : ''}</div>`
    ).join('')}</div>`;
  }

  function renderIcon(name, x, y, stroke) {
    const body = ICONS[name];
    if (!body) return '';
    return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</g>`;
  }

  function node({ x, y, w = 210, h = 104, title, sub = '', value = '', shape = 'module', icon = '', role = 'blue', glow = 0, enter = null, qa = '', focal = '' }) {
    const [stroke, bg, ink] = pickRole(role);
    const g = M.clamp(glow);
    const enterAttrs = enter ? rise(enter) : '';
    const focalAttr = focal ? ` data-qa-focal="${esc(focal)}"` : '';
    const qaTitle = qa ? `data-qa-text="${esc(qa)}"` : 'data-qa-text="node"';
    const cx = x + w / 2;
    const activeStroke = g > 0.01 ? stroke : 'var(--rule-strong)';
    const activeFill = g > 0.35 ? bg : 'var(--raised)';
    const sw = (1.8 + 1.4 * g).toFixed(2);
    let bodySvg = '';
    if (shape === 'cylinder') {
      const ry = 13;
      const topY = y + ry;
      const botY = y + h - ry;
      const halo = g > 0.01
        ? `<rect x="${(x - 7 * g).toFixed(1)}" y="${(y - 7 * g).toFixed(1)}" width="${(w + 14 * g).toFixed(1)}" height="${(h + 14 * g).toFixed(1)}" rx="22" fill="${stroke}" opacity="${(0.18 * g).toFixed(3)}"/>`
        : '';
      bodySvg = `${halo}<path d="M${x} ${topY} L${x} ${botY} A${w / 2} ${ry} 0 0 0 ${x + w} ${botY} L${x + w} ${topY} Z" fill="${activeFill}" stroke="${activeStroke}" stroke-width="${sw}"/><ellipse cx="${cx}" cy="${topY}" rx="${w / 2}" ry="${ry}" fill="${bg}" stroke="${activeStroke}" stroke-width="${sw}"/>`;
    } else if (shape === 'shield') {
      const pts = `${cx},${y} ${x + w},${y + 18} ${x + w - 8},${y + h * 0.68} ${cx},${y + h} ${x + 8},${y + h * 0.68} ${x},${y + 18}`;
      const halo = g > 0.01
        ? `<polygon points="${pts}" fill="${stroke}" opacity="${(0.18 * g).toFixed(3)}" transform="translate(${cx} ${y + h / 2}) scale(1.07) translate(${-cx} ${-(y + h / 2)})"/>`
        : '';
      bodySvg = `${halo}<polygon points="${pts}" fill="${activeFill}" stroke="${activeStroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
    } else if (shape === 'capsule') {
      const rx = h / 2;
      const halo = g > 0.01
        ? `<rect x="${(x - 7 * g).toFixed(1)}" y="${(y - 7 * g).toFixed(1)}" width="${(w + 14 * g).toFixed(1)}" height="${(h + 14 * g).toFixed(1)}" rx="${(rx + 6 * g).toFixed(1)}" fill="${stroke}" opacity="${(0.18 * g).toFixed(3)}"/>`
        : '';
      bodySvg = `${halo}<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${activeFill}" stroke="${activeStroke}" stroke-width="${sw}"/>`;
    } else if (shape === 'stack') {
      const halo = g > 0.01
        ? `<rect x="${(x - 7 * g).toFixed(1)}" y="${(y - 7 * g).toFixed(1)}" width="${(w + 14 * g).toFixed(1)}" height="${(h + 14 * g).toFixed(1)}" rx="18" fill="${stroke}" opacity="${(0.18 * g).toFixed(3)}"/>`
        : '';
      bodySvg = `${halo}<rect x="${x + 7}" y="${y + 7}" width="${w}" height="${h}" rx="12" fill="var(--sunk)" stroke="var(--rule-strong)" stroke-width="1.5"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${activeFill}" stroke="${activeStroke}" stroke-width="${sw}"/><rect x="${x + 12}" y="${y + 8}" width="${w - 24}" height="5" rx="2.5" fill="${stroke}"/>`;
    } else {
      const halo = g > 0.01
        ? `<rect x="${(x - 7 * g).toFixed(1)}" y="${(y - 7 * g).toFixed(1)}" width="${(w + 14 * g).toFixed(1)}" height="${(h + 14 * g).toFixed(1)}" rx="18" fill="${stroke}" opacity="${(0.18 * g).toFixed(3)}"/>`
        : '';
      bodySvg = `${halo}<rect x="${x + 4}" y="${y + 4}" width="${w}" height="${h}" rx="12" fill="var(--rule)" opacity="0.55"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${activeFill}" stroke="${activeStroke}" stroke-width="${sw}"/><rect x="${x + 12}" y="${y + 8}" width="${w - 24}" height="5" rx="2.5" fill="${stroke}"/>`;
    }
    const titleY = shape === 'cylinder'
      ? y + (sub ? h * 0.52 : h * 0.64)
      : shape === 'shield'
        ? y + (sub ? h * 0.42 : h * 0.52)
        : y + (sub ? h * 0.48 : h * 0.58);
    const subY = shape === 'cylinder'
      ? Math.max(y + h * 0.78, titleY + 24)
      : shape === 'shield'
        ? y + h * 0.64
        : y + h * 0.76;
    const iconSvg = icon && shape !== 'shield' ? renderIcon(icon, x + 14, y + (shape === 'cylinder' ? 28 : 20), g > 0.01 ? stroke : 'var(--ink-2)') : '';
    const valueSvg = value !== ''
      ? `<text x="${x + w - 14}" y="${y + (shape === 'cylinder' ? 42 : 34)}" text-anchor="end" class="svg-mono" font-size="18" font-weight="600" fill="${ink}" data-qa-text="node-value">${esc(value)}</text>`
      : '';
    return `<g ${enterAttrs}${focalAttr}>${bodySvg}${iconSvg}<text x="${cx}" y="${titleY.toFixed(1)}" text-anchor="middle" class="svg-display" font-size="24" font-weight="750" fill="var(--ink)" ${qaTitle}>${esc(title)}</text>${sub ? `<text x="${cx}" y="${subY.toFixed(1)}" text-anchor="middle" class="svg-mono" font-size="17.5" fill="${g > 0.35 ? ink : 'var(--ink-2)'}" data-qa-text="node-sub">${esc(sub)}</text>` : ''}${valueSvg}</g>`;
  }

  function edge({ from, to, p = 1, bend = 0, flow = null, role = 'accent', dashed = false, label = '', labelDy = 26 }) {
    const q = M.clamp(p);
    if (q <= 0) return '';
    const [stroke] = pickRole(role);
    const len = M.quadLength(from, to, bend);
    const tip = M.quad(from, to, bend, q);
    const c = tip.c;
    const d = `M${from.x.toFixed(1)} ${from.y.toFixed(1)} Q${c.x.toFixed(1)} ${c.y.toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
    const mid = M.quad(from, to, bend, 0.5);
    const base = `<path d="${d}" fill="none" stroke="${stroke}" stroke-opacity="0.52" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="${dashed ? '4 9' : len.toFixed(1)}" stroke-dashoffset="${dashed ? 0 : (len * (1 - q)).toFixed(1)}"/>`;
    const run = flow !== null && q >= 1
      ? `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="3 18" stroke-dashoffset="${(-flow * 58).toFixed(1)}"/>`
      : '';
    const head = `<path d="M-11 -7 L0 0 L-11 7" fill="none" stroke="${stroke}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" transform="translate(${tip.x.toFixed(1)} ${tip.y.toFixed(1)}) rotate(${tip.angle.toFixed(1)})"/>`;
    let tag = '';
    if (label && q >= 1) {
      const tw = 24 + String(label).length * 10.6;
      const ly = mid.y + labelDy;
      tag = `<g><rect x="${(mid.x - tw / 2).toFixed(1)}" y="${(ly - 15).toFixed(1)}" width="${tw.toFixed(1)}" height="28" rx="6" fill="var(--surface)" stroke="var(--rule-strong)" stroke-width="1.2"/><text x="${mid.x.toFixed(1)}" y="${(ly + 5).toFixed(1)}" text-anchor="middle" class="svg-mono" font-size="17" font-weight="500" fill="var(--ink-2)" data-qa-text="edge-label">${esc(label)}</text></g>`;
    }
    return `<g>${base}${run}${head}${tag}</g>`;
  }

  function packet({ from, to, bend = 0, p, label, role = 'amber', w = 0, focal = '' }) {
    const q = M.clamp(p);
    if (q <= 0 || p > 1.35) return '';
    const [stroke, bg, ink] = pickRole(role);
    const width = w || 30 + String(label).length * 10.8;
    const h = 38;
    const ghost = (offset, alpha, scale) => {
      const pt = M.quad(from, to, bend, M.easeInOutCubic(M.clamp(q - offset)));
      return `<rect x="${(pt.x - (width / 2) * scale).toFixed(1)}" y="${(pt.y - (h / 2) * scale).toFixed(1)}" width="${(width * scale).toFixed(1)}" height="${(h * scale).toFixed(1)}" rx="${((h / 2) * scale).toFixed(1)}" fill="${stroke}" opacity="${alpha}"/>`;
    };
    const lead = M.quad(from, to, bend, M.easeInOutCubic(q));
    const pop = 0.86 + 0.14 * M.spring(M.segment(q, 0, 0.18)) + 0.08 * M.pulse(q, 0.88, 0.12);
    const trail = q < 1 ? ghost(0.055, 0.16, 0.92) + ghost(0.11, 0.08, 0.84) : '';
    const focalAttr = focal ? ` data-qa-focal="${esc(focal)}"` : '';
    return `<g${focalAttr}>${trail}<g transform="translate(${lead.x.toFixed(1)} ${lead.y.toFixed(1)}) scale(${pop.toFixed(3)})"><rect x="${(-width / 2 - 4).toFixed(1)}" y="${(-h / 2 - 4).toFixed(1)}" width="${(width + 8).toFixed(1)}" height="${h + 8}" rx="${(h + 8) / 2}" fill="${stroke}" opacity="0.2"/><rect x="${(-width / 2).toFixed(1)}" y="${-h / 2}" width="${width.toFixed(1)}" height="${h}" rx="${h / 2}" fill="${bg}" stroke="${stroke}" stroke-width="2.2"/><text y="6" text-anchor="middle" class="svg-mono" font-size="18" font-weight="600" fill="${ink}" data-qa-text="packet" data-qa-allow-overlap="packet in transit">${esc(label)}</text></g></g>`;
  }

  function queue({ x, y, slots = 4, filled = 0, slotW = 54, slotH = 54, gap = 8, role = 'amber', label = '', items = [] }) {
    const [stroke, bg, ink] = pickRole(role);
    const total = slots * slotW + (slots - 1) * gap;
    let out = label
      ? `<text x="${(x + total / 2).toFixed(1)}" y="${(y - 14).toFixed(1)}" text-anchor="middle" class="svg-mono" font-size="18" font-weight="600" fill="var(--ink-2)" data-qa-text="queue-label">${esc(label)}</text>`
      : '';
    for (let i = 0; i < slots; i++) {
      const sx = x + i * (slotW + gap);
      const f = M.clamp(filled - i);
      const s = M.spring(f);
      out += `<rect x="${sx}" y="${y}" width="${slotW}" height="${slotH}" rx="10" fill="var(--surface)" stroke="var(--rule-strong)" stroke-width="1.8" stroke-dasharray="${f > 0 ? 0 : '5 5'}"/>`;
      if (f > 0) {
        const w = slotW * s;
        const h = slotH * s;
        out += `<rect x="${(sx + (slotW - w) / 2).toFixed(1)}" y="${(y + (slotH - h) / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="10" fill="${bg}" stroke="${stroke}" stroke-width="2.2"/>`;
        if (items[i] && f > 0.6) {
          out += `<text x="${(sx + slotW / 2).toFixed(1)}" y="${(y + slotH / 2 + 6).toFixed(1)}" text-anchor="middle" class="svg-mono" font-size="17" font-weight="600" fill="${ink}" data-qa-text="queue-item-${i}">${esc(items[i])}</text>`;
        }
      }
    }
    return `<g>${out}</g>`;
  }

  function sendPacket(link, opts) {
    const horizontal = link.horizontal ?? Math.abs(link.to.x - link.from.x) > Math.abs(link.to.y - link.from.y);
    const len = Math.hypot(link.to.x - link.from.x, link.to.y - link.from.y) || 1;
    const rawPad = horizontal ? (30 + String(opts.label ?? '').length * 10.8) / 2 + 10 : 26;
    const pad = Math.min(rawPad, len * 0.24);
    const ux = (link.to.x - link.from.x) / len;
    const uy = (link.to.y - link.from.y) / len;
    return packet({
      from: { x: link.from.x + ux * pad, y: link.from.y + uy * pad },
      to: { x: link.to.x - ux * pad, y: link.to.y - uy * pad },
      ...opts
    });
  }

  function slab({ x, y, w, h = 64, text = '', sub = '', role = 'accent', dashed = false, enter = null, qa = 'slab', mono = false }) {
    const [stroke, bg, ink] = pickRole(role);
    const enterAttrs = enter ? rise(enter) : '';
    const fill = role === 'neutral' ? 'var(--ground)' : bg;
    const border = role === 'neutral' ? 'var(--rule-strong)' : stroke;
    const textFill = role === 'neutral' ? 'var(--ink)' : ink;
    const cx = x + w / 2;
    const titleY = sub ? y + h * 0.44 : y + h * 0.59;
    const subY = y + h * 0.78;
    return `<g ${enterAttrs}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${fill}" stroke="${border}" stroke-width="2"${dashed ? ' stroke-dasharray="6 5"' : ''}/><text x="${cx.toFixed(1)}" y="${titleY.toFixed(1)}" text-anchor="middle" class="${mono ? 'svg-mono' : 'svg-display'}" font-size="${mono ? 19 : 21}" font-weight="700" fill="${textFill}" data-qa-text="${esc(qa)}">${esc(text)}</text>${sub ? `<text x="${cx.toFixed(1)}" y="${subY.toFixed(1)}" text-anchor="middle" class="svg-mono" font-size="15.5" fill="var(--ink-2)" data-qa-text="${esc(qa)}-sub">${esc(sub)}</text>` : ''}</g>`;
  }

  function factCard({ x = 0, y = 0, w = 460, title = '', rows = [], role = 'accent', time = 9, keyW = 144, rowH = 68, gap = 12, monoKeys = false, qa = 'fact' }) {
    const [stroke, bg, ink] = pickRole(role);
    const headE = rise(M.enter(time, 0.06, 0.35));
    let out = `<g ${headE}><rect x="${x + 4}" y="${y + 4}" width="${w}" height="64" rx="12" fill="var(--rule)" opacity="0.5"/><rect x="${x}" y="${y}" width="${w}" height="64" rx="12" fill="${bg}" stroke="${stroke}" stroke-width="2"/><rect x="${x + 12}" y="${y + 8}" width="${w - 24}" height="4" rx="2" fill="${stroke}"/><text x="${x + 20}" y="${y + 43}" text-anchor="start" class="svg-display" font-size="22" font-weight="750" fill="${ink}" data-qa-text="${esc(qa)}-title">${esc(title)}</text></g>`;
    rows.forEach(([k, v], idx) => {
      const ry = y + 78 + idx * (rowH + gap);
      const e = rise(M.enter(time, 0.16 + idx * 0.11, 0.35));
      const valX = x + keyW + 10;
      const valW = w - keyW - 10;
      out += `<g ${e}><rect x="${x}" y="${ry}" width="${keyW}" height="${rowH}" rx="10" fill="var(--ground)" stroke="var(--rule-strong)" stroke-width="1.5"/><text x="${(x + keyW / 2).toFixed(1)}" y="${(ry + rowH * 0.6).toFixed(1)}" text-anchor="middle" class="${monoKeys ? 'svg-mono' : 'svg-display'}" font-size="20" font-weight="700" fill="var(--ink-2)" data-qa-text="${esc(qa)}-k-${idx}">${esc(k)}</text><rect x="${valX}" y="${ry}" width="${valW}" height="${rowH}" rx="10" fill="var(--raised)" stroke="var(--rule-strong)" stroke-width="1.5"/><text x="${(valX + 16).toFixed(1)}" y="${(ry + rowH * 0.6).toFixed(1)}" text-anchor="start" class="svg-display" font-size="20" font-weight="650" fill="var(--ink)" data-qa-text="${esc(qa)}-v-${idx}">${esc(v)}</text></g>`;
    });
    return `<g>${out}</g>`;
  }

  function checkMark({ x, y, ok = true, r = 13, scale = 1 }) {
    const s = M.clamp(scale);
    if (s <= 0.01) return '';
    const [stroke, bg, ink] = pickRole(ok ? 'green' : 'red');
    const k = (r / 13) * s;
    const glyph = ok ? 'M-6 0 l4 5 l8 -9' : 'M-5 -5 l10 10 m0 -10 l-10 10';
    return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k.toFixed(3)})"><circle r="13" fill="${bg}" stroke="${stroke}" stroke-width="2.2"/><path d="${glyph}" fill="none" stroke="${ink}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  }

  function bar({ x, y, w, h = 48, fillRatio = 0, label = '', rightLabel = '', role = 'accent', rightRole = '', dashed = false, qa = 'bar' }) {
    const [stroke, bg] = pickRole(role);
    const [rStroke, , rInk] = rightRole ? pickRole(rightRole) : [null, null, 'var(--ink-2)'];
    const fw = Math.max(0, w * M.clamp(fillRatio));
    let out = '';
    if (label) {
      out += `<text x="${x}" y="${y - 12}" text-anchor="start" class="svg-display" font-size="21" font-weight="700" fill="var(--ink)" data-qa-text="${esc(qa)}-label">${esc(label)}</text>`;
    }
    if (rightLabel) {
      out += `<text x="${x + w}" y="${y - 12}" text-anchor="end" class="svg-mono" font-size="19" font-weight="600" fill="${rStroke ? rInk : 'var(--ink-2)'}" data-qa-text="${esc(qa)}-right">${esc(rightLabel)}</text>`;
    }
    out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="var(--ground)" stroke="var(--rule-strong)" stroke-width="1.8"${dashed ? ' stroke-dasharray="7 6"' : ''}/>`;
    if (fw > 0.5) {
      out += `<rect x="${x}" y="${y}" width="${fw.toFixed(1)}" height="${h}" rx="10" fill="${bg}" stroke="${stroke}" stroke-width="2.2"/>`;
    }
    return `<g>${out}</g>`;
  }

  global.LessonKit = Object.freeze({
    op,
    rise,
    diagram,
    split,
    hero,
    stateHud,
    terminal,
    codeCutaway,
    app,
    quiz,
    cards,
    node,
    edge,
    packet,
    sendPacket,
    queue,
    slab,
    factCard,
    checkMark,
    bar,
    resolveText
  });
})(window);
