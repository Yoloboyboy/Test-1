"""Build authorized shared tree data; excludes ownership names from every output."""
import argparse,gzip,hashlib,json,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from pyproj import CRS,Transformer
from backend.pipeline import AREAS
ROOT=Path(__file__).resolve().parents[1]

def build(source):
    raw=Path(source).read_bytes();doc=json.loads(raw)
    declared=doc.get('crs',{}).get('properties',{}).get('name')
    if not declared:raise ValueError('Source CRS required for release build')
    t=Transformer.from_crs(CRS.from_user_input(declared),28992,always_xy=True)
    records=[];parts={a:[] for a in AREAS}
    for i,f in enumerate(doc['features']):
        if f['geometry']['type']!='Point':raise ValueError('Expected points only')
        p={k:v for k,v in f['properties'].items() if k!='f9'}
        clean={**f,'properties':p};records.append(clean)
        x,y=t.transform(*f['geometry']['coordinates'][:2])
        if not (-7000<=x<=300000 and 280000<=y<=630000):raise ValueError('Coordinate outside Dutch RD extent')
        year=p.get('f3');year=int(year) if str(year).isdigit() and 1000<=int(year)<=2026 else None
        species=p.get('f2');species=None if species in ('Niet ingevuld','',None) else species
        props={'tree_id':p.get('link'),'tree_species':species,'planting_year':year,
               'tree_height_m':None,'crown_diameter_m':None,'trunk_diameter_cm':None,'condition':None,
               'height_class':p.get('f5'),'trunk_diameter_class':p.get('f7'),
               'site':p.get('f4'),'risk_class':p.get('f6'),'future_expectation':p.get('f8')}
        for area,(x0,y0,x1,y1) in AREAS.items():
            if x0<=x<=x1 and y0<=y<=y1:parts[area].append({'type':'Feature','geometry':{'type':'Point','coordinates':[x,y]},'properties':props,'source_index':i,'source_properties':p})
    out=ROOT/'data'/'trees';out.mkdir(parents=True,exist_ok=True)
    shared={**doc,'features':records}
    compressed=gzip.compress(json.dumps(shared,ensure_ascii=False,separators=(',',':')).encode(),mtime=0)
    (out/'bomen.geojson.gz').write_bytes(compressed)
    meta={'source_filename':Path(source).name,'original_sha256':hashlib.sha256(raw).hexdigest(),
          'shared_sha256':hashlib.sha256(compressed).hexdigest(),'source_crs':declared,'count':len(records),
          'area_counts':{k:len(v) for k,v in parts.items()},'excluded_fields':['f9 (owner)'],
          'source':'User-supplied Veenendaal tree inventory; field dictionary 20261126Bomen.xlsx',
          'sharing':'User authorized bundling on 2026-12-02; no independent open-data licence supplied',
          'survey_date':None,'snapshot_label':'20261126 (filename, not verified survey date)',
          'processing':['Removed f9 ownership field','Transformed XY from declared CRS to RD New','Selected configured study rectangles','Kept source records and IDs, including coincident points','Mapped species/year using supplied dictionary; year 0 becomes null','Kept size classes as text; no exact dimensions inferred']}
    for area,features in parts.items():(out/(area+'.json')).write_text(json.dumps({'type':'FeatureCollection','features':features},ensure_ascii=False,separators=(',',':')),encoding='utf-8')
    (out/'metadata.json').write_text(json.dumps(meta,indent=2),encoding='utf-8')
    print(json.dumps(meta,indent=2))
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('source');build(p.parse_args().source)
