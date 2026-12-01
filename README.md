# One Shot — an explorable volatility field study

A standalone static presentation of Garrett Peuse’s Optiver project: 24 slides,
eight optional explanations, an opening chapter map, animated observed WAP
paths, and an interactive 3D landscape with a 2D alternative.

The volatility explorer adds a second 3D view: current realized volatility,
observed next-window volatility, and mean spread or book size. Open it from the
chapter map or the branches on slides 5, 6 and 17.

All project material was **copied**. The original Optiver directory is read only
to the optional exporter and is not needed to build, run, or deploy this site.
This folder has its own Git repository. Nothing here requires a database,
server-side application, Python installation, or access to the training dataset
at deployment time.

## Run locally

Requires Node.js 20 or newer. The development server and build use Node's standard
library and need no installed packages:

```bash
npm run dev
# http://127.0.0.1:4173
```

```bash
npm run check
npm run build
# Deployable output: dist/
```

For the browser checks:

```bash
npm ci
npm test
```

Tests use `/usr/bin/google-chrome` when available. Else install Playwright’s
Chromium with `npx playwright install chromium`. Set `CHROME_PATH` to use a
different Chromium executable. Screenshots are written to ignored `test-results/`.

## Navigation and content

- `#map` is the opening view. Expand a chapter to see all its slides.
- `#slide/validation` is a directly shareable slide URL.
- `#deep/rmspe?from=validation` opens an explanation and preserves its return slide.
- `#explore/paths?from=windows` opens the path lab.
- `#explore/volatility?from=windows` opens the volatility explorer.
- Left/right arrows navigate slides. Links, controls and charts support keyboard
  navigation; Escape closes enlarged charts.
- Browser back/forward navigation works. Reading progress is stored only in the
  visitor’s browser and is optional if local storage is unavailable.
- Animation respects reduced motion, ends after a short sequence, and supports
  pause/replay. The mobile opening prioritizes the chapter map.

The app uses no runtime CDN or third-party JavaScript. Research claims come from
the copied slides, speaker notes, report, and saved experiment outputs.
Interactive metric examples are labeled as illustrative; weight and bootstrap
controls inspect existing results rather than refitting research models.

## Files

| Location | Purpose |
| --- | --- |
| `site/index.html` | Application shell and metadata |
| `site/app.js` | Navigation, map, explanations and canvas interactions |
| `site/volatility.js`, `site/volatility.css` | Volatility scatterplot, selection, path previews and responsive styles |
| `site/style.css` | Responsive design and print styles |
| `site/assets/slides.json` | Content for the 24 slides |
| `presenter-notes.md` | Speaker explanations for all 24 slides, kept outside the deployed website |
| `site/assets/slide-overrides.json` | Website revisions preserved during re-export |
| `site/assets/paths.json` | Compact export of 300 observed training paths |
| `site/assets/volatility.json` | 1,548 windows with observed next targets, liquidity, and current paths |
| `site/assets/figures/` | Copied original project figures |
| `site/assets/project-report.html` | Copied self-contained research report |
| `source/deck/` | Untouched snapshot of the original slide source |
| `source/original-checksums.json` | SHA-256 hashes of the original presentation at copy time |
| `scripts/export.py` | Optional, one-time exporter from the original project |
| `tests/browser.mjs` | Browser checks for routes and interactions |

To edit an explanation, update its entry in `site/app.js`. To revise a main slide,
update its entry in `site/assets/slides.json` and mirror the changed `title`,
`label`, or `html` fields in `site/assets/slide-overrides.json`. The exporter
applies these overrides after reading the preserved source snapshot, so the
website revisions survive re-export. The copied source snapshot remains intact.

Read or edit `presenter-notes.md` for your speaking script. Its numbered headings
match the current slide titles. The notes are not loaded by the website or copied
into `dist/`; the optional exporter leaves this Markdown file unchanged.

Slides 17–19 explain specialist training and routing, show the held-out evidence,
and then introduce the blend weights. The closing slide presents final results;
future work is an optional expandable section.

## The observed paths

The sample matches the six-stock, seed-0, 50-windows-per-stock selection in the
original `presentation/make_figures.py`: stocks 0, 9, 18, 46, 85 and 96. These IDs
are the course's remapped stock labels.

