# CHECKPOINT 05 — bundled real trees, 2026-12-02

This section supersedes earlier tree-data gaps below. Repository: Yoloboyboy/Test-1.

## Completed tasks
- Inspected 31,335 source records and supplied Excel field dictionary.
- Bundled sanitized full GeoJSON plus 695 Stadspark and 277 Valleistraat RD records.
- Default trees load automatically; private uploads override per area. Deactivation
  restores bundled defaults. Map and canopy analysis use the same effective data.
- Mapped species for existing tooltip; retained year/size/risk/source attributes.
- Documented source limitations and future enrichment options. Recovery ZIP 04 saved.

## Created and modified files
Created: backend/bundled.py, scripts/bundle_trees.py, tests/test_bundled.py,
data/trees/{bomen.geojson.gz,stadspark.json,valleistraat.json,metadata.json,README.md}.
Modified: backend/server.py, js/realdata.js, js/app.js, scripts/checkpoint.py,
tests/test_pipeline.py, tests/browser_smoke.py, README.md, AGENTS.md, CHECKPOINT.md,
docs/ARCHITECTURE.md, docs/SOURCE_REGISTER.md, docs/TEST_REPORT.md.

## Technical decisions
- Owner field f9 removed from all shared outputs. User explicitly authorized tree
  distribution; no independent open-data licence asserted. Repository stays private.
- Release data separate from private catalog; upgrades do not erase local uploads.
- Preserve source records/IDs and stumps. Classes remain text, exact dimensions null.
- No UI enrichment project, AHN processing or living-tree filtering added here.
- Full inventory compressed for recovery; only small area subsets loaded at runtime.

## Completed tests and results
14 pytest tests passed; Node model checks passed; Chromium workflow passed with
fresh defaults, area switching, upload replacement, reload, deactivation and DXF.
No page errors. Environment plugin emits one pytest deprecation warning.

## Known bugs and limitations
No new failing regression. Inventory is not guaranteed complete/current: it contains
938 stumps across the full dataset. No crown measurements, almost no trunk classes,
height only categories. Survey date/accuracy unknown. See earlier DWG/model limits.

## Remaining tasks
No remaining implementation tasks for this request. Release destinations: GitHub main
and DigitalTwinVeenendaal-bundled-trees.zip; verify their delivery receipts when resuming.
Future: optional detailed tree panel, current measurements, validated living-tree
classification and actual DWG testing. No user input needed for this release.

## Resuming
Read README and data/trees/README.md; install requirements-dev.txt. Run python run.py
(or launcher). Offline workspace also has defaults. Existing local tree uploads
remain active; deactivate them to see release data. Run python -m pytest -q,
node tests/test_realdata.cjs and python -m tests.browser_smoke before publishing.
To rebuild release data use scripts/bundle_trees.py after reviewing its schema/date
assumptions. Never add private uploads to Git/ZIP. Use scripts/checkpoint.py for ZIPs.
Verify remote branch state before writes; do not force-push. Checkpoint 04 is the
intermediate build; 05/final is the tested bundled-tree release.

---
Historical checkpoint (2026-12-01), retained for context:

# CHECKPOINT — iteration 2 data foundation

Updated: 2026-12-01. Read this first when resuming.
Repository: https://github.com/Yoloboyboy/Test-1 (private, user-authorized).
Status: functional, tested local preparation/viewer release. Full research brief is
NOT complete: actual municipal datasets and validated climate/planting inputs absent.

## Completed tasks
- Audited every original source module and identified simulated data dependencies.
- Preserved JavaScript canvas 2D/3D views; added Python local GIS preparation/service.
- Checked official PDOK, 3DBAG, AHN, heat-map, Kadaster and ezdxf documentation.
- Integrated local DWG conversion adapter (ODA required), DXF, GeoJSON and point CSV.
- Added explicit CRS/unit confirmation, RD transformation, area clipping, attribute
  and CAD layer mapping, geometry validation, deduplication and completeness reports.
- Added preview/confirmation, persistent versions, replacement, deactivation,
  originals, hashes, source attributes, metadata and processing logs.
- Made real-data mode default: no invented trees, utility depth, soil or heat outputs.
- Kept the original simulation available explicitly via ?demo=1.
- Added conservative spatial intersection checks and actual utility distances.
- Added derived circular canopy union from supplied crown diameters, with missing-
  measurement counts; no cooling/shade claim.
- Added read-only allowlisted public-data relay; verified live Stadspark BGT/3DBAG.
- Documented architecture, source register, tests, roadmap, privacy and resumption.
- Created source-only intermediate ZIPs 01 and 02; final source ZIP uses an allowlist.

## Remaining tasks / required user inputs
- Actual KLIC DWG + documentation: CRS/metres, layers, external references, coverage,
  permitted use, source dates and accuracy. Validate conversion with local ODA and
  source CAD viewer. No real binary DWG has been tested here.
- Municipal tree inventory and data dictionary/units/dates: inspect actual quality,
  compare known locations and confirm attributes before relying on derived results.
