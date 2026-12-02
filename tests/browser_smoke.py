"""Optional UI smoke test. pip install playwright; playwright install chromium.
Uses bundled public trees plus synthetic uploads and a temporary private store.
Set DTV_CHROMIUM to a known local Chromium executable when required.
"""
import json
import os
import tempfile
import threading
import time
from pathlib import Path
from werkzeug.serving import make_server
from playwright.sync_api import sync_playwright
from backend.server import create_app

with tempfile.TemporaryDirectory() as temp:
    server=make_server('127.0.0.1',8765,create_app(Path(temp)/'private'),threaded=True)
    thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
    with sync_playwright() as p:
        opts={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage']}
        if os.environ.get('DTV_CHROMIUM'):opts['executable_path']=os.environ['DTV_CHROMIUM']
        browser=p.chromium.launch(**opts)
        page=browser.new_page(viewport={'width':1500,'height':1000});errors=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        start=time.perf_counter();page.goto('http://127.0.0.1:8765/?offline=1')
        page.wait_for_function('window.DT && DT.state.area && !DT.state.busy')
        print('Offline startup seconds',round(time.perf_counter()-start,2))
        assert page.evaluate('DT.realMode && DT.state.area.trees.length===695')
        page.click('#manageData');page.wait_for_selector('#converterStatus:has-text("converter")')
        fixture=Path(temp)/'synthetic.geojson'
        fixture.write_text(json.dumps({'type':'FeatureCollection','features':[
            {'type':'Feature','geometry':{'type':'Point','coordinates':[167100,447700]},'properties':{'soort':'Synthetic oak'}}]}))
        page.set_input_files('#datasetFile',str(fixture));page.select_option('#datasetCategory','trees')
        page.fill('#datasetSource','Synthetic UI test');page.select_option('#datasetCrs','EPSG:28992')
        page.check('#datasetConfirmed');page.click('button[type=submit]')
        page.wait_for_function('!document.getElementById("datasetCommit").disabled')
        assert 'accepted_count' in page.inner_text('#datasetPreview')
        page.click('#datasetCommit');page.wait_for_function('DT.state.area.trees.length===1 && !DT.state.busy')
        assert page.evaluate('DT.state.area.trees[0].h===null && DT.state.area.trees[0].crown===null')
        page.click('#closeDatasets');page.click('[data-display="3d"]');page.screenshot(path=str(Path(temp)/'3d.png'))
        page.click('[data-display="2d"]');page.click('[data-area="valleistraat"]')
        page.wait_for_function('!DT.state.busy && DT.state.area.id==="valleistraat"')
        assert page.evaluate('DT.state.area.trees.length===277')
        page.click('[data-area="stadspark"]');page.wait_for_function('!DT.state.busy && DT.state.area.id==="stadspark"')
        assert page.evaluate('DT.state.area.trees.length===1')
        page.reload();page.wait_for_function('!DT.state.busy && DT.state.area')
        assert page.evaluate('DT.state.area.trees.length===1')
        page.click('#manageData');page.get_by_role('button',name='Deactivate',exact=True).click()
        page.wait_for_function('DT.state.area.trees.length===695 && !DT.state.busy')
        # CAD UI path: generate a labelled synthetic DXF, never a real utility asset.
        import ezdxf
        drawing=ezdxf.new();drawing.units=6
        drawing.modelspace().add_line((167000,447700),(167200,447700),dxfattribs={'layer':'TEST_GAS'})
        cad=Path(temp)/'synthetic.dxf';drawing.saveas(cad)
        page.set_input_files('#datasetFile',str(cad));page.select_option('#datasetCategory','klic')
        page.fill('#datasetSource','Synthetic CAD test');page.select_option('#datasetCrs','EPSG:28992');page.check('#datasetConfirmed')
        page.get_by_text('Field mapping, units and CAD layers',exact=True).click()
        page.fill('#datasetLayers','{"TEST_GAS":"gas"}');page.click('button[type=submit]')
        page.wait_for_function('!document.getElementById("datasetCommit").disabled');page.click('#datasetCommit')
        page.wait_for_function('DT.state.area.klic.length===1 && !DT.state.busy')
        assert page.evaluate('DT.state.area.klic[0].type==="gas" && DT.state.area.klic[0].depth===null')
        page.click('#closeDatasets');page.click('[data-display="3d"]');page.check('#ugChk')
        page.screenshot(path=str(Path(temp)/'unknown-depth.png'))
        assert not errors,errors
        print('UI PASS: preview, confirm, unknown dimensions, 2D/3D, area isolation, reload, deactivation; no page errors')
        browser.close()
    server.shutdown()