Each exported path has 121 values on a 0–600-second grid with five-second spacing.
The last observed WAP is carried forward. Values are
`10,000 × log(WAP / first observed WAP)`, in log basis points. Volatility and
regime membership are calculated from the full observed path, using third
cutoffs from all training feature rows. Paths are never individually normalized
or clipped. This six-stock sample is for visualization, not an estimate of the
full market or a representative sample of all stocks.

The opening animation uses a shared `asinh(value / 10)` vertical transform to
show both small and extreme moves. The 3D lab offers compressed or linear height;
its 2D view always uses linear height. Depth is the rank of independent windows
by current volatility, not calendar time. No forecasts are drawn as observations.

Optional re-export, requiring the original dataset plus Python's `polars`,
`numpy` and `beautifulsoup4`:

```bash
python3 scripts/export.py --project ../15_optiver_project_2026
```

## The volatility explorer

The checked-in sample uses NumPy seed 27 to select 18 windows without replacement
from each of the 86 training stocks (1,548 observations). This gives each stock
equal representation; counts from the sample do not estimate full-training
frequencies. All targets and liquidity features are joined by stock/window IDs
from `workflow_attempt_3/outputs/features_train.parquet`. Next volatility is the
observed target, never inferred from neighboring time IDs. Its price path is not
available; the inspection panel displays the current window's observed WAP.

Both volatility axes share bounds and transformations, so the reference plane
means next RV = current RV in both logarithmic and linear views. The liquidity
axis uses a logarithmic scale. No observations are clipped. Full-training
tercile cutoffs classify both current RV and target; validation still derives
cutoffs inside each training fold. Colors encode current regime.

The chart supports rotation by dragging or keyboard sliders, spread/book-size
selection, regime and movement filters, 3D/2D views, guided real examples, point
hover/click, keyboard observation selection, a selectable data table, per-point
WAP previews, and a downloadable dataset. The sample loads only when the
explorer is opened and is reused for subsequent visits. No chart library,
network service or model execution is needed at runtime.

To reproduce this export (requires Python, NumPy, Polars and the original data):

```bash
python3 scripts/export-volatility.py --project ../15_optiver_project_2026
```

## Publish through Git to Cloudflare Pages

Use a **Git-integrated Pages project** for the requested push-to-deploy workflow.
Do not create a Direct Upload project first: that project cannot later switch to
Git integration.

1. Create a separate GitHub repository, such as `enigmatized/one-shot-site`.
2. Push this folder’s `main` branch to that repository.
3. In Cloudflare, create a Pages project using **Import an existing Git repository**.
4. Use these settings:

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Framework preset | None |
| Root directory | Repository root |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Node version | 22 |

5. Review the returned `pages.dev` deployment. Further pushes to `main` deploy
   production; development branches can receive preview deployments.
6. Buy the chosen domain in your registrar account, then add it under the Pages
   project's **Custom domains**. For an apex domain, use Cloudflare nameservers.

The suggested hostname must use letters, digits and hyphens, such as
`one-shot.org`; `one_shot.org` is not a registrable website hostname.
Availability and price still need to be checked before purchase. No domain was
purchased by this project.

If connecting the Git remote manually after creating the repository:

```bash
git remote add origin https://github.com/enigmatized/one-shot-site.git
git push -u origin main
```

Deployment does not require a Wrangler config or a Cloudflare API token in Git.
Keep account credentials out of this repository.

Cloudflare documentation:
[Git integration](https://developers.cloudflare.com/pages/configuration/git-integration/),
[custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/),
[Direct Upload constraints](https://developers.cloudflare.com/pages/get-started/direct-upload/).

## Verification

`npm run check` validates slide counts, paths, feature counts and local asset
references. `npm test` opens every slide on desktop and mobile, exercises all
eight explanation routes, verifies return navigation, keyboard navigation,
metric/weight/bootstrap controls, image enlargement, 3D rotation and filtering,
2D inspection, reduced motion, and missing-page handling. It checks for broken
local requests, browser errors and horizontal overflow.

The optional provenance check verifies that the original presentation files and
its Git status match the copy-time snapshot:

```bash
python3 scripts/verify_original.py --project ../15_optiver_project_2026
```
