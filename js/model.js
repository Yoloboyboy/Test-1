/* Model: rasters, shade-and-paving heat screening model, tree placement rules, removal suggestions, summary.
   All results are INDICATIVE (screening model, not measured). */
(function (root) {
  const DT = (root.DT = root.DT || {});
  const G = DT.geo, CLS = DT.data.CLS;
  const M = (DT.model = {});

  const HARD = new Set([CLS.carriageway, CLS.cycle, CLS.footpath, CLS.parking, CLS.paved, CLS.shared, CLS.driveway]);
  const REMOVABLE = new Set([CLS.footpath, CLS.paved, CLS.parking, CLS.shared]);
  const SOIL = new Set([CLS.green, CLS.bare]);
  const MAT = ['none', 'closed', 'open', 'half', 'unpaved', 'green', 'forest', 'water', 'roof'];
  const MATI = Object.fromEntries(MAT.map((m, i) => [m, i]));
  M.KLIC_TYPES = ['electricity', 'telecom', 'gas', 'water', 'sewer', 'heat', 'hv', 'unknown'];
  M.HAZARD = new Set(['hv']);

  // Rasterisation priority (low -> high)
  const PRIORITY = [CLS.private, CLS.green, CLS.bare, CLS.paved, CLS.footpath, CLS.parking, CLS.shared, CLS.driveway, CLS.cycle, CLS.carriageway, CLS.water, CLS.obstacle];

  // ---------------------------------------------------------------- build static rasters for an area
  M.build = function (area) {
    const cfg = DT.config;
    const g = G.makeGrid(area.bbox, cfg.cellSize);
    const cls = new Uint8Array(g.n), mat = new Uint8Array(g.n);
    const byCls = {};
    for (const s of area.surfaces) (byCls[s.cls] = byCls[s.cls] || []).push(s);
    for (const c of PRIORITY) for (const s of byCls[c] || []) {
      G.fillPoly(g, cls, s.rings, c);
      G.fillPoly(g, mat, s.rings, MATI[s.mat] || MATI.closed);
    }
    for (const b of area.buildings) { G.fillPoly(g, cls, b.rings, CLS.building); G.fillPoly(g, mat, b.rings, MATI.roof); }

    const mask = (pred) => { const m = new Uint8Array(g.n); for (let i = 0; i < g.n; i++) m[i] = pred(cls[i]) ? 1 : 0; return m; };
    const R = { g, cls, mat };
    R.dBuilding = G.edt(g, mask(c => c === CLS.building || c === CLS.obstacle));
    R.dRoad = G.edt(g, mask(c => c === CLS.carriageway || c === CLS.driveway));
    R.dCycle = G.edt(g, mask(c => c === CLS.cycle));
    R.dWater = G.edt(g, mask(c => c === CLS.water));
    R.dHard = G.edt(g, mask(c => HARD.has(c)));
    // lights
    const lm = new Uint8Array(g.n);
    for (const l of area.lights) { const c = G.cellOf(g, l.x, l.y); if (c >= 0) lm[c] = 1; }
    R.dLight = area.lights.length ? G.edt(g, lm) : null;
    // KLIC per type
    R.dKlic = {};
    for (const t of M.KLIC_TYPES) {
      const items = area.klic.filter(k => (k.type || 'unknown') === t);
      if (!items.length) continue;
      const m = new Uint8Array(g.n);
      for (const k of items) G.drawLine(g, m, k.coords, 1);
      R.dKlic[t] = G.edt(g, m);
    }
    // soil / groundwater (EXAMPLE functions unless real data imported)
    const gwBase = (area.soil && area.soil.gwBase) || 1.2;
    R.gw = new Float32Array(g.n);
    R.compaction = new Uint8Array(g.n); // 0 loose, 1 mixed, 2 compacted
    for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) {
      const c = j * g.w + i, x = g.x0 + (i + 0.5) * g.cs, y = g.y0 + (j + 0.5) * g.cs;
      let d = gwBase + 0.35 * Math.sin(x / 41) * Math.cos(y / 57) + 0.15 * Math.sin((x + y) / 23);
      if (R.dWater[c] < 30) d -= ((30 - R.dWater[c]) / 30) * 0.55;
      R.gw[c] = DT.realMode ? NaN : Math.max(0.3, Math.min(3, d));
      R.compaction[c] = DT.realMode ? 255 : (HARD.has(cls[c]) ? 2 : (R.dHard[c] < 2.5 ? 1 : 0));
    }
    // summed area tables for fast root-volume estimates
    const soil = new Float32Array(g.n), rem = new Float32Array(g.n);
    for (let i = 0; i < g.n; i++) { soil[i] = SOIL.has(cls[i]) ? 1 : 0; rem[i] = REMOVABLE.has(cls[i]) ? 1 : 0; }
    R.satSoil = G.sat(g, soil); R.satRem = G.sat(g, rem);
    // existing trees raster
    R.dTreeExisting = M.treeDistance(g, area.trees);
    area._R = R;
    return R;
  };

  M.treeDistance = function (g, trees) {
    if (!trees.length) return null;
    const m = new Uint8Array(g.n);
    for (const t of trees) { const c = G.cellOf(g, t.x, t.y); if (c >= 0) m[c] = 1; }
    return G.edt(g, m);
  };

  // ---------------------------------------------------------------- tree growth
  M.treeAtYear = function (t, year) {
    const sz = DT.config.sizes[t.size];
    if (!sz || t.src !== 'placed') return { crown: t.crown, h: t.h, bottom: Math.min(3, t.h * 0.3) };
    const f = Math.min(1, Math.pow(Math.max(0, year) / sz.years, 0.85));
    const crown = Math.max(1.5, sz.crown * (0.18 + 0.82 * f));
    const h = Math.max(3.5, sz.height * (0.28 + 0.72 * f));
    return { crown, h, bottom: Math.min(sz.clearTrunk, h * 0.45) };
  };

  // ---------------------------------------------------------------- heat model (2 m grid)
  M.heat = function (area, opts) {
    const cfg = DT.config, H = cfg.heat;
    const R = area._R;
    const hg = G.makeGrid(area.bbox, cfg.heatCell);
    const n = hg.n;
    const base = new Float32Array(n), roof = new Uint8Array(n);
    const bH = new Float32Array(n), tTop = new Float32Array(n), tBot = new Float32Array(n).fill(999);
    const surfVal = H.surface;
    // sample surface at 2 m cell centres
    for (let j = 0; j < hg.h; j++) for (let i = 0; i < hg.w; i++) {
      const c = j * hg.w + i, x = hg.x0 + (i + 0.5) * hg.cs, y = hg.y0 + (j + 0.5) * hg.cs;
      const rc = G.cellOf(R.g, x, y);
      const m = MAT[R.mat[rc]] || 'closed';
      if (m === 'roof') { roof[c] = 1; base[c] = 0; } else base[c] = surfVal[m] != null ? surfVal[m] : surfVal.closed;
    }
    for (const b of area.buildings) {
      const tmp = new Uint8Array(n);
      G.fillPoly(hg, tmp, b.rings, 1);
      for (let c = 0; c < n; c++) if (tmp[c] && b.h > bH[c]) bH[c] = b.h;
    }
    // trees: existing + placed (placed only for "after")
    const trees = area.trees.map(t => ({ x: t.x, y: t.y, crown: t.crown, h: t.h, bottom: Math.min(3, t.h * 0.3) }));
    if (opts.withPlaced) for (const t of opts.placed || []) { const a = M.treeAtYear(t, opts.year || 0); trees.push({ x: t.x, y: t.y, crown: a.crown, h: a.h, bottom: a.bottom }); }
    for (const t of trees) {
      const r = t.crown / 2;
      const i0 = Math.floor((t.x - r - hg.x0) / hg.cs), i1 = Math.floor((t.x + r - hg.x0) / hg.cs);
      const j0 = Math.floor((t.y - r - hg.y0) / hg.cs), j1 = Math.floor((t.y + r - hg.y0) / hg.cs);
      for (let j = Math.max(0, j0); j <= Math.min(hg.h - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(hg.w - 1, i1); i++) {
        const x = hg.x0 + (i + 0.5) * hg.cs, y = hg.y0 + (j + 0.5) * hg.cs;
        if (Math.hypot(x - t.x, y - t.y) <= r) { const c = j * hg.w + i; if (t.h > tTop[c]) tTop[c] = t.h; if (t.bottom < tBot[c]) tBot[c] = t.bottom; }
      }
    }
    // sun
    const sun = G.sunForHour(H.month, H.day, opts.hour != null ? opts.hour : H.defaultHour);
    const shade = new Uint8Array(n); // 0 sun, 1 building, 2 tree
    if (sun.elevation <= 0) shade.fill(1);
    else {
      const az = (sun.azimuth * Math.PI) / 180;
      const dx = Math.sin(az), dy = Math.cos(az); // towards the sun (east = +x, north = +y)
      const tanE = Math.tan((sun.elevation * Math.PI) / 180);
      let maxH = 0; for (let c = 0; c < n; c++) { if (bH[c] > maxH) maxH = bH[c]; if (tTop[c] > maxH) maxH = tTop[c]; }
      const maxS = Math.min(H.maxShadowDist, maxH / tanE + hg.cs);
      const step = hg.cs * 0.7;
      for (let j = 0; j < hg.h; j++) for (let i = 0; i < hg.w; i++) {
        const c = j * hg.w + i;
        if (roof[c]) continue;
        const x = hg.x0 + (i + 0.5) * hg.cs, y = hg.y0 + (j + 0.5) * hg.cs;
        // own cell canopy
        if (tTop[c] > 0) { shade[c] = 2; continue; }
        for (let s = step; s <= maxS; s += step) {
          const ci = Math.floor((x + dx * s - hg.x0) / hg.cs), cj = Math.floor((y + dy * s - hg.y0) / hg.cs);
          if (ci < 0 || cj < 0 || ci >= hg.w || cj >= hg.h) break;
          const k = cj * hg.w + ci, z = s * tanE;
          if (tTop[k] > 0 && z >= tBot[k] && z <= tTop[k]) { shade[c] = 2; break; }
          if (bH[k] > z) { shade[c] = 1; break; }
        }
      }
    }
    // green / water neighbourhood (small cooling effect) via SAT on 2 m grid
    const greenM = new Float32Array(n), waterM = new Float32Array(n);
    for (let c = 0; c < n; c++) { greenM[c] = base[c] > 0 && base[c] <= surfVal.green ? 1 : 0; waterM[c] = base[c] === surfVal.water ? 1 : 0; }
    const sg = G.sat(hg, greenM), sw = G.sat(hg, waterM);
    const score = new Float32Array(n);
    for (let j = 0; j < hg.h; j++) for (let i = 0; i < hg.w; i++) {
      const c = j * hg.w + i;
      if (roof[c]) { score[c] = NaN; continue; }
      let v = base[c];
      if (shade[c] === 2) v *= H.treeShadeFactor; else if (shade[c] === 1) v *= H.buildingShadeFactor;
      const k = 5; // 10 m neighbourhood
      const cells = (2 * k + 1) * (2 * k + 1);
      const fg = G.satSum(hg, sg, i - k, j - k, i + k, j + k) / cells, fw = G.satSum(hg, sw, i - k, j - k, i + k, j + k) / cells;
      v -= 0.06 * fg + 0.08 * fw;
      score[c] = Math.max(0, Math.min(1, v));
    }
    return { hg, score, shade, sun };
  };
  M.pet = function (score) { const H = DT.config.heat; return H.petMin + score * (H.petMax - H.petMin); };
  M.petClass = function (pet) { for (const [a, b, k] of DT.config.heat.petClasses) if (pet >= a && pet < b) return k; return pet < 23 ? 'none' : 'extreme'; };

  M.heatStats = function (h) {
    let n = 0, sum = 0, treeShade = 0, strong = 0;
    const vals = [];
    for (let c = 0; c < h.score.length; c++) {
      const v = h.score[c]; if (isNaN(v)) continue;
      n++; sum += v; vals.push(v); if (h.shade[c] === 2) treeShade++;
      if (M.pet(v) >= 35) strong++;
    }
    vals.sort((a, b) => a - b);
    const p90 = vals[Math.floor(vals.length * 0.9)] || 1;
    return { mean: n ? sum / n : 0, meanPet: M.pet(n ? sum / n : 0), treeShadeM2: treeShade * h.hg.cs * h.hg.cs, strongPct: n ? (100 * strong) / n : 0, p90, cells: n };
  };
  // Hottest 20 m blocks (for the hotspot list)
  M.hotspots = function (h, nTop) {
    const hg = h.hg, B = 10; // 10 cells of 2 m = 20 m
    const blocks = [];
    for (let bj = 0; bj < hg.h; bj += B) for (let bi = 0; bi < hg.w; bi += B) {
      let s = 0, k = 0;
      for (let j = bj; j < Math.min(hg.h, bj + B); j++) for (let i = bi; i < Math.min(hg.w, bi + B); i++) { const v = h.score[j * hg.w + i]; if (!isNaN(v)) { s += v; k++; } }
      if (k > B * B * 0.5) blocks.push({ x: hg.x0 + (bi + B / 2) * hg.cs, y: hg.y0 + (bj + B / 2) * hg.cs, score: s / k });
    }
    blocks.sort((a, b) => b.score - a.score);
    return blocks.slice(0, nTop || 5);
  };

  // ---------------------------------------------------------------- placement rules
  // r(key, size) reads the editable rules table
  function r(key, size) { return DT.config.rules[key][size]; }
  M.rule = r;

  // Exact nearest distance to KLIC lines of each type (for messages)
  function nearestKlic(area, x, y, maxD) {
    const res = {};
    for (const k of area.klic) {
      const t = k.type || 'unknown';
      const bb = k._bb || (k._bb = G.bboxOf([k.coords]));
      if (x < bb[0] - maxD || x > bb[2] + maxD || y < bb[1] - maxD || y > bb[3] + maxD) continue;
      const d = G.distPointLine(x, y, k.coords);
      if (d < maxD && (!res[t] || d < res[t].d)) res[t] = { d, k };
    }
    return res;
  }
  function nearestBuilding(area, x, y, maxD) {
    let best = { d: Infinity, b: null };
    for (const b of area.buildings) {
      const bb = b._bb || (b._bb = G.bboxOf(b.rings));
      if (x < bb[0] - maxD || x > bb[2] + maxD || y < bb[1] - maxD || y > bb[3] + maxD) continue;
      if (G.pointInPoly(x, y, b.rings)) return { d: 0, b };
      for (const ring of b.rings) { const d = G.distPointRingEdge(x, y, ring); if (d < best.d) best = { d, b }; }
    }
    return best;
  }
  function nearestPoint(list, x, y, skip) {
    let best = { d: Infinity, p: null };
    for (const p of list) { if (p === skip) continue; const d = Math.hypot(p.x - x, p.y - y); if (d < best.d) best = { d, p }; }
    return best;
  }

  // Root volume available in a circle of radius rad (exact cell loop)
  function rootVolume(area, x, y, rad, depth) {
    const R = area._R, g = R.g;
    let soil = 0, removable = 0, parking = 0, other = 0;
    const i0 = Math.floor((x - rad - g.x0) / g.cs), i1 = Math.floor((x + rad - g.x0) / g.cs);
    const j0 = Math.floor((y - rad - g.y0) / g.cs), j1 = Math.floor((y + rad - g.y0) / g.cs);
    for (let j = Math.max(0, j0); j <= Math.min(g.h - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(g.w - 1, i1); i++) {
      const cx = g.x0 + (i + 0.5) * g.cs, cy = g.y0 + (j + 0.5) * g.cs;
      if (Math.hypot(cx - x, cy - y) > rad) continue;
      const c = j * g.w + i, cl = R.cls[c], a = g.cs * g.cs;
      const f = R.compaction[c] === 2 ? 0.5 : R.compaction[c] === 1 ? 0.8 : 1;
      if (SOIL.has(cl)) soil += a * f;
      else if (cl === CLS.parking) { parking += a; removable += a; }
      else if (REMOVABLE.has(cl)) removable += a;
      else other += a;
    }
    return { soilVol: soil * depth, soilArea: soil, removableArea: removable, parkingArea: parking, otherArea: other };
  }

  /* Evaluate one spot.
     Returns { level: 'green'|'orange'|'red', reasons: [{level, key, p}], suggest: {...}, info: {...} }
     reasons use message keys from i18n with parameters - always plain words with numbers. */
  M.evaluate = function (area, x, y, size, placed, ignoreTree, heatAfter) {
    const R = area._R, g = R.g, sz = DT.config.sizes[size];
    const reasons = [];
    const add = (level, key, p) => reasons.push({ level, key, p: p || {} });
    const c = G.cellOf(g, x, y);
    if (c < 0) return { level: 'red', reasons: [{ level: 'red', key: 'm_outside', p: {} }], suggest: {}, info: {} };
    const cl = R.cls[c];
    const f1 = v => (Math.round(v * 10) / 10).toFixed(1);
    const info = { cls: cl, gw: R.gw[c], compaction: R.compaction[c] };
    const suggest = {};

    // 1. surface at the trunk
    if (cl === CLS.building) add('red', 'm_on_building');
    else if (cl === CLS.water) add('red', 'm_on_water');
    else if (cl === CLS.carriageway) add('red', 'm_on_road');
    else if (cl === CLS.cycle) add('red', 'm_on_cycle');
    else if (cl === CLS.driveway) add('red', 'm_on_driveway');
    else if (cl === CLS.obstacle) add('red', 'm_on_obstacle');
    else if (cl === CLS.private) add('red', 'm_private');
    else if (cl === CLS.none) add('orange', 'm_no_surface');
    else if (cl === CLS.parking) add('orange', 'm_on_parking');
    else if (cl === CLS.footpath || cl === CLS.paved || cl === CLS.shared) add('orange', 'm_in_paving');

    // 2. buildings / facades
    const nb = nearestBuilding(area, x, y, 30);
    const minB = r('building', size);
    if (nb.b && nb.d > 0 && nb.d < minB) add('red', 'm_building', { d: f1(nb.d), min: f1(minB) });
    info.dBuilding = nb.d;

    // 3. kerb / carriageway
    const dRoad = R.dRoad[c];
    if (cl !== CLS.carriageway && dRoad < r('kerb', size)) add('red', 'm_kerb', { d: f1(dRoad), min: f1(r('kerb', size)) });
    // crown clearance above roads and paths
    const crownR = sz.crown / 2;
    if (dRoad < crownR) {
      const need = r('clearRoad', size);
      if (sz.height - sz.crown * 0.4 < need) add('orange', 'm_clear_small', { h: f1(need) });
      else add('info', 'm_clear_road', { h: f1(need) });
    } else if (R.dCycle[c] < crownR || cl === CLS.footpath) add('info', 'm_clear_path', { h: f1(r('clearPath', size)) });

    // 4. KLIC cables and pipes
    const red = r('klicRed', size), band = r('klicOrange', size), hz = r('hazardExtra', size);
    const nk = nearestKlic(area, x, y, red + band + hz + 1);
    const barrier = [];
    for (const [t, o] of Object.entries(nk)) {
      const lim = red + (M.HAZARD.has(t) ? hz : 0);
      const depthTxt = o.k.depth != null ? f1(o.k.depth) : '?';
      if (o.d < lim) add('red', 'm_klic_red', { t, d: f1(o.d), min: f1(lim), depth: depthTxt });
      else if (o.d < lim + band) {
        add('orange', 'm_klic_orange', { t, d: f1(o.d), min: f1(lim), band: f1(band) });
        barrier.push(o.k);
      }
    }
    if (!area.klic.length) add('orange', 'm_klic_missing');
    if (barrier.length) suggest.barrier = barrier.map(k => barrierSegment(k.coords, x, y));

    // 5. streetlights
    if (area.lights.length) {
      const nl = nearestPoint(area.lights, x, y);
      if (nl.d < r('streetlight', size)) add('orange', 'm_light', { d: f1(nl.d), min: f1(r('streetlight', size)) });
    }

    // 6. other trees (existing + placed)
    const all = area.trees.concat(placed || []);
    const nt = nearestPoint(all, x, y, ignoreTree);
    const minT = r('otherTree', size);
    if (nt.p) {
      if (nt.d < Math.max(1.5, minT * 0.5)) add('red', 'm_tree_red', { d: f1(nt.d), min: f1(minT), src: nt.p.src });
      else if (nt.d < minT) add('orange', 'm_tree', { d: f1(nt.d), min: f1(minT), src: nt.p.src });
    }

    // 7. groundwater and rooting depth (EXAMPLE soil data)
    const gw = R.gw[c];
    const depth = Math.max(0, Math.min(1.5, gw - 0.2));
    const gwMin = r('groundwaterMin', size);
    if (gw < gwMin * 0.6) add('red', 'm_gw_red', { d: f1(gw), min: f1(gwMin) });
    else if (gw < gwMin) add('orange', 'm_gw', { d: f1(gw), min: f1(gwMin) });
    if (depth < r('rootDepthMin', size) && gw >= gwMin * 0.6) add('orange', 'm_depth', { d: f1(depth), min: f1(r('rootDepthMin', size)) });
    if (R.compaction[c] === 2 && SOIL.has(cl) === false && cl !== CLS.building) add('info', 'm_compacted');
    else if (R.compaction[c] === 1) add('info', 'm_mixed_soil');

    // 8. rooting volume and removal suggestions (only if spot is not already blocked at the trunk)
    const need = r('rootVolume', size);
    const hardBlocked = reasons.some(q => q.level === 'red' && /^m_on_|m_private|m_outside/.test(q.key));
    if (!hardBlocked && depth > 0.2) {
      const baseR = Math.max(1.5, Math.min(crownR, Math.sqrt(need / (depth * Math.PI)) * 1.6));
      const v0 = rootVolume(area, x, y, baseR, depth);
      info.rootVolume = v0.soilVol;
      if (v0.soilVol >= need && (cl === CLS.green || cl === CLS.bare)) {
        add('ok', 'm_root_ok', { v: f1(v0.soilVol), need: f1(need) });
      } else {
        // grow a tree pit (remove paving) until the volume is enough
        let found = null;
        for (let pr = 1; pr <= crownR + 2; pr += 0.5) {
          const v = rootVolume(area, x, y, pr, depth);
          const vol = v.soilVol + v.removableArea * depth * 0.9;
          if (vol >= need) { found = { r: pr, v }; break; }
        }
        if (found) {
          const pv = rootVolume(area, x, y, found.r, depth);
          const paved = pv.removableArea - pv.parkingArea;
          const parkingN = pv.parkingArea > 0 ? Math.max(1, Math.round(pv.parkingArea / 12.5)) : 0;
          if (paved > 0.5 || parkingN) {
            suggest.pit = { x, y, r: found.r, pavedM2: Math.round(paved * 10) / 10, parkingN, parkingM2: Math.round(pv.parkingArea * 10) / 10 };
            add('orange', 'm_root_pit', { v: f1(pv.soilVol), need: f1(need), m2: f1(paved), n: parkingN, r: f1(found.r) });
          } else add('ok', 'm_root_ok', { v: f1(pv.soilVol + pv.removableArea * depth), need: f1(need) });
        } else add('red', 'm_root_red', { v: f1(v0.soilVol), need: f1(need) });
      }
    }

    // 9. heat benefit (information)
    if (heatAfter) {
      const hc = G.cellOf(heatAfter.hg, x, y);
      if (hc >= 0 && !isNaN(heatAfter.score[hc])) {
        const pet = M.pet(heatAfter.score[hc]);
        info.pet = pet;
        add('info', pet >= 41 ? 'm_heat_high' : pet >= 35 ? 'm_heat_mid' : 'm_heat_low', { pet: Math.round(pet) });
      }
    }

    const level = reasons.some(q => q.level === 'red') ? 'red' : reasons.some(q => q.level === 'orange') ? 'orange' : 'green';
    // species advice
    info.species = M.speciesFor(size, { wet: gw < 1.0, paved: cl !== CLS.green && cl !== CLS.bare, compacted: R.compaction[c] > 0 });
    return { level, reasons, suggest, info };
  };

  function barrierSegment(coords, x, y) {
    // short root barrier: part of the cable within 4 m of the tree, moved 0.5 m towards the tree
    let best = null, bd = Infinity;
    for (let i = 1; i < coords.length; i++) {
      const d = G.distPointSeg(x, y, coords[i - 1][0], coords[i - 1][1], coords[i][0], coords[i][1]);
      if (d < bd) { bd = d; best = i; }
    }
    const a = coords[best - 1], b = coords[best];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    const t = (x - a[0]) * ux + (y - a[1]) * uy;
    const px = a[0] + ux * t, py = a[1] + uy * t;
    const nx = x - px, ny = y - py, nl = Math.hypot(nx, ny) || 1;
    const ox = (nx / nl) * 0.5, oy = (ny / nl) * 0.5;
    return [[px - ux * 4 + ox, py - uy * 4 + oy], [px + ux * 4 + ox, py + uy * 4 + oy]];
  }

  M.speciesFor = function (size, site) {
    return DT.config.species.filter(s => s.size === size).map(s => {
      let good = true; const why = [];
      if (site.wet && !s.wet) { good = false; why.push('wet'); }
      if (site.paved && !s.paved) { good = false; why.push('paved'); }
      return { s, good, why };
    }).sort((a, b) => (b.good ? 1 : 0) - (a.good ? 1 : 0));
  };

  // Fast raster-only check for the suitability layer: returns 0 green, 1 orange, 2 red
  M.quickLevel = function (area, c, size, dTreeAll) {
    const R = area._R, g = R.g, cl = R.cls[c];
    if (cl === CLS.building || cl === CLS.water || cl === CLS.carriageway || cl === CLS.cycle || cl === CLS.driveway || cl === CLS.obstacle || cl === CLS.private) return 2;
    let lvl = (cl === CLS.parking || cl === CLS.footpath || cl === CLS.paved || cl === CLS.shared || cl === CLS.none) ? 1 : 0;
    const tol = 1.2; // raster distances (1 m cells) can be off by up to ~1.2 m, so be conservative
    if (R.dBuilding[c] < r('building', size) + tol) return 2;
    if (R.dRoad[c] < r('kerb', size) + tol) return 2;
    const red = r('klicRed', size), band = r('klicOrange', size), hz = r('hazardExtra', size);
    for (const t in R.dKlic) {
      // +0.5 m tolerance: raster distances are approximate, the spot check uses exact geometry
      const lim = red + (M.HAZARD.has(t) ? hz : 0) + tol, d = R.dKlic[t][c];
      if (d < lim) return 2;
      if (d < lim + band) lvl = 1;
    }
    if (dTreeAll) { const d = dTreeAll[c] - tol; const minT = r('otherTree', size); if (d < Math.max(1.5, minT * 0.5)) return 2; if (d < minT) lvl = 1; }
    if (R.dLight && R.dLight[c] < r('streetlight', size) + tol) lvl = 1;
    const gw = R.gw[c], gwMin = r('groundwaterMin', size);
    if (gw < gwMin * 0.6) return 2;
    if (gw < gwMin) lvl = 1;
    // root volume via box sums
    const depth = Math.max(0, Math.min(1.5, gw - 0.2));
    const need = r('rootVolume', size), crownR = DT.config.sizes[size].crown / 2;
    const k = Math.max(1, Math.round(Math.min(crownR, 4) / g.cs));
    const i = c % g.w, j = Math.floor(c / g.w);
    const soil = G.satSum(g, R.satSoil, i - k, j - k, i + k, j + k) * g.cs * g.cs * 0.785 * depth * 0.85;
    if (soil < need) {
      const kk = Math.max(k, Math.round((crownR + 2) / g.cs));
      const rem = G.satSum(g, R.satRem, i - kk, j - kk, i + kk, j + kk) * g.cs * g.cs * 0.785 * depth * 0.9;
      const soil2 = G.satSum(g, R.satSoil, i - kk, j - kk, i + kk, j + kk) * g.cs * g.cs * 0.785 * depth * 0.85;
      if (soil2 + rem < need) return 2;
      lvl = 1;
    }
    return lvl;
  };

  M.suitability = function (area, size, placed, step) {
    const R = area._R, g = R.g;
    step = step || 3;
    const dTreeAll = M.treeDistance(g, area.trees.concat(placed || []));
    const pts = [];
    for (let y = g.y0 + step / 2; y < g.y0 + g.h * g.cs; y += step) for (let x = g.x0 + step / 2; x < g.x0 + g.w * g.cs; x += step) {
      const c = G.cellOf(g, x, y); if (c < 0) continue;
      pts.push(x, y, M.quickLevel(area, c, size, dTreeAll));
    }
    return { step, pts };
  };

  // ---------------------------------------------------------------- summary
  M.summary = function (area, placed, before, after) {
    let paved = 0, parkingN = 0, parkingM2 = 0, barriers = 0;
    for (const t of placed) {
      if (t.suggest && t.suggest.pit && t.acceptRemoval !== false) { paved += t.suggest.pit.pavedM2; parkingN += t.suggest.pit.parkingN; parkingM2 += t.suggest.pit.parkingM2; }
      if (t.suggest && t.suggest.barrier) barriers += t.suggest.barrier.length;
    }
    const sb = M.heatStats(before), sa = M.heatStats(after);
    // change only where shade changed
    let changed = 0, dsum = 0;
    for (let c = 0; c < after.score.length; c++) {
      const a = after.score[c], b = before.score[c];
      if (isNaN(a) || isNaN(b)) continue;
      if (Math.abs(a - b) > 1e-4) { changed++; dsum += M.pet(a) - M.pet(b); }
    }
    return {
      trees: placed.length,
      byLevel: { green: placed.filter(t => t.level === 'green').length, orange: placed.filter(t => t.level === 'orange').length, red: placed.filter(t => t.level === 'red').length },
      extraShadeM2: Math.max(0, sa.treeShadeM2 - sb.treeShadeM2),
      pavedRemovedM2: paved, parkingRemovedN: parkingN, parkingRemovedM2: parkingM2, rootBarriers: barriers,
      petBefore: sb.meanPet, petAfter: sa.meanPet, petChangeArea: sa.meanPet - sb.meanPet,
      petChangeLocal: changed ? dsum / changed : 0, changedM2: changed * before.hg.cs * before.hg.cs,
      strongBefore: sb.strongPct, strongAfter: sa.strongPct,
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
