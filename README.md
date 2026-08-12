# Bahrain Development Feasibility Engine

Interactive site-feasibility model for the Kingdom of Bahrain: location scoring for
five asset classes, a full development pro-forma, a 155-cell district × use
feasibility matrix, and six back-tested case studies.

**`index.html` is the whole app** — one self-contained file, no build step, no
dependencies. Open it directly in a browser, or serve the folder (below).

---

## Run it locally

```bash
python3 -m http.server 8903 --directory ~/bahrain-feasibility
```

Then open <http://localhost:8903>. Stop it with `Ctrl+C`.

A localhost link only works on this machine — to let other people look at it,
use the shared link instead (see below).

### Why this lives in the home folder, not on the Desktop

macOS privacy protection blocks apps from reading `~/Desktop` without explicit
permission, so a web server launched from Claude Code returns 404 for every file
there. The real project therefore lives at `~/bahrain-feasibility`, and
`~/Desktop/bahrain-feasibility` is a symlink to it — one click away in Finder,
while the server can actually read it. Editing through either path edits the same
files.

## Live site

**<https://nununooruddin-dev.github.io/bahrain-feasibility/>**

Public, HTTPS, no account needed — this is the link to send people.
Hosted on GitHub Pages from `main`; every push redeploys in about 30 seconds.

```bash
# publish an update
cd ~/bahrain-feasibility
git add -A && git commit -m "what changed" && git push
```

## Also shareable

The published artifact keeps a **stable URL**, so re-publishing after an edit
updates the same link — anyone you have shared it with sees the new version
without you resending anything:

<https://claude.ai/code/artifact/8be0a1bd-992e-4524-ab0c-9e184c2a1d3d>

Artifacts are **private by default**. Use the share menu on the artifact page to
grant access before sending it to anyone.

## Update it

1. Edit `index.html` (or ask Claude Code to, from this folder).
2. Refresh localhost to check the change.
3. Re-publish to the same URL so reviewers get the update.

Keep a copy of anything you might want to roll back to in `versions/`.

---

## What is real data and what is not

| Layer | Status |
|---|---|
| Coastline geometry — `data/bhr.geojson`, geoBoundaries ADM0 (OpenStreetMap, ODbL) | **Measured** |
| District coordinates — `data/bh_places*.json`, OSM place nodes via Overpass | **Measured** |
| Rents, land prices, construction costs, yields, driver scores | **Estimated** — calibrated placeholders |
| Scoring weights and verdict rules | **Judgment** — stated openly in the Method tab |

The Method & data tab in the app carries the full provenance table and says how to
replace each estimate with real figures. The structure of the model is the
contribution; the shipped numbers make it runnable. Do not quote them as appraisal.

## Layout

```
index.html              the app
data/bhr.geojson        Bahrain boundary (source for the map)
data/bh_places*.json    Overpass query results used to verify district coordinates
data/engine-parts/      extracted JS blocks (geography, districts, finance) —
                        handy for rebuilding the shell without retyping the engine
versions/               previous builds kept for rollback
```

## Good questions to ask a reviewer

- Are the district-level rent and land-price estimates in the right range?
- Is the merchant-build conclusion (build-to-sell beats build-to-hold in Bahrain) consistent with what they see in the market?
- Which of the six case studies do they know first-hand, and does the model's
  ex-ante verdict match their memory of the decision?
- What use or district is missing?

Not investment advice.
