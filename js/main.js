// Entry point: load the data, fill the numbers in the text, build each chapter.
import clue from "./chapters/clue.js";
import tug from "./chapters/tug.js";
import fold from "./chapters/fold.js";
import planets from "./chapters/planets.js";

const load = name => fetch(`data/${name}.json`).then(r => { if (!r.ok) throw new Error(`data/${name}.json (${r.status})`); return r.json(); });
let rv, cat;
try {
  [rv, cat] = await Promise.all(["rv_51peg", "planets"].map(load));
} catch (e) {
  document.querySelector("main").insertAdjacentHTML("afterbegin",
    `<div class="load-error" role="alert">The data could not load (${e.message}).<br>Open this page through a web server, not as a file, and reload.</div>`);
  throw e;
}
// time in days from the first measurement, used by every chart
const t0 = rv.points[0].jd;
rv.points.forEach(p => { p.t = p.jd - t0; p.when = new Date(p.date + "Z"); });
const D = { rv, cat };

fillNumbers();
for (const build of [clue, tug, fold, planets]) {
  try { build(D); } catch (e) { console.error(e); }      // one broken chapter must not stop the rest
}
progressBar();

/** Put the numbers that come from the data into the text, so the text always matches the charts. */
function fillNumbers() {
  const f = rv.fit, jup = cat.solar.find(s => s.name === "Jupiter"), earth = cat.solar.find(s => s.name === "Earth");
  const values = {
    K0: f.K.toFixed(0), P2: f.P.toFixed(2), P4: f.P.toFixed(4), a: f.aAU.toFixed(3),
    xMercury: (0.387 / f.aAU).toFixed(0), m: f.mSiniJup.toFixed(2),
  };
  document.querySelectorAll("[data-fit]").forEach(el => { el.textContent = values[el.dataset.fit]; });
  const catValues = { n: cat.planets.length.toLocaleString("en-US"), kJ: jup.K.toFixed(0), kE: (earth.K * 100).toFixed(0) };
  document.querySelectorAll("[data-cat]").forEach(el => { el.textContent = catValues[el.dataset.cat]; });
}

/** Reading progress bar along the top of the page. */
function progressBar() {
  const fill = document.getElementById("progress-fill");
  const update = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    fill.style.width = `${max > 0 ? Math.min(100, 100 * scrollY / max) : 0}%`;
  };
  addEventListener("scroll", update, { passive: true }); addEventListener("resize", update); update();
}
