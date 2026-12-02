# Shared Veenendaal tree inventory

Bundled on 2026-12-02 with the user's explicit permission to share this dataset.
Source: supplied bomen.geojson; field dictionary: 20261126Bomen.xlsx.
The filename date is not a verified survey date. No independent open-data licence
was supplied. Owner field f9 is removed from ALL shared outputs because some values
contain individual names. No ownership rights are inferred from this dataset.

## Files and behavior
- bomen.geojson.gz: full sanitized inventory (31,335 points), compressed GeoJSON in
  declared OGC:CRS84 (longitude, latitude). Decompress to read it in GIS software.
- stadspark.json: 695 records in the configured Stadspark rectangle, RD New metres.
- valleistraat.json: 277 records in the configured Valleistraat rectangle, RD New.
- metadata.json: source/output hashes, provenance, processing and counts.

backend/bundled.py supplies these defaults whenever an area has no active tree
upload. Uploads replace, not append to, the default. Deactivation restores the
bundled trees. Existing private uploads survive upgrades and still take priority.
Full source records, including coincident points and stumps, are preserved; the
current UI uses symbolic markers and does not distinguish living trees/stumps.
The full inventory contains 938 records whose height class is Stobbe.
The two area files are generated once at release time, not on every app launch.

## Field dictionary
| Source | Meaning | Prepared field / interpretation |
|---|---|---|
| link | Tree identifier | tree_id; retain for future joins |
| f1 | Aantal | Source count (all 1 in supplied file) |
| f2 | Boomsoort | tree_species; Latin name, blank/unknown -> null |
| f3 | Aanlegjaar | planting_year; 0 -> null, not an age measurement |
| f4 | Standplaats | site; planting location category |
| f5 | Boomhoogte | height_class; e.g. 12–18 m, not exact height |
| f6 | Risicoklasse | risk_class; source inspection category |
| f7 | Stamdiameter | trunk_diameter_class; 31,317 unknown; 18 classed 50–100 cm |
| f8 | Toekomstverwachting | future_expectation; not a measured health score |
| f9 | Eigenaar | Omitted entirely from shared data |

No crown diameter is supplied. Exact tree_height_m, crown_diameter_m and
trunk_diameter_cm remain null; class midpoints are not measurements. Thus this
inventory alone cannot support canopy-area or validated shade/cooling estimates.
Source labels such as Niet ingevuld are retained in descriptive class fields.

## Regeneration / replacement
To rebuild this release from the supplied source (or decompressed sanitized file):
`python scripts/bundle_trees.py /path/to/bomen.geojson`
This script deliberately expects this field dictionary. For a different delivery,
review its CRS, schema, sharing terms and unknown markers before adapting the script.
Update metadata snapshot label/year validation if using a later inventory. The
ordinary app upload workflow is unchanged and does not publish private replacements.
Run Python, Node and browser tests before publishing a new bundled release.

## More useful tree information
Start with these species, planting years and height classes. Request updated exact
height/crown measurements from the municipality, preferably joined by tree ID with
measurement dates. Municipal tree information/map entry point:
https://www.veenendaal.nl/wonen-en-leefomgeving/groenbeleid-in-veenendaal/bomen-en-bladeren
AHN provides point clouds and terrain/surface models:
https://www.ahn.nl/producten
An additional analysis could estimate tree height above local ground from AHN;
this requires matching the correct crown and acquisition date, and validation.
AHN does not by itself provide a species inventory. No AHN enrichment was performed.