- Approved Veenendaal planting rules, ownership, access, soil and groundwater inputs.
- Licensed climate/radiation/meteorological data + defensible method before heat,
  PET/UTCI, cooling benefits or reliable future shade modelling.
- Optional future batch import, SHP/GPKG/XLSX/raster/point-cloud readers, interactive
  mapping selectors, redacted reports, DBSCAN exploration, cleanup/retention UI.
- Actual Windows/macOS startup and representative large DWG performance verification.

## Created and modified files
Created: backend/{__init__,pipeline,server,analysis,public_data}.py; run.py;
requirements.txt; requirements-dev.txt; .gitignore; AGENTS.md; CHECKPOINT.md;
js/realdata.js; js/datasets.js; scripts/checkpoint.py;
tests/test_pipeline.py; tests/test_realdata.cjs; tests/browser_smoke.py;
docs/AUDIT.md; docs/SOURCE_REGISTER.md; docs/ARCHITECTURE.md; docs/ROADMAP.md.
Modified: README.md, docs/TEST_REPORT.md, index.html, css/style.css,
js/{data,model,app,map2d,view3d,report,config}.js, platform launch scripts.
Original DATA_NOTES/DEMO_GUIDE/NEXT_STEPS moved to docs/legacy for historical context.
Original geo.js and i18n.js retained; real-mode translations added by adapter.

## Technical decisions
- Browser remains JavaScript; Python adds preparation/storage/analysis, no full rewrite.
- Single-user local service bound to 127.0.0.1. No public hosting, authentication or
  multi-user deployment implied. Python and dependencies required on each laptop.
- Default private storage: ~/.digital-twin-veenendaal, outside source/static root.
  DTV_DATA_DIR may override outside source. Never commit or archive private uploads.
- CAD requires independently confirmed RD New/metres. Never infer CRS from magnitude
  or depth from CAD Z. Unsupported entities are reported; no completeness guarantee.
- Import invalid records block activation; outside/duplicates reported and excluded.
- Missing inputs remain null; real-mode planting verdicts never claim approval.
- Source archive uses scripts/checkpoint.py allowlist. Code repository is private.

## Completed tests and results
- 12 Python tests pass (~0.5 s): clipping/CRS, nulls/duplicates, mapping, invalid
  inputs, DXF blocks, missing DWG converter, transactions/restart/area isolation,
  API boundaries, public relay allowlist, canopy union and unknown result.
- Node model checks pass: no fabricated assets/groundwater/heat, nulls preserved.
- Chromium UI passes: preview, confirmation, 2D/3D, area changes, reload, deactivation;
  synthetic DXF KLIC layer mapping with unknown depth; no page JavaScript errors.
- Live Stadspark: 740 BGT surfaces, 122 3DBAG objects, ~49 s, 2D/3D inspected.
- Explicit demo: 164 example trees, 121 example utility paths; no page errors.
- Offline startup ~0.21–0.23 s in this environment, not a laptop guarantee.
- Full details and unverified cases: docs/TEST_REPORT.md.

## Known limitations and bugs
- Real DWG + ODA conversion unverified; annotations/xrefs/paper-space not integrated.
- Overpass failed in test network; no trees/lights invented. Basemap availability varies.
- 3D ground is flat; unknown-height buildings remain flat, unknown-dimension trees
  and lights use symbolic markers; unknown-depth utilities shown in 2D only.
- One file per area/category version, no multi-file merging/batch upload.
- Pending previews retained on disk; no cleanup UI. Deactivation is not erasure.
- Metadata version=1 denotes format version; UUIDs distinguish dataset revisions.
- No complete CAD worker sandbox/timeout for hostile files; local trusted project use.
- Dataset manager text partly English; source-dependent technical fields remain visible.
- Real-mode PDF export disabled; legacy report contains unsupported metrics.
- Source dates/accuracy/completeness unknown unless provided and checked separately.

## Instructions for resuming
1. Clone private Test-1; read this file, README and docs/ARCHITECTURE.md.
2. Install Python 3.11+: python -m pip install -r requirements-dev.txt.
3. Run python run.py, or platform launcher. Offline: http://127.0.0.1:8000/?offline=1.
4. Run python -m pytest -q; node tests/test_realdata.cjs. For UI: install Playwright
   Chromium, then python -m tests.browser_smoke (optional DTV_CHROMIUM executable).
5. Request the real municipal datasets before claiming actual-data validation. Keep
   these private and separate from the repository. Restore local private storage
   from the user's approved backup if moving computers.
6. Update checkpoint after meaningful changes; create source ZIP with
   python scripts/checkpoint.py ../DigitalTwinVeenendaal-checkpoint-NN.zip.
7. Read current remote state before committing; preserve future unrelated changes.

## Recovery versions
01: original source + audit/checkpoint, before implementation.
02: preparation service + UI/real-data adapter, initial 10-test milestone.
03/final: tested data-foundation source + public relay, canopy metric and handover.
Intermediate versions are available in the originating conversation; GitHub records
source changes. Private dataset backups are intentionally separate.
