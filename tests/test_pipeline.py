"""Synthetic fixtures only: these are NOT municipal observations."""
import io
import json
from pathlib import Path
import pytest
from pyproj import Transformer
from backend.pipeline import prepare
from backend.server import create_app


def options(**extra):
    return dict(category='trees',area='stadspark',crs='EPSG:28992',source='Synthetic test',crs_confirmed=True,**extra)


def feature(coords=(167100,447700),props=None,typ='Point'):
    return {'type':'Feature','geometry':{'type':typ,'coordinates':coords},'properties':props or {}}


def write(tmp_path, features):
    p=tmp_path/'sample.geojson';p.write_text(json.dumps({'type':'FeatureCollection','features':features}));return p


def test_null_duplicate_outside_and_mapping(tmp_path):
    p=write(tmp_path,[feature(props={'soort':'Oak'}),feature(props={'soort':'Oak'}),feature((100,100))])
    data,report=prepare(p,options())
    assert report['accepted_count']==1 and report['duplicates_removed']==1 and report['outside_count']==1
    assert data['features'][0]['properties']['tree_height_m'] is None
    assert data['features'][0]['properties']['tree_species']=='Oak'
    assert report['can_commit']


def test_crs_wgs84_matches_known_rd(tmp_path):
    xy=Transformer.from_crs(28992,4326,always_xy=True).transform(167100,447700)
    opts=options();opts.pop('crs')
    data,report=prepare(write(tmp_path,[feature(xy)]),opts)
    result=data['features'][0]['geometry']['coordinates']
    assert result==pytest.approx((167100,447700),abs=.01)
    assert report['original_crs']=='EPSG:4326'


def test_invalid_geometry_blocks_commit(tmp_path):
    invalid=feature([[[167000,447600],[167200,447800],[167200,447600],[167000,447800],[167000,447600]]],typ='Polygon')
    opts=options();opts['category']='buildings'
    data,report=prepare(write(tmp_path,[invalid]),opts)
    assert report['invalid_count']==1 and not report['can_commit']


def test_line_crosses_area_is_clipped(tmp_path):
    opts=options();opts['category']='klic'
    data,r=prepare(write(tmp_path,[feature([[166900,447700],[167600,447700]],typ='LineString')]),opts)
    assert data['features'][0]['geometry']['coordinates']==((167000.,447700.),(167500.,447700.))
    assert data['features'][0]['properties']['depth_m'] is None
    assert data['features'][0]['properties']['utility_type']=='unknown'


def test_csv_requires_crs_and_bad_coordinates_block(tmp_path):
    p=tmp_path/'points.csv';p.write_text('x,y\n167100,447700\noops,447700\n')
    opts=options();opts.pop('crs')
    with pytest.raises(ValueError,match='CRS is missing'):prepare(p,opts)
    _,report=prepare(p,options())
    assert report['invalid_count']==1 and not report['can_commit']


def test_mapping_and_zero_missing_are_distinct(tmp_path):
    opts=options(mapping={'tree_height_m':'my_height'})
    data,r=prepare(write(tmp_path,[feature(props={'my_height':12})]),opts)
    assert data['features'][0]['properties']['tree_height_m']==12
    _,r=prepare(write(tmp_path,[feature(props={'my_height':0})]),opts)
    assert not r['can_commit']


def test_dxf_layer_block_transform_and_unknown_depth(tmp_path):
    import ezdxf
    doc=ezdxf.new();doc.units=6
    block=doc.blocks.new('route');block.add_line((0,0),(30,0),dxfattribs={'layer':'GAS'})
    doc.modelspace().add_blockref('route',(167100,447700))
    doc.modelspace().add_text('annotation')
    p=tmp_path/'route.dxf';doc.saveas(p)
    opts=options(layer_map={'GAS':'gas'});opts['category']='klic'
    data,r=prepare(p,opts)
    f=data['features'][0]
    assert f['properties']['utility_type']=='gas' and f['properties']['depth_m'] is None
    assert f['geometry']['coordinates'][0]==(167100,447700)
    assert r['cad']['unsupported_entities']['TEXT']==1


def test_dwg_without_converter_is_clear(tmp_path,monkeypatch):
    from ezdxf.addons import odafc
    monkeypatch.setattr(odafc,'is_installed',lambda:False)
    p=tmp_path/'file.dwg';p.write_bytes(b'AC1032test')
    with pytest.raises(ValueError,match='ODA File Converter'):prepare(p,options())


def test_transaction_replace_remove_and_restart(tmp_path):
    app=create_app(tmp_path/'private');client=app.test_client()
    token=client.get('/api/session').json['token'];headers={'X-DTV-Token':token}
    payload=json.dumps({'type':'FeatureCollection','features':[feature()]}).encode()
    def preview(data=payload):
        return client.post('/api/preview',headers=headers,data={'file':(io.BytesIO(data),'tree.geojson'),'options':json.dumps(options())})
    first=preview().json
    assert len(client.get('/api/areas/stadspark').json[0]['data']['features'])==695
    commit=lambda id:client.post(f'/api/datasets/{id}/commit',headers=headers,json={'confirm':True})
    assert commit(first['id']).status_code==200
    assert preview(b'invalid').status_code==400
    assert client.get('/api/areas/stadspark').json[0]['metadata']['id']==first['id']
    second=preview().json;commit(second['id'])
    assert len(client.get('/api/areas/stadspark').json)==1
    assert len(client.get('/api/areas/valleistraat').json[0]['data']['features'])==277
    restarted=create_app(tmp_path/'private').test_client()
    assert restarted.get('/api/areas/stadspark').json[0]['metadata']['id']==second['id']
    assert client.delete('/api/datasets/'+second['id'],headers=headers).status_code==200
    assert len(client.get('/api/areas/stadspark').json[0]['data']['features'])==695
    assert (tmp_path/'private'/first['id']/'original.geojson').read_bytes()==payload


def test_api_security(tmp_path):
    client=create_app(tmp_path/'private').test_client()
    assert client.post('/api/preview').status_code==403
    assert client.get('/api/session',headers={'Host':'evil.example'}).status_code==403
    assert client.get('/api/session',headers={'Origin':'https://evil.example'}).status_code==403
    assert client.get('/backend/server.py').status_code==404
    assert client.get('/private_data/catalog.json').status_code==404
    assert client.get('/js/../backend/server.py').status_code==404
    assert client.get('/api/areas/stadspark').headers['Cache-Control']=='no-store'


def test_canopy_union_and_missing_data():
    from backend.analysis import canopy_metrics
    data={'metadata':{'category':'trees','id':'synthetic'},'data':{'features':[
        feature(props={'crown_diameter_m':10}),feature(props={'crown_diameter_m':10}),feature(props={'crown_diameter_m':None})]}}
    result=canopy_metrics([data],'stadspark')
    assert result['area_m2']==pytest.approx(3.14159*25,rel=.001)
    assert result['tree_count']==3 and result['known_crown_count']==2
    assert canopy_metrics([],'stadspark')['area_m2'] is None


def test_public_relay_allowlist():
    from backend.public_data import validate_url
    assert validate_url('https://api.pdok.nl/kadaster/bgt/ogc/v1/collections/wegdeel/items?limit=1')
    for url in ['http://127.0.0.1/private','https://api.pdok.nl.evil.example/kadaster/bgt/ogc/v1/',
                'https://user:pass@api.pdok.nl/kadaster/bgt/ogc/v1/', 'https://api.pdok.nl:8080/kadaster/bgt/ogc/v1/',
                'file:///etc/passwd','https://api.pdok.nl/unrelated']:
        with pytest.raises(ValueError):validate_url(url)
