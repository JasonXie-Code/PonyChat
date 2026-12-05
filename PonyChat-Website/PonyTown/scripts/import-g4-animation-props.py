"""Import selected local television animation props and flank marks."""

from copy import deepcopy
from dataclasses import dataclass
import importlib.util
import json
from pathlib import Path
import re
import sys
from xml.etree import ElementTree as ET


sys.dont_write_bytecode = True
SPEC = importlib.util.spec_from_file_location("cutie_marks", Path(__file__).with_name("import-g4-cutie-marks.py"))
MARKS = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MARKS)
G4 = MARKS.G4
RAW = G4.RAW / "vectors" / "derpibooru"
FOLDER = "phase-four-boards"
HOLIDAY_SHEET = "holiday-character-props.svg"
SHAPES = {G4.SVG + name for name in ("path", "polygon", "circle", "rect", "line", "ellipse")}


@dataclass(frozen=True)
class Prop:
    id: str
    slot: str
    label: str
    start: int
    stop: int
    bounds: tuple[int, int, int, int]
    width: int
    mount: tuple[float, float]


# Geometry indices retain the file's paint order. Boxes are measured on a
# 2200-pixel-wide render of the original board.
PROPS = [
    Prop("holiday-reindeer-ears", "hat", "节日驯鹿发箍", 314, 317, (1440, 64, 1568, 168), 78, (0.35, 0.83)),
    Prop("holiday-earflap-cap", "hat", "冬日护耳绒帽", 7, 16, (1604, 73, 1758, 222), 76, (0.47, 0.43)),
    Prop("holiday-santa-cap", "hat", "节日短尖帽", 324, 332, (1917, 151, 2027, 263), 81, (0.49, 0.61)),
    Prop("holiday-double-pom-cap", "hat", "双绒球冬帽", 359, 373, (2071, 23, 2200, 155), 88, (0.46, 0.57)),
    Prop("holiday-antler-band", "hat", "冬青鹿角发箍", 276, 285, (2072, 279, 2192, 419), 63, (0.39, 0.66)),
    Prop("holiday-long-santa-cap", "hat", "节日长绒球帽", 352, 359, (1921, 607, 2027, 879), 57, (0.23, 0.16)),
    Prop("holiday-fur-earmuffs", "hat", "毛绒耳罩发箍", 1092, 1100, (2065, 748, 2200, 914), 67, (0.17, 0.34)),
    Prop("holiday-red-bow", "neck", "礼物红蝴蝶结", 1205, 1228, (0, 531, 121, 659), 48, (0.6, 0.24)),
    Prop("holiday-tied-scarf", "neck", "冬日流苏围巾", 941, 956, (969, 303, 1042, 414), 46, (0.54, 0.21)),
    Prop("holiday-candy-scarf", "neck", "糖杖条纹围巾", 1045, 1070, (1149, 276, 1220, 390), 51, (0.55, 0.23)),
    Prop("holiday-holly-brooch", "neck", "冬青胸针", 215, 231, (1258, 781, 1309, 834), 27, (0.46, 0.29)),
]
STANDALONE = [
    ("royal-advisor-medal.svg", "neck", "皇家顾问奖章", 38, (0.6, 0.28)),
    ("glamour-gleam.svg", "cutie-mark", "Glamour Gleam", 23, (0.5, 0.5)),
    ("golden-hooves.svg", "cutie-mark", "Golden Hooves", 19, (0.5, 0.5)),
    ("lilac-luster.svg", "cutie-mark", "Lilac Luster", 21, (0.5, 0.5)),
]


def foreground(node):
    if node.tag == G4.SVG + "defs":
        return
    if node.tag in SHAPES:
        yield node
    for child in node:
        yield from foreground(child)


def selected_tree(node, selected):
    if node in selected or node.tag == G4.SVG + "defs":
        return deepcopy(node)
    children = [child for original in node for child in [selected_tree(original, selected)] if child is not None]
    if not children:
        return None
    copy = ET.Element(node.tag, node.attrib)
    copy.extend(children)
    return copy


def expand_class_selectors(root):
    for stylesheet in root.iter(G4.SVG + "style"):
        def expand(match):
            selectors, declarations = match.groups()
            return "".join(selector.strip() + "{" + declarations + "}" for selector in selectors.split(","))

        stylesheet.text = re.sub(r"([^{}]+)\{([^{}]*)\}", expand, stylesheet.text or "")


def add(parts, records, source, part_id, slot, label, root, width, mount):
    x, y, w, h = G4.view_box(root)
    anchor = (x + mount[0] * w, y + mount[1] * h)
    record = records[source]
    detail = record["sourceName"]
    if source == HOLIDAY_SHEET:
        detail += " / " + part_id
    reference = G4.source_reference((RAW / source).relative_to(G4.REPO).as_posix(), detail, record["sourcePage"])
    G4.add_part(parts, FOLDER, part_id, slot, label, root, reference, anchor, width / w)


def main():
    records = {entry["file"]: entry for entry in json.loads((RAW / "manifest.json").read_text(encoding="utf-8"))}
    board = ET.parse(RAW / HOLIDAY_SHEET).getroot()
    expand_class_selectors(board)
    coordinates = G4.view_box(board)[2] / 2200
    shapes = list(foreground(board))
    parts = []
    for prop in PROPS:
        chosen = selected_tree(board, set(shapes[prop.start:prop.stop]))
        x, y, right, bottom = prop.bounds
        bounds = [n * coordinates for n in (x, y, right - x, bottom - y)]
        root = G4.svg_root(bounds, chosen)
        root.set("viewBox", " ".join(map(str, MARKS.content_bounds(root, bounds))))
        add(parts, records, HOLIDAY_SHEET, prop.id, prop.slot, prop.label, root, prop.width, prop.mount)
    for source, slot, label, width, mount in STANDALONE:
        part_id = Path(source).stem
        if slot == "cutie-mark":
            part_id += "-cutie-mark"
        root, _ = MARKS.prepare_svg(MARKS.Mark(RAW / source, label, "left", "", ""))
        expand_class_selectors(root)
        add(parts, records, source, part_id, slot, label, root, width, mount)
    G4.write_json(G4.LIBRARY / FOLDER / "parts.json", parts)


if __name__ == "__main__":
    main()
