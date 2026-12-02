/* Iteration 2 adapter: existing renderers consume validated local datasets.
   Real mode is the default. ?demo=1 explicitly enables the original simulation. */
(function (root) {
  const DT = root.DT, D = DT.data, M = DT.model, G = DT.geo;
  DT.realMode = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('demo') === '1');
  const original = {fill: D.fillExamples, offline: D.offlineScene, heat: M.heat, evaluate: M.evaluate, quick: M.quickLevel};
  DT.emptyArea = cfg => ({id: cfg.id, bbox: cfg.bbox, buildings: [], surfaces: [], trees: [], lights: [], klic: [],
    sources: {buildings:'none', surfaces:'none', trees:'none', lights:'none', klic:'none', soil:'none'}, notes:[], loadedAt:new Date().toISOString()});
  D.fillExamples = function (area, cfg) {
    if (!DT.realMode) return original.fill(area, cfg);
    area.soil = null; area.sources.soil = 'none';
    for (const key of ['buildings','surfaces','trees','lights','klic']) if (!area[key].length) area.sources[key] = 'none';
  };
  D.offlineScene = cfg => DT.realMode ? DT.emptyArea(cfg) : original.offline(cfg);

  DT.applyDatasets = function (area, datasets) {
    area.datasets = datasets.map(d => d.metadata);
    for (const {metadata: meta, data} of datasets) {
      const list = [];
      for (const f of data.features) {
        const p = f.properties, g = f.geometry, common = {src:meta.status==='bundled'?'bundled':'import', datasetId:meta.id, attributes:p, valueOrigin:meta.value_origin};
        if (meta.category === 'trees') list.push({...common, x:g.coordinates[0], y:g.coordinates[1], h:p.tree_height_m, crown:p.crown_diameter_m, species:p.tree_species || ''});
        if (meta.category === 'lights') list.push({...common, x:g.coordinates[0], y:g.coordinates[1]});
        if (meta.category === 'klic') for (const coords of g.type === 'LineString' ? [g.coordinates] : g.coordinates)
          list.push({...common, coords, type:p.utility_type, depth:p.depth_m});
        if (['buildings','surfaces'].includes(meta.category)) for (const rings of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) {
          if (meta.category === 'buildings') list.push({...common, rings, h:p.height_m, hReal:p.height_m != null, id:'', year:null});
          else list.push({...common, rings, cls:D.CLS[p.surface_class], mat:p.material, label:p.surface_class});
        }
      }
      area[meta.category] = list; area.sources[meta.category] = meta.status==='bundled'?'bundled':'import';
    }
  };
  DT.loadDatasets = async function (area) {
    if (!DT.realMode || typeof fetch === 'undefined') return;
    try {
      const response = await fetch('/api/areas/' + area.id);
      if (!response.ok) throw new Error('Local dataset service unavailable');
      DT.applyDatasets(area, await response.json());
    } catch (e) { area.notes.push('Local datasets could not be loaded. Start with run.py. ' + e.message); }
  };
  // No fabricated heat, PET, groundwater or soil volume in real-data mode.
  M.heat = function (area, options) {
    if (!DT.realMode) return original.heat(area, options);
    const hg = G.makeGrid(area.bbox, DT.config.heatCell);
    return {hg, score:new Float32Array(hg.n).fill(NaN), shade:new Uint8Array(hg.n), sun:G.sunForHour(7,15,options.hour || 15), unavailable:true};
  };
  M.evaluate = function (area,x,y,size,placed,ignore,heat) {
    if (!DT.realMode) return original.evaluate(area,x,y,size,placed,ignore,heat);
    const cell = G.cellOf(area._R.g,x,y), reasons=[];
    if (cell < 0) return {level:'red', reasons:[{level:'red',key:'m_outside'}],suggest:{},info:{}};
    // Only observed intersections block a location; no unapproved buffer distances.
    for (const b of area.buildings) if (G.pointInPoly(x,y,b.rings)) {reasons.push({level:'red',key:'m_on_building'}); break;}
    for (const s of area.surfaces) if ([D.CLS.water,D.CLS.carriageway,D.CLS.cycle,D.CLS.obstacle].includes(s.cls) && G.pointInPoly(x,y,s.rings)) {
      reasons.push({level:'red',key:'real_surface_conflict'}); break;
    }
    let distance = Infinity;
    for (const k of area.klic) distance = Math.min(distance,G.distPointLine(x,y,k.coords));
    if (Number.isFinite(distance)) reasons.push({level:'orange',key:'real_utility_distance',p:{d:distance.toFixed(2)}});
    else reasons.push({level:'orange',key:'m_klic_missing'});
    reasons.push({level:'orange',key:'real_investigate'});
    return {level:reasons.some(r=>r.level==='red')?'red':'orange', reasons,suggest:{},info:{utilityDistanceM:Number.isFinite(distance)?distance:null, confidence:'insufficient data', datasetIds:(area.datasets||[]).map(d=>d.id)}};
  };
  M.quickLevel = function (area,cell,size,trees) {
    if (!DT.realMode) return original.quick(area,cell,size,trees);
    return [D.CLS.building,D.CLS.water,D.CLS.carriageway,D.CLS.cycle,D.CLS.obstacle].includes(area._R.cls[cell])?2:1;
  };
  for (const [lang, words] of Object.entries({en:{real_surface_conflict:'The location intersects a mapped road, water feature or obstacle.',real_utility_distance:'Nearest mapped utility: {d} m. Required clearance and utility coverage have not been verified.',real_investigate:'Further investigation required: soil, groundwater, ownership, asset completeness and approved planting rules are not verified.'},nl:{real_surface_conflict:'De plek ligt op een ingetekende weg, water of obstakel.',real_utility_distance:'Dichtstbijzijnde ingetekende leiding: {d} m. Vereiste afstand en volledigheid zijn niet gecontroleerd.',real_investigate:'Nader onderzoek nodig: bodem, grondwater, eigendom, volledigheid en goedgekeurde plantregels ontbreken.'}})) Object.assign(DT.i18n[lang], words);
  if (DT.realMode) for (const lang of ['en','nl']) {
    DT.i18n[lang].notes_list = lang === 'nl' ? ['Echte-dataweergave: ontbrekende gegevens blijven onbekend.','3D: onbekende boomafmetingen worden als punt getoond; gebouwen zonder hoogte blijven plat.','Geen gevalideerde hitteberekening of plantgoedkeuring. Nieuwe bomen zijn scenario’s.'] : ['Real-data mode: missing values remain unknown.','3D: trees with missing dimensions are point markers; buildings with unknown height stay flat.','No validated heat calculation or planting approval. Proposed trees are scenarios.'];
    DT.i18n[lang].d_model = lang === 'nl' ? 'Niet beschikbaar' : 'Unavailable';
    DT.i18n[lang].l_suit = lang === 'nl' ? 'Ruimtelijke controle (geen plantgoedkeuring)' : 'Spatial screening (not planting approval)';
    DT.i18n[lang].indicative = lang === 'nl' ? 'Onvoldoende gegevens voor plantadvies' : 'Insufficient inputs for planting advice';
    DT.i18n[lang].g_green = lang === 'nl' ? 'Potentieel, niet bevestigd' : 'Potential, unconfirmed';
    DT.i18n[lang].g_orange = lang === 'nl' ? 'Nader onderzoek' : 'Further investigation';
    DT.i18n[lang].g_red = lang === 'nl' ? 'Ruimtelijk conflict' : 'Spatial conflict';
  }
})(typeof window !== 'undefined' ? window : globalThis);
