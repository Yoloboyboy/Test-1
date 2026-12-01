/* English / Dutch texts. Every visible text goes through DT.t(key, params). */
(function (root) {
  const DT = (root.DT = root.DT || {});
  const T = {
    en: {
      title: 'Digital Twin Veenendaal', subtitle: 'Tree placement & heat stress', proto: 'PROTOTYPE - not a fully working Digital Twin',
      area: 'Study area', stadspark: 'Stadspark', valleistraat: 'Valleistraat',
      view2d: '2D map', view3d: '3D view', before: 'Before', after: 'After', export: 'Export PDF', lang: 'NL',
      layers: 'Layers', basemap: 'Background map', bm_none: 'None', bm_brt: 'Map (PDOK)', bm_photo: 'Aerial photo (PDOK)',
      l_surfaces: 'Surfaces (BGT)', l_buildings: 'Buildings', l_trees: 'Existing trees', l_lights: 'Streetlights', l_klic: 'Cables & pipes (KLIC)',
      l_heat: 'Heat score', l_hotspots: 'Hotspots (hottest 10%)', l_suit: 'Free spots for chosen size', l_soil: 'Groundwater depth', l_shade: 'Shade', l_pet: 'Official PET map (Klimaateffectatlas)',
      pet_placeholder: 'Placeholder: add the official PET map from the Klimaateffectatlas here (absolute values). Not loaded in this prototype.',
      tools: 'Plant trees', size: 'Tree size', small: 'Small', medium: 'Medium', large: 'Large', species: 'Species',
      mode_place: 'Place', mode_move: 'Move', mode_delete: 'Delete', undo: 'Undo', clear: 'Remove all',
      hour: 'Hour (15 July)', year: 'Years after planting', yr: 'yr',
      spot: 'Spot check', spot_hint: 'Move the mouse over the map to check a spot. Click to place a tree.',
      g_green: 'Possible', g_orange: 'Possible with changes / needs investigation', g_red: 'Not possible',
      summary: 'Summary', s_trees: 'Trees placed', s_shade: 'Extra tree shade', s_paved: 'Paving removed', s_parking: 'Parking spaces removed', s_barrier: 'Root barriers suggested',
      s_pet_area: 'Indicative felt temp. change (whole area)', s_pet_local: 'Indicative felt temp. change (where shade changed)', s_strong: 'Area with strong heat stress (PET ≥ 35 °C)',
      indicative: 'Indicative, screening model, not measured',
      rules: 'Placement rules', rules_note: 'Indicative, check Veenendaal\'s own rules. Values can be changed.', reset_rules: 'Reset to defaults',
      hot_list: 'Hottest places', zoom: 'Zoom',
      data: 'Data', d_real: 'Real', d_example: 'Example data', d_model: 'Model estimate', d_import: 'Imported file', d_osm: 'OpenStreetMap (community)',
      refresh: 'Reload from PDOK', import: 'Import file (GeoJSON)', import_as: 'Import as', imp_trees: 'Trees', imp_klic: 'KLIC lines', imp_lights: 'Streetlights', imp_buildings: 'Buildings',
      offline_banner: 'Open data could not be loaded - showing simplified example shapes. Check the internet connection and press "Reload from PDOK".',
      klic_banner: 'Example KLIC, not real. A spot with no cable shown is never proof that it is safe to dig.',
      loading: 'Loading...', load_bgt: 'Loading surfaces from BGT (PDOK)', load_3dbag: 'Loading buildings and heights (3DBAG, BAG)', load_osm: 'Loading trees and lamps (OpenStreetMap)', load_cache: 'Loading saved data', building_model: 'Preparing rasters and rules', computing_heat: 'Calculating shade and heat',
      err_load: 'Could not load data', notes: 'Notes', legend: 'Legend', explain: 'How to read this map',
      explain_txt: 'Colours show a relative heat score from a simple shade-and-paving model for a hot July afternoon: sunny asphalt is hottest, tree shade on grass is coolest. Dots show where a tree of the chosen size could go: green possible, orange possible with changes, red not possible. Click a spot to see the reasons in plain words.',
      pet_scale: 'Felt temperature (PET) - guide only', mild: 'mild', moderate: 'moderate', strong: 'strong', extreme: 'extreme',
      cls_building: 'Building', cls_carriageway: 'Carriageway', cls_cycle: 'Cycle path', cls_footpath: 'Footpath', cls_parking: 'Parking', cls_paved: 'Other paving', cls_green: 'Green / planting', cls_water: 'Water', cls_bare: 'Bare soil', cls_shared: 'Shared street (woonerf)', cls_obstacle: 'Structure', cls_private: 'Private yard / garden', cls_driveway: 'Driveway', cls_none: 'No data',
      k_electricity: 'Electricity cable', k_telecom: 'Telecom cable', k_gas: 'Gas pipe', k_water: 'Water pipe', k_sewer: 'Sewer', k_heat: 'District heat pipe', k_hv: 'High-voltage cable', k_unknown: 'Unknown cable/pipe',
      src_bgt: 'BGT (PDOK)', src_3dbag: '3DBAG', src_osm: 'OpenStreetMap', src_example: 'example', src_import: 'imported', src_placed: 'placed tree', src_none: 'none',
      m_outside: 'Outside the study area.', m_on_building: 'On a building.', m_on_water: 'In water.', m_on_road: 'On the carriageway - trees are not allowed here.', m_on_cycle: 'On a cycle path.', m_on_driveway: 'On a driveway (access needed).', m_on_obstacle: 'On a structure (wall, shed).', m_private: 'Private yard or garden - not municipal land.', m_no_surface: 'No surface data here - check on site.',
      m_on_parking: 'On a parking space - the space would have to be removed.', m_in_paving: 'In paving - a tree pit is needed.',
      m_building: 'Building facade {d} m away, minimum is {min} m.', m_kerb: 'Carriageway edge {d} m away, minimum is {min} m.',
      m_clear_road: 'Crown over the carriageway: lift the crown to {h} m (clear trunk).', m_clear_small: 'Crown over the carriageway: a small tree cannot reach the {h} m clearance.', m_clear_path: 'Keep {h} m free height above paths.',
      m_klic_red: '{tname} {d} m away, minimum is {min} m (depth {depth} m).', m_klic_orange: '{tname} {d} m away - needs investigation (within {band} m of the {min} m limit). Root barrier suggested.', m_klic_missing: 'No KLIC data loaded - underground situation unknown.',
      m_light: 'Streetlight {d} m away, minimum is {min} m. Move the lamp or choose a smaller tree.',
      m_tree_red: 'Another tree ({srcname}) {d} m away - too close (minimum {min} m).', m_tree: 'Another tree ({srcname}) {d} m away, minimum is {min} m. Crowns will overlap.',
      m_gw_red: 'Groundwater at {d} m below surface - too shallow (minimum {min} m).', m_gw: 'Groundwater at {d} m below surface (minimum {min} m). Choose a species that tolerates wet soil.',
      m_depth: 'Usable rooting depth {d} m, minimum is {min} m.', m_compacted: 'Compacted soil or rubble under paving - soil improvement needed.', m_mixed_soil: 'Partly compacted soil near paving.',
      m_root_ok: 'Rooting space about {v} m³ (needs {need} m³).', m_root_pit: 'Rooting space only {v} m³ (needs {need} m³): make a tree pit of {r} m radius - remove {m2} m² paving{park}.', m_root_red: 'Only {v} m³ rooting space, needs {need} m³ - not enough even when paving is removed.',
      park_n: ' and {n} parking space(s)',
      m_heat_high: 'Very hot spot (indicative PET {pet} °C) - high priority for shade.', m_heat_mid: 'Hot spot (indicative PET {pet} °C).', m_heat_low: 'Moderate spot (indicative PET {pet} °C).',
      sugg: 'Suggested changes', sp_good: 'suits this spot', sp_bad_wet: 'not for wet soil', sp_bad_paved: 'not for paved sites',
      placed_tree: 'Placed tree', rm_pit: 'Remove', rm_paving: 'm² paving', rm_parking: 'parking',
      notes_list: ['Surfaces and buildings are real open data when loaded from PDOK/3DBAG; otherwise simplified example shapes.', 'KLIC cables and pipes are ALWAYS example data in this prototype (real KLIC is requested per project and may not be shared).', 'Soil, compaction and groundwater are example data.', 'Heat is a screening model (relative score), not measured, and not the official PET map.', 'Rules are indicative defaults from public documents of other municipalities and CROW-based guidance.'],
      report_title: 'Digital Twin Veenendaal - tree placement report', report_date: 'Date', placed_list: 'Placed trees', col_nr: '#', col_xy: 'RD x, y', col_size: 'Size', col_species: 'Species', col_verdict: 'Verdict', col_reasons: 'Main reasons',
      data_notes: 'Data notes', lit: 'Literature used in the heat model', verified: 'Verification',
      no_print: 'Printing is blocked in this browser. Use the browser menu > Print > Save as PDF, or take a screenshot.',
      rule_klicRed: 'Trunk to cable/pipe (red zone)', rule_klicOrange: 'Extra "needs investigation" band', rule_hazardExtra: 'Extra distance high-voltage', rule_building: 'Trunk to facade', rule_kerb: 'Trunk to carriageway edge', rule_streetlight: 'Trunk to streetlight', rule_otherTree: 'Trunk to other tree', rule_rootVolume: 'Rooting volume needed', rule_rootDepthMin: 'Minimum rooting depth', rule_groundwaterMin: 'Minimum groundwater depth', rule_clearRoad: 'Free height above carriageway', rule_clearPath: 'Free height above paths', rule_pavingFactor: 'New paving from existing tree',
      help3d: 'Drag to rotate, scroll to zoom, right-drag or Shift-drag to pan.', underground: 'Show underground', reset_view: 'Reset view', fallback3d: '3D view not available in this browser (no canvas support).',
      saved_trees: 'Placed trees are kept per area in this browser.', building_info: 'Building', height: 'height', year_built: 'built',
      shade_legend: 'Tree shade / building shade', gw_legend: 'Groundwater depth (example)',
    },
    nl: {
      title: 'Digital Twin Veenendaal', subtitle: 'Bomen plaatsen & hittestress', proto: 'PROTOTYPE - geen volledig werkende Digital Twin',
      area: 'Studiegebied', stadspark: 'Stadspark', valleistraat: 'Valleistraat',
      view2d: '2D-kaart', view3d: '3D-weergave', before: 'Voor', after: 'Na', export: 'Exporteer PDF', lang: 'EN',
      layers: 'Kaartlagen', basemap: 'Achtergrondkaart', bm_none: 'Geen', bm_brt: 'Kaart (PDOK)', bm_photo: 'Luchtfoto (PDOK)',
      l_surfaces: 'Oppervlakken (BGT)', l_buildings: 'Gebouwen', l_trees: 'Bestaande bomen', l_lights: 'Lantaarnpalen', l_klic: 'Kabels & leidingen (KLIC)',
      l_heat: 'Hittescore', l_hotspots: 'Hotspots (heetste 10%)', l_suit: 'Vrije plekken voor gekozen maat', l_soil: 'Grondwaterdiepte', l_shade: 'Schaduw', l_pet: 'Officiële PET-kaart (Klimaateffectatlas)',
      pet_placeholder: 'Plaatshouder: voeg hier de officiële PET-kaart uit de Klimaateffectatlas toe (absolute waarden). Niet geladen in dit prototype.',
      tools: 'Bomen planten', size: 'Boommaat', small: 'Klein', medium: 'Middel', large: 'Groot', species: 'Soort',
      mode_place: 'Plaatsen', mode_move: 'Verplaatsen', mode_delete: 'Verwijderen', undo: 'Ongedaan maken', clear: 'Alles verwijderen',
      hour: 'Uur (15 juli)', year: 'Jaren na planten', yr: 'jr',
      spot: 'Plekcontrole', spot_hint: 'Beweeg de muis over de kaart om een plek te controleren. Klik om een boom te plaatsen.',
      g_green: 'Mogelijk', g_orange: 'Mogelijk met aanpassingen / nader onderzoek', g_red: 'Niet mogelijk',
      summary: 'Samenvatting', s_trees: 'Geplaatste bomen', s_shade: 'Extra boomschaduw', s_paved: 'Verharding verwijderd', s_parking: 'Parkeerplaatsen verwijderd', s_barrier: 'Voorgestelde wortelschermen',
      s_pet_area: 'Indicatieve verandering gevoelstemp. (heel gebied)', s_pet_local: 'Indicatieve verandering gevoelstemp. (waar schaduw veranderde)', s_strong: 'Gebied met sterke hittestress (PET ≥ 35 °C)',
      indicative: 'Indicatief, screeningsmodel, niet gemeten',
      rules: 'Plaatsingsregels', rules_note: 'Indicatief, controleer de eigen regels van Veenendaal. Waarden zijn aan te passen.', reset_rules: 'Standaardwaarden',
      hot_list: 'Heetste plekken', zoom: 'Zoom',
      data: 'Data', d_real: 'Echt', d_example: 'Voorbeelddata', d_model: 'Modelschatting', d_import: 'Geïmporteerd bestand', d_osm: 'OpenStreetMap (community)',
      refresh: 'Opnieuw laden van PDOK', import: 'Bestand importeren (GeoJSON)', import_as: 'Importeren als', imp_trees: 'Bomen', imp_klic: 'KLIC-lijnen', imp_lights: 'Lantaarnpalen', imp_buildings: 'Gebouwen',
      offline_banner: 'Open data kon niet worden geladen - vereenvoudigde voorbeeldvormen worden getoond. Controleer de internetverbinding en kies "Opnieuw laden van PDOK".',
      klic_banner: 'Voorbeeld-KLIC, niet echt. Een plek zonder getoonde kabel is nooit een bewijs dat graven veilig is.',
      loading: 'Laden...', load_bgt: 'Oppervlakken laden uit BGT (PDOK)', load_3dbag: 'Gebouwen en hoogtes laden (3DBAG, BAG)', load_osm: 'Bomen en lantaarns laden (OpenStreetMap)', load_cache: 'Opgeslagen data laden', building_model: 'Rasters en regels voorbereiden', computing_heat: 'Schaduw en hitte berekenen',
      err_load: 'Data kon niet worden geladen', notes: 'Opmerkingen', legend: 'Legenda', explain: 'Zo lees je de kaart',
      explain_txt: 'Kleuren tonen een relatieve hittescore uit een eenvoudig schaduw-en-verhardingsmodel voor een hete julimiddag: zonnig asfalt is het heetst, boomschaduw op gras het koelst. Stippen tonen waar een boom van de gekozen maat kan staan: groen mogelijk, oranje mogelijk met aanpassingen, rood niet mogelijk. Klik op een plek om de redenen te zien.',
      pet_scale: 'Gevoelstemperatuur (PET) - alleen als richtlijn', mild: 'licht', moderate: 'matig', strong: 'sterk', extreme: 'extreem',
      cls_building: 'Gebouw', cls_carriageway: 'Rijbaan', cls_cycle: 'Fietspad', cls_footpath: 'Voetpad', cls_parking: 'Parkeervak', cls_paved: 'Overige verharding', cls_green: 'Groen / beplanting', cls_water: 'Water', cls_bare: 'Onverhard', cls_shared: 'Woonerf', cls_obstacle: 'Bouwwerk', cls_private: 'Particulier erf / tuin', cls_driveway: 'Inrit', cls_none: 'Geen data',
      k_electricity: 'Elektriciteitskabel', k_telecom: 'Telecomkabel', k_gas: 'Gasleiding', k_water: 'Waterleiding', k_sewer: 'Riool', k_heat: 'Warmteleiding', k_hv: 'Hoogspanningskabel', k_unknown: 'Onbekende kabel/leiding',
      src_bgt: 'BGT (PDOK)', src_3dbag: '3DBAG', src_osm: 'OpenStreetMap', src_example: 'voorbeeld', src_import: 'geïmporteerd', src_placed: 'geplaatste boom', src_none: 'geen',
      m_outside: 'Buiten het studiegebied.', m_on_building: 'Op een gebouw.', m_on_water: 'In het water.', m_on_road: 'Op de rijbaan - hier mogen geen bomen staan.', m_on_cycle: 'Op een fietspad.', m_on_driveway: 'Op een inrit (toegang nodig).', m_on_obstacle: 'Op een bouwwerk (muur, schuur).', m_private: 'Particulier erf of tuin - geen gemeentegrond.', m_no_surface: 'Geen oppervlakdata hier - ter plekke controleren.',
      m_on_parking: 'Op een parkeervak - het vak moet dan vervallen.', m_in_paving: 'In verharding - een boomkuil is nodig.',
      m_building: 'Gevel op {d} m, minimum is {min} m.', m_kerb: 'Rand rijbaan op {d} m, minimum is {min} m.',
      m_clear_road: 'Kroon boven de rijbaan: kroon opkronen tot {h} m (takvrije stam).', m_clear_small: 'Kroon boven de rijbaan: een kleine boom haalt de vrije hoogte van {h} m niet.', m_clear_path: 'Houd {h} m vrije hoogte boven paden.',
      m_klic_red: '{tname} op {d} m, minimum is {min} m (diepte {depth} m).', m_klic_orange: '{tname} op {d} m - nader onderzoek nodig (binnen {band} m van de grens van {min} m). Wortelscherm voorgesteld.', m_klic_missing: 'Geen KLIC-data geladen - ondergrondse situatie onbekend.',
      m_light: 'Lantaarnpaal op {d} m, minimum is {min} m. Verplaats de lantaarn of kies een kleinere boom.',
      m_tree_red: 'Andere boom ({srcname}) op {d} m - te dichtbij (minimum {min} m).', m_tree: 'Andere boom ({srcname}) op {d} m, minimum is {min} m. Kronen gaan overlappen.',
      m_gw_red: 'Grondwater op {d} m onder maaiveld - te ondiep (minimum {min} m).', m_gw: 'Grondwater op {d} m onder maaiveld (minimum {min} m). Kies een soort die natte grond verdraagt.',
      m_depth: 'Bruikbare bewortelingsdiepte {d} m, minimum is {min} m.', m_compacted: 'Verdichte grond of puin onder verharding - grondverbetering nodig.', m_mixed_soil: 'Deels verdichte grond nabij verharding.',
      m_root_ok: 'Doorwortelbare ruimte ongeveer {v} m³ (nodig {need} m³).', m_root_pit: 'Slechts {v} m³ doorwortelbare ruimte (nodig {need} m³): maak een boomkuil met straal {r} m - verwijder {m2} m² verharding{park}.', m_root_red: 'Slechts {v} m³ doorwortelbare ruimte, nodig {need} m³ - ook met verwijderen van verharding niet genoeg.',
      park_n: ' en {n} parkeerplaats(en)',
      m_heat_high: 'Zeer hete plek (indicatieve PET {pet} °C) - hoge prioriteit voor schaduw.', m_heat_mid: 'Hete plek (indicatieve PET {pet} °C).', m_heat_low: 'Matige plek (indicatieve PET {pet} °C).',
      sugg: 'Voorgestelde aanpassingen', sp_good: 'past bij deze plek', sp_bad_wet: 'niet voor natte grond', sp_bad_paved: 'niet voor verharde standplaats',
      placed_tree: 'Geplaatste boom', rm_pit: 'Verwijder', rm_paving: 'm² verharding', rm_parking: 'parkeerplaats',
      notes_list: ['Oppervlakken en gebouwen zijn echte open data als ze uit PDOK/3DBAG geladen zijn; anders vereenvoudigde voorbeeldvormen.', 'KLIC-kabels en -leidingen zijn in dit prototype ALTIJD voorbeelddata (echte KLIC wordt per project aangevraagd en mag niet vrij gedeeld worden).', 'Bodem, verdichting en grondwater zijn voorbeelddata.', 'Hitte is een screeningsmodel (relatieve score), niet gemeten, en niet de officiële PET-kaart.', 'Regels zijn indicatieve standaardwaarden uit openbare documenten van andere gemeenten en CROW-richtlijnen.'],
      report_title: 'Digital Twin Veenendaal - rapport boomplaatsing', report_date: 'Datum', placed_list: 'Geplaatste bomen', col_nr: '#', col_xy: 'RD x, y', col_size: 'Maat', col_species: 'Soort', col_verdict: 'Oordeel', col_reasons: 'Belangrijkste redenen',
      data_notes: 'Toelichting data', lit: 'Gebruikte literatuur in het hittemodel', verified: 'Verificatie',
      no_print: 'Afdrukken is geblokkeerd in deze browser. Gebruik het browsermenu > Afdrukken > Opslaan als PDF, of maak een schermafbeelding.',
      rule_klicRed: 'Stam tot kabel/leiding (rode zone)', rule_klicOrange: 'Extra band "nader onderzoek"', rule_hazardExtra: 'Extra afstand hoogspanning', rule_building: 'Stam tot gevel', rule_kerb: 'Stam tot rand rijbaan', rule_streetlight: 'Stam tot lantaarnpaal', rule_otherTree: 'Stam tot andere boom', rule_rootVolume: 'Benodigde doorwortelbare ruimte', rule_rootDepthMin: 'Minimale bewortelingsdiepte', rule_groundwaterMin: 'Minimale grondwaterdiepte', rule_clearRoad: 'Vrije hoogte boven rijbaan', rule_clearPath: 'Vrije hoogte boven paden', rule_pavingFactor: 'Nieuwe verharding vanaf bestaande boom',
      help3d: 'Sleep om te draaien, scroll om te zoomen, rechts-slepen of Shift-slepen om te verschuiven.', underground: 'Ondergrond tonen', reset_view: 'Beeld herstellen', fallback3d: '3D-weergave niet beschikbaar in deze browser.',
      saved_trees: 'Geplaatste bomen worden per gebied in deze browser bewaard.', building_info: 'Gebouw', height: 'hoogte', year_built: 'bouwjaar',
      shade_legend: 'Boomschaduw / gebouwschaduw', gw_legend: 'Grondwaterdiepte (voorbeeld)',
    },
  };
  DT.i18n = T;
  DT.lang = 'en';
  DT.t = function (key, p) {
    let s = (T[DT.lang] && T[DT.lang][key]);
    if (s == null) s = T.en[key];
    if (s == null) return key;
    if (p && typeof s === 'string') s = s.replace(/\{(\w+)\}/g, (m, k) => (p[k] != null ? p[k] : m));
    return s;
  };
  // Message text for a rule result (adds type names)
  DT.msg = function (reason) {
    const p = Object.assign({}, reason.p);
    if (p.t) p.tname = DT.t('k_' + p.t);
    if (p.src) p.srcname = DT.t('src_' + p.src);
    if (reason.key === 'm_root_pit') p.park = p.n ? DT.t('park_n', { n: p.n }) : '';
    let s = DT.t(reason.key, p);
    return s.charAt(0).toUpperCase() + s.slice(1);
  };
})(typeof window !== 'undefined' ? window : globalThis);
