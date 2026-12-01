# Iteration 2 technical audit — 2026-12-01

The supplied ZIP contains HTML/CSS and nine JavaScript modules, no Java, Python,
external renderer, build system, municipal inventory or KLIC file. Existing views
use custom canvas renderers; preserve them rather than rebuilding the application.

| Component | Current implementation | Data dependency | Required modification |
|---|---|---|---|
| 2D and 3D | map2d.js / view3d.js; custom canvas in RD New | Flat ground, footprint extrusion | Preserve; unknown heights must not become real geometry |
| Geographic helpers | geo.js; grids, polygon clipping, distance transform, approximate RD conversion | EPSG:28992 | Use pyproj for imported coordinates; retain source CRS |
| Above ground | data.js BGT, BAG, 3DBAG, Overpass | Online services + 30-day browser cache | Explicit source failures, pagination limits, no example fallback in real mode |
| Trees | OSM points or seeded random points in green polygons | Missing heights replaced with 10 m; crown = 0.6 × height | Keep nulls; require dimensions for canopy analysis |
| Utilities | Synthetic lines along streets; GeoJSON import | Invented category/depth | DWG conversion, layer mapping, original preservation, restricted local storage |
| Soil | Sinusoidal groundwater; compaction inferred from pavement | No observations | Disable in real mode; record soil/groundwater gap |
| Heat | Fixed surface scores, shadow rays, neighbourhood weights | Height, canopy; arbitrary 29–45 °C conversion | Demo only; no validated PET/UTCI or temperature benefit |
| Placement | model.js raster and exact distances; editable rule defaults | Unverified distances, guessed rooting depth and compaction | Real mode: observed intersections + explicit missing-data verdict; no approval claims |
| Imports | GeoJSON, replacement without transaction | CRS guessed from magnitude; little validation | Preview → report → explicit confirmation; mapping, clipping, deduplication |
| Persistence | IndexedDB open-data cache, localStorage scenario | Imported layer lifecycle incomplete | Server-side local catalog with originals, processed data, provenance |
| PDF | report.js prints maps + approximate metrics | Can include restricted utilities | Block export when restricted dataset is active |
| Performance | Surface queries sequential; full 1 m / 2 m grids | Stadspark 355,000 1 m cells | Preserve grids, avoid heat rays in real mode; measure representative tests |

## Data availability and gaps
Existing study rectangles are Stadspark [167000,447580,167500,448290] and
Valleistraat [167000,448400,167380,448780], RD metres. These are configuration
rectangles, not confirmed cadastral/administrative boundaries.
No municipal trees, DWG, climate raster, soil profiles, groundwater measurements,
asset completeness declarations or approved planting rules were uploaded.
Cannot inspect their actual schemas, spatial accuracy, ownership, age or licences.

## Incremental plan
1. Save audit/checkpoint and original-source recovery version.
2. Implement a Python validation service with restricted local storage, explicit CRS,
   source metadata, CAD layers, mapping, area clipping and two-phase activation.
3. Connect existing UI and preserve nulls through 2D/3D; keep demo explicitly separate.
4. Disable unsupported real-mode outputs, provide traceable spatial screening.
5. Test synthetic fixtures (labelled as such), document actual-data blockers, publish
   maintainable source and recovery downloads. No fabricated municipal data.
