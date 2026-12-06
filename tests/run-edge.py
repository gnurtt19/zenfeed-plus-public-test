"""Run the shared synthetic feed in an isolated local Edge profile on Windows."""
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile

root = Path(__file__).resolve().parents[1]
build = root / 'extension'
scripts = json.loads((build / 'manifest.json').read_text())['content_scripts'][0]['js']
tags = '\n'.join(f'<script src="{(build / name).as_uri()}"></script>' for name in scripts)
fixture = (root / 'tests/feed.html').read_text(encoding='utf-8')
edge = Path(os.environ['ZENFEED_BROWSER']) if 'ZENFEED_BROWSER' in os.environ else (Path('/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge') if os.name != 'nt' else Path(os.environ['ProgramFiles(x86)']) / 'Microsoft/Edge/Application/msedge.exe')
with tempfile.TemporaryDirectory(prefix='zenfeed-fixture-') as tmp:
    page = Path(tmp) / 'feed.html'
    page.write_text(fixture.replace('<!-- manifest-scripts -->', tags), encoding='utf-8')
    command = [str(edge), '--headless=new', '--no-first-run', '--disable-background-networking',
               f'--user-data-dir={tmp}/profile', '--virtual-time-budget=1200', '--dump-dom', page.as_uri()]
    output = subprocess.run(command, capture_output=True, timeout=60, check=True)
    match = re.search(rb'<output id="result">([^<]+)</output>', output.stdout)
    results = json.loads(match[1]) if match else {}
    print(json.dumps(results))
    if len(results) != 15 or not all(value is True for value in results.values()):
        raise SystemExit(1)
