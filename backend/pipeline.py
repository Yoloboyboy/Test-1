"""Read original files, validate and prepare RD New features without inventing values."""
import csv
import hashlib
import io
import json
import math
from collections import Counter
from pathlib import Path

from pyproj import CRS, Transformer
from shapely.geometry import shape, mapping, box
from shapely import transform
from shapely.validation import explain_validity

AREAS = {'stadspark': [167000, 447580, 167500, 448290],
         'valleistraat': [167000, 448400, 167380, 448780]}
SCHEMAS = {
    'trees': {'tree_height_m': ['tree_height_m', 'height', 'hoogte', 'boomhoogte'],
              'crown_diameter_m': ['crown_diameter_m', 'kroondiameter', 'crown'],
              'trunk_diameter_cm': ['trunk_diameter_cm', 'dbh'],
              'tree_species': ['tree_species', 'species', 'soort', 'boomsoort'],
              'planting_year': ['planting_year', 'plantjaar'], 'condition': ['condition', 'conditie']},
    'klic': {'utility_type': ['utility_type', 'type', 'thema'], 'depth_m': ['depth_m', 'depth', 'diepte']},
    'buildings': {'height_m': ['height_m', 'height', 'hoogte']}, 'lights': {},
    'surfaces': {'surface_class': ['surface_class'], 'material': ['material']}}
GEOMETRIES = {'trees': {'Point'}, 'lights': {'Point'}, 'klic': {'LineString', 'MultiLineString'},
              'buildings': {'Polygon', 'MultiPolygon'}, 'surfaces': {'Polygon', 'MultiPolygon'}}
UTILITY_TYPES = {'electricity', 'telecom', 'gas', 'water', 'sewer', 'heat', 'hv', 'unknown'}


def read_file(path, options):
    """Return features, declared CRS, and CAD inspection. Never assume CAD CRS."""
    ext = path.suffix.lower()
    cad = {}
    if ext in {'.json', '.geojson'}:
        obj = json.loads(path.read_text(encoding='utf-8-sig'))
        if obj.get('type') != 'FeatureCollection' or not isinstance(obj.get('features'), list):
            raise ValueError('Expected a GeoJSON FeatureCollection.')
        declared = obj.get('crs', {}).get('properties', {}).get('name')
        # RFC 7946 GeoJSON has longitude/latitude coordinates by definition.
        return obj['features'], declared or 'EPSG:4326', cad
    if ext == '.csv':
        text = path.read_text(encoding='utf-8-sig')
        try: dialect = csv.Sniffer().sniff(text[:4096], delimiters=',;\t')
        except csv.Error: dialect = csv.excel
        rows = list(csv.DictReader(io.StringIO(text), dialect=dialect))
        xfield, yfield = options.get('x_field', 'x'), options.get('y_field', 'y')
        features = []
        for row in rows:
            try: coords = [float(row[xfield]), float(row[yfield])]
            except (KeyError, ValueError, TypeError): coords = [float('nan'), float('nan')]
            features.append({'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': coords}, 'properties': row})
        return features, None, cad
    if ext not in {'.dwg', '.dxf'}:
        raise ValueError('Supported: DWG, DXF, GeoJSON and point CSV. Raster/GPKG/SHP not implemented.')
    import ezdxf
    from ezdxf.addons import odafc
    from ezdxf.disassemble import recursive_decompose
    from ezdxf.path import make_path
    if ext == '.dwg':
        if not odafc.is_installed():
            raise ValueError('DWG requires locally installed ODA File Converter. Install it, restart, or export DXF. No cloud conversion is used.')
        if not path.read_bytes()[:6].startswith(b'AC10'):
            raise ValueError('File does not have a supported DWG signature.')
        doc = odafc.readfile(path, audit=True)
    else:
        doc = ezdxf.readfile(path)
    features, unsupported, counts = [], Counter(), Counter()
    if len(doc.modelspace()) > 100000:
        raise ValueError('CAD exceeds 100,000 modelspace entities; export the study area first.')
    for e in recursive_decompose(doc.modelspace()):
        typ = e.dxftype(); counts[typ] += 1
        p = {'cad_layer': e.dxf.get('layer', '0'), 'cad_entity': typ, 'cad_handle': e.dxf.get('handle', '')}
        if typ == 'POINT':
            v = e.dxf.location; geom = {'type': 'Point', 'coordinates': [v.x, v.y]}
        elif typ in {'LINE', 'LWPOLYLINE', 'POLYLINE', 'ARC', 'CIRCLE', 'ELLIPSE', 'SPLINE'}:
            try:
                # Approximation is logged in drawing units; not a claim about survey accuracy.
                coords = [[v.x, v.y] for v in make_path(e).flattening(distance=0.05)]
                if len(coords) < 2: unsupported[typ] += 1; continue
                geom = {'type': 'LineString', 'coordinates': coords}
            except Exception:
                unsupported[typ] += 1; continue
        else:
            unsupported[typ] += 1; continue
        features.append({'type': 'Feature', 'geometry': geom, 'properties': p})
        if len(features) > 200000: raise ValueError('Expanded CAD exceeds 200,000 features.')
    cad = {'entities': dict(counts), 'unsupported_entities': dict(unsupported),
           'drawing_units_code': int(doc.header.get('$INSUNITS', 0)),
           'layers': sorted({f['properties']['cad_layer'] for f in features}),
           'curve_tolerance_drawing_units': 0.05,
           'note': 'Modelspace only; blocks decomposed. CAD Z is not interpreted as depth. External references, annotations and unsupported objects are not utility coverage.'}
    return features, None, cad


