# What is needed before this can support real planning decisions

| # | Needed | Why | From whom |
|---|---|---|---|
| 1 | **Permission and a process to use real KLIC data** in the twin (storage, refresh cycle, who may see it) | The underground check is now example data. Real KLIC is per project and may not be shared freely. | Diana Boekman, privacy/security officer, Kadaster |
| 2 | **Real KLIC delivery imported** (convert the IMKL GML to GeoJSON lines with type and depth, then use *Import file*) | The team already holds the April 2026 delivery (~1.9 M features). | project team |
| 3 | **Municipal tree register** (species, size class, stem and crown diameter, planting year) | Existing trees, crowns, distances and the 2031 tree-count KPI. | GIS medewerker |
| 4 | **Public-lighting register** | Streetlights are example data (BGT `paal` is empty for Veenendaal). | Beheerder buitendienst |
| 5 | **Veenendaal's own placement rules** (distances, rooting volume, free heights, species list) | Defaults are indicative, from other municipalities and CROW-based guidance. | Marco Weber, beheer openbare ruimte |
| 6 | **Soil and groundwater data**: BRO soil map and boreholes, municipal groundwater network, soil investigations, compaction | Soil and groundwater are example functions now. | GIS medewerker, Waterschap Vallei en Veluwe |
| 7 | **Official PET map** (Klimaateffectatlas) and the TAUW GGG layers | Absolute heat values and Veenendaal-specific hotspots. The model here is relative only. | Marco Weber / Klimaateffectatlas helpdesk |
| 8 | **Property / ownership layer** | Only municipal land can be planted. Now only BGT `erf` is used. | GIS medewerker |
| 9 | **AHN-based tree heights and canopy** (AHN4/5 nDSM) | Better shade modelling of existing trees. | open data (PDOK), processing by the team |
| 10 | **Validation of the heat model** against the PET map or field measurements | Check that the ranking of hotspots is right. | team + municipality |
| 11 | **Rules not yet automated**: new paving 6 × trunk width from existing trees, root-zone sharing between trees, sight lines and emergency routes, the green structure plan, protected trees | Shown in the rules table but not yet checked. | team |
| 12 | **Hosting, login and security** (BIO, roles) if more people will use it | The prototype runs locally in one browser and stores placed trees only in that browser. | CSC specialist, privacy/security officer |
