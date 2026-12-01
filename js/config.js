/* Configuration: study areas, default rules, species, heat model parameters and literature.
   Everything here is meant to be edited by the project team. */
(function (root) {
  const DT = (root.DT = root.DT || {});

  DT.config = {
    version: '2.0.0-data-foundation',
    cellSize: 1,          // metres, grid for rules and distances
    heatCell: 2,          // metres, grid for the heat model (brief: ~2 m)
    areas: {
      stadspark: {
        id: 'stadspark',
        name: 'Stadspark',
        // RD New bbox [xmin, ymin, xmax, ymax]
        bbox: [167000, 447580, 167500, 448290],
        // Real park outline from OpenStreetMap (ODbL), converted to RD - used for offline example shapes
        parkOutline: [[167056.5,447625.1],[167075.2,447610.0],[167087.7,447622.7],[167125.5,447679.9],[167182.0,447774.1],[167202.0,447807.3],[167265.3,447911.2],[167288.8,447954.1],[167360.9,448074.4],[167380.4,448102.2],[167403.9,448132.5],[167419.9,448143.0],[167444.5,448168.2],[167451.4,448175.6],[167435.7,448176.4],[167368.0,448179.8],[167332.2,448184.5],[167298.2,448189.9],[167244.3,448215.5],[167159.6,448257.4],[167160.2,448083.2],[167163.9,448072.9],[167177.1,448065.9],[167213.4,448050.4],[167225.9,448038.6],[167229.1,448029.1],[167226.0,448023.6],[167211.6,448004.2],[167183.4,447975.5],[167181.3,447965.0],[167198.3,447934.7],[167197.3,447919.9],[167168.7,447851.5],[167161.4,447829.9],[167167.5,447818.2],[167167.9,447806.0],[167126.4,447721.9],[167074.2,447637.9],[167060.7,447641.5]],
        groundwaterBase: 1.4,   // example data only (m below surface)
      },
      valleistraat: {
        id: 'valleistraat',
        name: 'Valleistraat',
        bbox: [167000, 448400, 167380, 448780],
        // Street axis from PDOK Locatieserver postcode centroids (3901RS, 3902ZC/ZA, 3902ZB)
        streetAxis: [[167034.5,448732.3],[167100.0,448640.0],[167153.3,448557.1],[167197.9,448556.6],[167328.6,448433.0]],
        groundwaterBase: 1.7,
      },
    },

    // Placement rules - INDICATIVE defaults. Users can edit them in the rules table.
    // Sources: prototype brief (CROW-based guidance from other Dutch municipalities),
    // previous HU prototype (Overdrachtsdocument Boomplaatsvalidatie). Check Veenendaal's own rules.
    rules: {
      klicRed:        { small: 2.0, medium: 2.0, large: 2.0, unit: 'm',  key: 'r_klic' },
      klicOrange:     { small: 1.0, medium: 1.0, large: 1.0, unit: 'm',  key: 'r_klicband' },
      hazardExtra:    { small: 2.0, medium: 2.0, large: 2.0, unit: 'm',  key: 'r_hazard' },
      building:       { small: 3.0, medium: 5.0, large: 8.0, unit: 'm',  key: 'r_building' },
      kerb:           { small: 1.0, medium: 1.0, large: 1.5, unit: 'm',  key: 'r_kerb' },
      streetlight:    { small: 4.0, medium: 6.0, large: 8.0, unit: 'm',  key: 'r_light' },
      otherTree:      { small: 5.0, medium: 8.0, large: 12.0, unit: 'm', key: 'r_tree' },
      rootVolume:     { small: 12,  medium: 20,  large: 30,  unit: 'm³', key: 'r_root' },
      rootDepthMin:   { small: 1.0, medium: 1.0, large: 1.0, unit: 'm',  key: 'r_depth' },
      groundwaterMin: { small: 0.6, medium: 0.8, large: 1.0, unit: 'm',  key: 'r_gw' },
      clearRoad:      { small: 4.5, medium: 4.5, large: 4.5, unit: 'm',  key: 'r_clearroad' },
      clearPath:      { small: 2.5, medium: 2.5, large: 2.5, unit: 'm',  key: 'r_clearpath' },
      pavingFactor:   { small: 6,   medium: 6,   large: 6,   unit: '× trunk', key: 'r_paving' },
    },

    // Tree size classes. Crown = mature crown diameter; height = mature height; years to maturity (growth slider)
    sizes: {
      small:  { crown: 5,  height: 8,  trunk: 0.30, years: 25, clearTrunk: 2.5 },
      medium: { crown: 9,  height: 15, trunk: 0.50, years: 40, clearTrunk: 4.5 },
      large:  { crown: 14, height: 22, trunk: 0.80, years: 60, clearTrunk: 6.0 },
    },

    // Indicative species list for Veenendaal (sandy soils of the Gelderse Vallei, some wetter spots).
    // Flags: wet = tolerates high groundwater, paved = tolerates paved/compacted street sites, dry = drought tolerant
    species: [
      { id: 'acer_campestre_elsrijk', name: 'Acer campestre \'Elsrijk\'', nl: 'Veldesdoorn \'Elsrijk\'', size: 'small', paved: true, wet: false, dry: true },
      { id: 'sorbus_aucuparia', name: 'Sorbus aucuparia', nl: 'Wilde lijsterbes', size: 'small', paved: false, wet: false, dry: true },
      { id: 'amelanchier_lamarckii', name: 'Amelanchier lamarckii', nl: 'Krentenboompje', size: 'small', paved: true, wet: true, dry: false },
      { id: 'prunus_padus_albertii', name: 'Prunus padus \'Albertii\'', nl: 'Vogelkers \'Albertii\'', size: 'small', paved: true, wet: true, dry: false },
      { id: 'tilia_cordata_rancho', name: 'Tilia cordata \'Rancho\'', nl: 'Winterlinde \'Rancho\'', size: 'medium', paved: true, wet: false, dry: true },
      { id: 'alnus_glutinosa', name: 'Alnus glutinosa', nl: 'Zwarte els', size: 'medium', paved: false, wet: true, dry: false },
      { id: 'gleditsia_skyline', name: 'Gleditsia triacanthos \'Skyline\'', nl: 'Valse christusdoorn \'Skyline\'', size: 'medium', paved: true, wet: false, dry: true },
      { id: 'quercus_robur', name: 'Quercus robur', nl: 'Zomereik', size: 'large', paved: false, wet: false, dry: true },
      { id: 'tilia_tomentosa_brabant', name: 'Tilia tomentosa \'Brabant\'', nl: 'Zilverlinde \'Brabant\'', size: 'large', paved: true, wet: false, dry: true },
      { id: 'platanus_hispanica', name: 'Platanus × hispanica', nl: 'Plataan', size: 'large', paved: true, wet: false, dry: true },
      { id: 'ulmus_lobel', name: 'Ulmus \'Lobel\'', nl: 'Iep \'Lobel\'', size: 'medium', paved: true, wet: true, dry: true },
      { id: 'taxodium_distichum', name: 'Taxodium distichum', nl: 'Moerascipres', size: 'large', paved: false, wet: true, dry: false },
    ],

    // Heat screening model. Relative heat value per surface in full sun (1 = hottest).
    // Shade reductions follow the order of magnitude in the literature listed below.
    heat: {
      surface: { closed: 1.0, open: 0.88, half: 0.75, unpaved: 0.65, green: 0.45, forest: 0.40, water: 0.20, roof: 0.0 },
      treeShadeFactor: 0.25,     // remaining fraction under tree shade: sunny asphalt -> tree shade = about -12 °C PET (Armson; KA-NL 10-15 °C)
      buildingShadeFactor: 0.33, // building shade about 1-1.5 °C less effective than tree shade (TUM, unverified)
      // Indicative felt temperature (PET, °C) on a hot July afternoon: shaded grass ~ low end, sunny asphalt ~ high end
      petMin: 29, petMax: 45,
      petClasses: [[23, 29, 'mild'], [29, 35, 'moderate'], [35, 41, 'strong'], [41, 99, 'extreme']],
      month: 7, day: 15, defaultHour: 15,
      maxShadowDist: 80,
    },

    literature: [
      { id: 'armson', ref: 'Armson, D., Stringer, P. & Ennos, A.R. (2012). The effect of tree shade and grass on surface and globe temperatures in an urban area. Urban Forestry & Urban Greening 11(3), 245-255.', finding: 'Tree shade lowered surface temperatures of asphalt and concrete by up to ~19 °C; average reductions around 12 °C were reported for the brief. Globe (felt) temperature fell by roughly 5-7 °C.', verified: 'Paper identified; exact averages to be checked against the PDF.' },
      { id: 'bolzano', ref: 'Speak, A., Montagnani, L., Wellstein, C. & Zerbe, S. (2020). The influence of tree traits on urban ground surface shade cooling. Landscape and Urban Planning 197, 103748. (Bolzano, Italy)', finding: 'Single-tree shade cooled asphalt ~16 °C, stone paving ~13 °C and grass ~8 °C (values as given in the project brief).', verified: 'Likely match for the Bolzano study in the brief; not verified against the full text.' },
      { id: 'tum', ref: 'Munich study (TUM) on shade and surface types - exact paper not identified.', finding: 'Shade lowered surface temperature ~15 °C and PET ~13 °C, air temperature only ~2 °C; tree shade gave 1-1.6 °C more PET reduction than building shade (values from the brief).', verified: 'NOT verified - could not identify the original paper. Used only for the tree vs building shade factor.' },
      { id: 'taleghani', ref: 'Taleghani, M., Sailor, D. & Ban-Weiss, G.A. (2016). Micrometeorological simulations to predict the impacts of heat mitigation strategies on pedestrian thermal comfort in a Los Angeles neighborhood. Environmental Research Letters 11, 024003.', finding: 'For pedestrians in the afternoon sun, adding street trees gave the largest comfort gain.', verified: 'Paper identified; finding consistent with the abstract.' },
      { id: 'kanl', ref: 'Klimaatadaptatie Nederland - Kennisdossier Hitte / Gevoelstemperatuurkaart bijsluiter.', finding: 'In full sun on a car park, felt temperature can be 10-15 °C higher than in tree shade.', verified: 'Source site checked for the PET map; car park figure from the brief.' },
      { id: 'kea', ref: 'Klimaateffectatlas - Gevoelstemperatuur (PET) map, hot summer day (1 July 2015, 12:00-18:00).', finding: 'Official Dutch PET map; source for absolute values. Not included in this prototype - placeholder layer.', verified: 'Method checked (KEA webinar 2020).' },
    ],

    basemaps: {
      none: null,
      brt: 'https://service.pdok.nl/brt/achtergrondkaart/wmts/v2_0/grijs/EPSG:28992/{z}/{x}/{y}.png',
      photo: 'https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/Actueel_orthoHR/EPSG:28992/{z}/{x}/{y}.jpeg',
    },
    // PDOK RD tile matrix (EPSG:28992)
    tileMatrix: { originX: -285401.92, originY: 903401.92, res0: 3440.64, tile: 256, maxZ: 16 },
  };
})(typeof window !== 'undefined' ? window : globalThis);
