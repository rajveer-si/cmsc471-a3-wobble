// Chapter 3: find the planet's year by fitting a wave to the first month of speeds.
// The reader moves a slider to set how often a smooth wave repeats. For each choice we fit the wave's
// height and timing to the dots (weighted least squares), so the only thing the reader changes is the repeat time.
// When the wave runs through the dots, the time from one wave top to the next is the planet's year.
/* global d3 */
import { stage, scrolly, slider, keyButton, styleAxis, tween, tip, show } from "../lib.js";

/** Weighted least-squares fit of v = a cos(2πt/P) + b sin(2πt/P) + c. Returns the coefficients and the share of variation explained. */
function fitWave(pts, P) {
  const s = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], r = [0, 0, 0];
  for (const p of pts) {
    const w = 1 / p.err ** 2, x = [Math.cos(2 * Math.PI * p.t / P), Math.sin(2 * Math.PI * p.t / P), 1];
    for (let i = 0; i < 3; i++) { r[i] += w * x[i] * p.rv; for (let j = 0; j < 3; j++) s[i][j] += w * x[i] * x[j]; }
  }
  const c = solve3(s, r);
  const f = t => c[0] * Math.cos(2 * Math.PI * t / P) + c[1] * Math.sin(2 * Math.PI * t / P) + c[2];
  const wm = d3.sum(pts, p => p.rv / p.err ** 2) / d3.sum(pts, p => 1 / p.err ** 2);
  let chi = 0, chi0 = 0;
  for (const p of pts) { chi += ((p.rv - f(p.t)) / p.err) ** 2; chi0 += ((p.rv - wm) / p.err) ** 2; }
  const tTop = ((Math.atan2(c[1], c[0]) / (2 * Math.PI) * P) % P + P) % P;   // first wave top after day 0
  return { f, match: Math.max(0, 1 - chi / chi0), tTop };
}
function solve3(A, b) {   // Cramer's rule for a 3×3 system
  const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const D = det(A);
  return [0, 1, 2].map(k => det(A.map((row, i) => row.map((v, j) => (j === k ? b[i] : v)))) / D);
}

