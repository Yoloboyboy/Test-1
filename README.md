# Digital Twin Veenendaal — iteration 2

Existing JavaScript 2D/3D viewer, extended with a **local Python dataset service**.
Default mode uses available real data and leaves missing data unknown. This is a
working preparation and spatial-screening prototype, **not planting approval or a
validated heat model**. The supplied Veenendaal tree inventory is now bundled.
Actual KLIC DWG conversion still requires verification with the real delivery.

## Start on Windows
1. Install Python 3.11 or newer from python.org (include the Python launcher).
2. Extract this ZIP completely. Double-click **start-windows.bat**.
3. The first run installs Python dependencies and opens http://127.0.0.1:8000.
   Keep the terminal open while using the app. Later starts reuse `.venv`.

Mac/Linux: `sh start-mac-linux.sh`. Manual: `python -m pip install -r requirements.txt`
then `python run.py`. Opening index.html alone cannot process DWG or save datasets.
This release is local software, not a hosted website/link that works without setup.
The original browser code remains JavaScript because browsers run that directly;
Python handles GIS preparation, storage and derived canopy calculations.

## Trees included automatically
The release includes 31,335 source tree records, with **695 in Stadspark** and
**277 in Valleistraat**. Start normally with the launcher: no tree upload is needed.
Defaults work in both the live view and offline workspace; demo mode stays simulated.
The data badge reads **Bundled tree inventory**. Existing local tree uploads keep
priority. To use the bundled trees instead, deactivate the active Trees upload in
Manage datasets. To use newer data, upload it there as before; it replaces trees
only in the selected area. Deactivation restores the bundled inventory.

Species are mapped for the existing hover tooltip. Planting years and height
classes are retained for future features. Height classes are not exact heights;
no crown sizes are supplied, so trees remain symbolic points in 3D. The source
includes stumps; counts are inventory records, not verified living-tree totals.
See [tree data documentation](data/trees/README.md) for all fields and limitations.

## Import KLIC DWG
1. Install [ODA File Converter](https://www.opendesign.com/guestfiles/oda_file_converter)
   locally. The app checks whether ezdxf can find it. Configuration guidance:
   [ezdxf odafc](https://ezdxf.readthedocs.io/en/stable/addons/odafc.html).
   DWG cannot be read by ezdxf alone. DXF is the alternative without ODA.
2. Choose **Stadspark** or **Valleistraat** in the main view. The configured RD
   study rectangle is used automatically; data outside it is reported and excluded.
3. Open **Manage datasets / Gegevens beheren**. Select the file and KLIC category.
4. Enter source organization/restrictions; confirm **EPSG:28992** and metre units
   from the delivery documentation. A file's coordinate magnitudes are not proof.
5. Validate and preview. Inspect CAD layers, geometry types, unsupported entities,
   clipping counts, missing fields and sample features.
6. In the mapping section map CAD layer names to categories, e.g.
   `{"GAS":"gas","WATER":"water"}`; preview again after edits. Unmapped types
   remain unknown. Text/annotations do not establish utility coverage.
7. **Confirm preparation and replace this category** activates the preview for this
   area only. Upload other datasets individually through the same workflow.

DWG support is implemented but end-to-end conversion has **not** been verified with
an installed ODA converter or your actual DWG. CAD Z is never assumed to be depth.
Unknown depths appear only in 2D. Full external references and paper space are not
supported. Review the warnings before treating a drawing as a usable utility layer.

## Other datasets
Supported: point CSV, GeoJSON, DXF and DWG. Categories: trees, utilities, buildings,
lights and classified surfaces. GeoJSON defaults to its standard longitude/latitude
CRS unless explicitly declared/overridden. CSV/CAD require a confirmed CRS. CSV
coordinates default to columns `x` and `y`, configurable in the mapping section.
Only EPSG:28992, 4326 and 3857 are currently supported; CAD requires RD metres.
No SHP/GPKG/XLSX/GML/raster/point-cloud importer is claimed in this release.

Tree mapping example: `{"tree_height_m":"hoogte","tree_species":"soort"}`.
Use metres for height/crown/depth, centimetres for trunk diameter. Unknown fields
remain null. Invalid geometries/measurements block activation. Originals stay intact.
Uploading another version replaces only the selected area/category. Deactivate
restores that category's available public baseline, not a previous private version.
Version metadata and originals remain available locally for recovery.

## Views and outputs
- **Live open data** loads BGT/BAG/3DBAG/OSM where services respond. Missing layers
  are reported, not replaced by invented geometry. Public data may be cached 30 days;
  use Reload from PDOK to refresh. Cache time is not a source measurement date.
- **Offline workspace** avoids external data retrieval; imports remain usable.
- **Simulation demo** deliberately runs the original illustrative engine. Its
  temperatures, groundwater, tree growth and rules are simulated, not measurements.
- Real-mode planting checks show mapped intersections and nearest utility distance;
  all other locations need investigation. Soil, coverage, ownership and clearances
  are not established by this prototype.
- Imported tree crowns can produce a **derived circular canopy footprint** in the
  dataset manager. Overlaps count once, and missing crown dimensions are reported.
  This is not solar shade, cooling, PET or UTCI.
- Missing tree dimensions are symbolic point markers; missing building heights stay
  flat. Individual existing-tree attributes are available by hovering in 2D.
- The original PDF exporter is disabled in real mode to avoid exporting restricted
  uploads and unsupported legacy metrics. See architecture for remaining UI limits.

## Privacy and GitHub
Source: private repository [Yoloboyboy/Test-1](https://github.com/Yoloboyboy/Test-1).
The explicitly authorized tree inventory is included, with owner names removed.
Future private uploads and KLIC files do not belong in the repository. Imported files are
stored outside this source folder at `~/.digital-twin-veenendaal` (under your home
folder on Windows too). Override with `DTV_DATA_DIR` if needed. The service listens
only on your computer. It does not send CAD files to a converter website.
Back up private datasets separately under the applicable delivery conditions;
source ZIP checkpoints deliberately do not include them. Do not deploy this local
service publicly without a separate authentication/security design.

## Development and recovery
- Read **CHECKPOINT.md** first for current status, tests, limitations and resume steps.
- `docs/AUDIT.md`: original architecture and example-data inventory.
- `docs/SOURCE_REGISTER.md`: checked sources, gaps and collection priorities.
- `docs/ARCHITECTURE.md`: schemas, API, privacy, extension points and CAD limits.
- `docs/TEST_REPORT.md`: actual tests and unverified cases.
- `docs/ROADMAP.md`: next steps and required municipal inputs.
- Install test tools: `python -m pip install pytest`; run `python -m pytest -q`.
- Frontend model check: `node tests/test_realdata.cjs`.
- Optional UI test: install Playwright + Chromium; `python -m tests.browser_smoke`.
  Set `DTV_CHROMIUM` to your installed Chromium executable if needed.

Archive downloads include source code and this authorized bundled tree inventory. The original demonstration notes are
preserved under docs/legacy; they describe iteration 1, not current validation status.
