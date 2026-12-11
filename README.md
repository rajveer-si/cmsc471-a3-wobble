# How Do You Find a Planet You Can't See?

A short scrolling explainer of the wobble method, one of the main ways astronomers find planets around other stars. It uses 256 real speed measurements of the star 51 Pegasi, the first Sun-like star found to have a planet.

Live demo: https://rajveer-si.github.io/cmsc471-a3-wobble/

Team: Yashas Bhat and Rajveer Singh (CMSC471 Fall 2026, Group 21)

## What's on the page

1. **The clue.** Six years of measurements of the star's speed. Zoomed out they look like noise. Zoom in to the first month and a wave shows up.
2. **The tug.** How a planet pulls its star around, and how that motion shifts the star's light toward blue or red. A slider moves the planet around its orbit.
3. **The planet's year.** Drag a slider to fit a wave to the data and find the planet's 4.2-day year yourself.
4. **The planet.** How 51 Pegasi b compares with about 1,200 other planets found the same way. A year slider and the per-year bar chart filter the scatterplot.

## Running it

It's a static site with no build step. It loads JSON, so it needs a local web server instead of opening the file directly:

```bash
python3 scripts/serve.py 8000
```

Then open http://localhost:8000.

To rebuild the data files from the raw downloads (needs Python 3.11+ and NumPy):

```bash
python3 scripts/prepare_data.py
```

## Files

- `index.html`: the page text and layout
- `css/style.css`: styles
- `js/main.js`: loads the data and builds each chapter
- `js/lib.js`: shared pieces (scroll handling, sliders, tooltip, chart frame)
- `js/chapters/`: one file per chapter
- `scripts/prepare_data.py`: turns the raw downloads into `data/rv_51peg.json` and `data/planets.json`
- `data/raw/`: the original downloads, unchanged

## Data and credits

- **51 Pegasi speeds:** Butler et al. 2006, "Catalog of Nearby Exoplanets," ApJ 646, 505 (Lick Observatory), via the [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu).
- **Planet catalog:** NASA Exoplanet Archive, Planetary Systems Composite Parameters table. This research has made use of the NASA Exoplanet Archive, which is operated by the California Institute of Technology, under contract with the National Aeronautics and Space Administration under the Exoplanet Exploration Program.
- **Sodium wavelength (589.29 nm):** NIST Atomic Spectra Database.
- **Title photo:** ESO / Digitized Sky Survey 2, CC BY 4.0.
- **Code library:** built with [D3.js](https://d3js.org).
- **Visual style:** inspired by pocket hardware samplers.

The same credits are on the page itself, in the footer and under each chart.
