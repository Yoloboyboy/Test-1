/* Data layer: live loaders (PDOK BGT, 3DBAG, BAG, OpenStreetMap), cache, example data and file import.
   One layer per theme with clearly named fields so real files can replace example data later. */
(function (root) {
  const DT = (root.DT = root.DT || {});
  const G = DT.geo;
  const D = (DT.data = {});

  // Surface classes used everywhere in the prototype
  const CLS = (D.CLS = { none: 0, building: 1, carriageway: 2, cycle: 3, footpath: 4, parking: 5, paved: 6, green: 7, water: 8, bare: 9, shared: 10, obstacle: 11, private: 12, driveway: 13 });
  D.CLS_NAMES = Object.fromEntries(Object.entries(CLS).map(([k, v]) => [v, k]));

  const CRS = 'http://www.opengis.net/def/crs/EPSG/0/28992';
  const BGT = 'https://api.pdok.nl/kadaster/bgt/ogc/v1/collections/';
  const BAG = 'https://api.pdok.nl/kadaster/bag/ogc/v2/collections/pand/items';
  const WFS3DBAG = 'https://data.3dbag.nl/api/BAG3D/wfs';
  const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];

  // ------------------------------------------------------------------ helpers
  async function fetchJson(url, opts, timeoutMs) {
    if (DT.realMode && typeof location !== 'undefined' && ['127.0.0.1','localhost'].includes(location.hostname) &&
        (!opts || !opts.method || opts.method === 'GET') && /^https:\/\/(api\.pdok\.nl|data\.3dbag\.nl)\//.test(url)) {
      url = '/api/public?url=' + encodeURIComponent(url);
    }
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const t = ctl ? setTimeout(() => ctl.abort(), timeoutMs || 25000) : null;
    try {
      const r = await fetch(url, Object.assign({}, opts || {}, ctl ? { signal: ctl.signal } : {}));
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const txt = await r.text();
      return JSON.parse(txt);
    } finally { if (t) clearTimeout(t); }
  }
  function toPolys(geom) {
    if (!geom) return [];
    if (geom.type === 'Polygon') return [geom.coordinates];
    if (geom.type === 'MultiPolygon') return geom.coordinates;
    return [];
  }
  // Clip, simplify and round rings to the area bbox
  function prepRings(rings, bbox) {
    const out = [];
    for (let k = 0; k < rings.length; k++) {
      let r = rings[k];
      if (r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1]) r = r.slice(0, -1);
      r = G.clipRing(r.map(p => [p[0], p[1]]), bbox);
      if (r.length < 3) { if (k === 0) return []; continue; }
      r = G.simplifyRing(r, 0.12).map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]);
      if (Math.abs(G.ringArea(r)) < 0.2) { if (k === 0) return []; continue; }
      out.push(r);
    }
    return out;
  }
  function isCurrent(p) { return !p.eind_registratie && !p.termination_date && (!p.status || p.status === 'bestaand'); }

  function matOf(fv) {
    fv = (fv || '').toLowerCase();
    if (fv.includes('gesloten')) return 'closed';
    if (fv.includes('open verharding')) return 'open';
    if (fv.includes('half')) return 'half';
    if (fv.includes('onverhard') || fv.includes('zand')) return 'unpaved';
    if (fv.includes('bos')) return 'forest';
    if (fv.includes('water')) return 'water';
    return null;
  }
  function classifyWegdeel(p) {
    const f = (p.functie || '').toLowerCase();
    const mat = matOf(p.fysiek_voorkomen) || 'closed';
    if (f.includes('fietspad')) return { cls: CLS.cycle, mat };
    if (f.includes('voetpad') || f.includes('voetgangers') || f.includes('ruiterpad')) return { cls: CLS.footpath, mat: mat === 'closed' && f.includes('voet') ? 'open' : mat };
    if (f.includes('parkeer')) return { cls: CLS.parking, mat };
    if (f.includes('woonerf')) return { cls: CLS.shared, mat };
    if (f.includes('inrit')) return { cls: CLS.driveway, mat };
    return { cls: CLS.carriageway, mat };
  }
  function classifyOndersteunend(p) {
    const fv = (p.fysiek_voorkomen || '').toLowerCase();
    if (fv.includes('groen') || fv.includes('gras') || fv.includes('begroeid')) return { cls: CLS.green, mat: 'green' };
    return { cls: CLS.paved, mat: matOf(fv) || 'closed' };
  }
  function classifyOnbegroeid(p) {
    const fv = (p.fysiek_voorkomen || '').toLowerCase();
    if (fv.includes('erf')) return { cls: CLS.private, mat: 'open' };
    if (fv.includes('onverhard') || fv.includes('zand')) return { cls: CLS.bare, mat: 'unpaved' };
    return { cls: CLS.paved, mat: matOf(fv) || 'closed' };
  }
  function classifyBegroeid(p) {
    const fv = (p.fysiek_voorkomen || '').toLowerCase();
    return { cls: CLS.green, mat: fv.includes('bos') ? 'forest' : 'green' };
  }

  // ------------------------------------------------------------------ live loaders
  async function bgtCollection(name, bbox, onProgress) {
    let url = `${BGT}${name}/items?f=json&limit=1000&bbox=${bbox.join(',')}&bbox-crs=${encodeURIComponent(CRS)}&crs=${encodeURIComponent(CRS)}`;
    const feats = []; let pages = 0;
    while (url && pages < 40) {
      const j = await fetchJson(url);
      pages++;
      for (const f of j.features || []) if (isCurrent(f.properties || {})) feats.push(f);
      const nx = (j.links || []).find(l => l.rel === 'next');
      url = nx && (j.features || []).length ? nx.href : null;
      if (onProgress) onProgress(name, feats.length);
    }
    if (url) throw new Error("BGT pagination limit reached; incomplete layer rejected");
    return feats;
  }

  async function load3DBag(bbox) {
    const out = [];
    let start = 0;
    for (let page = 0; page < 10; page++) {
      const url = `${WFS3DBAG}?service=WFS&version=2.0.0&request=GetFeature&typeNames=BAG3D:lod12&outputFormat=application/json&count=2000&startIndex=${start}&bbox=${bbox.join(',')},urn:ogc:def:crs:EPSG::28992`;
      const j = await fetchJson(url, null, 40000);
      const fs = j.features || [];
      out.push(...fs);
      if (fs.length < 2000) break;
      if (page === 9) throw new Error('3DBAG pagination limit reached');
      start += fs.length;
    }
    return out;
  }

  async function loadBagAttributes(bbox) {
    const map = {};
    let url = `${BAG}?f=json&limit=1000&bbox=${bbox.join(',')}&bbox-crs=${encodeURIComponent(CRS)}&crs=${encodeURIComponent(CRS)}`;
    for (let pages = 0; url && pages < 20; pages++) {
      const j = await fetchJson(url);
      for (const f of j.features || []) { const p = f.properties; map[p.identificatie] = { year: p.bouwjaar, use: p.gebruiksdoel || '', status: p.status }; }
      const nx = (j.links || []).find(l => l.rel === 'next');
      url = nx && (j.features || []).length ? nx.href : null;
    }
    if (url) throw new Error('BAG pagination limit reached');
    return map;
  }

  async function loadOsm(bbox) {
    const sw = G.rdToWgs(bbox[0], bbox[1]), ne = G.rdToWgs(bbox[2], bbox[3]);
    const q = `[out:json][timeout:25];(node["natural"="tree"](${sw[0]},${sw[1]},${ne[0]},${ne[1]});node["highway"="street_lamp"](${sw[0]},${sw[1]},${ne[0]},${ne[1]}););out;`;
    let lastErr;
    for (const ep of OVERPASS) {
      try {
        const j = await fetchJson(ep, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q) }, 30000);
        const trees = [], lights = [];
        for (const e of j.elements || []) {
          const [x, y] = G.wgsToRd(e.lat, e.lon);
          if (x < bbox[0] || x > bbox[2] || y < bbox[1] || y > bbox[3]) continue;
          if (e.tags && e.tags.natural === 'tree') {
            const h = parseFloat(e.tags.height) || null, c = parseFloat(e.tags.diameter_crown) || null;
            trees.push({ x, y, h, crown: c, species: e.tags.species || e.tags['species:nl'] || e.tags.genus || '', src: 'osm' });
          } else lights.push({ x, y, src: 'osm' });
        }
        return { trees, lights };
      } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('Overpass unavailable');
  }

  // Load one area from the live open-data services. onProgress(textKey, detail)
  D.loadLive = async function (areaCfg, onProgress) {
    const bbox = areaCfg.bbox;
    const P = (k, d) => onProgress && onProgress(k, d);
    const area = { id: areaCfg.id, bbox, buildings: [], surfaces: [], trees: [], lights: [], klic: [], sources: {}, notes: [], loadedAt: new Date().toISOString() };

    // 1. Surfaces from BGT (one call per collection)
    P('load_bgt', '');
    const groups = [
      ['wegdeel', classifyWegdeel], ['ondersteunendwegdeel', classifyOndersteunend],
      ['onbegroeidterreindeel', classifyOnbegroeid], ['begroeidterreindeel', classifyBegroeid],
      ['waterdeel', () => ({ cls: CLS.water, mat: 'water' })],
    ];
    let nSurf = 0;
    for (const [name, fn] of groups) {
      let feats;
      try { feats = await bgtCollection(name, bbox, (n, c) => P('load_bgt', `${n} (${c})`)); }
      catch (error) { area.notes.push('BGT ' + name + ' unavailable: ' + error.message); continue; }
      for (const f of feats) {
        const c = fn(f.properties || {});
        for (const poly of toPolys(f.geometry)) {
          const rings = prepRings(poly, bbox);
          if (!rings.length) continue;
          area.surfaces.push({ rings, cls: c.cls, mat: c.mat, label: (f.properties.functie || f.properties.fysiek_voorkomen || name), plus: f.properties.plus_fysiek_voorkomen || '', src: 'bgt' });
          nSurf++;
        }
      }
    }
    area.sources.surfaces = nSurf ? 'bgt' : 'none';

    // 2. Buildings: 3DBAG (footprint + height); fall back to BGT pand with default height
    P('load_3dbag', '');
    let bagAttr = {};
    try { bagAttr = await loadBagAttributes(bbox); } catch (e) { area.notes.push('BAG attributes unavailable: ' + e.message); }
    try {
      const fs = await load3DBag(bbox);
      for (const f of fs) {
        const p = f.properties || {};
        const id = String(p.identificatie || '').replace('NL.IMBAG.Pand.', '');
        let h = (p.b3_h_70p != null && p.b3_h_maaiveld != null) ? p.b3_h_70p - p.b3_h_maaiveld : null;
        if (!(h > 1 && h < 120)) h = null; else h = Math.round(h * 10) / 10;
        for (const poly of toPolys(f.geometry)) {
          const rings = prepRings(poly.map(r => r.map(c => [c[0], c[1]])), bbox);
          if (!rings.length) continue;
          const a = bagAttr[id] || {};
          area.buildings.push({ rings, h: h ?? null, hReal: !!h, roof: p.b3_dak_type || '', id, year: a.year || null, use: a.use || '', src: '3dbag' });
        }
      }
      area.sources.buildings = area.buildings.length ? '3dbag' : 'none';
    } catch (e) {
      area.notes.push('3DBAG unavailable (' + e.message + '); BGT footprints with unknown height used.');
    }
    if (!area.buildings.length) {
      let feats=[];
      try {feats = await bgtCollection('pand', bbox);} catch(error) {area.notes.push('Building footprints unavailable: '+error.message);}
      for (const f of feats) for (const poly of toPolys(f.geometry)) {
        const rings = prepRings(poly, bbox);
        if (!rings.length) continue;
        const a = bagAttr[f.properties.bag_pnd] || {};
        area.buildings.push({ rings, h: null, hReal: false, roof: '', id: f.properties.bag_pnd, year: a.year || null, use: a.use || '', src: 'bgt' });
      }
      area.sources.buildings = area.buildings.length ? 'bgt' : 'none';
    }
    // small structures (sheds, walls) as low obstacles
    try {
      const feats = await bgtCollection('overigbouwwerk', bbox);
      for (const f of feats) for (const poly of toPolys(f.geometry)) {
        const rings = prepRings(poly, bbox);
        if (rings.length) area.surfaces.push({ rings, cls: CLS.obstacle, mat: 'closed', label: f.properties.type || 'bouwwerk', src: 'bgt' });
      }
    } catch (e) { /* optional */ }

    // 3. Optional BGT point objects (poles, trees). Veenendaal does not fill these (checked Oct 2026) but the code is ready.
    try {
      const poles = await bgtCollection('paal', bbox);
      for (const f of poles) if (f.geometry && f.geometry.type === 'Point') {
        const t = (f.properties.plus_type || f.properties.type || '').toLowerCase();
        if (!t || t.includes('licht') || t.includes('lantaarn')) area.lights.push({ x: f.geometry.coordinates[0], y: f.geometry.coordinates[1], src: 'bgt' });
      }
    } catch (e) { /* optional */ }

    // 4. Trees and street lamps from OpenStreetMap (community data)
    P('load_osm', '');
    try {
      const o = await loadOsm(bbox);
      if (o.trees.length > 0) { area.trees = o.trees; area.sources.trees = 'osm'; }
      if (!area.lights.length && o.lights.length > 0) { area.lights = o.lights; area.sources.lights = 'osm'; }
    } catch (e) { area.notes.push('OpenStreetMap trees/lamps unavailable: ' + e.message); }
    if (area.lights.length && !area.sources.lights) area.sources.lights = 'bgt';

    // 5. Fill gaps with labelled example data
    D.fillExamples(area, areaCfg);
    return area;
  };

  // ------------------------------------------------------------------ example data
  function polyBBoxIndex(list) { return list.map(o => ({ o, bb: G.bboxOf(o.rings) })); }
  function inAny(idx, x, y) {
    for (const { o, bb } of idx) if (x >= bb[0] && x <= bb[2] && y >= bb[1] && y <= bb[3] && G.pointInPoly(x, y, o.rings)) return o;
    return null;
  }
  // Sample a straight route through a polygon along its main axis, keep only parts inside it
  function routeInside(s, offsetFrac) {
    const ring = s.rings[0];
    const ax = G.principalAxis(ring);
    const w = ax.width, off = ax.wmid + offsetFrac * w;
    const pts = [];
    const runs = [];
    for (let t = ax.tmin + 0.3; t <= ax.tmax - 0.3; t += 0.5) {
      const x = ax.cx + ax.ux * t - ax.uy * off, y = ax.cy + ax.uy * t + ax.ux * off;
      if (G.pointInPoly(x, y, s.rings)) pts.push([x, y]);
      else if (pts.length) { if (pts.length > 4) runs.push(pts.splice(0)); else pts.length = 0; }
    }
    if (pts.length > 4) runs.push(pts);
    return runs.map(r => G.simplify(r, 0.2).map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]));
  }

  D.exampleKlic = function (area) {
    const out = [];
    const foot = area.surfaces.filter(s => (s.cls === CLS.footpath || s.cls === CLS.paved) && G.polyArea(s.rings) > 15);
    // Typical Dutch street profile: cables and pipes in the footpath / verge, sewer under the carriageway
    const lanes = [['electricity', -0.32, 0.6], ['telecom', -0.12, 0.6], ['gas', 0.1, 0.8], ['water', 0.3, 1.0]];
    for (const s of foot) {
      const ax = G.principalAxis(s.rings[0]);
      if (ax.tmax - ax.tmin < 8) continue;
      for (const [type, frac, depth] of lanes) {
        if (ax.width < 1.6 && (type === 'gas' || type === 'telecom')) continue;
        for (const coords of routeInside(s, frac)) if (G.lineLength(coords) > 4) out.push({ coords, type, depth, src: 'example' });
      }
    }
    const roads = area.surfaces.filter(s => (s.cls === CLS.carriageway || s.cls === CLS.shared) && G.polyArea(s.rings) > 40);
    for (const s of roads) for (const coords of routeInside(s, 0)) if (G.lineLength(coords) > 8) out.push({ coords, type: 'sewer', depth: 2.2, src: 'example' });
    return out;
  };

  D.exampleLights = function (area) {
    const out = [];
    const roads = area.surfaces.filter(s => s.cls === CLS.footpath && G.polyArea(s.rings) > 20);
    for (const s of roads) for (const coords of routeInside(s, 0.35)) {
      const L = G.lineLength(coords);
      let acc = 12, next = 12;
      for (let i = 1; i < coords.length; i++) {
        const seg = Math.hypot(coords[i][0] - coords[i - 1][0], coords[i][1] - coords[i - 1][1]);
        while (next <= acc + seg && next < L) {
          const t = (next - acc) / seg;
          out.push({ x: coords[i - 1][0] + t * (coords[i][0] - coords[i - 1][0]), y: coords[i - 1][1] + t * (coords[i][1] - coords[i - 1][1]), src: 'example' });
          next += 30;
        }
        acc += seg;
      }
    }
    // thin out lamps closer than 15 m to each other
    const kept = [];
    for (const l of out) if (!kept.some(k => Math.hypot(k.x - l.x, k.y - l.y) < 15)) kept.push(l);
    return kept;
  };

  D.exampleTrees = function (area, seed) {
    const rnd = G.rng(seed || 7);
    const greens = polyBBoxIndex(area.surfaces.filter(s => s.cls === CLS.green));
    const blocked = polyBBoxIndex(area.buildings.concat(area.surfaces.filter(s => s.cls !== CLS.green && s.cls !== CLS.private)));
    const out = [];
    const [x0, y0, x1, y1] = area.bbox;
    for (let x = x0 + 6; x < x1; x += 13) for (let y = y0 + 6; y < y1; y += 13) {
      if (rnd() > 0.5) continue;
      const px = x + (rnd() - 0.5) * 8, py = y + (rnd() - 0.5) * 8;
      const g = inAny(greens, px, py);
      if (!g || inAny(blocked, px, py)) continue;
      if (G.polyArea(g.rings) < 25) continue;
      const big = rnd();
      const size = big > 0.7 ? 'large' : big > 0.3 ? 'medium' : 'small';
      const sz = DT.config.sizes[size];
      out.push({ x: Math.round(px * 10) / 10, y: Math.round(py * 10) / 10, h: Math.round(sz.height * (0.6 + rnd() * 0.4) * 10) / 10, crown: Math.round(sz.crown * (0.6 + rnd() * 0.4) * 10) / 10, species: '', src: 'example' });
    }
    return out;
  };

  D.fillExamples = function (area, areaCfg) {
    if (!area.trees.length) { area.trees = D.exampleTrees(area, area.id === 'stadspark' ? 11 : 23); area.sources.trees = 'example'; }
    if (!area.lights.length) { area.lights = D.exampleLights(area); area.sources.lights = 'example'; }
    if (!area.klic.length) { area.klic = D.exampleKlic(area); area.sources.klic = 'example'; }
    area.soil = area.soil || { src: 'example', gwBase: areaCfg.groundwaterBase };
    area.sources.soil = area.soil.src;
    // fill tree defaults
    for (const t of area.trees) {
      if (!t.h) t.h = 10;
      if (!t.crown) t.crown = Math.max(3, Math.min(16, t.h * 0.6));
    }
  };

  // Offline scene: simplified shapes that follow the real layout as well as possible
  D.offlineScene = function (areaCfg) {
    const bbox = areaCfg.bbox;
    const area = { id: areaCfg.id, bbox, buildings: [], surfaces: [], trees: [], lights: [], klic: [], sources: {}, notes: ['Offline: simplified example shapes'], loadedAt: new Date().toISOString(), offline: true };
    const S = (rings, cls, mat, label) => { const r = prepRings(rings, bbox); if (r.length) area.surfaces.push({ rings: r, cls, mat, label, plus: '', src: 'example' }); };
    const B = (rings, h) => { const r = prepRings(rings, bbox); if (r.length) area.buildings.push({ rings: r, h, hReal: false, roof: '', id: '', year: null, use: 'woonfunctie', src: 'example' }); };
    const rect = (cx, cy, w, h, ang) => {
      const c = Math.cos(ang || 0), s = Math.sin(ang || 0);
      return [[[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([u, v]) => [cx + u * c - v * s, cy + u * s + v * c])];
    };
    const street = (axis, carr, foot, park, front) => {
      // order matters only for drawing; rasterisation uses priority later
      for (const q of G.bufferLine(axis, carr / 2 + foot + (park || 0) + (front || 0))) S(q, CLS.green, 'green', 'voortuin / berm');
      for (const side of [1, -1]) {
        let off = carr / 2;
        if (park && side === 1) { for (const q of G.bufferLine(G.offsetLine(axis, side * (off + park / 2)), park / 2)) S(q, CLS.parking, 'open', 'parkeervlak'); off += park; }
        for (const q of G.bufferLine(G.offsetLine(axis, side * (off + foot / 2)), foot / 2)) S(q, CLS.footpath, 'open', 'voetpad');
      }
      for (const q of G.bufferLine(axis, carr / 2)) S(q, CLS.carriageway, 'closed', 'rijbaan lokale weg');
    };
    const rowHouses = (axis, offset, depth, seed) => {
      const rnd = G.rng(seed);
      const line = G.offsetLine(axis, offset);
      for (let i = 1; i < line.length; i++) {
        const [ax, ay] = line[i - 1], [bx, by] = line[i];
        const L = Math.hypot(bx - ax, by - ay), ang = Math.atan2(by - ay, bx - ax);
        for (let t = 8; t < L - 8; t += 34) {
          const len = Math.min(26, L - t - 6);
          const cx = ax + ((bx - ax) * (t + len / 2)) / L, cy = ay + ((by - ay) * (t + len / 2)) / L;
          const n = Math.sign(offset);
          B(rect(cx - Math.sin(ang) * n * depth / 2, cy + Math.cos(ang) * n * depth / 2, len, depth, ang), 7 + Math.round(rnd() * 3));
        }
      }
    };
    // base: everything else is private yards / gardens
    S([[[bbox[0], bbox[1]], [bbox[2], bbox[1]], [bbox[2], bbox[3]], [bbox[0], bbox[3]]]], CLS.private, 'green', 'erf / tuin (example)');

    if (areaCfg.id === 'stadspark') {
      S([areaCfg.parkOutline], CLS.green, 'green', 'park (OSM outline)');
      // pond and paths inside the park (simplified)
      const pond = G.circle(167300, 448080, 22, 28).map(p => [p[0] + (p[1] - 448080) * 0.4, p[1]]);
      S([pond], CLS.water, 'water', 'vijver (example)');
      const paths = [[[167070, 447630], [167150, 447760], [167200, 447880], [167260, 447990], [167330, 448110], [167420, 448165]], [[167165, 448240], [167200, 448150], [167260, 448040], [167320, 447990]], [[167180, 447960], [167240, 447940], [167290, 447960]]];
      for (const p of paths) for (const q of G.bufferLine(p, 1.5)) S(q, CLS.footpath, 'half', 'parkpad');
      // surrounding streets
      street([[167020, 447580], [167050, 447700], [167120, 447840], [167140, 448000], [167140, 448290]], 6, 2, 0, 0);
      street([[167140, 448270], [167300, 448205], [167500, 448190]], 6, 2, 2.5, 0);
      street([[167090, 447590], [167250, 447860], [167400, 448100], [167500, 448150]].map(p => [p[0] + 70, p[1] - 30]), 6, 2, 2.5, 0);
      rowHouses([[167020, 447600], [167050, 447720], [167110, 447850], [167125, 448000], [167125, 448270]], -9, 9, 3);
      rowHouses([[167160, 447600], [167320, 447830], [167470, 448080]], 12, 10, 5);
      rowHouses([[167150, 448285], [167300, 448222], [167500, 448207]], 9, 9, 9);
    } else {
      const axis = areaCfg.streetAxis;
      street(axis, 6, 2, 2.5, 3);
      rowHouses(axis, 14.5, 9, 13);
      rowHouses(axis, -11.5, 9, 17);
      const cross = [[167150, 448400], [167165, 448557], [167180, 448780]];
      street(cross, 5.5, 1.8, 0, 2);
      rowHouses([[167150, 448400], [167158, 448520]], 11, 9, 19);
      rowHouses([[167150, 448400], [167158, 448520]], -10, 9, 21);
    }
    area.sources.surfaces = 'example';
    area.sources.buildings = 'example';
    D.fillExamples(area, areaCfg);
    return area;
  };

  // ------------------------------------------------------------------ cache (IndexedDB, best effort)
  const DB = 'dt-veenendaal', STORE = 'areas';
  function idb() {
    return new Promise((res, rej) => {
      try {
        const r = indexedDB.open(DB, 1);
        r.onupgradeneeded = () => r.result.createObjectStore(STORE);
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
      } catch (e) { rej(e); }
    });
  }
  D.cacheGet = async function (key) {
    try {
      const db = await idb();
      return await new Promise((res) => { const t = db.transaction(STORE).objectStore(STORE).get(key); t.onsuccess = () => res(t.result || null); t.onerror = () => res(null); });
    } catch (e) { return null; }
  };
  D.cachePut = async function (key, val) {
    try {
      const db = await idb();
      await new Promise((res) => { const t = db.transaction(STORE, 'readwrite').objectStore(STORE).put(val, key); t.onsuccess = () => res(); t.onerror = () => res(); });
    } catch (e) { /* ignore */ }
  };
  D.cacheClear = async function () {
    try { const db = await idb(); await new Promise(res => { const t = db.transaction(STORE, 'readwrite').objectStore(STORE).clear(); t.onsuccess = res; t.onerror = res; }); } catch (e) { /* ignore */ }
  };

  // ------------------------------------------------------------------ import of real files (GeoJSON)
  function looksWgs(c) { return Math.abs(c[0]) <= 180 && Math.abs(c[1]) <= 90; }
  function toRd(c) { return looksWgs(c) ? G.wgsToRd(c[1], c[0]) : [c[0], c[1]]; }
  function klicType(props) {
    const s = JSON.stringify(props || {}).toLowerCase();
    if (/gas|petro|chemic|olie/.test(s)) return 'gas';
    if (/riool|sewer|afvalwater/.test(s)) return 'sewer';
    if (/warmte|thermisch|heat/.test(s)) return 'heat';
    if (/water/.test(s)) return 'water';
    if (/telecom|data|glasvezel|kpn|ziggo/.test(s)) return 'telecom';
    if (/hoogspanning|tennet/.test(s)) return 'hv';
    if (/elektr|spanning|stedin|liander|cable|kabel/.test(s)) return 'electricity';
    return 'unknown';
  }
  function num(props, keys) { for (const k of keys) { const v = parseFloat(props[k]); if (isFinite(v)) return v; } return null; }

  // Returns {layer, count, report[]} - report lists what was found / missing (brief: do not assume content)
  D.importGeoJSON = function (area, layer, gj, fileName) {
    const report = [];
    if (!gj || !Array.isArray(gj.features)) throw new Error('Not a GeoJSON FeatureCollection');
    const crsName = (gj.crs && gj.crs.properties && gj.crs.properties.name) || '';
    const first = gj.features.find(f => f.geometry);
    const sample = first && JSON.stringify(first.geometry.coordinates).match(/-?\d+\.?\d*/g);
    const wgs = sample ? looksWgs([parseFloat(sample[0]), parseFloat(sample[1])]) : false;
    report.push(`file: ${fileName}`, `features: ${gj.features.length}`, `CRS: ${crsName || (wgs ? 'WGS84 (assumed from coordinates)' : 'RD New EPSG:28992 (assumed from coordinates)')}`);
    let n = 0, outside = 0;
    const inBox = (x, y) => x >= area.bbox[0] && x <= area.bbox[2] && y >= area.bbox[1] && y <= area.bbox[3];
    if (layer === 'trees' || layer === 'lights') {
      const list = [];
      for (const f of gj.features) {
        if (!f.geometry) continue;
        let c = f.geometry.type === 'Point' ? f.geometry.coordinates : (f.geometry.type === 'MultiPoint' ? f.geometry.coordinates[0] : null);
        if (!c) continue;
        const [x, y] = toRd(c);
        if (!inBox(x, y)) { outside++; continue; }
        const p = f.properties || {};
        if (layer === 'trees') list.push({ x, y, h: num(p, ['height', 'hoogte', 'boomhoogte', 'h']), crown: num(p, ['crown', 'kroondiameter', 'kroon', 'crown_diameter', 'diameter_crown']), species: p.species || p.boomsoort || p.soort || p.latin || '', src: 'import' });
        else list.push({ x, y, src: 'import' });
        n++;
      }
      if (layer === 'trees') {
        report.push(`with height: ${list.filter(t => t.h).length}/${list.length}`, `with crown diameter: ${list.filter(t => t.crown).length}/${list.length}`, `with species: ${list.filter(t => t.species).length}/${list.length}`);
        if (list.some(t => !t.h || !t.crown)) report.push('missing height/crown filled with defaults (10 m height, crown 0.6 x height)');
        area.trees = list; area.sources.trees = 'import'; D.fillExamples(area, DT.config.areas[area.id]);
      } else { area.lights = list; area.sources.lights = 'import'; }
    } else if (layer === 'klic') {
      const list = [];
      for (const f of gj.features) {
        if (!f.geometry) continue;
        const lines = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : [];
        const p = f.properties || {};
        for (const l of lines) {
          const rd = l.map(toRd);
          for (const part of G.clipLine(rd, area.bbox)) { list.push({ coords: part, type: klicType(p), depth: num(p, ['depth', 'diepte', 'dieptetovmaaiveld']), src: 'import' }); n++; }
        }
      }
      area.klic = list; area.sources.klic = 'import';
      report.push(`with depth: ${list.filter(k => k.depth != null).length}/${list.length}`, `unknown type: ${list.filter(k => k.type === 'unknown').length}`);
    } else if (layer === 'buildings') {
      const list = [];
      for (const f of gj.features) {
        for (const poly of toPolys(f.geometry)) {
          const rings = prepRings(poly.map(r => r.map(toRd)), area.bbox);
          if (!rings.length) { outside++; continue; }
          const p = f.properties || {};
          const h = num(p, ['height', 'hoogte', 'h', 'b3_h_70p']);
          list.push({ rings, h: h ?? null, hReal: !!h, roof: '', id: p.identificatie || '', year: p.bouwjaar || null, use: p.gebruiksdoel || '', src: 'import' });
          n++;
        }
      }
      area.buildings = list; area.sources.buildings = 'import';
    } else throw new Error('Unknown layer ' + layer);
    report.push(`used inside area: ${n}`, `outside area (ignored): ${outside}`);
    return { layer, count: n, report };
  };
})(typeof window !== 'undefined' ? window : globalThis);
