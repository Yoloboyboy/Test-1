/* 2D map: canvas renderer in RD coordinates with PDOK RD tiles as optional background. */
(function (root) {
  const DT = (root.DT = root.DT || {});
  const G = DT.geo, CLS = DT.data.CLS;

  const CLS_COLOR = {
    [CLS.none]: '#f4f4f2', [CLS.building]: '#b9b4ad', [CLS.carriageway]: '#8c8f94', [CLS.cycle]: '#c98b7a', [CLS.footpath]: '#d9d4cb',
    [CLS.parking]: '#a9adb3', [CLS.paved]: '#cfcac1', [CLS.green]: '#b7d7a0', [CLS.water]: '#9cc8e8', [CLS.bare]: '#e3d6b4',
    [CLS.shared]: '#bdb7ae', [CLS.obstacle]: '#9d968d', [CLS.private]: '#e9eee2', [CLS.driveway]: '#a7a39c',
  };
  DT.CLS_COLOR = CLS_COLOR;
  const KLIC_COLOR = { electricity: '#d62728', telecom: '#2ca02c', gas: '#e0b000', water: '#1f77b4', sewer: '#8e44ad', heat: '#e67e22', hv: '#7f0000', unknown: '#666666' };
  DT.KLIC_COLOR = KLIC_COLOR;
  const LEVEL_COLOR = { green: '#1a9850', orange: '#f08c00', red: '#d73027' };
  DT.LEVEL_COLOR = LEVEL_COLOR;
  const PET_STOPS = [[29, [44, 123, 182]], [33, [171, 217, 233]], [36, [255, 255, 191]], [40, [253, 174, 97]], [44, [215, 25, 28]]];
  function petColor(pet) {
    if (pet <= PET_STOPS[0][0]) return PET_STOPS[0][1];
    for (let i = 1; i < PET_STOPS.length; i++) if (pet <= PET_STOPS[i][0]) {
      const [a, ca] = PET_STOPS[i - 1], [b, cb] = PET_STOPS[i], t = (pet - a) / (b - a);
      return [0, 1, 2].map(k => Math.round(ca[k] + t * (cb[k] - ca[k])));
    }
    return PET_STOPS[PET_STOPS.length - 1][1];
  }
  DT.petColor = petColor;
  DT.PET_STOPS = PET_STOPS;

  function Map2D(canvas, app) {
    this.c = canvas; this.ctx = canvas.getContext('2d'); this.app = app;
    this.cx = 0; this.cy = 0; this.scale = 1; this.tiles = {}; this.hover = null; this.drag = null;
    this.images = {};
    this._bind();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => this.resize()) : null;
    if (ro) ro.observe(canvas.parentElement); else window.addEventListener('resize', () => this.resize());
    this.resize();
  }
  const P = Map2D.prototype;

  P.resize = function () {
    const r = this.c.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.w = Math.max(50, r.width); this.h = Math.max(50, r.height); this.dpr = dpr;
    this.c.width = Math.round(this.w * dpr); this.c.height = Math.round(this.h * dpr);
    this.c.style.width = this.w + 'px'; this.c.style.height = this.h + 'px';
    this.render();
  };
  P.fit = function (bbox) {
    this.cx = (bbox[0] + bbox[2]) / 2; this.cy = (bbox[1] + bbox[3]) / 2;
    this.scale = Math.min(this.w / (bbox[2] - bbox[0]), this.h / (bbox[3] - bbox[1])) * 0.95;
    this.render();
  };
  P.toScreen = function (x, y) { return [(x - this.cx) * this.scale + this.w / 2, (this.cy - y) * this.scale + this.h / 2]; };
  P.toWorld = function (sx, sy) { return [(sx - this.w / 2) / this.scale + this.cx, this.cy - (sy - this.h / 2) / this.scale]; };
  P.zoomTo = function (x, y, scale) { this.cx = x; this.cy = y; if (scale) this.scale = scale; this.render(); };

  // ---------------------------------------------------------------- raster overlays as images
  function rasterImage(w, h, fill) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const cx = cv.getContext('2d'), im = cx.createImageData(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const src = j * w + i, dst = ((h - 1 - j) * w + i) * 4; // row 0 = south -> bottom of image
      const col = fill(src);
      if (col) { im.data[dst] = col[0]; im.data[dst + 1] = col[1]; im.data[dst + 2] = col[2]; im.data[dst + 3] = col[3] == null ? 255 : col[3]; }
    }
    cx.putImageData(im, 0, 0);
    return cv;
  }
  P.heatLayer = function (heat) {
    const M = DT.model, hg = heat.hg;
    return { img: rasterImage(hg.w, hg.h, c => { const v = heat.score[c]; if (isNaN(v)) return null; const col = petColor(M.pet(v)); return [col[0], col[1], col[2], 215]; }), g: hg };
  };
  P.setHeatBefore = function (heat) { this.images.heatBefore = heat ? this.heatLayer(heat) : null; };
  P.setHeat = function (heat, stats) {
    if (!heat) { this.images.heat = this.images.shade = this.images.hot = null; return; }
    const hg = heat.hg;
    this.images.heat = this.heatLayer(heat);
    this.images.shade = { img: rasterImage(hg.w, hg.h, c => heat.shade[c] === 2 ? [20, 90, 40, 120] : heat.shade[c] === 1 ? [60, 60, 70, 95] : null), g: hg };
    const p90 = stats ? stats.p90 : 1;
    this.images.hot = { img: rasterImage(hg.w, hg.h, c => { const v = heat.score[c]; return !isNaN(v) && v >= p90 ? [215, 25, 28, 170] : null; }), g: hg };
  };
  P.setSoil = function (area) {
    const R = area._R, g = R.g;
    this.images.soil = { img: rasterImage(g.w, g.h, c => { const d = R.gw[c]; if (!Number.isFinite(d)) return null; const t = Math.max(0, Math.min(1, (d - 0.4) / 1.8)); return [Math.round(30 + 190 * t), Math.round(90 + 140 * t), 230, 150]; }), g };
  };
  P.clearImages = function () { this.images = {}; };

  // ---------------------------------------------------------------- background tiles (PDOK RD WMTS)
  P.drawTiles = function (ctx, url) {
    const TM = DT.config.tileMatrix;
    const mpp = 1 / this.scale;
    let z = Math.round(Math.log2(TM.res0 / (mpp * this.dpr * 0.9)));
    z = Math.max(0, Math.min(TM.maxZ, z));
    const res = TM.res0 / Math.pow(2, z), span = TM.tile * res;
    const [wx0, wy1] = this.toWorld(0, 0), [wx1, wy0] = this.toWorld(this.w, this.h);
    const c0 = Math.floor((wx0 - TM.originX) / span), c1 = Math.floor((wx1 - TM.originX) / span);
    const r0 = Math.floor((TM.originY - wy1) / span), r1 = Math.floor((TM.originY - wy0) / span);
    if ((c1 - c0 + 1) * (r1 - r0 + 1) > 120) return;
    for (let col = c0; col <= c1; col++) for (let row = r0; row <= r1; row++) {
      const key = url + z + '/' + col + '/' + row;
      let t = this.tiles[key];
      if (!t) {
        t = this.tiles[key] = { img: new Image(), ok: false };
        t.img.crossOrigin = 'anonymous';
        t.img.onload = () => { t.ok = true; this.render(); };
        t.img.onerror = () => { t.err = true; };
        t.img.src = url.replace('{z}', z).replace('{x}', col).replace('{y}', row);
      }
      if (t.ok) {
        const x = TM.originX + col * span, y = TM.originY - row * span;
        const [sx, sy] = this.toScreen(x, y);
        ctx.drawImage(t.img, sx, sy, span * this.scale + 0.5, span * this.scale + 0.5);
      }
    }
  };

  // ---------------------------------------------------------------- drawing
  P.path = function (ctx, rings) {
    ctx.beginPath();
    for (const r of rings) {
      for (let k = 0; k < r.length; k++) { const [sx, sy] = this.toScreen(r[k][0], r[k][1]); if (k) ctx.lineTo(sx, sy); else ctx.moveTo(sx, sy); }
      ctx.closePath();
    }
  };
  P.drawImageLayer = function (ctx, L) {
    if (!L) return;
    const g = L.g;
    const [sx, sy] = this.toScreen(g.x0, g.y0 + g.h * g.cs);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(L.img, sx, sy, g.w * g.cs * this.scale, g.h * g.cs * this.scale);
    ctx.imageSmoothingEnabled = true;
  };

  P.render = function () {
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => { this._raf = null; this._render(); });
  };
  P._render = function () {
    const ctx = this.ctx, app = this.app, st = app && app.state;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#eef0ec'; ctx.fillRect(0, 0, this.w, this.h);
    if (!st || !st.area) return;
    const area = st.area, L = st.layers;
    const bm = DT.config.basemaps[st.basemap];
    if (bm) this.drawTiles(ctx, bm);
    // study area frame
    const [bx0, by0] = this.toScreen(area.bbox[0], area.bbox[3]), [bx1, by1] = this.toScreen(area.bbox[2], area.bbox[1]);
    ctx.save();
    ctx.beginPath(); ctx.rect(bx0, by0, bx1 - bx0, by1 - by0); ctx.clip();
    if (L.surfaces) {
      ctx.globalAlpha = bm ? 0.55 : 1;
      const order = [CLS.private, CLS.green, CLS.bare, CLS.paved, CLS.footpath, CLS.parking, CLS.shared, CLS.driveway, CLS.cycle, CLS.carriageway, CLS.water, CLS.obstacle];
      for (const c of order) {
        ctx.fillStyle = CLS_COLOR[c];
        for (const s of area.surfaces) if (s.cls === c) { this.path(ctx, s.rings); ctx.fill('evenodd'); }
      }
      ctx.globalAlpha = 1;
    }
    const heatView = st.view === 'before' ? st.heatBefore : st.heatAfter;
    if (L.heat && heatView) this.drawImageLayer(ctx, st.view === 'before' ? this.images.heatBefore : this.images.heat);
    if (L.shade) this.drawImageLayer(ctx, this.images.shade);
    if (L.soil) this.drawImageLayer(ctx, this.images.soil);
    if (L.hotspots) this.drawImageLayer(ctx, this.images.hot);
    // buildings
    if (L.buildings) {
      ctx.fillStyle = '#a9a39b'; ctx.strokeStyle = '#6f6a63'; ctx.lineWidth = 0.6;
      for (const b of area.buildings) { this.path(ctx, b.rings); ctx.fill('evenodd'); if (this.scale > 0.8) ctx.stroke(); }
    }
    // KLIC
    if (L.klic) {
      ctx.lineWidth = Math.max(1.2, Math.min(3, this.scale * 0.35));
      for (const k of area.klic) {
        ctx.strokeStyle = KLIC_COLOR[k.type] || KLIC_COLOR.unknown;
        ctx.setLineDash(k.src === 'example' ? [6, 4] : []);
        ctx.beginPath();
        k.coords.forEach((p, i) => { const [sx, sy] = this.toScreen(p[0], p[1]); if (i) ctx.lineTo(sx, sy); else ctx.moveTo(sx, sy); });
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    // existing trees
    if (L.trees) {
      for (const t of area.trees) {
        const [sx, sy] = this.toScreen(t.x, t.y), rr = t.crown > 0 ? (t.crown / 2) * this.scale : 3;
        ctx.fillStyle = t.src === 'example' ? 'rgba(46,125,50,0.35)' : 'rgba(27,94,32,0.45)';
        ctx.beginPath(); ctx.arc(sx, sy, Math.max(2, rr), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#5d4037'; ctx.beginPath(); ctx.arc(sx, sy, Math.max(1, Math.min(3, this.scale * 0.3)), 0, Math.PI * 2); ctx.fill();
      }
    }
    // streetlights
    if (L.lights) {
      for (const l of area.lights) {
        const [sx, sy] = this.toScreen(l.x, l.y);
        ctx.fillStyle = '#ffd400'; ctx.strokeStyle = '#333'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(sx, sy, Math.max(2.5, Math.min(5, this.scale * 0.5)), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }
    // suitability dots
    if (L.suit && st.suit) {
      const s = st.suit, rad = Math.max(1, Math.min(4, s.step * this.scale * 0.22));
      const cols = ['rgba(26,152,80,0.85)', 'rgba(240,140,0,0.75)', 'rgba(215,48,39,0.35)'];
      for (let lv = 2; lv >= 0; lv--) {
        ctx.fillStyle = cols[lv];
        ctx.beginPath();
        for (let i = 0; i < s.pts.length; i += 3) {
          if (s.pts[i + 2] !== lv) continue;
          const [sx, sy] = this.toScreen(s.pts[i], s.pts[i + 1]);
          if (sx < -5 || sy < -5 || sx > this.w + 5 || sy > this.h + 5) continue;
          ctx.moveTo(sx + rad, sy); ctx.arc(sx, sy, rad, 0, Math.PI * 2);
        }
        ctx.fill();
      }
    }
    // placed trees with removal marks
    (st.placedVisible || st.placed).forEach((t, idx) => {
      const sug = t.suggest || {};
      if (sug.pit) {
        const [px, py] = this.toScreen(sug.pit.x, sug.pit.y), pr = sug.pit.r * this.scale;
        ctx.save(); ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.clip();
        ctx.strokeStyle = 'rgba(215,48,39,0.8)'; ctx.lineWidth = 1.2;
        for (let k = -pr * 2; k < pr * 2; k += 5) { ctx.beginPath(); ctx.moveTo(px + k - pr, py - pr); ctx.lineTo(px + k + pr, py + pr); ctx.stroke(); }
        ctx.restore();
        ctx.setLineDash([5, 3]); ctx.strokeStyle = '#b71c1c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        if (this.scale > 1.2) {
          const lbl = `${DT.t('rm_pit')} ${sug.pit.pavedM2.toFixed(1)} ${DT.t('rm_paving')}` + (sug.pit.parkingN ? ` + ${sug.pit.parkingN} ${DT.t('rm_parking')}` : '');
          this.label(ctx, lbl, px, py + pr + 12, '#b71c1c');
        }
      }
      if (sug.barrier) for (const seg of sug.barrier) {
        ctx.strokeStyle = '#212121'; ctx.lineWidth = 3; ctx.setLineDash([2, 3]);
        ctx.beginPath(); seg.forEach((p, i) => { const [sx, sy] = this.toScreen(p[0], p[1]); if (i) ctx.lineTo(sx, sy); else ctx.moveTo(sx, sy); }); ctx.stroke(); ctx.setLineDash([]);
      }
      const a = DT.model.treeAtYear(t, st.year);
      const [sx, sy] = this.toScreen(t.x, t.y), rr = Math.max(4, (a.crown / 2) * this.scale);
      ctx.fillStyle = 'rgba(56,142,60,0.55)'; ctx.beginPath(); ctx.arc(sx, sy, rr, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = LEVEL_COLOR[t.level] || '#333'; ctx.stroke();
      if (st.selected === t) { ctx.lineWidth = 1.5; ctx.strokeStyle = '#000'; ctx.setLineDash([3, 2]); ctx.beginPath(); ctx.arc(sx, sy, rr + 4, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(idx + 1), sx, sy);
    });
    // hover ghost
    if (this.hover && st.mode === 'place' && !this.drag) {
      const h = this.hover, sz = DT.config.sizes[st.size];
      const [sx, sy] = this.toScreen(h.x, h.y);
      ctx.strokeStyle = LEVEL_COLOR[h.level] || '#333'; ctx.lineWidth = 2.5; ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.arc(sx, sy, Math.max(5, (sz.crown / 2) * this.scale), 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = LEVEL_COLOR[h.level] || '#333'; ctx.beginPath(); ctx.arc(sx, sy, 4, 0, Math.PI * 2); ctx.fill();
    }
    // highlighted hotspot
    if (st.flash) {
      const [sx, sy] = this.toScreen(st.flash.x, st.flash.y);
      ctx.strokeStyle = '#d73027'; ctx.lineWidth = 3; ctx.strokeRect(sx - 10 * this.scale, sy - 10 * this.scale, 20 * this.scale, 20 * this.scale);
    }
    ctx.restore();
    // frame
    ctx.strokeStyle = '#555'; ctx.lineWidth = 1; ctx.setLineDash([6, 4]); ctx.strokeRect(bx0, by0, bx1 - bx0, by1 - by0); ctx.setLineDash([]);
    this.drawScale(ctx);
    // attribution
    ctx.font = '10px system-ui, sans-serif'; ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
    ctx.fillText(st.attribution || '', this.w - 6, this.h - 4);
  };
  P.label = function (ctx, txt, x, y, color) {
    ctx.font = '11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(txt).width + 8;
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(x - w / 2, y - 8, w, 16);
    ctx.fillStyle = color; ctx.fillText(txt, x, y);
  };
  P.drawScale = function (ctx) {
    const target = 120 / this.scale;
    const nice = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];
    let m = nice[0]; for (const n of nice) if (n <= target) m = n;
    const px = m * this.scale, x = 14, y = this.h - 22;
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(x - 6, y - 16, px + 46, 26);
    ctx.strokeStyle = '#222'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + px, y); ctx.moveTo(x, y - 5); ctx.lineTo(x, y + 4); ctx.moveTo(x + px, y - 5); ctx.lineTo(x + px, y + 4); ctx.stroke();
    ctx.fillStyle = '#222'; ctx.font = '11px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(m + ' m', x + px + 6, y);
    // north arrow
    const nx = this.w - 24, ny = 30;
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(nx, ny, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.moveTo(nx, ny - 11); ctx.lineTo(nx + 6, ny + 7); ctx.lineTo(nx, ny + 3); ctx.lineTo(nx - 6, ny + 7); ctx.closePath(); ctx.fill();
    ctx.font = 'bold 9px system-ui'; ctx.textAlign = 'center'; ctx.fillText('N', nx, ny - 16 + 30);
  };

  // ---------------------------------------------------------------- interaction
  P._bind = function () {
    const c = this.c;
    const pos = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const pointers = new Map();
    let pinch = null;
    c.addEventListener('wheel', e => {
      e.preventDefault();
      const [sx, sy] = pos(e), [wx, wy] = this.toWorld(sx, sy);
      const f = Math.exp(-e.deltaY * 0.0015);
      this.scale = Math.max(0.15, Math.min(40, this.scale * f));
      const [nx, ny] = this.toWorld(sx, sy);
      this.cx += wx - nx; this.cy += wy - ny;
      this.render();
    }, { passive: false });
    c.addEventListener('pointerdown', e => {
      c.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, pos(e));
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), scale: this.scale };
        this.drag = null; return;
      }
      const [sx, sy] = pos(e);
      this.drag = { sx, sy, cx: this.cx, cy: this.cy, moved: false, button: e.button, shift: e.shiftKey };
      if (this.app && this.app.state.mode === 'move') {
        const [wx, wy] = this.toWorld(sx, sy);
        const t = this.app.pickPlaced(wx, wy);
        if (t) { this.drag.tree = t; this.drag.ox = t.x; this.drag.oy = t.y; }
      }
    });
    c.addEventListener('pointermove', e => {
      const p = pos(e);
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, p);
      if (pinch && pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        this.scale = Math.max(0.15, Math.min(40, pinch.scale * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d));
        this.render(); return;
      }
      if (this.drag) {
        const dx = p[0] - this.drag.sx, dy = p[1] - this.drag.sy;
        if (Math.hypot(dx, dy) > 4) this.drag.moved = true;
        if (this.drag.tree) {
          const [wx, wy] = this.toWorld(p[0], p[1]);
          this.drag.tree.x = wx; this.drag.tree.y = wy; this.render();
        } else if (this.drag.moved) {
          this.cx = this.drag.cx - dx / this.scale; this.cy = this.drag.cy + dy / this.scale; this.render();
        }
        return;
      }
      const [wx, wy] = this.toWorld(p[0], p[1]);
      if (this.app) this.app.onHover(wx, wy);
    });
    const end = e => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = null;
      const d = this.drag; this.drag = null;
      if (!d) return;
      const [sx, sy] = pos(e), [wx, wy] = this.toWorld(sx, sy);
      if (d.tree) { if (d.moved) this.app.onMoved(d.tree, d.ox, d.oy); else this.app.onSelect(d.tree); return; }
      if (!d.moved && this.app && e.type === 'pointerup') this.app.onClick(wx, wy);
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('pointerleave', () => { this.hover = null; if (this.app) this.app.onLeave(); this.render(); });
    c.addEventListener('contextmenu', e => e.preventDefault());
  };

  P.toImage = function () { this._render(); return this.c.toDataURL('image/png'); };

  DT.Map2D = Map2D;
})(typeof window !== 'undefined' ? window : globalThis);
