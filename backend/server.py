"""Loopback-only service. Originals are never in the static web root or Git."""
import hashlib
import json
import os
import secrets
import shutil
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

from flask import Flask, abort, jsonify, request, send_from_directory
from werkzeug.exceptions import HTTPException
from .pipeline import prepare, AREAS
from .analysis import canopy_metrics
from .public_data import fetch_public
from .bundled import effective_datasets, tree_default

ROOT = Path(__file__).resolve().parents[1]


def create_app(data_dir=None):
    app = Flask(__name__, static_folder=None)
    app.config['MAX_CONTENT_LENGTH'] = 50 * 1024 * 1024
    storage = Path(data_dir or os.environ.get('DTV_DATA_DIR', Path.home() / '.digital-twin-veenendaal')).resolve()
    if storage == ROOT or ROOT in storage.parents:
        raise ValueError('Private data directory must be outside the project/web root.')
    storage.mkdir(mode=0o700, parents=True, exist_ok=True)
    token = secrets.token_urlsafe(32)
    lock = threading.RLock()

    def read_catalog():
        path = storage / 'catalog.json'
        return json.loads(path.read_text()) if path.exists() else {}

    def write_json(path, value):
        tmp = path.with_suffix('.tmp')
        tmp.write_text(json.dumps(value, ensure_ascii=False, allow_nan=False), encoding='utf-8')
        tmp.replace(path)

    def dataset_path(identifier):
        try: return storage / str(uuid.UUID(identifier))
        except ValueError: abort(404)

    @app.before_request
    def local_only():
        if request.host.split(':')[0] not in {'localhost', '127.0.0.1'}: abort(403)
        origin = request.headers.get('Origin')
        if origin and urlparse(origin).netloc != request.host: abort(403)
        if request.method in {'POST', 'DELETE'} and request.headers.get('X-DTV-Token') != token: abort(403)

    @app.after_request
    def headers(response):
        response.headers['Cache-Control'] = 'no-store'
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['Referrer-Policy'] = 'no-referrer'
        response.headers['Content-Security-Policy'] = "frame-ancestors 'none'"
        return response

    @app.errorhandler(Exception)
    def errors(exc):
        if isinstance(exc, HTTPException): return jsonify(error=exc.description), exc.code
        if isinstance(exc, (ValueError, KeyError, TypeError)): return jsonify(error=str(exc)), 400
        app.logger.exception('Dataset operation failed')
        return jsonify(error='Processing failed; inspect local server log. Active datasets were not changed.'), 500

    @app.get('/')
    def index(): return send_from_directory(ROOT, 'index.html')

    @app.get('/<folder>/<path:name>')
    def static_file(folder, name):
        if folder not in {'js', 'css'} or not name.endswith(('.js', '.css')): abort(404)
        return send_from_directory(ROOT / folder, name)

    @app.get('/api/public')
    def public_data():
        try: return jsonify(fetch_public(request.args.get('url','')))
        except ValueError as exc: return jsonify(error=str(exc)),400
        except Exception: return jsonify(error='Public data service unavailable or timed out.'),502

    @app.get('/api/session')
    def session():
        from ezdxf.addons import odafc
        return jsonify(token=token, dwg_converter=odafc.is_installed(), areas=AREAS,
                       storage='local private directory', formats=['dwg', 'dxf', 'geojson', 'json', 'csv'])

    @app.post('/api/preview')
    def preview():
        upload = request.files.get('file')
        if upload is None: raise ValueError('Choose a file.')
        options = json.loads(request.form.get('options', '{}'))
        if not options.get('source'): raise ValueError('Enter source organization or source description.')
        if not options.get('crs_confirmed'): raise ValueError('Confirm CRS and mapped units from source documentation.')
        identifier = str(uuid.uuid4()); directory = dataset_path(identifier)
        directory.mkdir(mode=0o700)
        ext = Path(upload.filename).suffix.lower()
        original = directory / ('original' + ext)
        try:
            upload.save(original)
            processed, report = prepare(original, options)
            metadata = {'id': identifier, 'name': options.get('name') or Path(upload.filename).name,
                        'original_filename': Path(upload.filename).name, 'source': options['source'],
                        'category': options['category'], 'area': options['area'], 'version': 1,
                        'imported_at': datetime.now(timezone.utc).isoformat(), 'format': ext,
                        'sha256': hashlib.sha256(original.read_bytes()).hexdigest(),
                        'original_crs': report['original_crs'], 'value_origin': options.get('value_origin', 'unknown'),
                        'usage_restrictions': options.get('restrictions') or 'Unknown; local use only',
                        'restricted': True, 'status': 'preview', 'report': report}
            if metadata['value_origin'] not in {'measured', 'derived', 'estimated', 'simulated', 'unknown'}: raise ValueError('Invalid value origin.')
            write_json(directory / 'processed.json', processed)
            write_json(directory / 'metadata.json', metadata)
            return jsonify(metadata)
        except Exception:
            shutil.rmtree(directory)
            raise

    @app.post('/api/datasets/<identifier>/commit')
    def commit(identifier):
        directory = dataset_path(identifier)
        if not (directory / 'metadata.json').exists(): abort(404)
        with lock:
            metadata = json.loads((directory / 'metadata.json').read_text())
            if not metadata['report']['can_commit']: raise ValueError('Validation failed. Fix invalid records and preview again.')
            if not (request.json or {}).get('confirm'): raise ValueError('Explicit confirmation required.')
            catalog = read_catalog()
            for old in catalog.values():
                if old['area'] == metadata['area'] and old['category'] == metadata['category']: old['status'] = 'superseded'
            metadata['status'] = 'active'; catalog[identifier] = metadata
            # Catalog is the atomic source of truth; originals/processed data stay immutable.
            write_json(storage / 'catalog.json', catalog)
        return jsonify(metadata)

    @app.get('/api/datasets')
    def datasets():
        return jsonify([*[tree_default(a)['metadata'] for a in AREAS], *read_catalog().values()])

    @app.get('/api/areas/<area>')
    def area_data(area):
        if area not in AREAS: abort(404)
        result = []
        for entry in read_catalog().values():
            if entry['area'] == area and entry['status'] == 'active':
                result.append({'metadata': entry, 'data': json.loads((dataset_path(entry['id']) / 'processed.json').read_text())})
        return jsonify(effective_datasets(area,result))

    @app.get('/api/analysis/<area>')
    def analysis(area):
        if area not in AREAS: abort(404)
        active=[]
        for entry in read_catalog().values():
            if entry['area']==area and entry['status']=='active':
                active.append({'metadata':entry,'data':json.loads((dataset_path(entry['id'])/'processed.json').read_text())})
        return jsonify(canopy_metrics(effective_datasets(area,active),area))

    @app.delete('/api/datasets/<identifier>')
    def remove(identifier):
        # Deactivation preserves originals for recovery; never revives a superseded dataset.
        dataset_path(identifier)
        with lock:
            catalog = read_catalog()
            if identifier not in catalog: abort(404)
            catalog[identifier]['status'] = 'removed'; write_json(storage / 'catalog.json', catalog)
        return jsonify(status='removed', originals_retained=True)

    return app
