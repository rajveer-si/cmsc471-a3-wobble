// Chapter 1: the 256 real speeds of 51 Pegasi. All six years look like noise; one month shows a wave.
/* global d3 */
import { stage, scrolly, styleAxis, tr, tip, keyButton } from "../lib.js";

export default function clue({ rv }) {
  const S = stage(document.getElementById("st-clue"), { title: "51 Pegasi · speed toward or away from us", credit: "Lick Observatory, 1995–2001" });
  const { svg, W, H } = S, pts = rv.points;
  const m = { l: 56, r: 18, t: 26, b: 40 };
  const fmt = d3.utcFormat("%b %-d, %Y");
  const allDomain = d3.extent(pts, d => d.when);
  const monthDomain = [pts[0].when, d3.utcDay.offset(pts[0].when, 30)];
  const x = d3.scaleUtc().domain(allDomain).range([m.l, W - m.r]);
  const y = d3.scaleLinear().domain([-90, 90]).range([H - m.b, m.t]);

  const gx = svg.append("g").attr("transform", `translate(0,${H - m.b})`);
  styleAxis(svg.append("g").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(6)));
  svg.append("text").attr("x", 14).attr("y", m.t - 10).text("speed (m/s)");
  // explains the thin line on each dot, in every view
  svg.append("text").attr("x", W - m.r).attr("y", m.t - 10).attr("text-anchor", "end").text("thin line on each dot = measurement uncertainty");
  svg.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(0)).attr("y2", y(0)).attr("stroke", "#444").attr("stroke-dasharray", "3 4");
  // the two halves of the chart, lit up one at a time by the cards: above the line = away (red), below = toward us (blue)
  const halves = svg.insert("g", ":first-child").selectAll("rect").data([{ dir: "away", y0: 90, y1: 0, col: "#ff3d7f" }, { dir: "toward", y0: 0, y1: -90, col: "#3f9dff" }])
    .join("rect").attr("x", m.l).attr("width", W - m.l - m.r).attr("y", d => y(d.y0)).attr("height", d => y(d.y1) - y(d.y0)).attr("fill", d => d.col).attr("opacity", 0);
  const awayLbl = svg.append("text").attr("class", "hi halo").attr("opacity", 0).attr("x", W - m.r - 4).attr("y", y(0) - 8).attr("text-anchor", "end").text("↑ moving away");
  const towardLbl = svg.append("text").attr("class", "hi halo").attr("opacity", 0).attr("x", W - m.r - 4).attr("y", y(0) + 18).attr("text-anchor", "end").text("↓ moving toward us");
  // each label appears with its own card, then stays
  function lightHalf(dir, st) {
    awayLbl.attr("opacity", st >= 1 ? 1 : 0); towardLbl.attr("opacity", st >= 2 ? 1 : 0);
    halves.transition().duration(400).attr("opacity", d => d.dir === dir ? 0.16 : 0);
    awayLbl.attr("fill", dir === "away" ? "#ff6f9a" : null).attr("font-weight", dir === "away" ? 600 : null);
    towardLbl.attr("fill", dir === "toward" ? "#6fb6ff" : null).attr("font-weight", dir === "toward" ? 600 : null);
  }

  const plot = svg.append("g");
  plot.append("clipPath").attr("id", "clue-clip").append("rect").attr("x", m.l - 6).attr("y", 0).attr("width", W - m.l - m.r + 12).attr("height", H);
  const g = plot.append("g").attr("clip-path", "url(#clue-clip)");
  const bars = g.selectAll("line.err").data(pts).join("line").attr("class", "err").attr("stroke", "#777").attr("stroke-width", 1);
  // month view only: a dotted line through each night's average speed, so the rise and fall is easy to follow.
  // It joins the data, in time order; it is not a fitted wave.
  const nights = d3.rollups(pts.filter(p => p.when <= monthDomain[1]), v => ({ when: new Date(d3.mean(v, p => +p.when)), rv: d3.mean(v, p => p.rv) }), p => +d3.utcDay.floor(p.when))
    .map(([, v]) => v).sort((a, b) => a.when - b.when);
  const trace = g.append("path").attr("fill", "none").attr("stroke", "var(--orange)").attr("stroke-width", 1.5).attr("stroke-dasharray", "2 4").attr("opacity", 0);
  const dots = g.selectAll("circle").data(pts).join("circle").attr("r", 3).attr("fill", "var(--sig)")
    .attr("tabindex", 0).attr("role", "img").attr("aria-label", d => `${fmt(d.when)}: ${d.rv} m/s`);

  function place(ms) {
    styleAxis(tr(gx, ms).call(d3.axisBottom(x).ticks(W > 500 ? 7 : 4)));
    tr(dots, ms).attr("cx", d => x(d.when)).attr("cy", d => y(d.rv));
    tr(trace, ms).attr("d", d3.line().x(d => x(d.when)).y(d => y(d.rv))(nights));
    tr(bars, ms).attr("x1", d => x(d.when)).attr("x2", d => x(d.when)).attr("y1", d => y(d.rv - d.err)).attr("y2", d => y(d.rv + d.err));
  }
  const inView = d => d.when >= x.domain()[0] && d.when <= x.domain()[1];
  function setView(month, ms = 900) {
    x.domain(month ? monthDomain : allDomain);
    place(ms);
    trace.transition("fade").duration(ms).attr("opacity", month ? 0.9 : 0);   // named, so it runs alongside the move in place()
    keys.all.setAttribute("aria-pressed", String(!month)); keys.month.setAttribute("aria-pressed", String(month));
    const n = pts.filter(inView).length;
    S.readout(String(n), "points shown", 3);
    S.describe(month
      ? `The first 30 days of measurements, ${n} points. The speed rises and falls between about −60 and +60 m/s several times, like a wave.`
      : `All 256 speed measurements of 51 Pegasi from 1995 to 2001. Between −73 and +70 m/s. At this zoom they look like a noisy band.`);
  }

  // details on demand: the nearest point to the pointer
  svg.on("pointermove", ev => {
    const [px, py] = d3.pointer(ev);
    const vis = pts.filter(inView);
    const d = d3.least(vis, d => (x(d.when) - px) ** 2 + (y(d.rv) - py) ** 2);
    if (!d || Math.hypot(x(d.when) - px, y(d.rv) - py) > 30) { tip.hide(); dots.attr("fill", "var(--sig)"); return; }
    dots.attr("fill", e => e === d ? "var(--orange)" : "var(--sig)");
    tip.show(`<b>${fmt(d.when)}</b><br>${d.rv > 0 ? "away" : "toward us"}: ${Math.abs(d.rv)} ± ${d.err} m/s`, ev);
  }).on("pointerleave", () => { tip.hide(); dots.attr("fill", "var(--sig)"); });
  dots.on("focus", (ev, d) => tip.show(`<b>${fmt(d.when)}</b><br>${d.rv > 0 ? "away" : "toward us"}: ${Math.abs(d.rv)} ± ${d.err} m/s`, ev.target)).on("blur", tip.hide);

  const keys = { all: keyButton(S.controls, "All 6 years", "light"), month: keyButton(S.controls, "First month", "light") };
  keys.all.onclick = () => setView(false);
  keys.month.onclick = () => setView(true);

  setView(false, 0);
  // steps: 0 the data · 1 above the line (away) · 2 below the line (toward) · 3 the first month (two cards)
  scrolly(document.getElementById("ch-clue"), st => { lightHalf(st === 1 ? "away" : st === 2 ? "toward" : null, st); setView(st >= 3); });
}
