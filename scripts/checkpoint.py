"""Create a source-only recovery ZIP. Never scans private data or arbitrary files."""
import argparse
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

ROOT=Path(__file__).resolve().parents[1]
# Explicit allowlist prevents accidental inclusion of private uploads, even under docs.
TOP={'README.md','AGENTS.md','CHECKPOINT.md','.gitignore','requirements.txt','requirements-dev.txt',
     'run.py','start-windows.bat','start-mac-linux.sh','index.html'}
ALLOWED={'backend':{'.py'},'js':{'.js'},'css':{'.css'},'docs':{'.md'},'tests':{'.py','.cjs'},'scripts':{'.py'}}


def sources():
    for path in sorted(ROOT.rglob('*')):
        if not path.is_file():continue
        rel=path.relative_to(ROOT)
        if len(rel.parts)==1 and rel.name in TOP:yield path
        elif rel.as_posix() in {'data/trees/bomen.geojson.gz','data/trees/stadspark.json','data/trees/valleistraat.json','data/trees/metadata.json','data/trees/README.md'}:yield path
        elif rel.parts[0] in ALLOWED and path.suffix in ALLOWED[rel.parts[0]] and '__pycache__' not in rel.parts:yield path

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('output',type=Path);args=parser.parse_args()
    args.output.parent.mkdir(parents=True,exist_ok=True)
    with ZipFile(args.output,'w',ZIP_DEFLATED) as archive:
        for path in sources():archive.write(path,str(Path(ROOT.name)/path.relative_to(ROOT)))
    print(args.output.resolve())
