"""Import the local Vector Club and community cutie marks into the workshop."""

from collections import namedtuple
from copy import deepcopy
import importlib.util
import io
import json
from pathlib import Path
import re
import sys
from xml.etree import ElementTree as ET

import cairo
from PIL import Image


# Use the project's installed native Cairo bindings for SVG bounds on Windows.
sys.modules.setdefault("cairocffi", cairo)
import cairosvg


SPEC = importlib.util.spec_from_file_location("g4_mane_six", Path(__file__).with_name("extract-g4-mane-six.py"))
G4 = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(G4)
VECTOR_CLUB = G4.RAW / "vectors" / "mlp-vector-club"
COMMUNITY = G4.RAW / "community" / "svg"
NEON_MARK = G4.RAW / "creator" / "svg" / "neon-lights-three-star-mark-left.svg"
Mark = namedtuple("Mark", "path label facing url credit")


def content_bounds(root, box):
    # Fit to the actual ink so a padded source does not yield an undersized flank mark.
    x, y, w, h = box
    ratio = 512 / max(w, h)
    size = (max(1, round(w * ratio)), max(1, round(h * ratio)))
    probe = deepcopy(root)
    probe.set("width", str(size[0]))
    probe.set("height", str(size[1]))
    probe.set("preserveAspectRatio", "none")
    png = cairosvg.svg2png(bytestring=ET.tostring(probe), output_width=size[0], output_height=size[1])
    with Image.open(io.BytesIO(png)) as image:
        left, top, right, bottom = image.convert("RGBA").getbbox()
    pad = 3
    return [
        round(x + (left - pad) * w / size[0], 2), round(y + (top - pad) * h / size[1], 2),
        round((right - left + 2 * pad) * w / size[0], 2), round((bottom - top + 2 * pad) * h / size[1], 2),
    ]


def prepare_svg(mark):
    original = ET.parse(mark.path).getroot()
    box = G4.view_box(original)
    root = G4.svg_root(box)
    children = []
    for node in original:
        # The Spitfire file includes editable SVG annotation text. The author
        # credit is carried in the catalog metadata with the original URL.
        if node.tag in {G4.SVG + label for label in ("title", "desc", "metadata", "text")}:
            continue
        if node.tag in {G4.SVG + label for label in ("defs", "style")}:
            root.append(node)
        else:
            children.append(node)
    for child in children:
        for node in child.iter():
            for text in list(node.findall(G4.SVG + "text")):
                node.remove(text)
    if mark.facing == "right":
        G4.empty_group(root, f"translate({2 * box[0] + box[2]:g} 0) scale(-1 1)").extend(children)
    else:
        root.extend(children)
    crop = content_bounds(root, box)
    root.set("viewBox", " ".join(map(str, crop)))
    return root, crop


def source_marks():
    for entry in json.loads((VECTOR_CLUB / "manifest.json").read_text(encoding="utf-8-sig")):
        label = re.sub(r" Cutie Mark\b.*|\.svg$", "", entry["sourceName"], flags=re.I)
        yield Mark(VECTOR_CLUB / entry["file"], label, entry["facing"], entry["sourcePage"],
                   f"MLP Vector Club / {entry['creditedArtist']} / {entry['authorPage']}")
    yield Mark(COMMUNITY / "carrot-top-cutie-mark.svg", "Carrot Top", "left", "https://zeffdakilla.neocities.org/",
               "Zeth's Pony Rigs / zeffdakilla, SunBusting, TiredBrony, MintyRoot")
    yield Mark(COMMUNITY / "roseluck-cutie-mark.svg", "Roseluck", "left", "https://zeffdakilla.neocities.org/",
               "Zeth's Pony Rigs / zeffdakilla, SunBusting, TiredBrony, MintyRoot")
    yield Mark(NEON_MARK, "Neon Lights", "left", G4.STALLION_URL, "Ponies in Reverse / playerdotexe")


def main():
    parts = []
    for mark in source_marks():
        root, (x, y, width, height) = prepare_svg(mark)
        G4.add_part(parts, "cutie-marks", mark.path.stem.removesuffix("-cutie-mark").removesuffix("-three-star-mark-left")
                    + "-cutie-mark", "cutie-mark", mark.label, root,
                    G4.source_reference(mark.path.relative_to(G4.REPO).as_posix(), mark.credit, mark.url),
                    (x + width / 2, y + height / 2), 23 / max(width, height))
    G4.write_json(G4.LIBRARY / "cutie-marks" / "parts.json", parts)


if __name__ == "__main__":
    main()
