"""Read release defaults without modifying any user's private catalog."""
import json
from functools import lru_cache
from pathlib import Path
from .pipeline import AREAS
DATA=Path(__file__).resolve().parents[1]/'data'/'trees'

@lru_cache(maxsize=2)
def tree_default(area):
    if area not in AREAS:raise ValueError('Unknown area')
    data=json.loads((DATA/(area+'.json')).read_text(encoding='utf-8'))
    source=json.loads((DATA/'metadata.json').read_text(encoding='utf-8'))
    count=len(data['features'])
    return {'metadata':{'id':'bundled-trees-20261126-'+area,'name':'Veenendaal trees (bundled default)',
        'area':area,'category':'trees','status':'bundled','version':1,'restricted':False,
        'source':source['source'],'value_origin':'source inventory; measurements not independently verified',
        'original_crs':source['source_crs'],'output_crs':'EPSG:28992','provenance':source,
        'report':{'accepted_count':count,'processing_log':source['processing']}},'data':data}

def effective_datasets(area,active):
    return active if any(d['metadata']['category']=='trees' for d in active) else [tree_default(area),*active]
