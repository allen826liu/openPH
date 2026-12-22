# OpenPH v2 (Independent Preview)

Standalone, zero-dependency static preview of **OpenPH** — designed for side-by-side comparison on GitHub Pages without modifying any existing sites or server configurations.

## Structure

- `index.html` — Efficiency-first Campus Utility Launcher (Spotlight search + frequent tools dock + live IB / AP / GPA & Schedule Conflict workbench)
- `study.html` — Curated Study Hub (CN-direct external links + in-page study brief reader + login-gated submission)
- `board.html` — Campus Pain-Point Wish Board (frictionless public voting with anti-spam guard + strict verified-vote counting + login-gated submission)
- `impact.html` — English Admissions-Grade Impact Report (placeholder sample dataset clearly labeled)

## Design

Warm paper background, yellow for section entrances and whatever is selected, pastel cards for tools, large round corners. All colours, radii and shadows are variables at the top of `assets/styles.css`; use those instead of writing new hex values.

- Text on yellow or on a pastel always uses `--on-color`, in light and dark mode.
- One black pill (`.btn-primary`) for the main action; everything else is a bordered pill.
- Latin text is Arimo (self-hosted), Chinese is the system sans. Weights are 400 and 700 only. Comic Neue is only for the pink notice board on the home page.
- A new home page section is one entry in `SECTIONS` in `assets/home.js`.
- The logo is `assets/img/mascot.webp`; favicon and share image are made from it.

## Local Preview

```bash
python3 -m http.server 8770 --directory openph-v2
```

Open `http://localhost:8770`.

## GitHub Pages Side-by-Side Preview

All asset and page links are relative, with zero external CDN or Google Fonts requests. Copy the contents of `openph-v2/` into a subdirectory (e.g., `v2/`) on the `gh-pages` branch to preview side-by-side with the existing preview at `/`.
