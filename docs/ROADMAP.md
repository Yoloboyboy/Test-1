# Remaining work and municipal data requirements

## Implemented now
Preserved canvas viewer; local preparation service and dataset management;
GeoJSON/point CSV/DXF readers and local DWG conversion integration; explicit CRS,
unit confirmation, missing-data handling, clipping, mappings, provenance and quality
reports; persistent versions and deactivation; conservative geometry checks;
derived circular canopy union; real/demo separation and recovery checkpoints.

## Blocked on actual supplied material
1. Inspect actual KLIC delivery and DWG (including layer semantics, references,
   survey accuracy, date/coverage, units/CRS and restrictions). Compare in a CAD/GIS
   viewer and check known survey points before claiming alignment. Confirm ODA on
   the user's machine and test representative curves, blocks and utility categories.
2. Inspect municipal tree inventory. Report field completeness, species variants,
   duplicates, suspicious coordinates/dimensions and record dates. Match only with
   justified IDs or a documented spatial tolerance. Do not fill missing measurements.
3. Obtain approved Veenendaal planting rules and constraints: ownership, utilities,
   pedestrian accessibility, maintenance, root volume, soil and groundwater. Add
   justified distances with source/version only after validation.
4. Obtain climate data and model definition. Implement separately labelled measured
   air temperature, LST or modelled PET raster only with metadata and nodata handling.
   Do not relabel the original score-to-temperature mapping as a real model.

## Future implementation stages
- Add a raster importer (GeoTIFF) only when a real climate/elevation dataset exists;
  verify resampling, acquisition year, units, licensing and study-area coverage.
- Rich visual geometry preview and interactive field mapping dropdowns; current
  preview is a JSON inspection report with source fields, layers and samples.
- Multi-file batch import and layer merge; current UI intentionally imports one file
  per area/category version. Export a combined dataset first if a delivery is split.
- CRS support beyond 28992/4326/3857, local CAD offsets and non-metre units require
  explicit source transforms and additional fixtures.
- DBSCAN for exploratory inventory concentration only after coverage assessment;
  parameter sensitivity and completeness warnings are prerequisites.
- Real shade simulation requires validated canopy shapes/heights, terrain, building
  heights and solar assumptions; PET/UTCI require a defensible meteorological model.
- Browser exports/redacted reports, multilingual dataset manager and approved
  retention/cleanup flow; private originals must not appear in reports by accident.
- Full CAD conversion worker timeout/resource limits before large/untrusted multi-user
  deployment. Current limits are local single-user, 49 MB UI/50 MB request, 200k features.

## Confidence policy
No arbitrary numeric confidence score. Geometry validity and attribute completeness
are reported separately. An import does not verify its survey accuracy, age or truth.
All real-mode planting decisions remain insufficient-data/further-investigation
except observed geometric conflicts. A future confidence class must reference
explicit required inputs and documented source-quality criteria.
