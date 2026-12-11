// Chapter 4: what kind of planet 51 Peg b is (orbit size to scale), and where it sits among
// every planet found by the wobble method since (NASA Exoplanet Archive).
/* global d3 */
import { stage, scrolly, keyButton, styleAxis, tip, show, tween, reduced } from "../lib.js";

export default function planets({ rv, cat }) {
  const S = stage(document.getElementById("st-planets"), { title: "Orbit sizes, to scale", credit: "fit to the Lick data (Butler et al. 2006)" });
  const { svg, W, H } = S, F = rv.fit;

  // ---- state 0: orbit sizes, to scale ----
  const orbits = svg.append("g");
  const c = { x: 230, y: 230 }, AU = 175;
  const rings = [
    { name: "Earth", a: 1.0, col: "#6fb6ff" },
    { name: "Mercury", a: 0.387, col: "#aaa" },
    { name: "51 Peg b", a: F.aAU, col: "var(--orange)" },
  ];
  orbits.selectAll("circle.ring").data(rings).join("circle").attr("class", "ring").attr("cx", c.x).attr("cy", c.y)
    .attr("r", d => d.a * AU).attr("fill", "none").attr("stroke", d => d.col).attr("stroke-width", d => d.name === "51 Peg b" ? 2.5 : 1.2);
  orbits.append("circle").attr("cx", c.x).attr("cy", c.y).attr("r", 3).attr("fill", "#ffe9b0");
  // labels: 51 Peg b beside its tiny orbit, the others under their rings
  orbits.selectAll("text.ring").data(rings).join("text").attr("class", d => `halo ${d.name === "51 Peg b" ? "or" : "hi"}`)
    .attr("x", d => d.name === "51 Peg b" ? c.x + 16 : c.x).attr("y", d => d.name === "51 Peg b" ? c.y - 12 : c.y + d.a * AU + 16)
    .attr("text-anchor", d => d.name === "51 Peg b" ? "start" : "middle")
    .text(d => `${d.name} · ${d.a.toFixed(d.a < 0.1 ? 3 : 2)} AU`);
  orbits.append("text").attr("x", 470).attr("y", 120).attr("class", "big hi").text("51 Peg b");
  [`year: ${F.P.toFixed(2)} days`, `orbit: ${F.aAU.toFixed(3)} AU`, `mass: at least ${F.mSiniJup.toFixed(2)} Jupiters`, "a hot Jupiter"]
    .forEach((t, i) => orbits.append("text").attr("x", 470).attr("y", 148 + i * 24).attr("class", i === 3 ? "or" : null).text(t));
  orbits.append("text").attr("x", 470).attr("y", 270).text("1 AU = Earth–Sun distance");
  orbits.append("text").attr("x", 470).attr("y", 290).text("Earth's year: 365 days");

  // ---- states 1–3: every planet found by the wobble method ----
  const sc = svg.append("g");
  const m = { l: 62, r: 20, t: 40, b: 170 };   // the bottom 170 px hold the discoveries-per-year bars
  const x = d3.scaleLog().domain([0.5, 1e5]).range([m.l, W - m.r]);
  const y = d3.scaleLog().domain([0.05, 10000]).range([H - m.b, m.t]);   // top: HD 41004 B b wobbles its star 6,114 m/s
  styleAxis(sc.append("g").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(6, "~s")));
  styleAxis(sc.append("g").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(6, "~g")));
  sc.append("text").attr("x", W - m.r).attr("y", H - m.b + 40).attr("text-anchor", "end").text("planet's year (days; each step ×10) →");
  sc.append("text").attr("x", 12).attr("y", m.t - 22).text("↑ star's wobble (m/s; each step ×10)");
  const countLbl = sc.append("text").attr("x", W - m.r).attr("y", m.t - 22).attr("text-anchor", "end").attr("class", "or");
  const ps = cat.planets, peg = ps.find(p => p.name === "51 Peg b");
  // color: discovery year (sequential), so the scatter shows when each kind of planet was found
  const years = d3.extent(ps, p => p.year);
  const col = d3.scaleSequential(t => d3.interpolatePlasma(0.25 + 0.7 * t)).domain(years);
  const dots = sc.append("g").selectAll("circle").data(ps).join("circle")
    .attr("cx", d => x(d.P)).attr("cy", d => y(d.K)).attr("r", 2.6).attr("fill", d => col(d.year)).attr("fill-opacity", 0.8);
  // hot Jupiters: short year, big wobble (the corner 51 Peg b opened)
  const hot = sc.append("g");
  hot.append("rect").attr("x", x(0.7)).attr("y", y(1000)).attr("width", x(10) - x(0.7)).attr("height", y(20) - y(1000))
    .attr("fill", "none").attr("stroke", "var(--orange)").attr("stroke-dasharray", "4 3").attr("rx", 4);
  hot.append("text").attr("class", "or halo").attr("x", x(0.7)).attr("y", y(1000) - 6).text("hot Jupiters: year under 10 days, wobble over 20 m/s");
  sc.append("circle").attr("cx", x(peg.P)).attr("cy", y(peg.K)).attr("r", 6).attr("fill", "var(--orange)").attr("stroke", "#000").attr("stroke-width", 1.5);
  sc.append("text").attr("class", "or halo").attr("x", x(peg.P) - 10).attr("y", y(peg.K) + 4).attr("text-anchor", "end").text("51 Peg b");

  // ---- linked bar chart: planets found per year (the fader and the bars show the same year) ----
  const bars = sc.append("g"), Bb = { t: H - 96, b: H - 22 };   // bars sit under the scatter's x-axis title
  const byYear = d3.rollups(ps, v => v.length, p => p.year).sort((a, b) => a[0] - b[0]);
  const xb = d3.scaleBand().domain(d3.range(years[0], years[1] + 1)).range([m.l, W - m.r]).padding(0.15);
  const yb = d3.scaleLinear().domain([0, d3.max(byYear, d => d[1])]).nice().range([Bb.b, Bb.t]);
  styleAxis(bars.append("g").attr("transform", `translate(0,${Bb.b})`).call(d3.axisBottom(xb).tickValues(xb.domain().filter(y => y % 5 === 0))));
  styleAxis(bars.append("g").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(yb).ticks(2)));
  bars.append("text").attr("x", 12).attr("y", Bb.t - 12).text("planets found each year (bar color = year, same as the dots)");
  const barRects = bars.selectAll("rect").data(byYear).join("rect")
    .attr("x", d => xb(d[0])).attr("width", xb.bandwidth()).attr("y", d => yb(d[1])).attr("height", d => Bb.b - yb(d[1])).attr("fill", d => col(d[0]))
    .attr("tabindex", 0).attr("aria-label", d => `${d[0]}: ${d[1]} planets`).style("cursor", "pointer")
    .on("pointerenter", (ev, d) => tip.show(`<b>${d[0]}</b><br>${d[1]} planets found`, ev)).on("pointermove", ev => tip.move(ev)).on("pointerleave", tip.hide)
    .on("click", (ev, d) => { cancel(); setYear(d[0]); });

  // our own Solar System, for comparison
  const solar = sc.append("g");
  cat.solar.forEach(s => {
    solar.append("circle").attr("cx", x(s.P)).attr("cy", y(s.K)).attr("r", 6).attr("fill", "none").attr("stroke", "var(--blue)").attr("stroke-width", 2);
    solar.append("text").attr("class", "halo").attr("x", x(s.P) + 10).attr("y", y(s.K) + 4).attr("fill", "#6fb6ff").text(`${s.name}: ${s.K < 1 ? (s.K * 100).toFixed(0) + " cm/s" : s.K.toFixed(0) + " m/s"}`);
  });

  // details on demand
  const fmtP = d => d < 10 ? d.toFixed(2) : d3.format(",.0f")(d);
  sc.on("pointermove", ev => {
    const [px, py] = d3.pointer(ev);
    const vis = ps.filter(p => p.year <= year);
    const d = d3.least(vis, p => (x(p.P) - px) ** 2 + (y(p.K) - py) ** 2);
    if (!d || Math.hypot(x(d.P) - px, y(d.K) - py) > 14) { tip.hide(); return; }
    tip.show(`<b>${d.name}</b><br>found ${d.year}<br>year: ${fmtP(d.P)} days<br>wobble: ${d.K} m/s${d.mass ? `<br>mass estimate in the catalog: ${d.mass < 0.1 ? (d.mass * 317.8).toFixed(1) + " Earths" : d.mass.toFixed(2) + " Jupiters"}` : ""}`, ev);
  }).on("pointerleave", tip.hide);

  // year fader: replay the discoveries
  let year = 2026;
  S.controls.innerHTML = `<div class="group"><input class="fader" type="range" min="1995" max="${d3.max(ps, p => p.year)}" step="1" aria-label="Show planets found up to this year"><span class="label">Found<br>by year</span></div><span class="spacer"></span>`;
  const fader = S.controls.querySelector("input");
  fader.value = year = +fader.max;
  const setYear = v => {
    year = Math.round(v); fader.value = year;
    dots.attr("display", d => d.year <= year ? null : "none");
    barRects.attr("fill-opacity", d => d[0] <= year ? 1 : 0.18);
    const n = ps.filter(p => p.year <= year).length;
    countLbl.text(`${n.toLocaleString("en-US")} planets by ${year}`);
    S.readout(String(year), "up to", 4);
    S.describe(`Planets found by the wobble method up to ${year}: ${n}. Each dot shows a planet's year and the size of its star's wobble. 51 Pegasi b is at ${F.P.toFixed(2)} days and ${peg.K} meters per second.`);
  };
  fader.addEventListener("input", () => { cancel(); setYear(+fader.value); });
  const replay = keyButton(S.controls, "Replay");
  let cancel = () => {};
  replay.onclick = () => { cancel(); cancel = tween(1995, +fader.max, 5000, setYear); };

  // steps: 0 orbit sizes · 1 every planet, replayed by year, with the linked bars · 2 the hot-Jupiter box · 3 Jupiter and Earth for comparison
  scrolly(document.getElementById("ch-planets"), st => {
    cancel();
    show(orbits, st === 0); show(sc, st >= 1); show(hot, st === 2); show(solar, st === 3);
    S.controls.style.visibility = st >= 1 ? "visible" : "hidden";
    S.setTitle(st === 0 ? "Orbit sizes, to scale" : "Every planet found by the wobble method");
    S.setCredit(st === 0 ? "fit to the Lick data (Butler et al. 2006)" : "NASA Exoplanet Archive");
    if (st === 0) S.readout(F.aAU.toFixed(3), "AU", 5);
    // first view of the planets: replay the discoveries year by year, so the dots fill in as the reader arrives
    else if (st === 1 && !reduced) { setYear(1995); cancel = tween(1995, +fader.max, 4000, setYear); }
    else setYear(+fader.max);
  });
  show(sc, false, 0); show(solar, false, 0); S.controls.style.visibility = "hidden"; setYear(+fader.max); S.readout(F.aAU.toFixed(3), "AU", 5);
}
