// Shared helpers: controls (sliders, keys, seven-segment readout),
// the tooltip, the scroll engine and the chart stage. External code: D3 for drawing.
/* global d3 */

export const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const TAU = Math.PI * 2;

// ---------- seven-segment display (SVG) ----------
const SEGS = { "0": "abcdef", "1": "bc", "2": "abged", "3": "abgcd", "4": "fgbc", "5": "afgcd", "6": "afgedc", "7": "abc",
  "8": "abcdefg", "9": "abcdfg", "-": "g", " ": "", "H": "fbgec", "A": "abcefg", "F": "aefg", "E": "adefg", "n": "ceg", "o": "cdeg", "r": "eg" };
/** Render text like "074" or "1.23" into an SVG of seven-segment digits. */
export function seg(el, text, { digits = 3, h = 30, cls = "" } = {}) {
  const w = h * 0.56, gap = h * 0.16, t = h * 0.12;
  const chars = []; for (const ch of String(text)) { if (ch === "." && chars.length) chars[chars.length - 1].dot = true; else chars.push({ ch, dot: false }); }
  while (chars.length < digits) chars.unshift({ ch: " ", dot: false });
  const W = chars.length * (w + gap);
  const p = (x, y) => `${x},${y}`;
  const segPoly = (s, ox) => {
    const L = ox, R = ox + w, T = 0, M = h / 2, B = h, k = t / 2;
    switch (s) {
      case "a": return [p(L + k, T), p(R - k, T), p(R - t, T + t), p(L + t, T + t)];
      case "d": return [p(L + t, B - t), p(R - t, B - t), p(R - k, B), p(L + k, B)];
      case "g": return [p(L + k, M), p(L + t, M - k), p(R - t, M - k), p(R - k, M), p(R - t, M + k), p(L + t, M + k)];
      case "f": return [p(L, T + k), p(L + t, T + t), p(L + t, M - k), p(L, M - k / 2)];
      case "e": return [p(L, M + k / 2), p(L + t, M + k), p(L + t, B - t), p(L, B - k)];
      case "b": return [p(R, T + k), p(R, M - k / 2), p(R - t, M - k), p(R - t, T + t)];
      case "c": return [p(R, M + k / 2), p(R, B - k), p(R - t, B - t), p(R - t, M + k)];
    }
  };
  let svg = `<svg class="seg ${cls}" width="${W}" height="${h}" viewBox="-2 0 ${W + 2} ${h}" aria-hidden="true">`;
  chars.forEach((c, i) => {
    const ox = i * (w + gap), lit = SEGS[c.ch] ?? "";
    for (const s of "abcdefg") svg += `<polygon class="${lit.includes(s) ? "on" : "off"}" points="${segPoly(s, ox).join(" ")}"/>`;
    svg += `<circle class="${c.dot ? "on" : "off"}" cx="${ox + w + gap / 2}" cy="${h - t / 2}" r="${t / 2}"/>`;
  });
  el.innerHTML = svg + "</svg>";
  el.setAttribute("role", "img"); el.setAttribute("aria-label", text);
}

// ---------- tooltip ----------
const tipEl = Object.assign(document.createElement("div"), { className: "tip" });
tipEl.setAttribute("aria-hidden", "true");   // the same details are in each chart's text description
document.body.appendChild(tipEl);
export const tip = {
  show(html, ev) { tipEl.innerHTML = html; tipEl.style.opacity = 1; tip.move(ev); },
  move(ev) {   // ev is a pointer event, or an element (keyboard focus)
    const p = ev.clientX !== undefined ? { x: ev.clientX, y: ev.clientY } : (r => ({ x: r.right, y: r.top }))(ev.getBoundingClientRect());
    const x = Math.min(p.x + 14, innerWidth - tipEl.offsetWidth - 8);
    tipEl.style.left = x + "px"; tipEl.style.top = (p.y + 14) + "px";
  },
  hide() { tipEl.style.opacity = 0; },
};

// ---------- scroll engine ----------
/** Each chapter has .step elements. When a step crosses the middle of the screen,
 *  chapter.go(index) is called. go() must set a full state, so scrolling back up works. */
