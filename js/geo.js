/* Geometry helpers in RD New (EPSG:28992) metres.
   All map data inside the prototype is kept in RD so distances are in metres. */
(function (root) {
  const DT = (root.DT = root.DT || {});
  const G = (DT.geo = {});

  // ---- RD New <-> WGS84 (approximation after Schreutelkamp & Strang van Hees, ~1 m accuracy) ----
  const X0 = 155000, Y0 = 463000, PHI0 = 52.1551744, LAM0 = 5.38720621;
  const Kp = [[0,1,3235.65389],[2,0,-32.58297],[0,2,-0.2475],[2,1,-0.84978],[0,3,-0.0655],[2,2,-0.01709],[1,0,-0.00738],[4,0,0.0053],[2,3,-0.00039],[4,1,0.00033],[1,1,-0.00012]];
  const Lp = [[1,0,5260.52916],[1,1,105.94684],[1,2,2.45656],[3,0,-0.81885],[1,3,0.05594],[3,1,-0.05607],[0,1,0.01199],[3,2,-0.00256],[1,4,0.00128],[0,2,0.00022],[2,0,-0.00022],[5,0,0.00026]];
  const Rp = [[0,1,190094.945],[1,1,-11832.228],[2,1,-114.221],[0,3,-32.391],[1,0,-0.705],[3,1,-2.34],[1,3,-0.608],[0,2,-0.008],[2,3,0.148]];
  const Sp = [[1,0,309056.544],[0,2,3638.893],[2,0,73.077],[1,2,-157.984],[3,0,59.788],[0,1,0.433],[2,2,-6.439],[1,1,-0.032],[0,4,0.092],[1,4,-0.054]];
  G.rdToWgs = function (x, y) {
    const dx = (x - X0) * 1e-5, dy = (y - Y0) * 1e-5;
    let lat = 0, lon = 0;
    for (const [p, q, c] of Kp) lat += c * Math.pow(dx, p) * Math.pow(dy, q);
    for (const [p, q, c] of Lp) lon += c * Math.pow(dx, p) * Math.pow(dy, q);
    return [PHI0 + lat / 3600, LAM0 + lon / 3600];
  };
  G.wgsToRd = function (lat, lon) {
    const dp = 0.36 * (lat - PHI0), dl = 0.36 * (lon - LAM0);
    let x = 0, y = 0;
    for (const [p, q, c] of Rp) x += c * Math.pow(dp, p) * Math.pow(dl, q);
    for (const [p, q, c] of Sp) y += c * Math.pow(dp, p) * Math.pow(dl, q);
    return [X0 + x, Y0 + y];
  };

  // ---- basic geometry ----
  G.ringArea = function (r) { // signed shoelace area
    let a = 0;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]);
    return a / 2;
  };
  G.polyArea = function (rings) { // first ring outer, rest holes
    let a = 0;
    rings.forEach((r, i) => { a += (i === 0 ? 1 : -1) * Math.abs(G.ringArea(r)); });
    return Math.max(0, a);
  };
  G.centroid = function (ring) {
    let x = 0, y = 0;
    for (const p of ring) { x += p[0]; y += p[1]; }
    return [x / ring.length, y / ring.length];
  };
  G.bboxOf = function (rings) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const r of rings) for (const p of r) {
      if (p[0] < x0) x0 = p[0]; if (p[1] < y0) y0 = p[1];
      if (p[0] > x1) x1 = p[0]; if (p[1] > y1) y1 = p[1];
    }
    return [x0, y0, x1, y1];
  };
  G.pointInRing = function (x, y, r) {
    let inside = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const xi = r[i][0], yi = r[i][1], xj = r[j][0], yj = r[j][1];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  G.pointInPoly = function (x, y, rings) {
    if (!G.pointInRing(x, y, rings[0])) return false;
    for (let i = 1; i < rings.length; i++) if (G.pointInRing(x, y, rings[i])) return false;
    return true;
  };
  G.distPointSeg = function (px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const L2 = dx * dx + dy * dy;
    let t = L2 ? ((px - ax) * dx + (py - ay) * dy) / L2 : 0;
    t = Math.max(0, Math.min(1, t));
    const cx = ax + t * dx, cy = ay + t * dy;
    return Math.hypot(px - cx, py - cy);
  };
  G.distPointLine = function (x, y, coords) {
    let d = Infinity;
    for (let i = 1; i < coords.length; i++) {
      const v = G.distPointSeg(x, y, coords[i - 1][0], coords[i - 1][1], coords[i][0], coords[i][1]);
      if (v < d) d = v;
    }
    return d;
  };
  G.distPointRingEdge = function (x, y, ring) {
    let d = Infinity;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const v = G.distPointSeg(x, y, ring[j][0], ring[j][1], ring[i][0], ring[i][1]);
      if (v < d) d = v;
    }
    return d;
  };
  G.lineLength = function (c) {
    let L = 0;
    for (let i = 1; i < c.length; i++) L += Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]);
    return L;
  };

  // Rectangle clip of a ring (Sutherland-Hodgman)
  G.clipRing = function (ring, b) {
    const [x0, y0, x1, y1] = b;
    let pts = ring;
    const edges = [
      [p => p[0] >= x0, (a, c) => [x0, a[1] + ((x0 - a[0]) / (c[0] - a[0])) * (c[1] - a[1])]],
      [p => p[0] <= x1, (a, c) => [x1, a[1] + ((x1 - a[0]) / (c[0] - a[0])) * (c[1] - a[1])]],
      [p => p[1] >= y0, (a, c) => [a[0] + ((y0 - a[1]) / (c[1] - a[1])) * (c[0] - a[0]), y0]],
      [p => p[1] <= y1, (a, c) => [a[0] + ((y1 - a[1]) / (c[1] - a[1])) * (c[0] - a[0]), y1]],
    ];
    for (const [ins, isect] of edges) {
      const out = [];
      for (let i = 0; i < pts.length; i++) {
        const cur = pts[i], prev = pts[(i + pts.length - 1) % pts.length];
        if (ins(cur)) { if (!ins(prev)) out.push(isect(prev, cur)); out.push(cur); }
        else if (ins(prev)) out.push(isect(prev, cur));
      }
      pts = out;
      if (!pts.length) break;
    }
    return pts;
  };
  // Clip a polyline to a rectangle by sampling (good enough for display & rules)
  G.clipLine = function (coords, b) {
    const out = []; let cur = [];
    const inside = p => p[0] >= b[0] && p[0] <= b[2] && p[1] >= b[1] && p[1] <= b[3];
    for (let i = 0; i < coords.length; i++) {
      const p = coords[i];
      if (inside(p)) cur.push(p);
      else { if (cur.length > 1) out.push(cur); cur = []; }
    }
    if (cur.length > 1) out.push(cur);
    return out;
  };

  // Douglas-Peucker
  G.simplify = function (pts, eps) {
    if (pts.length < 3) return pts;
    let dmax = 0, idx = 0;
    const a = pts[0], b = pts[pts.length - 1];
    for (let i = 1; i < pts.length - 1; i++) {
      const d = G.distPointSeg(pts[i][0], pts[i][1], a[0], a[1], b[0], b[1]);
      if (d > dmax) { dmax = d; idx = i; }
    }
    if (dmax > eps) return G.simplify(pts.slice(0, idx + 1), eps).slice(0, -1).concat(G.simplify(pts.slice(idx), eps));
    return [a, b];
  };
  G.simplifyRing = function (ring, eps) {
    if (ring.length <= 6) return ring;
    const h = Math.floor(ring.length / 2);
    const s = G.simplify(ring.slice(0, h + 1), eps).slice(0, -1).concat(G.simplify(ring.slice(h).concat([ring[0]]), eps).slice(0, -1));
    return s.length >= 3 ? s : ring;
  };

  // Buffer a polyline into quads (one per segment) - used for example geometry
  G.bufferLine = function (coords, half) {
    const polys = [];
    for (let i = 1; i < coords.length; i++) {
      const [ax, ay] = coords[i - 1], [bx, by] = coords[i];
      const L = Math.hypot(bx - ax, by - ay) || 1;
      const nx = (-(by - ay) / L) * half, ny = ((bx - ax) / L) * half;
      const ex = ((bx - ax) / L) * Math.min(half, 0.5), ey = ((by - ay) / L) * Math.min(half, 0.5);
      polys.push([[[ax + nx - ex, ay + ny - ey], [bx + nx + ex, by + ny + ey], [bx - nx + ex, by - ny + ey], [ax - nx - ex, ay - ny - ey]]]);
    }
    return polys;
  };
  G.offsetLine = function (coords, off) {
    return coords.map((p, i) => {
      const a = coords[Math.max(0, i - 1)], b = coords[Math.min(coords.length - 1, i + 1)];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [p[0] - ((b[1] - a[1]) / L) * off, p[1] + ((b[0] - a[0]) / L) * off];
    });
  };
  G.circle = function (x, y, r, n) {
    n = n || 24;
    const ring = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; ring.push([x + r * Math.cos(a), y + r * Math.sin(a)]); }
    return ring;
  };

  // Principal axis of a polygon (for example cable routes along footpaths)
  G.principalAxis = function (ring) {
    const [cx, cy] = G.centroid(ring);
    let sxx = 0, syy = 0, sxy = 0;
    for (const p of ring) { const dx = p[0] - cx, dy = p[1] - cy; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
    const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    const ux = Math.cos(ang), uy = Math.sin(ang);
    let tmin = Infinity, tmax = -Infinity, wmin = Infinity, wmax = -Infinity;
    for (const p of ring) {
      const t = (p[0] - cx) * ux + (p[1] - cy) * uy, w = -(p[0] - cx) * uy + (p[1] - cy) * ux;
      tmin = Math.min(tmin, t); tmax = Math.max(tmax, t); wmin = Math.min(wmin, w); wmax = Math.max(wmax, w);
    }
    return { cx, cy, ux, uy, tmin, tmax, width: wmax - wmin, wmid: (wmax + wmin) / 2 };
  };

  // Seeded random so example data is the same every time
  G.rng = function (seed) {
    let s = seed >>> 0 || 1;
    return function () { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1e6) / 1e6; };
  };

  // ---- raster helpers ----
  // Grid object: origin bottom-left (x0,y0), cell size cs, width w, height h; row 0 = south
  G.makeGrid = function (bbox, cs) {
    const w = Math.ceil((bbox[2] - bbox[0]) / cs), h = Math.ceil((bbox[3] - bbox[1]) / cs);
    return { x0: bbox[0], y0: bbox[1], cs, w, h, n: w * h };
  };
  G.cellOf = function (g, x, y) {
    const i = Math.floor((x - g.x0) / g.cs), j = Math.floor((y - g.y0) / g.cs);
    if (i < 0 || j < 0 || i >= g.w || j >= g.h) return -1;
    return j * g.w + i;
  };
  // Scanline fill of polygon rings (even-odd) into typed array
  G.fillPoly = function (g, arr, rings, value) {
    const bb = G.bboxOf(rings);
    const j0 = Math.max(0, Math.floor((bb[1] - g.y0) / g.cs)), j1 = Math.min(g.h - 1, Math.floor((bb[3] - g.y0) / g.cs));
    const xs = [];
    for (let j = j0; j <= j1; j++) {
      const y = g.y0 + (j + 0.5) * g.cs;
      xs.length = 0;
      for (const r of rings) {
        for (let a = 0, b = r.length - 1; a < r.length; b = a++) {
          const ya = r[a][1], yb = r[b][1];
          if ((ya > y) !== (yb > y)) xs.push(r[a][0] + ((y - ya) / (yb - ya)) * (r[b][0] - r[a][0]));
        }
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        let i0 = Math.ceil((xs[k] - g.x0) / g.cs - 0.5), i1 = Math.floor((xs[k + 1] - g.x0) / g.cs - 0.5);
        i0 = Math.max(0, i0); i1 = Math.min(g.w - 1, i1);
        const base = j * g.w;
        for (let i = i0; i <= i1; i++) arr[base + i] = value;
      }
    }
  };
  G.drawLine = function (g, arr, coords, value) {
    for (let k = 1; k < coords.length; k++) {
      const [ax, ay] = coords[k - 1], [bx, by] = coords[k];
      const L = Math.hypot(bx - ax, by - ay), steps = Math.max(1, Math.ceil(L / (g.cs * 0.5)));
      for (let s = 0; s <= steps; s++) {
        const c = G.cellOf(g, ax + ((bx - ax) * s) / steps, ay + ((by - ay) * s) / steps);
        if (c >= 0) arr[c] = value;
      }
    }
  };
  // Exact Euclidean distance transform (Felzenszwalb & Huttenlocher). mask: 1 = feature.
  // Returns Float32Array distances in metres.
  G.edt = function (g, mask) {
    const INF = 1e20, w = g.w, h = g.h;
    const f = new Float64Array(Math.max(w, h)), d = new Float64Array(Math.max(w, h));
    const v = new Int32Array(Math.max(w, h)), z = new Float64Array(Math.max(w, h) + 1);
    const tmp = new Float64Array(w * h);
    for (let i = 0; i < w * h; i++) tmp[i] = mask[i] ? 0 : INF;
    function dt1(n) {
      let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
      for (let q = 1; q < n; q++) {
        let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
        while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
        k++; v[k] = q; z[k] = s; z[k + 1] = INF;
      }
      k = 0;
      for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
    }
    for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = tmp[y * w + x]; dt1(h); for (let y = 0; y < h; y++) tmp[y * w + x] = d[y]; }
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = tmp[y * w + x]; dt1(w); for (let x = 0; x < w; x++) out[y * w + x] = Math.sqrt(d[x]) * g.cs; }
    return out;
  };
  // Summed area table for fast box sums
  G.sat = function (g, arr) {
    const w = g.w, h = g.h, s = new Float64Array((w + 1) * (h + 1));
    for (let j = 0; j < h; j++) {
      let row = 0;
      for (let i = 0; i < w; i++) { row += arr[j * w + i]; s[(j + 1) * (w + 1) + i + 1] = s[j * (w + 1) + i + 1] + row; }
    }
    return s;
  };
  G.satSum = function (g, s, i0, j0, i1, j1) { // inclusive cell indices, clamped
    i0 = Math.max(0, i0); j0 = Math.max(0, j0); i1 = Math.min(g.w - 1, i1); j1 = Math.min(g.h - 1, j1);
    if (i1 < i0 || j1 < j0) return 0;
    const W = g.w + 1;
    return s[(j1 + 1) * W + i1 + 1] - s[j0 * W + i1 + 1] - s[(j1 + 1) * W + i0] + s[j0 * W + i0];
  };

  // ---- sun position (NOAA simplified) ----
  G.sunPosition = function (date, lat, lon) {
    const rad = Math.PI / 180;
    const start = Date.UTC(date.getUTCFullYear(), 0, 0);
    const doy = Math.floor((date.getTime() - start) / 86400000);
    const hour = date.getUTCHours() + date.getUTCMinutes() / 60;
    const gamma = ((2 * Math.PI) / 365) * (doy - 1 + (hour - 12) / 24);
    const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(gamma) - 0.032077 * Math.sin(gamma) - 0.014615 * Math.cos(2 * gamma) - 0.040849 * Math.sin(2 * gamma));
    const decl = 0.006918 - 0.399912 * Math.cos(gamma) + 0.070257 * Math.sin(gamma) - 0.006758 * Math.cos(2 * gamma) + 0.000907 * Math.sin(2 * gamma) - 0.002697 * Math.cos(3 * gamma) + 0.00148 * Math.sin(3 * gamma);
    const tst = hour * 60 + eqt + 4 * lon;
    const ha = (tst / 4 - 180) * rad;
    const cosZen = Math.sin(lat * rad) * Math.sin(decl) + Math.cos(lat * rad) * Math.cos(decl) * Math.cos(ha);
    const zen = Math.acos(Math.max(-1, Math.min(1, cosZen)));
    const elev = 90 - zen / rad;
    let az = Math.acos(Math.max(-1, Math.min(1, (Math.sin(lat * rad) * Math.cos(zen) - Math.sin(decl)) / (Math.cos(lat * rad) * Math.sin(zen))))) / rad;
    az = ha > 0 ? (az + 180) % 360 : (540 - az) % 360; // degrees clockwise from north
    return { elevation: elev, azimuth: az };
  };
  // Local summer time in NL = UTC+2
  G.sunForHour = function (month, day, hourLocal) {
    const d = new Date(Date.UTC(2026, month - 1, day, Math.floor(hourLocal) - 2, Math.round((hourLocal % 1) * 60)));
    return G.sunPosition(d, 52.03, 5.55);
  };
})(typeof window !== 'undefined' ? window : globalThis);
