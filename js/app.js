/* Application: state, UI wiring, area switching, tree tools, summary and panels. */
(function () {
  const DT = window.DT, G = DT.geo, M = DT.model, D = DT.data, CLS = D.CLS;
  const $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));
  const DEFAULT_RULES = JSON.parse(JSON.stringify(DT.config.rules));
  const CACHE_VERSION = DT.realMode ? 'v4-real' : 'v4-demo';

  const state = DT.state = {
    areaId: 'stadspark', area: null, display: '2d', view: 'after', mode: 'place', size: 'medium', species: '',
    hour: DT.config.heat.defaultHour, year: 20, basemap: 'none',
    layers: { surfaces: true, buildings: true, trees: true, lights: true, klic: true, heat: !DT.realMode, shade: false, hotspots: false, suit: false, soil: false, pet: false },
    placed: [], undo: [], heatBefore: null, heatAfter: null, statsBefore: null, statsAfter: null, suit: null, selected: null, busy: false,
  };
  const store = {
    get(k, d) { try { const v = localStorage.getItem('dtv_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('dtv_' + k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } },
  };

  const app = DT.app = { state };
  let map, view3d;

  // ---------------------------------------------------------------- i18n
  function applyLang() {
    document.documentElement.lang = DT.lang;
    $$('[data-i18n]').forEach(el => { el.textContent = DT.t(el.dataset.i18n); });
    renderLayers(); renderSpecies(); renderData(); renderRules(); renderLit(); renderLegend(); renderBanners();
    renderSummary(); renderHot(); refreshSpot();
    map && map.render(); view3d && view3d.render();
  }

  // ---------------------------------------------------------------- loading
  function setLoading(on, key, detail) {
    $('#loading').classList.toggle('hidden', !on);
    if (on) $('#loadingTxt').textContent = DT.t(key || 'loading') + (detail ? ' - ' + detail : '') + '...';
  }
  const tick = () => new Promise(r => setTimeout(r, 15));

  async function selectArea(id, forceReload) {
    if (state.busy) return;
    state.busy = true;
    state.areaId = id; store.set('area', id);
    $$('#areaSeg button').forEach(b => b.classList.toggle('on', b.dataset.area === id));
    const cfg = DT.config.areas[id];
    state.area = null; state.heatAfter = state.heatBefore = state.suit = null; state.selected = null;
    map.clearImages(); map.render();
    let area = null;
    try {
      if (new URLSearchParams(location.search).has('offline')) throw new Error('Offline mode requested');
      if (!forceReload && !(new URLSearchParams(location.search).has('offline'))) {
        setLoading(true, 'load_cache');
        const c = await D.cacheGet(CACHE_VERSION + ':' + id);
        if (c && !c.offline && Date.now() - new Date(c.loadedAt).getTime() < 30 * 864e5) area = c;
      }
      if (!area) {
        area = await D.loadLive(cfg, (k, d) => setLoading(true, k, d));
        if (area.surfaces.length) D.cachePut(CACHE_VERSION + ':' + id, stripArea(area));
        else area.notes.push('No surface data returned; surface coverage is unknown.');
      }
    } catch (e) {
      console.warn('Live data failed, using offline example scene', e);
      area = D.offlineScene(cfg);
      area.notes.push(DT.t('err_load') + ': ' + (e && e.message ? e.message : e));
    }
    // Retain a clean public baseline, then overlay the selected area's private datasets.
    area._baseline = Object.fromEntries(['trees','klic','buildings','lights','surfaces'].map(k => [k, area[k]]));
    area._baselineSources = {...area.sources};
    await DT.loadDatasets(area);
    state.area = area;
    setLoading(true, 'building_model'); await tick();
    try {
      M.build(area);
      map.setSoil(area);
    } catch (e) { console.error(e); area.notes.push('Model build error: ' + e.message); }
    // restore placed trees for this area
    state.placed = (store.get('placed_' + id, []) || []).map(p => ({ x: p.x, y: p.y, size: p.size || 'medium', species: p.species || '', src: 'placed' }));
    state.undo = [];
    map.fit(area.bbox);
    view3d.setArea(area); view3d.reset(area.bbox);
    state.attribution = attribution(area);
    setLoading(true, 'computing_heat'); await tick();
    recomputeAll(true);
    setLoading(false);
    state.busy = false;
    renderData(); renderBanners(); renderLegend();
  }
  function stripArea(a) {
    const c = Object.assign({}, a); delete c._R;
    c.klic = a.sources.klic === 'example' ? [] : a.klic; // never cache example KLIC (regenerated)
    if (a.sources.trees === 'example') c.trees = [];
    if (a.sources.lights === 'example') c.lights = [];
    return JSON.parse(JSON.stringify(c, (k, v) => (k === '_bb' ? undefined : v)));
  }
  function attribution(a) {
    const parts = [];
    if (a.sources.surfaces === 'bgt') parts.push('BGT © Kadaster/PDOK');
    if (a.sources.buildings === '3dbag') parts.push('© 3DBAG door tudelft3d en 3DGI (CC BY 4.0; footprints clipped, heights derived)');
    if (a.sources.trees === 'osm' || a.sources.lights === 'osm') parts.push('© OpenStreetMap contributors (ODbL)');
    if (state.basemap !== 'none') parts.push('Achtergrond © Kadaster/PDOK');
    return parts.join(' | ');
  }

  // ---------------------------------------------------------------- computation
  let heatTimer = null;
  function recomputeAll(full) {
    const a = state.area; if (!a || !a._R) return;
    for (const t of state.placed) evalPlaced(t);
    if (full || !state.heatBefore || state._beforeHour !== state.hour) {
      state.heatBefore = M.heat(a, { hour: state.hour, withPlaced: false });
      state.statsBefore = M.heatStats(state.heatBefore);
      state._beforeHour = state.hour;
      map.setHeatBefore(state.heatBefore);
    }
    computeAfter();
    computeSuit();
  }
  function computeAfter() {
    const a = state.area; if (!a || !a._R) return;
    state.heatAfter = M.heat(a, { hour: state.hour, withPlaced: true, placed: state.placed, year: state.year });
    state.statsAfter = M.heatStats(state.heatAfter);
    map.setHeat(state.heatAfter, state.statsBefore);
    state.hot = M.hotspots(state.heatBefore, 6);
    renderSummary(); renderHot(); refreshSpot();
    map.render(); view3d.render();
  }
  function scheduleAfter() { clearTimeout(heatTimer); heatTimer = setTimeout(computeAfter, 120); }
  function computeSuit() {
    const a = state.area; if (!a || !a._R) return;
    state.suit = state.layers.suit ? M.suitability(a, state.size, state.placed, a.bbox[2] - a.bbox[0] > 450 ? 4 : 3) : null;
    map.render();
  }
  function evalPlaced(t) {
    const e = M.evaluate(state.area, t.x, t.y, t.size, state.placed, t, state.heatBefore);
    t.level = e.level; t.reasons = e.reasons; t.suggest = e.suggest; t.info = e.info;
  }
  function savePlaced() { store.set('placed_' + state.areaId, state.placed.map(t => ({ x: Math.round(t.x * 10) / 10, y: Math.round(t.y * 10) / 10, size: t.size, species: t.species }))); }
  function pushUndo() { state.undo.push(JSON.stringify(state.placed.map(t => ({ x: t.x, y: t.y, size: t.size, species: t.species })))); if (state.undo.length > 50) state.undo.shift(); }
  function afterEdit() { for (const t of state.placed) evalPlaced(t); savePlaced(); computeSuit(); scheduleAfter(); renderSummary(); map.render(); view3d.render(); }

  // ---------------------------------------------------------------- map callbacks
  let hoverPending = null;
  app.onHover = function (x, y) {
    if (!state.area || !state.area._R || state.mode !== 'place') { map.hover = null; return; }
    hoverPending = [x, y];
    if (app._hraf) return;
    app._hraf = requestAnimationFrame(() => {
      app._hraf = null;
      if (!state.area || !state.area._R || state.busy) return;
      const [hx, hy] = hoverPending;
      const inside = hx >= state.area.bbox[0] && hx <= state.area.bbox[2] && hy >= state.area.bbox[1] && hy <= state.area.bbox[3];
      if (!inside) { map.hover = null; map.render(); return; }
      const e = M.evaluate(state.area, hx, hy, state.size, state.placed, null, state.heatBefore);
      map.hover = { x: hx, y: hy, level: e.level };
      if (!state.selected) renderSpot(e, null, hx, hy);
      map.render();
    });
  };
  app.onLeave = function () { map.hover = null; };
  app.onClick = function (x, y) {
    const a = state.area; if (!a || !a._R) return;
    if (x < a.bbox[0] || x > a.bbox[2] || y < a.bbox[1] || y > a.bbox[3]) return;
    if (state.view === 'before') { setView('after'); }
    if (state.mode === 'place') {
      pushUndo();
      const t = { x, y, size: state.size, species: state.species, src: 'placed' };
      state.placed.push(t); state.selected = t;
      afterEdit(); renderSpot(null, t);
    } else if (state.mode === 'delete') {
      const t = app.pickPlaced(x, y);
      if (t) { pushUndo(); state.placed.splice(state.placed.indexOf(t), 1); state.selected = null; afterEdit(); renderSpot(null, null); }
    } else if (state.mode === 'move') {
      state.selected = null; renderSpot(null, null);
    }
  };
  app.onSelect = function (t) { state.selected = t; renderSpot(null, t); map.render(); };
  app.onMoved = function (t, ox, oy) {
    const cur = { x: t.x, y: t.y }; t.x = ox; t.y = oy; pushUndo(); t.x = cur.x; t.y = cur.y;
    state.selected = t; afterEdit(); renderSpot(null, t);
  };
  app.pickPlaced = function (x, y) {
    let best = null, bd = Infinity;
    for (const t of state.placed) { const d = Math.hypot(t.x - x, t.y - y); const lim = Math.max(2, M.treeAtYear(t, state.year).crown / 2); if (d < lim && d < bd) { bd = d; best = t; } }
    return best;
  };

  // ---------------------------------------------------------------- panels
  function levelLabel(l) { return DT.t(l === 'green' ? 'g_green' : l === 'orange' ? 'g_orange' : 'g_red'); }
  let lastSpot = null;
  function refreshSpot() { if (lastSpot) renderSpot(lastSpot.e, lastSpot.t, lastSpot.x, lastSpot.y); }
  function renderSpot(e, t, x, y) {
    const el = $('#spot');
    lastSpot = { e, t, x, y };
    if (t && state.placed.includes(t)) { e = { level: t.level, reasons: t.reasons || [], suggest: t.suggest || {}, info: t.info || {} }; x = t.x; y = t.y; }
    else if (t) { lastSpot = null; el.innerHTML = `<p class="hint">${DT.t('spot_hint')}</p>`; return; }
    if (!e) { el.innerHTML = `<p class="hint">${DT.t('spot_hint')}</p>`; return; }
    const R = state.area._R, c = G.cellOf(R.g, x, y);
    const clsName = c >= 0 ? DT.t('cls_' + D.CLS_NAMES[R.cls[c]]) : '';
    const order = { red: 0, orange: 1, ok: 2, info: 3 };
    const rs = e.reasons.slice().sort((a, b) => order[a.level] - order[b.level]);
    let html = '';
    if (t) html += `<div class="hint" style="margin:0 0 4px"><b>${DT.t('placed_tree')} #${state.placed.indexOf(t) + 1}</b> - ${DT.t(t.size)}${t.species ? ', ' + speciesName(t.species) : ''}</div>`;
    html += `<div class="verdict ${e.level}"><span class="dot" style="background:${DT.LEVEL_COLOR[e.level]}"></span>${levelLabel(e.level)}</div>`;
    html += `<div class="hint" style="margin:0 0 4px">RD ${x.toFixed(1)}, ${y.toFixed(1)} · ${clsName} · ${DT.t(t ? t.size : state.size)}</div>`;
    html += '<ul class="reasons">' + rs.map(r => `<li class="${r.level}">${esc(DT.msg(r))}</li>`).join('') + '</ul>';
    const sg = e.suggest || {};
    if (sg.pit || sg.barrier) {
      html += `<div class="lbl" style="margin-top:8px"><b>${DT.t('sugg')}</b></div><ul class="reasons">`;
      if (sg.pit) html += `<li class="orange">${DT.t('rm_pit')} ${sg.pit.pavedM2.toFixed(1)} ${DT.t('rm_paving')}${sg.pit.parkingN ? ' + ' + sg.pit.parkingN + ' ' + DT.t('rm_parking') : ''} (r = ${sg.pit.r.toFixed(1)} m)</li>`;
      if (sg.barrier) html += `<li class="info">${DT.t('s_barrier')}: ${sg.barrier.length}</li>`;
      html += '</ul>';
    }
    if (e.info && e.info.species) {
      html += `<div class="sp"><div class="lbl" style="margin:8px 0 2px">${DT.t('species')}</div>` + e.info.species.map(o => `<div class="s ${o.good ? '' : 'bad'}"><span>${esc(DT.lang === 'nl' ? o.s.nl : o.s.name)}</span><span>${o.good ? '✓ ' + DT.t('sp_good') : o.why.map(w => DT.t('sp_bad_' + w)).join(', ')}</span></div>`).join('') + '</div>';
    }
    el.innerHTML = html;
  }
  function speciesName(id) { const s = DT.config.species.find(q => q.id === id); return s ? (DT.lang === 'nl' ? s.nl : s.name) : id; }
  function esc(s) { return String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])); }

  function renderSummary() {
    if (DT.realMode) {
      const el = $('#summary');
      el.textContent = `${state.placed.length} proposed trees (scenario). Heat, cooling benefit, rooting volume and shade totals: insufficient verified inputs. No planting approval.`;
      return;
    }
    const el = $('#summary'); if (!el) return;
    if (!state.heatBefore || !state.heatAfter) { el.innerHTML = '<p class="hint">' + DT.t('loading') + '</p>'; return; }
    const s = M.summary(state.area, state.placed, state.heatBefore, state.heatAfter);
    state.lastSummary = s;
    const sgn = v => (v > 0 ? '+' : '') + v.toFixed(1);
    el.innerHTML = `<div class="kv">
      <span>${DT.t('s_trees')}</span><b>${s.trees}</b>
      <span class="sub">${DT.t('g_green')}: ${s.byLevel.green} · ${DT.t('g_orange')}: ${s.byLevel.orange} · ${DT.t('g_red')}: ${s.byLevel.red}</span>
      <span>${DT.t('s_shade')} (${state.year} ${DT.t('yr')}, ${state.hour}:00)</span><b>${Math.round(s.extraShadeM2)} m²</b>
      <span>${DT.t('s_paved')}</span><b>${s.pavedRemovedM2.toFixed(1)} m²</b>
      <span>${DT.t('s_parking')}</span><b>${s.parkingRemovedN}</b>
      <span>${DT.t('s_barrier')}</span><b>${s.rootBarriers}</b>
      <span>${DT.t('s_pet_area')}</span><b>${sgn(s.petChangeArea)} °C</b>
      <span>${DT.t('s_pet_local')}</span><b>${sgn(s.petChangeLocal)} °C</b>
      <span>${DT.t('s_strong')}</span><b>${s.strongBefore.toFixed(0)}% → ${s.strongAfter.toFixed(0)}%</b>
    </div>`;
  }
  function renderHot() {
    const el = $('#hotList'); if (!el) return;
    if (!state.hot) { el.innerHTML = ''; return; }
    el.innerHTML = state.hot.map((h, i) => `<div class="hot"><span>${i + 1}. RD ${Math.round(h.x)}, ${Math.round(h.y)}</span><span class="pet" style="color:rgb(${DT.petColor(M.pet(h.score)).join(',')})">${M.pet(h.score).toFixed(0)} °C</span><button class="btn sm" data-hot="${i}">${DT.t('zoom')}</button></div>`).join('');
    $$('#hotList [data-hot]').forEach(b => b.onclick = () => {
      const h = state.hot[+b.dataset.hot];
      if (state.display !== '2d') setDisplay('2d');
      state.flash = h; map.zoomTo(h.x, h.y, Math.max(map.scale, 4)); setTimeout(() => { state.flash = null; map.render(); }, 2500);
    });
  }

  const LAYER_DEF = [
    ['surfaces', '#b7d7a0'], ['buildings', '#a9a39b'], ['trees', '#2e7d32'], ['lights', '#ffd400'], ['klic', '#d62728'],
    ['heat', 'linear-gradient(90deg,#2c7bb6,#ffffbf,#d7191c)'], ['shade', '#2b5a3a'], ['hotspots', '#d7191c'], ['suit', '#1a9850'], ['soil', '#3f8fd8'], ['pet', '#999'],
  ];
  function renderLayers() {
    const el = $('#layerList');
    el.innerHTML = LAYER_DEF.filter(([k]) => !DT.realMode || !['heat','shade','hotspots','soil','pet'].includes(k)).map(([k, col]) => `<label><input type="checkbox" data-layer="${k}" ${state.layers[k] ? 'checked' : ''}><span class="sw" style="background:${col}"></span>${DT.t('l_' + k)}</label>`).join('');
    $$('#layerList input').forEach(i => i.onchange = () => {
      state.layers[i.dataset.layer] = i.checked;
      if (i.dataset.layer === 'suit') computeSuit();
      renderLegend(); renderBanners(); map.render(); view3d.render();
    });
  }
  function renderSpecies() {
    const sel = $('#speciesSel');
    const list = DT.config.species.filter(s => s.size === state.size);
    sel.innerHTML = `<option value="">-</option>` + list.map(s => `<option value="${s.id}" ${s.id === state.species ? 'selected' : ''}>${esc(DT.lang === 'nl' ? s.nl : s.name)}</option>`).join('');
  }
  function srcBadge(src) {
    if (src === 'bundled') return '<span class="badge real">Bundled tree inventory</span>';
    const real = { bgt: 'src_bgt', '3dbag': 'src_3dbag', osm: 'src_osm' };
    if (real[src]) return `<span class="badge real">${DT.t('d_real')}: ${DT.t(real[src])}</span>`;
    if (src === 'import') return `<span class="badge imp">${DT.t('d_import')}</span>`;
    if (src === 'none') return `<span class="badge ex">${DT.t('src_none')}</span>`;
    return `<span class="badge ex">${DT.t('d_example')}</span>`;
  }
  function renderData() {
    const el = $('#dataList'); if (!el) return;
    const a = state.area;
    if (!a) { el.innerHTML = '<p class="hint">' + DT.t('loading') + '</p>'; return; }
    const rows = [
      ['l_surfaces', a.sources.surfaces], ['l_buildings', a.sources.buildings], ['l_trees', a.sources.trees], ['l_lights', a.sources.lights],
      ['l_klic', a.sources.klic], ['l_soil', a.sources.soil || 'example'],
    ];
    el.innerHTML = rows.map(([k, s]) => `<div class="dl"><span>${DT.t(k)}</span>${srcBadge(s)}</div>`).join('') +
      `<div class="dl"><span>${DT.t('l_heat')}</span><span class="badge model">${DT.t('d_model')}</span></div>` +
      `<div class="hint">${a.loadedAt ? new Date(a.loadedAt).toLocaleString(DT.lang === 'nl' ? 'nl-NL' : 'en-GB') : ''} · ${a.buildings.length} / ${a.surfaces.length} / ${a.trees.length}</div>`;
    const notes = DT.t('notes_list');
    $('#notes').innerHTML = `<b>${DT.t('notes')}</b><ul>` + notes.map(n => `<li>${esc(n)}</li>`).join('') + (a.notes || []).map(n => `<li>${esc(n)}</li>`).join('') + '</ul>';
  }
  function renderBanners() {
    const el = $('#banners'); if (!el) return;
    const a = state.area; let html = DT.realMode ? '<div class="banner info">Real-data mode · missing inputs stay unknown · planting checks require investigation</div>' : '<div class="banner warn">DEMONSTRATION: simulated heat, soil and planting rules — not measurements</div>';
    if (a && a.offline) html += `<div class="banner warn">${DT.t('offline_banner')}</div>`;
    if (a && a.sources.klic === 'example' && state.layers.klic) html += `<div class="banner klic">${DT.t('klic_banner')}</div>`;
    if (state.layers.pet) html += `<div class="banner info">${DT.t('pet_placeholder')}</div>`;
    el.innerHTML = html;
  }
  function renderLegend() {
    const el = $('#legend'); if (!el) return;
    let h = '';
    if (state.layers.heat) {
      const g = DT.PET_STOPS.map(([p, c]) => `rgb(${c.join(',')}) ${((p - 29) / 15) * 100}%`).join(',');
      h += `<h4>${DT.t('pet_scale')}</h4><div class="ramp" style="background:linear-gradient(90deg,${g})"></div><div class="ticks"><span>29</span><span>35</span><span>41</span><span>45 °C</span></div>`;
      h += `<div class="ticks"><span>${DT.t('moderate')}</span><span>${DT.t('strong')}</span><span>${DT.t('extreme')}</span></div><div class="hint" style="margin:2px 0 4px;font-size:10px">${DT.t('indicative')}</div>`;
    }
    if (state.layers.suit) h += `<div class="lg"><span class="dot" style="background:${DT.LEVEL_COLOR.green}"></span>${DT.t('g_green')}</div><div class="lg"><span class="dot" style="background:${DT.LEVEL_COLOR.orange}"></span>${DT.t('g_orange')}</div><div class="lg"><span class="dot" style="background:${DT.LEVEL_COLOR.red};opacity:.5"></span>${DT.t('g_red')}</div>`;
    if (state.layers.klic && state.area) {
      const types = [...new Set(state.area.klic.map(k => k.type))];
      h += `<h4>${DT.t('l_klic')}</h4>` + types.map(t => `<div class="lg"><span class="line" style="border-color:${DT.KLIC_COLOR[t]}"></span>${DT.t('k_' + t)}</div>`).join('');
    }
    if (state.layers.shade) h += `<div class="lg"><span class="sw" style="background:rgba(20,90,40,.5)"></span><span class="sw" style="background:rgba(60,60,70,.4)"></span>${DT.t('shade_legend')}</div>`;
    if (state.layers.soil) h += `<h4>${DT.t('gw_legend')}</h4><div class="ramp" style="background:linear-gradient(90deg,rgb(30,90,230),rgb(220,230,230))"></div><div class="ticks"><span>0.4 m</span><span>2.2 m</span></div>`;
    if (state.layers.hotspots) h += `<div class="lg"><span class="sw" style="background:#d7191c"></span>${DT.t('l_hotspots')}</div>`;
    const open = state.legendOpen !== false;
    el.innerHTML = h ? `<div class="lg-head" id="lgHead">${DT.t('legend')} ${open ? '▾' : '▸'}</div>` + (open ? h : '') : '';
    el.classList.toggle('hidden', !h || state.display === '3d');
    const hd = document.getElementById('lgHead'); if (hd) hd.onclick = () => { state.legendOpen = !open; renderLegend(); };
  }
  function renderRules() {
    const el = $('#rules'); if (!el) return;
    const R = DT.config.rules;
    el.innerHTML = `<table class="rules"><tr><th></th><th>${DT.t('small')}</th><th>${DT.t('medium')}</th><th>${DT.t('large')}</th><th></th></tr>` +
      Object.keys(R).map(k => `<tr><td>${DT.t('rule_' + k)}</td>` + ['small', 'medium', 'large'].map(s => `<td><input type="number" step="0.5" min="0" data-rule="${k}" data-size="${s}" value="${R[k][s]}"></td>`).join('') + `<td>${R[k].unit}</td></tr>`).join('') + '</table>';
    $$('#rules input').forEach(i => i.onchange = () => {
      const v = parseFloat(i.value); if (!isFinite(v) || v < 0) { i.value = DT.config.rules[i.dataset.rule][i.dataset.size]; return; }
      DT.config.rules[i.dataset.rule][i.dataset.size] = v;
      store.set('rules', DT.config.rules);
      afterEdit(); refreshSpot();
    });
  }
  function renderLit() {
    const el = $('#litList'); if (!el) return;
    el.innerHTML = `<div class="lbl"><b>${DT.t('lit')}</b></div>` + DT.config.literature.map(l => `<div class="lit">${esc(l.ref)}<br>${esc(l.finding)}<br><span class="v">${DT.t('verified')}: ${esc(l.verified)}</span></div>`).join('');
  }

  // ---------------------------------------------------------------- top controls
  function setDisplay(d) {
    state.display = d;
    $$('#viewSeg button').forEach(b => b.classList.toggle('on', b.dataset.display === d));
    $('#map2d').classList.toggle('hidden', d !== '2d');
    $('#map3d').classList.toggle('hidden', d !== '3d');
    $('#bar3d').classList.toggle('hidden', d !== '3d');
    if (d === '3d') { view3d.resize(); view3d.render(); } else map.resize();
    renderLegend();
  }
  function setView(v) {
    state.view = v;
    state.placedVisible = v === 'before' ? [] : null;
    $$('#baSeg button').forEach(b => b.classList.toggle('on', b.dataset.ba === v));
    map.render(); view3d.render();
  }

  function init() {
    // saved preferences
    const savedRules = store.get('rules', null);
    if (savedRules) for (const k in savedRules) if (DT.config.rules[k]) Object.assign(DT.config.rules[k], savedRules[k]);
    DT.lang = store.get('lang', (navigator.language || 'en').toLowerCase().startsWith('nl') ? 'nl' : 'en');

    map = new DT.Map2D($('#map2d'), app);
    view3d = new DT.View3D($('#map3d'), app);
    app.map = map; app.view3d = view3d;

    $$('#areaSeg button').forEach(b => b.onclick = () => { if (b.dataset.area !== state.areaId || !state.area) selectArea(b.dataset.area); });
    $$('#viewSeg button').forEach(b => b.onclick = () => setDisplay(b.dataset.display));
    $$('#baSeg button').forEach(b => b.onclick = () => setView(b.dataset.ba));
    $$('#sizeSeg button').forEach(b => b.onclick = () => {
      state.size = b.dataset.size; state.species = '';
      $$('#sizeSeg button').forEach(x => x.classList.toggle('on', x === b));
      renderSpecies(); computeSuit();
    });
    $$('#modeSeg button').forEach(b => b.onclick = () => {
      state.mode = b.dataset.mode; $$('#modeSeg button').forEach(x => x.classList.toggle('on', x === b));
      map.hover = null; map.render();
      $('#map2d').style.cursor = state.mode === 'place' ? 'crosshair' : state.mode === 'move' ? 'grab' : 'not-allowed';
    });
    $('#speciesSel').onchange = e => { state.species = e.target.value; };
    $('#undoBtn').onclick = () => {
      if (!state.undo.length) return;
      state.placed = JSON.parse(state.undo.pop()).map(p => Object.assign(p, { src: 'placed' }));
      state.selected = null; afterEdit(); renderSpot(null, null);
    };
    $('#clearBtn').onclick = () => { if (!state.placed.length) return; pushUndo(); state.placed = []; state.selected = null; afterEdit(); renderSpot(null, null); };
    const hs = $('#hourSl'), ys = $('#yearSl');
    hs.value = state.hour; ys.value = state.year; $('#hourVal').textContent = state.hour + ':00'; $('#yearVal').textContent = state.year;
    hs.oninput = () => { state.hour = +hs.value; $('#hourVal').textContent = state.hour + ':00'; };
    hs.onchange = () => { setLoading(true, 'computing_heat'); setTimeout(() => { recomputeAll(false); setLoading(false); }, 20); };
    ys.oninput = () => { state.year = +ys.value; $('#yearVal').textContent = state.year; map.render(); view3d.render(); };
    ys.onchange = () => scheduleAfter();
    $('#bmSel').onchange = e => { state.basemap = e.target.value; state.attribution = state.area ? attribution(state.area) : ''; map.render(); };
    $('#refreshBtn').onclick = () => selectArea(state.areaId, true);
    $('#impFile').disabled = true; // Replaced by preview/confirm manager; old importer is not exposed.
    $('#langBtn').onclick = () => { DT.lang = DT.lang === 'en' ? 'nl' : 'en'; store.set('lang', DT.lang); applyLang(); };
    $('#exportBtn').onclick = () => DT.report.exportPdf(app);
    $('#ugChk').onchange = e => { view3d.underground = e.target.checked; view3d.render(); };
    $('#reset3d').onclick = () => state.area && view3d.reset(state.area.bbox);
    $('#resetRules').onclick = () => { DT.config.rules = JSON.parse(JSON.stringify(DEFAULT_RULES)); store.set('rules', null); renderRules(); afterEdit(); refreshSpot(); };
    document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); $('#undoBtn').click(); } });

    $$('#sizeSeg button').forEach(b => b.classList.toggle('on', b.dataset.size === state.size));
    $$('#modeSeg button').forEach(b => b.classList.toggle('on', b.dataset.mode === state.mode));
    setView('after'); setDisplay('2d');
    applyLang();
    selectArea(store.get('area', 'stadspark'));
  }
  app.refreshDatasets = async function () {
    if (state.busy || !state.area) return;
    const a=state.area; state.busy=true;
    try {
      for (const k of ['trees','klic','buildings','lights','surfaces']) a[k]=a._baseline[k];
      a.sources={...a._baselineSources};
      await DT.loadDatasets(a); M.build(a); map.setSoil(a); view3d.setArea(a);
      recomputeAll(true); renderData(); renderBanners(); renderLegend();
    } finally {state.busy=false;}
  };
  app.selectArea = selectArea; app.setDisplay = setDisplay; app.setView = setView; app.recomputeAll = recomputeAll;
  window.addEventListener('error', e => { const el = $('#banners'); if (el) el.insertAdjacentHTML('beforeend', `<div class="banner warn">Error: ${esc(e.message)}</div>`); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
