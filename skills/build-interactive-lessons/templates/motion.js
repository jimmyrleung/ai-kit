(function (global) {
  'use strict';
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, p) => a + (b - a) * p;
  const linear = x => clamp(x);
  const easeOutCubic = x => 1 - (1 - clamp(x)) ** 3;
  const easeInOutCubic = x => {
    const u = clamp(x);
    return u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2;
  };
  const easeOutQuint = x => 1 - (1 - clamp(x)) ** 5;
  const easeInOutQuart = x => {
    const u = clamp(x);
    return u < 0.5 ? 8 * u ** 4 : 1 - (-2 * u + 2) ** 4 / 2;
  };
  function spring(x, { damping = 0.72, frequency = 2.2 } = {}) {
    const u = clamp(x);
    if (u >= 1) return 1;
    const w = 2 * Math.PI * frequency;
    const d = Math.sqrt(1 - damping ** 2);
    return 1 - Math.exp(-damping * w * u) * (Math.cos(w * d * u) + (damping / d) * Math.sin(w * d * u));
  }
  function segment(t, start, end, easing = linear) {
    if (end <= start) return t >= end ? 1 : 0;
    return easing(clamp((t - start) / (end - start)));
  }
  function enter(t, start, length = 0.5, rise = 14) {
    const p = easeOutCubic(segment(t, start, start + length));
    const y = (1 - p) * rise;
    return {
      opacity: p,
      y,
      p,
      style: `opacity:${p.toFixed(3)};transform:translateY(${y.toFixed(2)}px)`
    };
  }
  const stagger = (t, i, start, gap = 0.09, length = 0.45, easing = easeOutCubic) =>
    segment(t, start + i * gap, start + i * gap + length, easing);
  const pulse = (t, at, length = 0.55) => Math.sin(Math.PI * segment(t, at, at + length));
  function quad(a, b, bend, p) {
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const c = { x: mx - (dy / len) * bend, y: my + (dx / len) * bend };
    const q = clamp(p);
    const u = 1 - q;
    const x = u * u * a.x + 2 * u * q * c.x + q * q * b.x;
    const y = u * u * a.y + 2 * u * q * c.y + q * q * b.y;
    const tx = 2 * u * (c.x - a.x) + 2 * q * (b.x - c.x);
    const ty = 2 * u * (c.y - a.y) + 2 * q * (b.y - c.y);
    return { x, y, angle: (Math.atan2(ty, tx) * 180) / Math.PI, c };
  }
  function quadLength(a, b, bend, steps = 24) {
    let total = 0;
    let prev = quad(a, b, bend, 0);
    for (let i = 1; i <= steps; i++) {
      const curr = quad(a, b, bend, i / steps);
      total += Math.hypot(curr.x - prev.x, curr.y - prev.y);
      prev = curr;
    }
    return total;
  }
  function cubic(a, b, c, d, p) {
    const q = clamp(p);
    const u = 1 - q;
    return {
      x: u ** 3 * a.x + 3 * u ** 2 * q * b.x + 3 * u * q ** 2 * c.x + q ** 3 * d.x,
      y: u ** 3 * a.y + 3 * u ** 2 * q * b.y + 3 * u * q ** 2 * c.y + q ** 3 * d.y
    };
  }
  function camera(a, b, p) {
    return [a.x, a.y, a.w, a.h]
      .map((v, idx) => lerp(v, [b.x, b.y, b.w, b.h][idx], clamp(p)).toFixed(2))
      .join(' ');
  }
  function contain(source, destination) {
    if (source.w <= 0 || source.h <= 0) throw new Error('Source box requires positive dimensions');
    const scale = Math.min(destination.w / source.w, destination.h / source.h);
    return {
      scale,
      x: destination.x + (destination.w - source.w * scale) / 2 - source.x * scale,
      y: destination.y + (destination.h - source.h * scale) / 2 - source.y * scale
    };
  }
  const typed = (text, t, start, cps = 30) =>
    String(text ?? '').slice(0, Math.max(0, Math.floor((t - start) * cps)));
  function seeded(seed, index) {
    let x = ((seed | 0) ^ Math.imul((index | 0) + 1, 0x9e3779b1)) >>> 0;
    x ^= x >>> 16;
    x = Math.imul(x, 0x85ebca6b) >>> 0;
    x ^= x >>> 13;
    x = Math.imul(x, 0xc2b2ae35) >>> 0;
    return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
  }
  function escape(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[ch]);
  }
  function formatNumber(value, { lang = 'en-US', digits = 1 } = {}) {
    return new Intl.NumberFormat(lang, { maximumFractionDigits: digits }).format(value);
  }
  global.LessonMotion = Object.freeze({
    clamp,
    lerp,
    linear,
    easeOutCubic,
    easeInOutCubic,
    easeOutQuint,
    easeInOutQuart,
    spring,
    segment,
    enter,
    stagger,
    pulse,
    quad,
    quadLength,
    cubic,
    camera,
    contain,
    typed,
    seeded,
    escape,
    formatNumber
  });
})(window);