export default function fold({ rv }) {
  const S = stage(document.getElementById("st-fold"), { title: "Fit a wave to the first month", credit: "Lick Observatory · Oct 12 – Nov 11, 1995" });
  const { svg, W, H } = S, F = rv.fit;
  const month = rv.points.filter(p => p.t < 30);
  const PMIN = 2, PMAX = 8, STEP = 0.01;
  // the best repeat time, to the slider's 0.01-day step: the month alone gives 4.24 days, and all six years pin it to 4.23,
  // so "best" uses all six years (the fitted period from prepare_data.py, rounded to the slider's step)
  const best = +F.P.toFixed(2);
  const fmt = d3.utcFormat("%b %-d, %Y");

  const m = { l: 56, r: 18, t: 40, b: 70 };
  const x = d3.scaleLinear().domain([0, 30]).range([m.l, W - m.r]);
  const y = d3.scaleLinear().domain([-90, 90]).range([H - m.b, m.t]);
  const xAxis = styleAxis(svg.append("g").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(6)));
  const xTitle = svg.append("text").attr("x", W - m.r).attr("y", H - m.b + 44).attr("text-anchor", "end").text("days since Oct 12, 1995 →");
  const yAxis = styleAxis(svg.append("g").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5)));
  const yTitle = svg.append("text").attr("x", 14).attr("y", m.t - 16).text("speed of the star (m/s)");
  const zero = svg.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(0)).attr("y2", y(0)).attr("stroke", "#333").attr("stroke-dasharray", "3 4");

  const waveG = svg.append("g");
  const wave = waveG.append("path").attr("fill", "none").attr("stroke", "var(--orange)").attr("stroke-width", 2.5);
  const tops = waveG.append("g");
  const dots = svg.append("g").selectAll("circle").data(month).join("circle").attr("r", 3).attr("cx", p => x(p.t)).attr("cy", p => y(p.rv)).attr("fill", "var(--sig)");
  const matchLbl = svg.append("text").attr("x", m.l).attr("y", H - m.b + 48).attr("class", "big or");   // bottom left, under the chart

  // ---- last step: two panels, the start and the end of the data, with the same wave ----
  // After 1996 the star was measured only a few times a year, so only two stretches are dense enough to see a wave:
  // the first weeks (October 1995) and the busiest 20 days of September 2001. The wave is the six-year fit.
  const waveAt = t => F.offset + F.K * Math.cos(2 * Math.PI * (t - F.tMax) / F.P);
  const SPAN = 20;
  const busiest = pts => d3.greatest(pts, a => pts.filter(b => b.t >= a.t && b.t < a.t + SPAN).length).t;
  const late = rv.points.filter(p => p.when.getUTCFullYear() === 2001);
  const fmtShort = d3.utcFormat("%b %-d");
  const panels = [{ label: "1995: the first weeks", start: 0 }, { label: "2001: six years later", start: busiest(late) }]
    .map(pn => ({ ...pn, pts: rv.points.filter(p => p.t >= pn.start && p.t < pn.start + SPAN) }));
  const foldG = svg.append("g").attr("opacity", 0);
  const gapX = 28, pw = (W - m.l - m.r - gapX) / 2, TL = 64, ph = H - m.b - m.t - TL - 24;
  // timeline of every measurement, 1995–2001: one tick each, with the two dense stretches highlighted
  const xt = d3.scaleUtc().domain(d3.extent(rv.points, p => p.when)).range([m.l, W - m.r]);
  const tlY = m.t + 6, tlH = 18;
  foldG.append("text").attr("x", m.l).attr("y", tlY - 6).attr("class", "hi").text("when the star was measured, 1995–2001 (one tick each)");
  foldG.append("g").selectAll("line").data(rv.points).join("line").attr("x1", p => xt(p.when)).attr("x2", p => xt(p.when))
    .attr("y1", tlY).attr("y2", tlY + tlH).attr("stroke", "#bbb").attr("stroke-width", 1);
  styleAxis(foldG.append("g").attr("transform", `translate(0,${tlY + tlH})`).call(d3.axisBottom(xt).ticks(d3.utcYear.every(1)).tickFormat(d3.utcFormat("%Y"))));
  const py = d3.scaleLinear().domain([-90, 90]).range([ph, 0]);
  const panelPos = [];   // [point, x, y] for the tooltip
  panels.forEach((pn, i) => {
    const ox = m.l + i * (pw + gapX), oy = m.t + TL + 20;
    // highlight this stretch on the timeline and link it to its panel
    const t0 = rv.points[0].when.getTime(), a = xt(new Date(t0 + pn.start * 864e5)), b = xt(new Date(t0 + (pn.start + SPAN) * 864e5));
    foldG.append("rect").attr("x", a - 3).attr("width", Math.max(6, b - a + 6)).attr("y", tlY - 3).attr("height", tlH + 6)
      .attr("fill", "none").attr("stroke", "var(--orange)").attr("stroke-width", 2).attr("rx", 2);
    foldG.append("line").attr("x1", (a + b) / 2).attr("x2", ox + pw / 2).attr("y1", tlY + tlH + 18).attr("y2", oy - 22)
      .attr("stroke", "var(--orange)").attr("stroke-dasharray", "3 3");
    const px = d3.scaleLinear().domain([pn.start, pn.start + SPAN]).range([0, pw]);
    const day0 = new Date(rv.points[0].when.getTime() + pn.start * 864e5);
    const g = foldG.append("g").attr("transform", `translate(${ox},${oy})`);
    g.append("rect").attr("width", pw).attr("height", ph).attr("fill", "#101010").attr("stroke", "#2a2a2a");
    g.append("line").attr("x1", 0).attr("x2", pw).attr("y1", py(0)).attr("y2", py(0)).attr("stroke", "#333").attr("stroke-dasharray", "3 4");
    g.append("path").attr("fill", "none").attr("stroke", "var(--orange)").attr("stroke-width", 2)
      .attr("d", d3.line()(d3.range(pn.start, pn.start + SPAN + 0.01, 0.05).map(t => [px(t), py(waveAt(t))])));
    g.selectAll("line.err").data(pn.pts).join("line").attr("class", "err").attr("x1", p => px(p.t)).attr("x2", p => px(p.t))
      .attr("y1", p => py(p.rv - p.err)).attr("y2", p => py(p.rv + p.err)).attr("stroke", "#888");
    g.selectAll("circle").data(pn.pts).join("circle").attr("cx", p => px(p.t)).attr("cy", p => py(p.rv)).attr("r", 3.2).attr("fill", "var(--sig)");
    g.append("text").attr("x", 0).attr("y", -8).attr("class", "hi").text(`${pn.label} · ${pn.pts.length} readings`);
    styleAxis(g.append("g").attr("transform", `translate(0,${ph})`).call(d3.axisBottom(px).tickValues(px.ticks(4).filter(t => t < pn.start + SPAN - 2))   // no tick at the right edge, where its label would be cut off

      .tickFormat(t => fmtShort(new Date(day0.getTime() + (t - pn.start) * 864e5)))));
    if (i === 0) styleAxis(g.append("g").call(d3.axisLeft(py).tickValues([-50, 0, 50])));
    pn.pts.forEach(p => panelPos.push([p, ox + px(p.t), oy + py(p.rv)]));
  });
  foldG.append("text").attr("x", W - m.r).attr("y", H - m.b + 44).attr("text-anchor", "end").text("each panel: 20 days · orange: the same 4.23-day wave in both");

  let P = 3, folded = false;
  function draw() {
    const fit = fitWave(month, P);
    wave.attr("d", d3.line()(d3.range(0, 30.001, 0.05).map(t => [x(t), y(fit.f(t))])));
    matchLbl.text(`match: ${Math.round(fit.match * 100)}%`);
    // once the wave fits (within one slider step of the best), mark each wave top and the time between them
    const tt = Math.abs(P - best) <= STEP + 1e-9 ? d3.range(fit.tTop, 30, P) : [];
    tops.selectAll("circle").data(tt).join("circle").attr("cx", t => x(t)).attr("cy", t => y(fit.f(t))).attr("r", 5).attr("fill", "var(--orange)").attr("stroke", "#000");
    const gaps = tt.slice(1).map((t, i) => [tt[i], t]);
    tops.selectAll("line.gap").data(gaps).join("line").attr("class", "gap").attr("x1", d => x(d[0]) + 6).attr("x2", d => x(d[1]) - 6)
      .attr("y1", y(82)).attr("y2", y(82)).attr("stroke", "var(--orange)");
    tops.selectAll("text").data(gaps).join("text").attr("class", "or").attr("text-anchor", "middle")
      .attr("x", d => x((d[0] + d[1]) / 2)).attr("y", y(82) - 6).text(d => `${(d[1] - d[0]).toFixed(2)} d`);
    tops.selectAll("line.drop").data(tt).join("line").attr("class", "drop").attr("x1", t => x(t)).attr("x2", t => x(t))
      .attr("y1", y(82)).attr("y2", t => y(fit.f(t)) - 6).attr("stroke", "var(--orange)").attr("stroke-dasharray", "2 3");
    S.describe(`A smooth wave that repeats every ${P.toFixed(2)} days, drawn over the first month of speeds. It matches the readings ${Math.round(fit.match * 100)} percent. The best match is at ${best.toFixed(2)} days.`);
  }

  // details on demand: the nearest dot to the pointer, in whichever view is showing
  svg.on("pointermove", ev => {
    const [px, py] = d3.pointer(ev);
    const cand = folded ? panelPos : month.map(p => [p, x(p.t), y(p.rv)]);
    const hit = d3.least(cand, ([, a, b]) => (a - px) ** 2 + (b - py) ** 2);
    const [d, a, b] = hit || [null, 0, 0];
    if (!d || Math.hypot(a - px, b - py) > 20) { tip.hide(); return; }
    tip.show(`<b>${fmt(d.when)}</b><br>${d.rv > 0 ? "away" : "toward us"}: ${Math.abs(d.rv)} ± ${d.err} m/s`, ev);
  }).on("pointerleave", tip.hide);

  const K = slider(S.controls, { min: PMIN, max: PMAX, step: STEP, value: P, label: "The wave repeats every", ends: [`${PMIN} days`, `${PMAX} days`],
    format: v => `${v.toFixed(2)} days`, onInput: v => { cancel(); P = v; draw(); } });
  const sliderEl = S.controls.querySelector(".slider");
  let touched = false;
  sliderEl.querySelector("input").addEventListener("input", () => { touched = true; sliderEl.classList.remove("nudge"); });
  const bestKey = keyButton(S.controls, "Find best fit");
  let cancel = () => {};
  const goTo = to => { cancel(); cancel = tween(P, to, 1400, v => { P = +v.toFixed(2); K.set(P); draw(); }, () => { P = to; K.set(P); draw(); }); };
  bestKey.onclick = () => goTo(best);

  function setFolded(on) {
    folded = on;
    foldG.transition().duration(600).attr("opacity", on ? 1 : 0);
    for (const el of [waveG, xAxis, xTitle, matchLbl, yAxis, zero, yTitle]) el.transition().duration(600).attr("opacity", on ? 0 : 1);
    dots.transition().duration(600).attr("opacity", on ? 0 : 1);
    S.setTitle(on ? "The same wave, six years apart" : "Fit a wave to the first month");
    S.setCredit(on ? "Lick Observatory · 1995–2001" : "Lick Observatory · Oct 12 – Nov 11, 1995");
  }

  // steps: 0 the dots · 1 the wave appears (reader drags) · 2 the best fit, with wave tops · 3 the same wave in 1995 and in 2001
  scrolly(document.getElementById("ch-fold"), st => {
    cancel();
    show(waveG, st >= 1 && st < 3); matchLbl.attr("opacity", st >= 1 && st < 3 ? 1 : 0);
    S.controls.style.visibility = st >= 1 && st < 3 ? "visible" : "hidden";
    setFolded(st === 3);
    if (st === 0) { P = 3; K.set(P); draw(); }
    if (st === 1 && !touched) { P = 3; K.set(P); draw(); }
    sliderEl.classList.toggle("nudge", st === 1 && !touched);   // pulse the slider until the reader first moves it
    if (st === 2 && Math.abs(P - best) > STEP + 1e-9) goTo(best);   // only finish the search if the reader has not found it
  });
  show(waveG, false, 0); matchLbl.attr("opacity", 0); S.controls.style.visibility = "hidden"; draw();
}
