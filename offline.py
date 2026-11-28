"""Package the static site into an offline HTML file using native ES modules."""
import base64
import json
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parent / "dist"
def data64(data):
    return base64.b64encode(data).decode("ascii")

def pack_images():
    images = {}
    for path in sorted((root / "assets").rglob("*.webp")):
        if "toast-textures" in path.parts or path.name in {"chocolate-alt.webp","vanilla-cream-alt.webp","honey-alt.webp"}:
            continue
        images[path.relative_to(root).as_posix()] = data64(path.read_bytes())
    return images

def build(output, images=None):
    page = (root / "index.html").read_text()
    scripts = {}
    for path in sorted((root / "js").glob("*.mjs")):
        source = re.sub(r"""from\s+(['"])\./([\w-]+)\.mjs\1""", r"from 'toast/\2'", path.read_text())
        scripts["toast/" + path.stem] = "data:text/javascript;base64," + data64(source.encode())
    if images is None:
        images = pack_images()
    page = page.replace('<link rel="stylesheet" href="style.css">', "<style>" + (root / "style.css").read_text() + "</style>")
    inline = '<script>globalThis.TOAST_FILES=' + json.dumps(images,separators=(',',':')) + ';</script>'
    inline += '<script type="importmap">' + json.dumps({"imports": scripts}) + '</script>'
    inline += '<script type="module">import "toast/app";</script>'
    page = page.replace('<script type="module" src="js/app.mjs"></script>', inline)
    output.write_text(page)
    print(f"{len(images)} images, {len(scripts)} modules, {output.stat().st_size:,} bytes")

if __name__ == "__main__":
    build(Path(sys.argv[1] if len(sys.argv) > 1 else "Toast & Sunshine.html"))
