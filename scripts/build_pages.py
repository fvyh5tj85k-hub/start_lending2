"""Package the static landing page and verify its local resource paths."""

from html.parser import HTMLParser
from pathlib import Path
import re
import shutil
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"


class Resources(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = []

    def handle_starttag(self, tag, attrs):
        self.urls.extend(value for key, value in attrs if key in {"href", "src"} and value)


def references(file):
    if file.suffix not in {".html", ".css", ".js", ".svg"}:
        return []
    source = file.read_text(encoding="utf-8")
    if file.suffix in {".html", ".svg"}:
        parser = Resources()
        parser.feed(source)
        return parser.urls
    if file.suffix == ".css":
        return re.findall(r"""url\(\s*["']?([^\s"')]+)""", source)
    return re.findall(r"""["'`](assets/[^"'\x60]+)["'`]""", source)


def collect(file, files):
    if not file.is_relative_to(ROOT) or file.is_symlink() or not file.is_file():
        raise ValueError(f"Missing or invalid site resource: {file}")
    if file in files:
        return
    files.add(file)
    for url in references(file):
        parsed = urlsplit(url)
        if parsed.scheme or parsed.netloc or not parsed.path:
            continue
        path = unquote(parsed.path)
        if path.startswith("/") or ".." in Path(path).parts:
            raise ValueError(f"{file.relative_to(ROOT)}: use a project-relative path for {url}")
        source_dir = ROOT if file.suffix == ".js" else file.parent
        collect(source_dir / path, files)


def main():
    files = set()
    collect(ROOT / "index.html", files)
    if DIST.exists():
        shutil.rmtree(DIST)
    for file in sorted(files):
        target = DIST / file.relative_to(ROOT)
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(file, target)
    print(f"Packaged {len(files)} site files in {DIST.relative_to(ROOT)}/")


if __name__ == "__main__":
    main()
