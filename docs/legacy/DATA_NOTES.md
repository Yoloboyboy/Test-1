# Data notes

All data is kept in RD New (EPSG:28992), so distances are in metres. There is one layer per theme with named fields, so real files can replace example data later. The **Data** panel in the app shows for every layer whether it is *Real*, *Example*, *Imported* or a *Model estimate*.

| Layer | Source in this prototype | Real or example | Fields used | Limits |
|---|---|---|---|---|
| Surfaces (roads, footpaths, parking, green, water, yards) | BGT via PDOK OGC API (`wegdeel`, `ondersteunendwegdeel`, `onbegroeidterreindeel`, `begroeidterreindeel`, `waterdeel`, `overigbouwwerk`), loaded live for the chosen area | **Real** (when online) | `functie`, `fysiek_voorkomen` (paving type), `plus_fysiek_voorkomen` | Historical versions are filtered out. Polygons are clipped to the area and simplified (~0.1 m). BGT shows the surface only, not what is underneath. `erf` (private yard) is treated as private land. |
| Buildings | 3DBAG WFS (`BAG3D:lod12`): footprint and height (70th percentile roof height minus ground level, AHN-based); BAG OGC API for construction year and use | **Real** (when online) | height, roof type, BAG id, construction year, use | LoD1.2 block heights only. If 3DBAG is unavailable, BGT footprints with a default 6 m height are used and marked. |
| Existing trees | OpenStreetMap `natural=tree` via Overpass if at least 5 trees exist in the area; otherwise **example trees** in green areas | OSM = community data; otherwise example | position, height, crown, species | OSM tree mapping is very incomplete. The municipal tree register (~35,000 trees) and the previous team's AHN4 tree points (61,494) are not included yet. Import them as GeoJSON. |
| Streetlights | BGT `paal` (optional IMGeo, **empty for Veenendaal**, checked Oct 2026), then OSM `street_lamp`, otherwise **example** lamps every ~30 m along footpaths | Example in practice | position | The municipal public-lighting register is needed. |
| Cables & pipes (KLIC) | **Always example data**, generated along real footpaths (electricity, telecom, gas, water) and under carriageways (sewer) with typical depths | **Example KLIC, not real** | type, depth | Real KLIC is requested per project and may not be shared freely. The team's real KLIC delivery (April 2026) is **not** included. A spot with no cable shown is never proof that it is safe to dig. |
| Soil, compaction, groundwater | **Example functions**: groundwater depth varies around 1.4 m (Stadspark) / 1.7 m (Valleistraat) and is shallower near water. Soil under and next to paving is treated as compacted. | **Example** | groundwater depth, compaction class | Replace with BRO soil map, boreholes, the municipal groundwater network and soil investigations. |
| Heat | Shade-and-paving screening model on a 2 m grid (see below) | **Model estimate** | relative heat score 0-1, indicative PET | Not measured, not the official PET map. |
| Official PET map | Placeholder layer only | Not loaded | - | Add the Klimaateffectatlas felt-temperature map here for absolute values. |
| Background map | PDOK BRT achtergrondkaart (grey) or PDOK aerial photo, RD tiles | Real (optional) | - | Needs internet. Off by default. |

## Heat model (screening, indicative)

1. Each 2 m cell gets a relative heat value from its surface in full sun: closed paving/asphalt 1.0, open paving/tiles 0.88, half-paved 0.75, unpaved 0.65, grass/planting 0.45, wooded 0.40, water 0.20.
2. The sun position for 15 July at the chosen hour (default 15:00, Veenendaal 52.03 N, 5.55 E) is calculated. Shadows are ray-traced from buildings (3DBAG heights) and tree crowns (crown base to top).
3. In tree shade, 25% of the value remains. In building shade, 33% remains, because tree shade cools people about 1-1.5 °C more than building shade (TUM study, not verified).
4. There is a small extra cooling for green and water within ~10 m.
5. The relative score is shown as an **indicative felt temperature**: PET = 29 + 16 × score (°C). With this scale, sunny asphalt (≈45 °C) to tree shade on asphalt (≈33 °C) is about -12 °C, which is in line with the 10-15 °C difference reported by Klimaatadaptatie Nederland and the tree-shade cooling reported by Armson et al. (2012).
6. The Dutch PET classes (23-29 mild, 29-35 moderate, 35-41 strong, >41 extreme) are used as a colour guide only.

Surface temperature ≠ air temperature ≠ felt temperature. This model ranks places relative to each other. It does not predict absolute temperatures.

### Literature (verification status)

- Armson, Stringer & Ennos (2012), *Urban Forestry & Urban Greening* 11(3): paper identified. The exact averages still need checking against the PDF.
- Speak et al. (2020), *Landscape and Urban Planning* 197, Bolzano: likely the Bolzano study from the brief. Not verified against the full text.
- Munich / TUM study on shade and surface types: **not verified**. The original paper could not be identified. Used only for the tree-versus-building shade factor.
- Taleghani, Sailor & Ban-Weiss (2016), *Environmental Research Letters* 11, 024003, Los Angeles: identified. The finding is consistent with the abstract.
- Klimaatadaptatie Nederland, *Gevoelstemperatuurkaart* guidance: checked for the PET map. The car-park figure comes from the brief.

## Placement rules (indicative defaults, editable in the app)

| Rule | Small | Medium | Large | Source |
|---|---|---|---|---|
| Trunk to cable/pipe, red zone | 2.0 m | 2.0 m | 2.0 m | brief (CROW-based guidance from other municipalities) |
| Extra orange "needs investigation" band | 1.0 m | 1.0 m | 1.0 m | brief |
| Extra distance to high-voltage | +2.0 m | +2.0 m | +2.0 m | assumption |
| Trunk to facade | 3 m | 5 m | 8 m | rule of thumb (≈ crown radius); check |
| Trunk to carriageway edge | 1.0 m | 1.0 m | 1.5 m | assumption; check |
| Trunk to streetlight | 4 m | 6 m | 8 m | assumption; check |
| Trunk to other tree | 5 m | 8 m | 12 m | ≈ crown diameter |
| Rooting volume | 12 m³ | 20 m³ | 30 m³ | brief: 9-12 / 16-20 / 25-30 m³ (other sources differ: 5-15 m³ in the previous prototype, ~40 m³ for a large tree in BOOMZORG) |
| Minimum rooting depth | 1.0 m | 1.0 m | 1.0 m | brief |
| Minimum groundwater depth | 0.6 m | 0.8 m | 1.0 m | assumption |
| Free height above carriageway / paths | 4.5 m / 2.5 m | | | common Dutch practice (CROW); verify |
| New paving from an existing tree | 6 × trunk width | | | brief |

Distances in the spot check are computed exactly from the geometry. The "free spots" dot layer uses 1 m rasters with an extra 1.2 m safety margin, so it is slightly more conservative than the spot check.
