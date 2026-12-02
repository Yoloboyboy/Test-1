## Bundled-tree addition (2026-12-02)
backend/bundled.py reads immutable release defaults from data/trees. The effective
area and analysis endpoints use an active private trees upload if present, otherwise
the bundled trees. This selection is shared by map and canopy analysis, avoiding
mixed/default duplicate records. The private catalog is never seeded or overwritten.
The dataset listing includes read-only bundled metadata. Source arrays are cached
in process and must not be mutated; restart the server after changing release data.
js/realdata.js tags default records as bundled; the data badge labels them separately.
Source names/properties are displayed as text, not executable markup.
scripts/bundle_trees.py builds the two RD subsets and sanitized compressed full
inventory. scripts/checkpoint.py explicitly allows only these shared data paths.
See data/trees/README.md. Older design notes below predate this addition.

# Architecture and developer handover

## Boundaries
- `backend/pipeline.py`: format readers, schema mappings, CRS transformation,
  validation, clipping, duplicate detection and completeness. No network uploads.
- `backend/server.py`: local HTTP API, immutable source/processed storage, atomic
  catalog activation. Static files are limited to index.html, JS and CSS.
- `backend/analysis.py`: circular canopy projection union; real supplied diameters
  only. Missing measurements produce a partial result or null, never a fake zero.
- `js/data.js`: public BGT/BAG/3DBAG/OSM loaders. Errors are visible; missing public
  layers do not become fabricated shapes in real mode. Private overlays are not cached.
- `js/realdata.js`: adapter from prepared EPSG:28992 features to existing renderer
  objects; conservative real-mode analysis. Loaded after model/renderers, before app.
- `js/datasets.js`: preview/confirm UI, metadata and dataset deactivation.
- `js/app.js`: original scene state; baseline public data + active private overlays.
- `map2d.js`, `view3d.js`, `geo.js`: preserved custom canvas and geometry engine.
- `config.js`: study rectangles, original demo species/rules/heat assumptions.

## Internal normalized schema
All geometries consumed by the renderer are XY EPSG:28992 metres. Processed data is
an internal feature collection, not an RFC7946 geographic export: its CRS is recorded
in metadata. Do not send it to an external GeoJSON consumer without transformation.
Original bytes retain original coordinates and attributes; each processed feature
has source_index and source_properties. Units are explicitly confirmed by the user.

| Category | Geometry | Fields |
|---|---|---|
| trees | Point | tree_height_m, crown_diameter_m, trunk_diameter_cm, tree_species, planting_year, condition |
| klic | LineString/MultiLineString | utility_type, depth_m (never CAD Z) |
| buildings | Polygon/MultiPolygon | height_m above local ground, not NAP elevation |
| lights | Point | source attributes retained |
| surfaces | Polygon/MultiPolygon | surface_class, material; explicit standardized classifications |

Each import has an immutable UUID version. `version:1` is the metadata format version,
not the sequential revision of a layer. New UUIDs supersede the active category for
one area; other areas/categories are unchanged. Metadata records source, original
filename, import time, SHA256, source CRS, format, origin, restrictions and report.
Value origin is user-declared, not independently verified. Automatic field matches
are only unambiguous aliases; manual mapping overrides them. Generic diameter is
intentionally not assumed to be trunk diameter or automatically scaled.

## API
GET /api/session returns a per-process token and converter capability.
POST /api/preview accepts multipart file + JSON options. It saves a private pending
version but does not touch the active catalog. All invalid features block activation;
outside features and exact normalized duplicates are reported and omitted.
POST /api/datasets/{uuid}/commit requires token and {"confirm":true}.
GET /api/datasets returns metadata/version history.
GET /api/areas/{area} returns active prepared layers for that study area.
GET /api/analysis/{area} derives canopy projection from active imported trees.
DELETE /api/datasets/{uuid} deactivates; originals and processed data remain recoverable.

## Privacy and operation
Server binds 127.0.0.1. Host and Origin checks resist cross-site requests; mutation
tokens are required. No cloud CAD conversion, upload analytics or external storage.
Private files default to ~/.digital-twin-veenendaal; DTV_DATA_DIR can choose another
local folder outside the source root. Do not serve that folder, commit it, or put it
in source recovery ZIPs. Restrict its OS permissions and use normal disk encryption
if required by the project's data policy. This is a single-user local application,
not a multi-user authenticated deployment. Public map requests reveal the study bbox
but never include private geometry or attributes. Native screenshots/printing cannot
be technically prevented; the application PDF exporter is disabled in real mode.
Draft previews remain locally for recovery and can consume disk. Deactivation is not
secure deletion. Follow the actual delivery's retention rules outside this app.

## DWG and CAD limits
Install ODA File Converter from its official provider yourself and configure ezdxf's
odafc executable path where necessary (see linked documentation). The project does
not bundle this proprietary converter or accept its terms on your behalf. DXF works
without ODA. CAD CRS must be independently confirmed as RD New in metres; unitless
files need that confirmation too. Modelspace is read, block placements decomposed;
LINE/polyline/arc/circle/ellipse/spline are flattened (0.05 drawing-unit tolerance),
POINT is available for point categories. Unsupported objects are listed. Text,
external references, hatches and paper-space content are not parsed as utility lines.
No guarantee of complete rendering until a real DWG is checked against its source
viewer. Unmapped CAD layers remain unknown, not guessed from colour or name.

## Analysis limitations
Real-mode red means a mapped building/road/water/obstacle intersection; orange means
further investigation. No location receives planting approval. Distances are planar
geometric distances to available utility lines, not mandated clearances. Root volumes,
soil suitability, cooling, PET/UTCI and future shade totals are unavailable. The demo
mode preserves the original illustrative engine and is explicitly labelled simulated.
Circular canopy union uses known crown diameters and reports measured-field coverage;
it assumes circular crowns and is not a radiation/shade model.

## Recovery and maintenance
Read CHECKPOINT.md first. Run Python and Node tests before changes. Add one importer
at a time with fixtures for malformed input, missing CRS, no overlap and nulls.
Keep serialized arrays outside the frontend cache for private data. For new calculations,
add input requirements, units, provenance and an insufficient-data output first.
Do not replace unknowns with defaults in renderers or analytical paths. A 3D point
marker is symbolic, not a measured tree crown. Missing utility depths remain 2D only.

## Public-data relay
`backend/public_data.py` relays JSON reads from the configured BGT/BAG/3DBAG URLs
when the frontend runs on localhost. URLs and redirects are constrained to exact
HTTPS hosts and known API path prefixes; no user credentials or uploaded geometry
are forwarded. Each response is limited to 20 MB and a 20-second socket timeout.
Overpass and background tiles retain their original browser loaders. The relay
allowed live BGT and 3DBAG rendering in the restricted test environment.
