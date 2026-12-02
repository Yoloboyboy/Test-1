"""Release inventory integrity and effective-default behavior."""
import gzip
import json
from backend.bundled import DATA, tree_default, effective_datasets
from backend.pipeline import AREAS
from backend.server import create_app


def test_shared_inventory_and_mappings():
    with gzip.open(DATA/'bomen.geojson.gz','rt',encoding='utf-8') as stream:
        full=json.load(stream)
    assert len(full['features'])==31335
    assert all('f9' not in f['properties'] for f in full['features'])
    for area,count in [('stadspark',695),('valleistraat',277)]:
        bundle=tree_default(area)
        assert len(bundle['data']['features'])==count
        xmin,ymin,xmax,ymax=AREAS[area]
        for f in bundle['data']['features']:
            x,y=f['geometry']['coordinates'];p=f['properties']
            assert xmin<=x<=xmax and ymin<=y<=ymax
            assert 'f9' not in f['source_properties']
            assert p['tree_height_m'] is None and p['crown_diameter_m'] is None
            assert p['trunk_diameter_cm'] is None
            assert p['height_class']==f['source_properties']['f5']
            assert p['tree_species']==(f['source_properties']['f2'] if f['source_properties']['f2']!='Niet ingevuld' else None)
            if f['source_properties']['f3']=='0':assert p['planting_year'] is None


def test_effective_data_and_missing_canopy(tmp_path):
    client=create_app(tmp_path).test_client()
    for area,count in [('stadspark',695),('valleistraat',277)]:
        result=client.get('/api/areas/'+area).json
        assert len(result)==1 and result[0]['metadata']['status']=='bundled'
        analysis=client.get('/api/analysis/'+area).json
        assert analysis['tree_count']==count
        assert analysis['known_crown_count']==0 and analysis['area_m2'] is None
    lights={'metadata':{'category':'lights'}}
    replacement={'metadata':{'category':'trees'},'data':{'features':[]}}
    assert effective_datasets('stadspark',[replacement,lights])==[replacement,lights]
    assert effective_datasets('stadspark',[lights])[1]==lights