export function scrolly(root, go) {
  const steps = [...root.querySelectorAll(".step")];
  let current = -1;
  const make = () => new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const i = steps.indexOf(e.target);
      steps.forEach((s, j) => s.classList.toggle("active", j === i));
      // several short cards can share one chart state: data-s names it (default: the card's position)
      const st = e.target.dataset.s !== undefined ? +e.target.dataset.s : i;
      if (st === current) return;
      current = st;
      go(st);
    });
  }, { rootMargin: matchMedia("(max-width: 860px)").matches ? "-72% 0px -26% 0px"   // phones: the chart covers the top half
        : "-48% 0px -48% 0px" });
  let io = make();
  steps.forEach(s => io.observe(s));
  // the trigger line differs on phones: rebuild the observer when the window crosses that width
  matchMedia("(max-width: 860px)").addEventListener("change", () => { io.disconnect(); io = make(); steps.forEach(s => io.observe(s)); });
}

/** Transition helper that respects reduced motion. */
export const tr = (sel, ms = 750) => sel.transition().duration(reduced ? 0 : ms).ease(d3.easeCubicInOut);

/** Simple frame loop that tweens a number. Returns a cancel function. */
export function tween(from, to, ms, onFrame, onDone) {
  if (reduced || ms === 0) { onFrame(to); onDone && onDone(); return () => {}; }
  let raf, t0;
  const ease = d3.easeCubicInOut;
  const tick = t => { t0 ??= t; const k = Math.min(1, (t - t0) / ms); onFrame(from + (to - from) * ease(k)); if (k < 1) raf = requestAnimationFrame(tick); else onDone && onDone(); };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}

/** Build one LCD stage: the bar with a title and readout, an SVG chart and a controls row. */
export function stage(host, { title, W = 760, H = 500, credit = "" }) {
  host.innerHTML = `<div class="stage"><div class="lcd"><div class="lcd-bar"><span class="title">${title}</span>
    ${credit ? `<span class="credit">${credit}</span>` : ""}
    <span class="readout"><span class="rd"></span><span class="unit"></span></span></div>
    <svg class="chart" viewBox="0 0 ${W} ${H}" role="group"></svg></div><div class="controls"></div></div>`;
  const svg = d3.select(host).select("svg.chart");
  // keep chart text readable when the chart is drawn small (phones): scale it up, capped at 1.4x
  new ResizeObserver(([e]) => { const k = Math.min(1.4, Math.max(1, W / e.contentRect.width)); svg.style("--k", k.toFixed(2)); }).observe(svg.node());
  const rd = host.querySelector(".rd"), unit = host.querySelector(".unit");
  return {
    svg, W, H, controls: host.querySelector(".controls"),
    readout(text, u, digits = 4) { seg(rd, text, { digits, h: 22 }); unit.textContent = u; },
    setTitle(t) { host.querySelector(".lcd-bar .title").textContent = t; },
    setCredit(t) { const c = host.querySelector(".lcd-bar .credit"); if (c) c.textContent = t; },
    describe(t) { svg.attr("aria-label", t); },
  };
}

export function styleAxis(g) { g.attr("class", "axis"); g.select(".domain").remove(); g.selectAll("line").attr("stroke", "#3a3a3a"); return g; }

/** Fade an element group in or out. */
export function show(sel, on, ms = 500) { return tr(sel, ms).attr("opacity", on ? 1 : 0).attr("pointer-events", on ? null : "none"); }

/** Add a keycap button to a controls row. style: "" (black), "light" or "orange". */
export function keyButton(parent, label, style = "") {
  const b = Object.assign(document.createElement("button"), { className: `key ${style}`.trim(), innerHTML: `<span class="led"></span>${label}` });
  b.type = "button"; b.setAttribute("aria-pressed", "false");
  parent.appendChild(b); return b;
}


/** A plain labelled slider: "Label: value" above a horizontal range input. Returns {set(v)} (set does not call onInput). */
export function slider(parent, { min, max, step, value, label, format = v => v, onInput, ends = [] }) {
  const wrap = Object.assign(document.createElement("label"), { className: "slider" });
  wrap.innerHTML = `<span class="slider-head"><span class="slider-label">${label}</span><b class="slider-value"></b></span>
    <input type="range" min="${min}" max="${max}" step="${step}"><span class="slider-ends"><span>${ends[0] ?? ""}</span><span>${ends[1] ?? ""}</span></span>`;
  const input = wrap.querySelector("input"), out = wrap.querySelector(".slider-value");
  const show = v => { out.textContent = format(+v); input.setAttribute("aria-valuetext", format(+v)); };
  input.value = value; show(value);
  input.addEventListener("input", () => { show(input.value); onInput(+input.value); });
  parent.appendChild(wrap);
  return { set: v => { input.value = v; show(v); } };
}
