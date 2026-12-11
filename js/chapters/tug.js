// Chapter 2: why the star moves (a planet pulls it around a shared balance point),
// and how we see that motion (the Doppler shift of its light).
// The orbit is a diagram (not to scale). Below it, a line chart shows the real wavelength of one color of the star's
// light (sodium, 589.29 nm) over one trip of the planet, by the Doppler formula, with no exaggeration.
/* global d3 */
import { stage, scrolly, slider, keyButton, show, tween, reduced, TAU, styleAxis } from "../lib.js";

const C = 299792458;                       // speed of light, m/s
// one exact color in the star's light: sodium's line, at its real wavelength (NIST; middle of the D1/D2 pair)
const NA = 589.29;   // nm

export default function tug({ rv }) {
  const S = stage(document.getElementById("st-tug"), { title: "Diagram · star and planet, seen from above", credit: "orbit not to scale · wavelength: NIST" });
  const { svg, W, H } = S, K = rv.fit.K;

  // Staging (one change per scroll step, everything else still):
  //   0: the star and planet circle.   1: they stop, with the star crossing our view (speed 0).
  //   2: a sketch of one wave shows what a wavelength is.   3: no change (the siren card).
  //   4: the wavelength chart appears, its dot on the dashed line (star still).
  //   5: the star swings toward us (arrow, speed readout); the dot drops into the blue half.
  //   6: no change (the card explains the scale).
  // ---- orbit diagram ----
  const orbit = svg.append("g");
  const B = { x: W / 2, y: 136 }, Rp = 100, Rs = 20;
  orbit.append("circle").attr("cx", B.x).attr("cy", B.y).attr("r", Rp).attr("fill", "none").attr("stroke", "#4a4a4a").attr("stroke-dasharray", "3 4");
  orbit.append("circle").attr("cx", B.x).attr("cy", B.y).attr("r", Rs).attr("fill", "none").attr("stroke", "#555").attr("stroke-dasharray", "2 3");
  const star = orbit.append("circle").attr("r", 16).attr("fill", "#ffe9b0");
  const planet = orbit.append("circle").attr("r", 6).attr("fill", "#bbb");
  // the shared balance point both bodies circle
  orbit.append("text").attr("x", B.x).attr("y", B.y + 4).attr("text-anchor", "middle").attr("fill", "#888").text("+");
  // its label shows only with the card that names it, so it never sits under the planet when the orbit stops
  const balanceLbl = orbit.append("text").attr("x", B.x - Rs - 22).attr("y", B.y + 4).attr("text-anchor", "end").attr("fill", "#888").text("balance point →");
  const starLbl = orbit.append("text").attr("class", "hi").text("star");
  const planetLbl = orbit.append("text").attr("class", "hi").text("planet");
  const defs = svg.append("defs");
  defs.append("marker").attr("id", "tug-head").attr("viewBox", "0 0 10 10").attr("refX", 5).attr("refY", 5).attr("markerWidth", 4).attr("markerHeight", 4).attr("orient", "auto-start-reverse")
    .append("path").attr("d", "M0,0L10,5L0,10z").attr("fill", "context-stroke");
  const arrow = orbit.append("line").attr("stroke-width", 3).attr("marker-end", "url(#tug-head)").attr("opacity", 0);
  orbit.append("text").attr("x", B.x).attr("y", B.y + Rp + 30).attr("text-anchor", "middle").text("↓ toward us on Earth");

  // ---- sketch: what a wavelength is (in the space the wavelength chart uses later) ----
  const sketch = svg.append("g");
  const wl = 150, wy = 400, amp = 26, x0 = 150, x1 = W - 30;
  sketch.append("path").attr("fill", "none").attr("stroke", "#e8e8e8").attr("stroke-width", 2)
    .attr("d", d3.line()(d3.range(x0, x1 + 1, 2).map(x => [x, wy - amp * Math.cos((x - x0 - wl / 2) / wl * TAU)])));
  const c1 = x0 + wl / 2, c2 = c1 + wl;   // two crests
  for (const c of [c1, c2]) sketch.append("line").attr("x1", c).attr("x2", c).attr("y1", wy - amp - 4).attr("y2", wy - amp - 22).attr("stroke", "var(--orange)");
  sketch.append("line").attr("x1", c1 + 4).attr("x2", c2 - 4).attr("y1", wy - amp - 14).attr("y2", wy - amp - 14).attr("stroke", "var(--orange)").attr("stroke-width", 2)
    .attr("marker-start", "url(#tug-head)").attr("marker-end", "url(#tug-head)");
  sketch.append("text").attr("x", c2 + 16).attr("y", wy - amp - 10).attr("class", "or").text("wavelength: one crest to the next");
  sketch.append("text").attr("x", x0).attr("y", 330).text("a sound wave, drawn as a line");

  // ---- line chart: the wavelength of one color of the star's light over one trip of the planet ----
  // Real values, no exaggeration: the y axis is zoomed to ±0.00015 nm around 589.29 nm.
  const lam = th => NA * (1 + K * Math.cos(th) / C);   // Doppler: wavelength stretched (away) or squeezed (toward us)
  const spec = svg.append("g");
  const cm = { l: 150, r: W - 30, t: 312, b: H - 64 };
  const xc = d3.scaleLinear().domain([0, 360]).range([cm.l, cm.r]);
  const yc = d3.scaleLinear().domain([NA - 0.00015, NA + 0.00015]).range([cm.b, cm.t]);
  spec.append("rect").attr("x", cm.l).attr("width", cm.r - cm.l).attr("y", cm.t).attr("height", yc(NA) - cm.t).attr("fill", "#ff3d7f").attr("opacity", 0.12);
  spec.append("rect").attr("x", cm.l).attr("width", cm.r - cm.l).attr("y", yc(NA)).attr("height", cm.b - yc(NA)).attr("fill", "#3f9dff").attr("opacity", 0.12);
  spec.append("text").attr("x", xc(180)).attr("y", cm.t + 14).attr("text-anchor", "middle").attr("fill", "#ff6f9a").text("redshift (longer)");
  spec.append("text").attr("x", cm.r - 6).attr("y", cm.b - 6).attr("text-anchor", "end").attr("fill", "#6fb6ff").text("blueshift (shorter)");
  spec.append("line").attr("x1", cm.l).attr("x2", cm.r).attr("y1", yc(NA)).attr("y2", yc(NA)).attr("stroke", "#777").attr("stroke-dasharray", "4 3");
  styleAxis(spec.append("g").attr("transform", `translate(${cm.l},0)`).call(d3.axisLeft(yc).tickValues([NA - 0.0001, NA, NA + 0.0001]).tickFormat(d3.format(".4f"))));
  styleAxis(spec.append("g").attr("transform", `translate(0,${cm.b})`).call(d3.axisBottom(xc).tickValues([0, 90, 180, 270, 360]).tickFormat(d => d + "°")));
  spec.append("text").attr("x", 14).attr("y", cm.t - 12).text("wavelength of the star's light (nm)");
  spec.append("text").attr("x", cm.r).attr("y", cm.b + 50).attr("text-anchor", "end").text("planet's position in its orbit →");
  spec.append("path").attr("fill", "none").attr("stroke", "#e8e8e8").attr("stroke-width", 2)
    .attr("d", d3.line()(d3.range(0, 360.5, 2).map(d => [xc(d), yc(lam(d / 360 * TAU))])));
  const dot = spec.append("circle").attr("r", 6).attr("stroke", "#fff").attr("stroke-width", 1.5);

  // color fades smoothly with the star's speed: white when still, full blue/red at top speed toward/away
  const shiftColor = t => d3.interpolateRgb("#e8e8e8", t > 0 ? "#ff6f9a" : "#6fb6ff")(Math.min(1, Math.abs(t)));

  // ---- drawing ----
  let theta = Math.PI / 2, raf = 0, playing = false, showSpeed = false;
  function draw() {
    const px = B.x + Rp * Math.cos(theta), py = B.y + Rp * Math.sin(theta);
    const sx = B.x - Rs * Math.cos(theta), sy = B.y - Rs * Math.sin(theta);
    const vAway = K * Math.cos(theta);   // m/s along our line of sight; positive = away (red shift)
    planet.attr("cx", px).attr("cy", py); planetLbl.attr("x", px + 10).attr("y", py + 4);
    star.attr("cx", sx).attr("cy", sy); starLbl.attr("x", sx + 20).attr("y", sy - 14);
    const L = 42 * Math.abs(Math.cos(theta));   // arrow: only the part of the motion along our line of sight
    arrow.attr("x1", sx).attr("y1", sy).attr("x2", sx).attr("y2", sy - Math.sign(vAway) * L).attr("stroke", shiftColor(vAway / K));
    const deg = ((theta / TAU * 360) % 360 + 360) % 360;
    dot.attr("cx", xc(deg)).attr("cy", yc(lam(theta))).attr("fill", shiftColor(vAway / K));
    if (showSpeed) S.readout((vAway < -0.5 ? "-" : " ") + String(Math.round(Math.abs(vAway))).padStart(2, "0"), vAway > 0.5 ? "m/s away" : vAway < -0.5 ? "m/s toward us" : "m/s", 3);
    S.describe(`The star moves ${Math.abs(vAway).toFixed(0)} meters per second ${vAway > 0 ? "away from us, so its light shifts to red" : "toward us, so its light shifts to blue"}.`);
  }
  const play = () => {
    if (playing || reduced) return; playing = true; keys.play.setAttribute("aria-pressed", "true"); keys.play.lastChild.textContent = "Pause";
    let last = null;
    const tick = t => { if (!playing) return; if (last !== null) theta = (theta + (t - last) / 1000 * TAU / 8) % TAU; last = t; Kn.set(theta / TAU * 360); draw(); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
  };
  const pause = () => { playing = false; cancelAnimationFrame(raf); keys.play.setAttribute("aria-pressed", "false"); keys.play.lastChild.textContent = "Play"; };
  let cancel = () => {};
  const moveTo = (to, ms = 1200) => { cancel(); cancel = tween(theta, to, ms, v => { theta = v; Kn.set(((theta / TAU * 360) % 360 + 360) % 360); draw(); }); };

  const Kn = slider(S.controls, { min: 0, max: 360, step: 1, value: 90, label: "Move the planet around its orbit", ends: ["0°", "360° (one full trip)"],
    format: v => { const va = K * Math.cos(v / 360 * TAU); return Math.abs(va) < 0.5 ? "star: not moving toward or away" : `star: ${Math.round(Math.abs(va))} m/s ${va > 0 ? "away" : "toward us"}`; }, onInput: v => { cancel(); pause(); theta = v / 360 * TAU; draw(); } });
  const keys = { play: keyButton(S.controls, "Play") };
  keys.play.onclick = () => { cancel(); playing ? pause() : play(); };

  // only animate while the chapter is on screen; resume when the reader comes back to the first card
  let state = 0;
  new IntersectionObserver(([e]) => { if (!e.isIntersecting) pause(); else if (state === 0) play(); }).observe(document.getElementById("ch-tug"));
  scrolly(document.getElementById("ch-tug"), st => {
    state = st; cancel(); pause();
    balanceLbl.attr("opacity", st === 0 ? 1 : 0);
    show(sketch, st === 2);
    show(spec, st >= 4);
    arrow.attr("opacity", st >= 5 ? 1 : 0);
    showSpeed = st >= 5; if (!showSpeed) S.readout("", "", 3);
    if (st === 0) play();
    if (st >= 1 && st <= 4) moveTo(Math.PI / 2, 600);   // star crossing our view: speed 0
    if (st >= 5) moveTo(Math.PI);                       // star swings toward us
  });
  show(spec, false, 0); show(sketch, false, 0); S.readout("", "", 3); draw();
}
