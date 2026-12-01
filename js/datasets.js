/* Dataset manager. All untrusted filenames, attributes and reports use textContent. */
(function () {
  const DT=window.DT, $=id=>document.getElementById(id);
  let token=null, preview=null, working=false;
  if (DT.realMode) { $('rulesCard').hidden=true; $('litList').closest('details').hidden=true; $('hotList').closest('section').hidden=true; }
  async function api(url, options={}) {
    options.headers={...(options.headers||{}),'X-DTV-Token':token};
    const response=await fetch(url,options);
    let data;
    try {data=await response.json();} catch (_) {throw new Error('Start the Python application with start-windows.bat or run.py to use uploads.');}
    if (!response.ok) throw new Error(data.error||'Request failed');
    return data;
  }
  function invalidate() {preview=null; $('datasetCommit').disabled=true;}
  async function list() {
    const datasets=await api('/api/datasets'); const el=$('datasetList'); el.replaceChildren();
    const metrics=await api('/api/analysis/'+DT.app.state.areaId);
    const metricRow=document.createElement('p');
    metricRow.textContent=metrics.area_m2===null?'Canopy footprint: unknown (no imported crown diameters).':`Derived circular canopy footprint: ${metrics.area_m2.toFixed(1)} m² from ${metrics.known_crown_count}/${metrics.tree_count} trees with crown diameter. Overlap counted once. Partial coverage; not shade or cooling.`;
    el.append(metricRow);
    for (const data of datasets) {
      const row=document.createElement('p');
      row.textContent=`${data.name} · ${data.area} · ${data.category} · ${data.status} · ${data.report.accepted_count} features · ${data.value_origin}`;
      if (data.status==='active') {
        const button=document.createElement('button'); button.className='btn'; button.textContent='Deactivate';
        button.onclick=async()=>{
          button.disabled=true;
          try {await api('/api/datasets/'+data.id,{method:'DELETE'}); await DT.app.refreshDatasets(); await list();}
          catch(e) {$('datasetPreview').textContent=e.message; button.disabled=false;}
        }; row.append(button);
      }
      const detail=document.createElement('details'), title=document.createElement('summary'), report=document.createElement('pre');
      title.textContent='Metadata and processing history'; report.textContent=JSON.stringify(data,null,2); detail.append(title,report);row.append(detail);el.append(row);
    }
  }
  $('manageData').onclick=async()=>{
    $('datasetsDialog').showModal();
    if (!DT.realMode) {$('datasetPreview').textContent='Switch to Real data / Live open data or Offline workspace before importing. Demo data remains separate.'; $('datasetForm').hidden=true;return;}
    try {
      const session=await api('/api/session'); token=session.token;
      $('converterStatus').textContent=session.dwg_converter?'DWG converter detected.':'DWG converter not installed. Install ODA File Converter locally for DWG; DXF, GeoJSON and CSV remain available.';
      await list();
    } catch (e) {$('datasetPreview').textContent=e.message;}
  };
  $('datasetForm').addEventListener('input',invalidate);
  $('datasetForm').onsubmit=async e=>{
    e.preventDefault(); if(working||DT.app.state.busy) return; invalidate(); working=true;
    $('datasetPreview').textContent='Reading, validating and clipping…';
    try {
      const file=$('datasetFile').files[0]; if(!file) return;
      if(file.size>49*1024*1024) throw new Error('Maximum file size: 49 MB. Export the study area first.');
      const options={area:DT.app.state.areaId,category:$('datasetCategory').value,crs:$('datasetCrs').value,
        source:$('datasetSource').value, restrictions:$('datasetRestrictions').value,value_origin:$('datasetOrigin').value,
        mapping:JSON.parse($('datasetMapping').value),layer_map:JSON.parse($('datasetLayers').value),
        x_field:$('datasetX').value,y_field:$('datasetY').value,crs_confirmed:$('datasetConfirmed').checked};
      const form=new FormData();form.append('file',file);form.append('options',JSON.stringify(options));
      preview=await api('/api/preview',{method:'POST',body:form});
      $('datasetPreview').textContent=JSON.stringify(preview.report,null,2);
      $('datasetCommit').disabled=!preview.report.can_commit;
    } catch(e) {$('datasetPreview').textContent=e.message;invalidate();} finally {working=false;}
  };
  $('datasetCommit').onclick=async()=>{
    if(!preview||working||DT.app.state.busy) return;
    if(preview.area!==DT.app.state.areaId) {invalidate();return;}
    working=true;$('datasetCommit').disabled=true;
    try {
      await api('/api/datasets/'+preview.id+'/commit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({confirm:true})});
      await DT.app.refreshDatasets(); await list();
      $('datasetPreview').textContent='Imported. The selected area now uses this dataset. Missing values remain unknown. Originals are retained locally.';invalidate();
    } catch(e) {$('datasetPreview').textContent=e.message;} finally {working=false;}
  };
  $('closeDatasets').onclick=()=>{$('datasetsDialog').close();};
  // Inspect existing trees without replacing the scenario-placement interaction.
  const oldHover=DT.app.onHover;
  DT.app.onHover=function(x,y){
    oldHover(x,y);
    if(!DT.realMode||!DT.app.state.area)return;
    let nearest=null,d=Infinity;
    for(const tree of DT.app.state.area.trees){const distance=Math.hypot(tree.x-x,tree.y-y);if(distance<d){nearest=tree;d=distance;}}
    const canvas=$('map2d');
    canvas.title=nearest&&d<5?`Tree: ${nearest.species||'species unknown'}; height: ${nearest.h??'unknown'} m; crown: ${nearest.crown??'unknown'} m; source: ${nearest.src}; origin: ${nearest.valueOrigin||'source attributes, unverified'}`:'';
  };
})();
