## Bundled-tree release — 2026-12-02
- Python: 14 tests passed, including original preparation/security checks, source
  counts, excluded owner field, mapped attributes, bounding rectangles, unknown
  canopy, default/override/deactivation behavior and restart persistence.
- Node real-data model checks passed.
- Chromium UI smoke passed: 695 default Stadspark records on fresh offline start,
  synthetic replacement, 277 Valleistraat defaults, area isolation, reload,
  restoration of 695 trees, 2D/3D and synthetic DXF import. No page errors.
- Offline startup observed 0.23 s in this environment, not a laptop guarantee.
- One dependency warning from the environment's anyio pytest plugin; no test failure.
- This run does not validate survey accuracy, live PDOK availability, actual Windows
  startup or real binary DWG conversion. The inventory includes stumps; no living-
  tree filter or new detailed tree information panel was implemented.

Previous test history follows.

# Iteration 2 validation — 1 December 2026

Tests use deliberately synthetic fixtures, never claimed municipal observations.
Actual municipal KLIC DWG and tree inventory were not supplied.

| Test | Result |
|---|---|
| Python pipeline/API suite | 12 passed; ~0.5 seconds on this environment |
| Node real-mode model | Passed: null measurements, no generated assets/groundwater/heat, investigation verdict |
| GeoJSON WGS84 → RD | Known RD point round-trip within 1 cm (projection check, not survey accuracy) |
| Spatial clipping | Crossing line clipped to selected rectangle; out-of-area points excluded with counts |
| Missing values/duplicates | Null retained; exact normalized duplicates removed and counted |
| Invalid geometry/measurements | Self-intersecting polygon, bad CSV coordinates and zero dimension block activation |
| Manual attribute mapping | Custom tree-height field retained correctly |
| DXF extraction | Block translation, layer mapping and ignored TEXT entities reported; unknown depth retained |
| DWG without converter | Clear error; no false successful import |
| Preview/confirmation/replacement | No active change before commit; invalid upload leaves old dataset intact |
| Persistence/area isolation | Restart restores active version; other area unchanged |
| Deactivation | Removes active overlay, retains original bytes and version history |
| Local service boundary | Invalid Host/Origin/token rejected, backend/private paths not served, responses no-store |
| Public-data relay | Exact URL allowlist tests pass; no arbitrary local/credentialed/alternate-host requests |
| Canopy analysis | Duplicate overlapping crowns count once; circle area within polygon approximation tolerance; missing inputs return null |
| Chromium UI flow | Passed: synthetic DXF KLIC mapping/unknown-depth 3D, preview → confirm → 2D/3D → area switch → reload → deactivate; no page JavaScript errors |
| Offline startup | Approximately 0.21–0.23 seconds on test machine; not a laptop guarantee |
| Live Stadspark scene | Loaded 740 BGT surfaces and 122 3DBAG building objects; about 49 seconds; inspected 2D/3D screenshots |
| Live missing service | Overpass unavailable in this environment; trees/lights remain unknown, no fabricated fallback |
| Original demo regression | Explicit offline demo loaded 164 example trees and 121 example utility paths; no page JavaScript errors |

## Unverified or deliberately unavailable
- Actual binary DWG conversion with ODA: converter and representative DWG absent.
  DXF extraction and the missing-converter error path are tested; they are not proof
  of DWG fidelity. Compare the real drawing against a CAD viewer before use.
- Real tree/KLIC data alignment, completeness, measurement accuracy, depth and
  layer semantics remain unverified. No real-data benchmark can replace this check.
- Full Valleistraat live-source coverage was not downloaded in the live test;
  area isolation was tested using synthetic inputs/offline scene.
- Windows/macOS launchers were reviewed but not executed on those OSes.
- Full representative large-file performance, external-reference CAD, curved-entity
  fidelity and complex municipal delivery edge cases remain unverified.
- Public basemap tile access and Overpass depend on the user's network/browser.
- No validated climate raster, PET/UTCI, cooling benefit, rooting volume or approved
  planting suitability model is implemented. No accuracy claim is made for them.
- Source metadata about survey dates/accuracy cannot be verified from an uploaded
  filename or user-declared value origin.

## Reproduce
`python -m pip install -r requirements-dev.txt`
`python -m pytest -q`
`node tests/test_realdata.cjs`
`python -m playwright install chromium`
`python -m tests.browser_smoke`
The UI test starts its own local server and temporary private store. DTV_CHROMIUM
can select an existing executable. Browser provisioning in this sandbox required
an alternate packaged Chromium; this is not a runtime application dependency.

Tested runtime: Python 3.12; Flask 3.1.3, Shapely 2.2.0, pyproj 3.8.0, ezdxf 1.4.5,
pytest 9.2.0. One unrelated preinstalled pytest-plugin deprecation warning remains.
