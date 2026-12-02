## Update 2026-12-02: supplied tree inventory
The supplied bomen.geojson and Excel dictionary have now been inspected. This
release bundles 31,335 sanitized records and serves 695/277 for Stadspark/Valleistraat.
Species, planting year, height categories, risk and future-expectation classes are
available. Exact height/crown measurements remain missing. See data/trees/README.md.
Previous notes below describe what was available before this delivery.

# Source register — checked 1 December 2026

Documentation availability is distinct from a successful full-area download. Source
metadata must be checked for each actual delivery; this register is not a blanket
redistribution licence. Do not copy restricted uploads to GitHub.

| Dataset/provider | Availability and access | Coverage, format, resolution | Attributes and suitability | Updates/licence | Integration and limits |
|---|---|---|---|---|---|
| BGT / Kadaster, PDOK | Available, OGC API Features | Netherlands; GeoJSON polygons/points, object scale | Roads, pavement, vegetation, water, footprints and optional poles | Current registration; exact refresh cadence not verified; CC0 stated on API | Existing loader retained, current endpoint verified; study-area sample returned HTTP 200. No soil volume, ownership or complete tree inventory implied |
| BAG / Kadaster, PDOK | Available, OGC API | Netherlands; GeoJSON | Building IDs, construction year/status; footprint context | Exact refresh cadence not verified; Public Domain Mark stated on API | Existing attribute loader retained; use does not prove a building height or ownership |
| 3DBAG / tudelft3d and 3DGI | Documentation available; existing WFS route requires runtime validation | Netherlands; webservices, CityJSON/GPKG/FGB | Model roof elevation and ground elevation; subtract matched datum values for relative height | Release-based; actual source dates vary; CC BY 4.0 | Original WFS retained with unknown-height fallback; do not interpret b3_h_70p as height above ground by itself |
| AHN / Rijkswaterstaat, provinces, water boards | Available WMS/WCS/download | Netherlands; DTM/DSM raster and point clouds; DTM 0.5 m documented | Terrain, potential canopy/height derivations after alignment and classification | Acquisition by flight campaign; local tile date must be inspected; DTM CC0 in national catalog | Investigated, not implemented. DTM excludes trees/buildings; cannot provide tree species/condition |
| Klimaateffectatlas / CAS and contributing model teams | National PET map documentation available | Modelled spatial indicator; downloadable data/service and current grid must be verified per layer | Thermal comfort on specified weather scenario; not live air temperature | Updated 2024 documentation describes renewed map; exact layer terms must be checked | Not imported; do not equate an image/WMS with an analytical raster or use old prototype 2015 assumptions |
| KLIC / Kadaster and network operators | Project delivery, not a general open-data layer | User-provided DWG expected; actual CRS/entities/layers unknown | Utility plan geometries, categories if identifiable | Delivery date and use conditions from supplied package | Local DWG/DXF adapter implemented; depth often absent; no claim of complete or exact utility coverage |
| Municipal tree inventory / Veenendaal | Not supplied; authoritative downloadable inventory not verified | Unknown | Needed: ID, XY/CRS, species, height, crown/trunk dimensions, planting year, condition and measurement dates | Unknown until municipal delivery | Point CSV/GeoJSON importer ready. None of these fields is fabricated |
| OpenStreetMap / contributors | Existing Overpass loader | Community point coverage, GeoJSON-like API elements | Optional tree/lighting positions and sparse attributes | Community edits, ODbL | Supplementary only; empty results are missing coverage, not absence of assets |
| Soil, groundwater / municipal surveys, BRO, water board | Specific site datasets not verified/supplied | Unknown local coverage and measurement intervals | Rootable depth, compaction, groundwater time series | Dataset-specific | No invented sinusoidal groundwater in real mode; request site observations and authoritative survey dates |
| Municipal planting policy, ownership, access routes | Not supplied | Project-specific | Required clearances, species constraints, pedestrian/access width, ownership | Current approved policy required | No arbitrary buffer becomes an approval. Original rules remain demo-only |

## Official sources consulted
- [BGT OGC API](https://api.pdok.nl/kadaster/bgt/ogc/v1?f=html&lang=nl)
- [BAG OGC API](https://api.pdok.nl/kadaster/bag/ogc/v2/?f=html)
- [PDOK API catalog](https://api.pdok.nl/)
- [3DBAG attribute definitions](https://docs.3dbag.nl/nl/schema/attributes/)
- [3DBAG attribution and licence](https://docs.3dbag.nl/nl/copyright/)
- [PDOK AHN WMS/WCS](https://www.pdok.nl/ogc-webservices/-/article/actueel-hoogtebestand-nederland-ahn3-)
- [National AHN DTM metadata](https://data.overheid.nl/dataset/47567-actueel-hoogtebestand-nederland--ahn--dtm)
- [AHN open data](https://www.ahn.nl/open-data)
- [Renewed PET map, 12 December 2024](https://klimaatadaptatienederland.nl/actueel/actueel/nieuws/2024/nieuwe-gevoelstemperatuurkaart/)
- [Kadaster: utility depth is not mandatory](https://www.kadaster.nl/-/wordt-c2-a0de-diepte-van-de-kabels-en-leidingen-ook-op-de-tekening-c2-a0weergegeven-)
- [ezdxf: local ODA converter integration](https://ezdxf.readthedocs.io/en/stable/addons/odafc.html)

## Collection priorities
1. Actual DWG plus delivery notes, permitted use, source CRS/metres, layer meanings,
   referenced drawings and utility coverage statement; confirm both study areas.
2. Municipal tree inventory with units and measurement dates, not a screenshot.
3. Approved planting constraints, land ownership/access context, soil surveys and
   groundwater observations. Missing values must remain unknown.
4. A licensed heat raster with method, weather reference, acquisition/model year,
   CRS, resolution and nodata definition. Only then add a separate heat indicator.

## Clustering decision
No authoritative tree inventory was supplied, so no cluster result is defensible yet.
DBSCAN on validated RD XY would be appropriate for exploratory concentrations: metres
are already comparable, so do not z-scale XY; select epsilon/min_samples from the
planning question and report sensitivity. Incomplete inventories bias apparent gaps.
Do not cluster to impute tree positions, species or measurements. This is a documented
next step, not an implemented analysis or a planting recommendation.
