/* Export to PDF via the browser's print dialog ("Save as PDF"). No external library needed. */
(function () {
  const DT = window.DT;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

  function mapImage(app) {
    const st = app.state, bm = st.basemap;
    try { return app.map.toImage(); }
    catch (e) {
      // background tiles may block export (cross-origin); render again without them
      st.basemap = 'none';
      try { return app.map.toImage(); } catch (e2) { return null; } finally { st.basemap = bm; app.map.render(); }
    }
  }

  DT.report = {
    exportPdf(app) {
      const st = app.state, a = st.area, t = DT.t;
      if (!a) return;
      if (DT.realMode) { alert('Report export is disabled in real-data mode: imported datasets may be restricted and the original report contains unvalidated simulated metrics.'); return; }
      const wasDisplay = st.display;
      if (wasDisplay !== '2d') app.setDisplay('2d');
      const img2d = mapImage(app);
      let img3d = null;
      try { app.view3d.resize(); img3d = app.view3d.toImage(); } catch (e) { img3d = null; }
      if (wasDisplay !== '2d') app.setDisplay(wasDisplay);
      const s = st.lastSummary || {};
      const src = k => {
        const v = a.sources[k] || 'example';
        return ({ bgt: t('d_real') + ' - ' + t('src_bgt'), '3dbag': t('d_real') + ' - ' + t('src_3dbag'), osm: t('d_osm'), import: t('d_import'), none: t('src_none') })[v] || t('d_example');
      };
      const rules = DT.config.rules;
      const sgn = v => (v > 0 ? '+' : '') + (v || 0).toFixed(1);
      const html = `
        <h1>${esc(t('report_title'))}</h1>
        <div>${esc(t('area'))}: <b>${esc(t(a.id))}</b> · ${esc(t('report_date'))}: ${new Date().toLocaleString(DT.lang === 'nl' ? 'nl-NL' : 'en-GB')} · ${esc(t('hour'))}: ${st.hour}:00 · ${esc(t('year'))}: ${st.year}</div>
        <div class="warnbox"><b>${esc(t('proto'))}.</b> ${esc(t('indicative'))}. ${a.sources.klic === 'example' ? esc(t('klic_banner')) : ''}</div>
        ${img2d ? `<img src="${img2d}" alt="map">` : `<p>${esc(t('no_print'))}</p>`}
        <h2>${esc(t('summary'))} (${esc(t('indicative'))})</h2>
        <table>
          <tr><td>${esc(t('s_trees'))}</td><td>${s.trees || 0} (${esc(t('g_green'))} ${s.byLevel ? s.byLevel.green : 0}, ${esc(t('g_orange'))} ${s.byLevel ? s.byLevel.orange : 0}, ${esc(t('g_red'))} ${s.byLevel ? s.byLevel.red : 0})</td></tr>
          <tr><td>${esc(t('s_shade'))}</td><td>${Math.round(s.extraShadeM2 || 0)} m²</td></tr>
          <tr><td>${esc(t('s_paved'))}</td><td>${(s.pavedRemovedM2 || 0).toFixed(1)} m²</td></tr>
          <tr><td>${esc(t('s_parking'))}</td><td>${s.parkingRemovedN || 0}</td></tr>
          <tr><td>${esc(t('s_barrier'))}</td><td>${s.rootBarriers || 0}</td></tr>
          <tr><td>${esc(t('s_pet_area'))}</td><td>${sgn(s.petChangeArea)} °C</td></tr>
          <tr><td>${esc(t('s_pet_local'))}</td><td>${sgn(s.petChangeLocal)} °C</td></tr>
          <tr><td>${esc(t('s_strong'))}</td><td>${(s.strongBefore || 0).toFixed(0)}% → ${(s.strongAfter || 0).toFixed(0)}%</td></tr>
        </table>
        <h2>${esc(t('placed_list'))}</h2>
        <table><tr><th>${t('col_nr')}</th><th>${t('col_xy')}</th><th>${t('col_size')}</th><th>${t('col_species')}</th><th>${t('col_verdict')}</th><th>${t('col_reasons')}</th></tr>
        ${st.placed.map((p, i) => {
          const rs = (p.reasons || []).filter(r => r.level === 'red' || r.level === 'orange').slice(0, 4);
          const sp = DT.config.species.find(q => q.id === p.species);
          return `<tr><td>${i + 1}</td><td>${p.x.toFixed(1)}, ${p.y.toFixed(1)}</td><td>${esc(t(p.size))}</td><td>${esc(sp ? (DT.lang === 'nl' ? sp.nl : sp.name) : '-')}</td><td style="color:${DT.LEVEL_COLOR[p.level]}"><b>${esc(t(p.level === 'green' ? 'g_green' : p.level === 'orange' ? 'g_orange' : 'g_red'))}</b></td><td>${rs.map(r => esc(DT.msg(r))).join('<br>') || '-'}</td></tr>`;
        }).join('') || `<tr><td colspan="6">-</td></tr>`}
        </table>
        ${img3d ? `<h2 class="pb">${esc(t('view3d'))}</h2><img src="${img3d}" alt="3D">` : ''}
        <h2 class="pb">${esc(t('rules'))}</h2>
        <p>${esc(t('rules_note'))}</p>
        <table><tr><th></th><th>${t('small')}</th><th>${t('medium')}</th><th>${t('large')}</th><th></th></tr>
        ${Object.keys(rules).map(k => `<tr><td>${esc(t('rule_' + k))}</td><td>${rules[k].small}</td><td>${rules[k].medium}</td><td>${rules[k].large}</td><td>${esc(rules[k].unit)}</td></tr>`).join('')}
        </table>
        <h2>${esc(t('data_notes'))}</h2>
        <table>
          ${['surfaces', 'buildings', 'trees', 'lights', 'klic', 'soil'].map(k => `<tr><td>${esc(t('l_' + k))}</td><td>${esc(src(k))}</td></tr>`).join('')}
          <tr><td>${esc(t('l_heat'))}</td><td>${esc(t('d_model'))}</td></tr>
        </table>
        <ul>${t('notes_list').map(n => `<li>${esc(n)}</li>`).join('')}${(a.notes || []).map(n => `<li>${esc(n)}</li>`).join('')}</ul>
        <p>${esc(st.attribution || '')}</p>
        <h2>${esc(t('lit'))}</h2>
        <ul>${DT.config.literature.map(l => `<li>${esc(l.ref)} - ${esc(l.finding)} <i>(${esc(t('verified'))}: ${esc(l.verified)})</i></li>`).join('')}</ul>`;
      document.getElementById('report').innerHTML = html;
      try { window.print(); } catch (e) { const b = document.getElementById('banners'); if (b) b.insertAdjacentHTML('beforeend', '<div class="banner warn">' + esc(t('no_print')) + '</div>'); }
    },
  };
})();