def prepare(path, options):
    category, area = options.get('category'), options.get('area')
    if category not in SCHEMAS or area not in AREAS: raise ValueError('Choose a supported category and study area.')
    features, declared, cad = read_file(path, options)
    if len(features) > 200000: raise ValueError('Too many features; subset the file first.')
    source_crs = options.get('crs') or declared
    if not source_crs: raise ValueError('CRS is missing. Confirm the source CRS from its documentation (e.g. EPSG:28992); coordinates alone are not proof.')
    crs = CRS.from_user_input(source_crs)
    if crs.to_epsg() not in {28992, 4326, 3857}: raise ValueError('Supported CRS: EPSG:28992, EPSG:4326 and EPSG:3857.')
    if cad and crs.to_epsg() != 28992: raise ValueError('CAD imports currently require confirmed RD New coordinates in metres.')
    if cad and cad['drawing_units_code'] not in {0, 6}: raise ValueError('CAD units are not metres. Export RD coordinates in metres before importing.')
    transformer = Transformer.from_crs(crs, 28992, always_xy=True)
    fields = sorted({str(k) for f in features for k in (f.get('properties') or {})})
    chosen = {}
    supplied = options.get('mapping', {})
    for target, aliases in SCHEMAS[category].items():
        matches = [k for k in fields if k.lower() in aliases]
        chosen[target] = supplied.get(target, matches[0] if len(matches) == 1 else None)
    clip = box(*AREAS[area]); seen = set(); accepted = []; issues = []; outside = duplicates = 0
    layer_map = options.get('layer_map', {})
    for index, f in enumerate(features):
        try:
            geom = shape(f.get('geometry'))
            if geom.geom_type not in GEOMETRIES[category]: raise ValueError('Geometry type incompatible with selected category: ' + geom.geom_type)
            if geom.is_empty or not geom.is_valid: raise ValueError(explain_validity(geom))
            if not all(math.isfinite(v) for v in geom.bounds): raise ValueError('Non-finite coordinates')
            geom = transform(geom, transformer.transform, interleaved=False)
            if not geom.is_valid or not all(math.isfinite(v) for v in geom.bounds): raise ValueError('Invalid transformed geometry')
            geom = geom.intersection(clip)
            if geom.is_empty: outside += 1; continue
            if geom.geom_type not in GEOMETRIES[category]: raise ValueError('Clipping produced unsupported geometry: ' + geom.geom_type)
            original = f.get('properties') or {}; props = {}
            for target, field in chosen.items():
                value = original.get(field) if field else None
                if value == '' or value is None: value = None
                elif target.endswith(('_m', '_cm')) or target == 'planting_year':
                    value = float(value)
                    if not math.isfinite(value) or value < 0: raise ValueError('Invalid measurement: ' + target)
                    if target != 'depth_m' and value == 0: raise ValueError('Zero is not a valid dimension/year: ' + target)
                    if target == 'planting_year' and not 1000 <= value <= 2100: raise ValueError('Suspicious planting year')
                    if target in {'tree_height_m', 'height_m', 'crown_diameter_m'} and value > 150: raise ValueError('Suspicious dimension: ' + target)
                else: value = str(value)
                props[target] = value
            if category == 'klic':
                raw = layer_map.get(original.get('cad_layer'), props.get('utility_type'))
                props['utility_type'] = raw if raw in UTILITY_TYPES else 'unknown'
            if category == 'surfaces':
                if props['surface_class'] not in {'green','bare','water','carriageway','cycle','footpath','parking','paved','shared','obstacle','private','driveway'}: raise ValueError('surface_class must use the documented internal names')
                if props['material'] not in {'closed','open','half','unpaved','green','forest','water'}: raise ValueError('Missing/unsupported material')
            signature = hashlib.sha256((geom.wkb_hex + json.dumps(props, sort_keys=True)).encode()).hexdigest()
            if signature in seen: duplicates += 1; continue
            seen.add(signature)
            accepted.append({'type': 'Feature', 'geometry': mapping(geom), 'properties': props,
                             'source_properties': original, 'source_index': index})
        except Exception as exc:
            issues.append({'record': index, 'error': str(exc)})
    completeness = {key: {'present': sum(f['properties'].get(key) is not None for f in accepted), 'total': len(accepted)} for key in SCHEMAS[category]}
    report = {'input_count': len(features), 'accepted_count': len(accepted), 'outside_count': outside,
              'duplicates_removed': duplicates, 'invalid_count': len(issues), 'issues': issues[:100],
              'fields': fields, 'mapping': chosen, 'completeness': completeness, 'cad': cad,
              'declared_crs': declared, 'original_crs': crs.to_string(), 'output_crs': 'EPSG:28992',
              'crs_override': bool(options.get('crs') and declared and CRS.from_user_input(declared) != crs),
              'geometry_types': dict(Counter(f['geometry']['type'] for f in accepted)),
              'can_commit': bool(accepted) and not issues,
              'preview': accepted[:5], 'confidence': 'insufficient data for planting approval',
              'processing_log': ['Source bytes retained unchanged', 'Explicit/RFC7946 CRS resolved', 'Transformed to EPSG:28992 (XY order)', 'Clipped to configured study rectangle', 'Exact geometry + normalized attribute duplicates removed', 'Missing values retained as null; no enrichment or imputation'],
              'warnings': ['Attribute units must match mapping labels (metres/cm); no silent unit conversion.', 'Coverage, survey accuracy, source age and utility completeness are not verified.']}
    if cad: report['warnings'].append('CAD curves approximated; unsupported entities and external references may mean missing utilities. Review layer mapping.')
    return {'type': 'FeatureCollection', 'features': accepted}, report
