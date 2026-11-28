"""Build the self-contained GitHub Pages site in docs/."""
import base64
import hashlib
import json
import shutil
from pathlib import Path

from offline import build

source = Path(__file__).resolve().parent
hosting = source / "hosting"
public = source / "docs"

def digest(path):
    raw = hashlib.sha256(path.read_bytes()).digest()
    return "sha256-" + base64.b64encode(raw).decode("ascii")

def build_pages():
    public.mkdir(exist_ok=True)
    index = public / "index.html"
    build(index)
    html = index.read_text()
    loading = '<div class="kitchen-loading" role="status"><strong>Toast &amp; Sunshine</strong><p>Opening your kitchen…</p></div>'
    html = html.replace('<div id="app"></div>', '<div id="app">' + loading + '</div>')
    html = html.replace('<script>globalThis.TOAST_FILES=', (hosting / "offline-ui.html").read_text() + '\n<script>globalThis.TOAST_FILES=')
    index.write_text(html)
    files = {"./": digest(index)}
    for asset in ["manifest.webmanifest", "icons/toast-192.png", "icons/toast-512.png"]:
        target = public / asset
        target.parent.mkdir(exist_ok=True)
        shutil.copyfile(hosting / asset, target)
        files[asset] = digest(target)
    worker = (hosting / "worker.js").read_text().replace("RELEASE_FILES", json.dumps(files, indent=2))
    revision = hashlib.sha256(worker.encode()).hexdigest()[:18]
    (public / "sw.js").write_text(worker.replace("RELEASE_ID", revision))
    (public / ".nojekyll").touch()

if __name__ == "__main__":
    build_pages()
