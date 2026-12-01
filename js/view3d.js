/* 3D view: a small dependency-free perspective renderer on a 2D canvas (painter's algorithm).
   Shows the selected area only: buildings (3DBAG heights), ground surfaces, existing and placed trees,
   and optionally the underground cables and pipes at their (example) depth. */
(function (root) {
  const DT = (root.DT = root.DT || {});
  const G = DT.geo, CLS = DT.data.CLS;

  function View3D(canvas, app) {
    this.c = canvas; this.ctx = canvas.getContext('2d'); this.app = app;
    this.yaw = -0.6; this.pitch = 0.75; this.dist = 500; this.tx = 0; this.ty = 0; this.underground = false;
    this._bind();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => this.resize()) : null;
    if (ro) ro.observe(canvas.parentElement); else window.addEventListener('resize', () => this.resize());
    this.w = 0; this.h = 0;
  }
  const P = View3D.prototype;
  P.resize = function () {
    const r = this.c.parentElement.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    this.w = Math.max(50, r.width); this.h = Math.max(50, r.height); this.dpr = dpr;
    this.c.width = Math.round(this.w * dpr); this.c.height = Math.round(this.h * dpr);
    this.c.style.width = this.w + 'px'; this.c.style.height = this.h + 'px';
    this.render();
  };
  P.reset = function (bbox) {
    this.tx = (bbox[0] + bbox[2]) / 2; this.ty = (bbox[1] + bbox[3]) / 2;
    this.dist = Math.max(bbox[2] - bbox[0], bbox[3] - bbox[1]) * 1.1;
    this.yaw = -0.6; this.pitch = 0.75; this.render();
  };
  P.setArea = function (area) { this.area = area; this.ground = null; };

  P.camera = function () {
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const ex = this.tx - Math.sin(this.yaw) * cp * this.dist, ey = this.ty - Math.cos(this.yaw) * cp * this.dist, ez = sp * this.dist;
    let fx = this.tx - ex, fy = this.ty - ey, fz = -ez; const fl = Math.hypot(fx, fy, fz); fx /= fl; fy /= fl; fz /= fl;
    let rx = fy, ry = -fx, rz = 0; const rl = Math.hypot(rx, ry) || 1; rx /= rl; ry /= rl;
    const ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx;
    return { ex, ey, ez, fx, fy, fz, rx, ry, rz, ux, uy, uz, focal: Math.min(this.w, this.h) * 1.1 };
  };
  function proj(cam, w, h, x, y, z) {
    const vx = x - cam.ex, vy = y - cam.ey, vz = z - cam.ez;
    const zc = vx * cam.fx + vy * cam.fy + vz * cam.fz;
    if (zc < 1) return null;
    const xc = vx * cam.rx + vy * cam.ry + vz * cam.rz, yc = vx * cam.ux + vy * cam.uy + vz * cam.uz;
    return [w / 2 + (cam.focal * xc) / zc, h / 2 - (cam.focal * yc) / zc, zc];
  }
  function shadeHex(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, Math.round(((n >> 16) & 255) * f)), g = Math.min(255, Math.round(((n >> 8) & 255) * f)), b = Math.min(255, Math.round((n & 255) * f));
    return `rgb(${r},${g},${b})`;
  }

  P.render = function () {
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => { this._raf = null; this._render(); });
  };
  P._render = function () {
    if (!this.w || !this.h) return;
    const ctx = this.ctx, area = this.area, st = this.app && this.app.state;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const sky = ctx.createLinearGradient(0, 0, 0, this.h);
    sky.addColorStop(0, '#cfe3f3'); sky.addColorStop(1, '#f3f6f8');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, this.w, this.h);
    if (!area || !st) return;
    const cam = this.camera(), W = this.w, H = this.h;
    const sunAz = st.heatAfter ? (st.heatAfter.sun.azimuth * Math.PI) / 180 : 3.7;
    const items = [];

    // underground lines first (seen through a transparent ground)
    if (this.underground && st.layers.klic) {
      for (const k of area.klic) {
        if (DT.realMode && k.depth == null) continue; // Never invent an underground elevation.
        const z = -(k.depth != null ? k.depth : 1);
        const pts = k.coords.map(p => proj(cam, W, H, p[0], p[1], z));
        if (pts.some(p => !p)) continue;
        ctx.strokeStyle = DT.KLIC_COLOR[k.type] || '#666'; ctx.lineWidth = 2.5;
        ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
      }
    }
    // ground surfaces
    ctx.globalAlpha = this.underground ? 0.45 : 1;
    const heat = st.layers.heat && st.heatAfter && st.view !== 'before' ? st.heatAfter : (st.layers.heat && st.view === 'before' ? st.heatBefore : null);
    for (const s of st.layers.surfaces ? area.surfaces : []) {
      let col = DT.CLS_COLOR[s.cls] || '#ddd';
      if (heat) {
        const [cx, cy] = G.centroid(s.rings[0]);
        const c = G.cellOf(heat.hg, cx, cy);
        if (c >= 0 && !isNaN(heat.score[c])) { const pc = DT.petColor(DT.model.pet(heat.score[c])); col = `rgb(${pc[0]},${pc[1]},${pc[2]})`; }
      }
      ctx.fillStyle = col;
      ctx.beginPath();
      let ok = true;
      for (const r of s.rings) {
        r.forEach((p, i) => { const q = proj(cam, W, H, p[0], p[1], 0); if (!q) { ok = false; return; } if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
        ctx.closePath();
      }
      if (ok) ctx.fill('evenodd');
    }
    ctx.globalAlpha = 1;
    // pits (removal) on the ground
    for (const t of (st.placedVisible || st.placed)) if (t.suggest && t.suggest.pit) {
      const ring = G.circle(t.suggest.pit.x, t.suggest.pit.y, t.suggest.pit.r, 20).map(p => proj(cam, W, H, p[0], p[1], 0.05));
      if (ring.some(p => !p)) continue;
      ctx.strokeStyle = '#b71c1c'; ctx.lineWidth = 2; ctx.setLineDash([5, 3]);
      ctx.beginPath(); ring.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
    }

    // buildings: walls and roofs as sortable faces
    for (const b of st.layers.buildings ? area.buildings : []) {
      for (const ring of b.rings) {
        const n = ring.length;
        const cw = G.ringArea(ring) < 0;
        for (let i = 0; i < n; i++) {
          const a = ring[i], c = ring[(i + 1) % n];
          let nx = c[1] - a[1], ny = -(c[0] - a[0]); if (cw) { nx = -nx; ny = -ny; }
          const mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2;
          if ((mx - cam.ex) * nx + (my - cam.ey) * ny > 0) continue; // back face
          const p1 = proj(cam, W, H, a[0], a[1], 0), p2 = proj(cam, W, H, c[0], c[1], 0), p3 = proj(cam, W, H, c[0], c[1], b.h), p4 = proj(cam, W, H, a[0], a[1], b.h);
          if (!p1 || !p2 || !p3 || !p4) continue;
          const nl = Math.hypot(nx, ny) || 1;
          const light = 0.72 + 0.28 * ((nx / nl) * Math.sin(sunAz) + (ny / nl) * Math.cos(sunAz));
          items.push({ z: (p1[2] + p2[2] + p3[2] + p4[2]) / 4, poly: [p1, p2, p3, p4], fill: shadeHex(b.src === 'example' ? '#c9c2b6' : '#d8d1c6', light), stroke: 'rgba(80,70,60,0.35)' });
        }
      }
      const roof = b.rings[0].map(p => proj(cam, W, H, p[0], p[1], b.h));
      if (roof.every(Boolean)) items.push({ z: roof.reduce((s, p) => s + p[2], 0) / roof.length - 0.5, poly: roof, fill: b.hReal ? '#9e8f84' : '#b0a89e', stroke: 'rgba(60,50,40,0.4)' });
    }
    // trees
    const addTree = (x, y, crown, h, bottom, color, ring) => {
      if (!(crown > 0 && h > 0)) {
        const mark=proj(cam,W,H,x,y,0);
        if (mark) items.push({z:mark[2], marker:mark});
        return;
      }
      const base = proj(cam, W, H, x, y, 0), top = proj(cam, W, H, x, y, bottom);
      const cz = bottom + (h - bottom) / 2;
      const c = proj(cam, W, H, x, y, cz);
      if (!base || !top || !c) return;
      const rx = (cam.focal * crown / 2) / c[2], ry = (cam.focal * Math.max(1, (h - bottom) / 2)) / c[2] * (0.55 + 0.45 * Math.cos(this.pitch));
      items.push({ z: c[2], tree: { base, top, c, rx, ry, color, ring } });
    };
    for (const t of st.layers.trees ? area.trees : []) addTree(t.x, t.y, t.crown, t.h, Math.min(3, t.h * 0.3), t.src === 'example' ? [76, 140, 74] : [52, 120, 60]);
    for (const t of (st.placedVisible || st.placed)) { const a = DT.model.treeAtYear(t, st.year); addTree(t.x, t.y, a.crown, a.h, a.bottom, [80, 170, 70], DT.LEVEL_COLOR[t.level]); }
    // streetlights as thin poles
    for (const l of st.layers.lights ? area.lights : []) {
      if (DT.realMode) {const mark=proj(cam,W,H,l.x,l.y,0); if(mark)items.push({z:mark[2],marker:mark}); continue;}
      const a = proj(cam, W, H, l.x, l.y, 0), b = proj(cam, W, H, l.x, l.y, 6);
      if (a && b) items.push({ z: (a[2] + b[2]) / 2, pole: [a, b] });
    }

    items.sort((p, q) => q.z - p.z);
    for (const it of items) {
      if (it.poly) {
        ctx.fillStyle = it.fill; ctx.strokeStyle = it.stroke; ctx.lineWidth = 0.6;
        ctx.beginPath(); it.poly.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (it.tree) {
        const t = it.tree;
        if (t.ring) { ctx.strokeStyle = t.ring; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(t.base[0], t.base[1], t.rx * 0.6, t.rx * 0.6 * Math.sin(this.pitch), 0, 0, Math.PI * 2); ctx.stroke(); }
        ctx.strokeStyle = '#5d4037'; ctx.lineWidth = Math.max(1, t.rx * 0.12);
        ctx.beginPath(); ctx.moveTo(t.base[0], t.base[1]); ctx.lineTo(t.top[0], t.top[1]); ctx.stroke();
        const gr = ctx.createRadialGradient(t.c[0] - t.rx * 0.35, t.c[1] - t.ry * 0.4, t.rx * 0.1, t.c[0], t.c[1], Math.max(t.rx, t.ry));
        const [r, g, b] = t.color;
        gr.addColorStop(0, `rgba(${r + 50},${g + 50},${b + 40},0.95)`); gr.addColorStop(1, `rgba(${r - 30},${g - 40},${b - 30},0.95)`);
        ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(t.c[0], t.c[1], Math.max(1, t.rx), Math.max(1, t.ry), 0, 0, Math.PI * 2); ctx.fill();
      } else if (it.marker) {
        ctx.fillStyle='#387d43'; ctx.fillRect(it.marker[0]-3,it.marker[1]-3,6,6);
      } else if (it.pole) {
        ctx.strokeStyle = '#444'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(it.pole[0][0], it.pole[0][1]); ctx.lineTo(it.pole[1][0], it.pole[1][1]); ctx.stroke();
        ctx.fillStyle = '#ffd400'; ctx.beginPath(); ctx.arc(it.pole[1][0], it.pole[1][1], 2.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.font = '11px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    ctx.fillText(DT.t('help3d'), 10, this.h - 8);
  };

  P._bind = function () {
    const c = this.c; let d = null;
    c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); d = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey }; });
    c.addEventListener('pointermove', e => {
      if (!d) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY;
      if (d.pan) {
        const s = this.dist / 700;
        this.tx -= (dx * Math.cos(this.yaw) + dy * Math.sin(this.yaw)) * s;
        this.ty -= (-dx * Math.sin(this.yaw) + dy * Math.cos(this.yaw)) * s;
      } else { this.yaw += dx * 0.008; this.pitch = Math.max(0.12, Math.min(1.5, this.pitch + dy * 0.006)); }
      this.render();
    });
    const up = () => { d = null; };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', e => { e.preventDefault(); this.dist = Math.max(40, Math.min(3000, this.dist * Math.exp(e.deltaY * 0.0012))); this.render(); }, { passive: false });
    c.addEventListener('contextmenu', e => e.preventDefault());
  };
  P.toImage = function () { this._render(); return this.c.toDataURL('image/png'); };
  DT.View3D = View3D;
})(typeof window !== 'undefined' ? window : globalThis);
