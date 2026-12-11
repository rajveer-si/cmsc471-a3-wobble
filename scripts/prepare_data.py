"""Build the two JSON files the page loads, from the raw downloads in data/raw/.

Sources (both from the NASA Exoplanet Archive, https://exoplanetarchive.ipac.caltech.edu):
  1. 51 Peg radial velocities: Lick Observatory, Butler et al. 2006 (ApJ 646, 505), 256 points.
     https://exoplanetarchive.ipac.caltech.edu/data/ExoData/0113/0113357/data/UID_0113357_RVC_001.tbl
  2. The Planetary Systems Composite Parameters table (pscomppars), one row per confirmed planet.
     TAP query: select pl_name,hostname,discoverymethod,disc_year,pl_orbper,pl_bmassj,pl_bmassprov,
                pl_rvamp,pl_orbsmax,st_mass from pscomppars   (format=csv)

Run from the wobble/ folder:  python3 scripts/prepare_data.py
"""
import csv, json, datetime
import numpy as np

JD_UNIX = 2440587.5  # Julian date of 1970-01-01


def fit_sine(t, v, e, P):
    """Weighted least-squares fit of v = a cos(2πt/P) + b sin(2πt/P) + c. Returns (chi2, K, coeffs)."""
    w = 1 / e**2
    X = np.c_[np.cos(2 * np.pi * t / P), np.sin(2 * np.pi * t / P), np.ones_like(t)]
    c = np.linalg.solve(X.T @ (X * w[:, None]), X.T @ (w * v))
    r = v - X @ c
    return (w * r * r).sum(), float(np.hypot(c[0], c[1])), c


# ---- 1. 51 Peg velocities ----
d = np.loadtxt("data/raw/UID_0113357_RVC_001.tbl", comments=("\\", "|"))
t, v, e = d.T
# find the period: coarse search 2-10 days, then a fine search near the best value
span = t.max() - t.min()
grid = 1 / np.arange(1 / 10, 1 / 2, 1 / (10 * span))
P0 = grid[np.argmin([fit_sine(t, v, e, P)[0] for P in grid])]
fine = np.linspace(P0 - 0.003, P0 + 0.003, 6001)
P = float(fine[np.argmin([fit_sine(t, v, e, p)[0] for p in fine])])
chi2, K, c = fit_sine(t, v, e, P)
# the phase-zero time: when the star moves fastest away from us (velocity maximum).
# Stored in days after the first measurement: a time near JD 2.45 million would need far more
# digits of P to stay in phase.
t_max_abs = np.arctan2(c[1], c[0]) / (2 * np.pi) * P
t_max = float((t_max_abs - t.min()) % P)

# minimum planet mass and orbit size (circular orbit, planet much lighter than the star)
G, MSUN, MJUP, AU, DAY = 6.674e-11, 1.989e30, 1.898e27, 1.496e11, 86400
M_STAR = 1.07  # solar masses, from pscomppars
m_sini = K * (P * DAY / (2 * np.pi * G)) ** (1 / 3) * (M_STAR * MSUN) ** (2 / 3) / MJUP
a_au = (G * M_STAR * MSUN * (P * DAY) ** 2 / (4 * np.pi**2)) ** (1 / 3) / AU

def iso(jd):
    return datetime.datetime.fromtimestamp((jd - JD_UNIX) * DAY, datetime.UTC).strftime("%Y-%m-%dT%H:%M")

rv = {
    "star": "51 Peg",
    "source": "Butler et al. 2006, ApJ 646, 505 (Lick Observatory), via the NASA Exoplanet Archive",
    "points": [{"jd": round(float(a), 6), "date": iso(a), "rv": float(b), "err": float(c_)} for a, b, c_ in d],
    "fit": {"P": round(P, 6), "K": round(K, 2), "tMax": round(t_max, 5), "offset": round(float(c[2]), 2),
            "rms": round(float(np.sqrt(np.mean((v - (np.c_[np.cos(2*np.pi*t/P), np.sin(2*np.pi*t/P), np.ones_like(t)] @ c))**2))), 2),
            "mSiniJup": round(float(m_sini), 3), "aAU": round(float(a_au), 4), "mStarSun": M_STAR},
}
json.dump(rv, open("data/rv_51peg.json", "w"), separators=(",", ":"))
print(f"51 Peg: {len(d)} points, P = {P:.5f} d, K = {K:.2f} m/s, m sin i = {m_sini:.3f} MJup, a = {a_au:.4f} AU")

# ---- 2. planets found by the wobble (radial velocity) method ----
rows = list(csv.DictReader(open("data/raw/pscomppars.csv")))
planets = []
for r in rows:
    if r["discoverymethod"] != "Radial Velocity" or not r["pl_rvamp"] or not r["pl_orbper"]:
        continue
    planets.append({"name": r["pl_name"], "year": int(r["disc_year"]), "P": float(r["pl_orbper"]),
                    "K": float(r["pl_rvamp"]), "mass": float(r["pl_bmassj"]) if r["pl_bmassj"] else None})
planets.sort(key=lambda p: p["year"])
# reference points for our own Solar System: the wobble each planet gives the Sun (K for a circular, edge-on orbit)
def k_sun(m_jup, P_days):
    return (2 * np.pi * G / (P_days * DAY)) ** (1 / 3) * m_jup * MJUP / MSUN ** (2 / 3)
solar = [{"name": "Jupiter", "P": 4332.6, "K": round(float(k_sun(1.0, 4332.6)), 2)},
         {"name": "Earth", "P": 365.25, "K": round(float(k_sun(0.003146, 365.25)), 3)}]
json.dump({"source": "NASA Exoplanet Archive, Planetary Systems Composite Parameters (pscomppars)",
           "total": len(rows), "planets": planets, "solar": solar},
          open("data/planets.json", "w"), separators=(",", ":"))
print(f"Catalog: {len(rows)} planets in all, {len(planets)} found by the wobble method with a measured K")
print("Solar System reference:", solar)

