"""Traceable geometric canopy footprint; NOT shade, cooling or a completeness claim."""
from shapely.geometry import shape, box, Point
from shapely.ops import unary_union
from .pipeline import AREAS


def canopy_metrics(datasets, area):
    crowns=[]; total=0; known=0; source_ids=[]
    for item in datasets:
        meta=item['metadata']
        if meta['category']!='trees':continue
        source_ids.append(meta['id'])
        for f in item['data']['features']:
            total+=1
            diameter=f['properties'].get('crown_diameter_m')
            if diameter is None:continue
            known+=1; point=shape(f['geometry'])
            crowns.append(Point(point.x,point.y).buffer(diameter/2,quad_segs=32))
    extent=box(*AREAS[area])
    covered=unary_union(crowns).intersection(extent).area if crowns else None
    return {'indicator':'circular canopy projection from supplied crown diameters',
            'area_m2':covered,'known_crown_count':known,'tree_count':total,
            'percentage_of_study_rectangle':100*covered/extent.area if covered is not None else None,
            'source_dataset_ids':source_ids,'value_origin':'derived','confidence':'partial input coverage; not a confidence score',
            'method':'Union of 128-segment circular crown footprints in EPSG:28992, clipped to configured study rectangle. Overlap counted once.',
            'limitations':['Circular crown assumption; real crown shapes may differ.','Missing crown diameters are excluded, not set to zero.','Inventory completeness and measurement accuracy unknown.','Not a solar shade calculation or thermal comfort indicator.']}
