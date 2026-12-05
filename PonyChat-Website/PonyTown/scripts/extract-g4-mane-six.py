"""Export the local XFL animation parts used by the G4 workshop."""

import argparse
from copy import deepcopy
import importlib.util
import json
import math
from pathlib import Path
import re
import sys
from xml.etree import ElementTree as ET


SITE = Path(__file__).resolve().parents[1]
REPO = SITE.parents[1]
LIBRARY = SITE / "assets" / "g4-parts"
RAW = REPO / "g4-assets-raw"
FLA_RELATIVE = "g4-assets-raw/community/mlp-fim-flash-resource-v2.4-cs5.fla"
STALLION_RELATIVE = "g4-assets-raw/creator/svg/neon-lights-stallion-base-left.svg"
STALLION_URL = "https://www.deviantart.com/ponies-in-reverse/art/Neon-Lights-Flash-Puppet-Rig-FV-487402192"
SVG = "{http://www.w3.org/2000/svg}"
ET.register_namespace("", SVG[1:-1])
MARE_ORIGIN = (160, 170)
MARE_SCALE = 0.68
MARE_WORLD_ORIGIN = (-431, -186)
STALLION_ORIGIN = (155, 166)
STALLION_SCALE = 0.88

MARE_ANCHORS = {
    "tail": (210, 152), "wing-back": (168, 154), "cutie-mark": (198, 168),
    "wing": (168, 154), "eye": (118, 110), "mouth": (105, 128),
    "face-mark": (132, 122), "mane-back": (146, 86), "mane-far": (146, 86),
    "horn": (100, 74), "mane-front": (116, 84), "glasses": (110, 110),
    "hat": (126, 66), "neck": (138, 148),
}
STALLION_ANCHORS = {"eye": (105, 102), "mouth": (86, 126)}
CATEGORIES = {
    "mane-front": "mane", "mane-back": "mane", "mane-far": "mane", "tail": "tail",
    "eye": "face", "mouth": "face", "face-mark": "face", "cutie-mark": "cutie-mark",
    "horn": "horn", "wing": "wing", "wing-back": "wing", "hat": "accessory",
    "glasses": "accessory", "neck": "accessory",
}
MARE_COLOR = {"coat": ["#d19fe4"], "coatOutline": ["#a66bbf"]}
PUPPET = "Basic Puppets/BasicPuppet_"

# XFL layer indexes are in timeline order, topmost first. All six rigs share the
# same body coordinate system, but the front and back hair use different layers.
PONIES = [
    ("twilight", "twilight-sparkle", "紫悦", "Twilight", "unicorn", "#d19fe4", "#a66bbf",
     [2], [4, 5, 6], [27, 28], [8, 10, 11, 12, 13, 14], [17]),
    ("pinkie", "pinkie-pie", "碧琪", "PinkiePie", "earth", "#f6b7d2", "#e980b3",
     list(range(2, 11)), list(range(33, 39)), list(range(40, 52)), [13, 15, 16, 17, 18, 19], [22]),
    ("rainbow", "rainbow-dash", "云宝", "RD", "pegasus", "#9edbf8", "#6dabdd",
     [2], [3, 4], [27, 28, 29, 30], [5, 8, 9, 10, 11, 12], [16]),
    ("fluttershy", "fluttershy", "柔柔", "Fluttershy", "pegasus", "#fff8ad", "#ebd463",
     [2], [3], list(range(26, 33)), [4, 7, 8, 9, 10, 11], [15]),
    ("rarity", "rarity", "珍奇", "Rarity", "unicorn", "#eceff1", "#bec2c3",
     [4, 5, 6], list(range(28, 34)), list(range(35, 42)), [7, 10, 11, 12, 13, 14], [17]),
    ("applejack", "applejack", "苹果嘉儿", "Applejack", "earth", "#fbba64", "#f26f31",
     [3], [5, 6, 7, 8], [31, 32, 33], [10, 12, 13, 14, 15, 16], [19]),
]
MOUTHS = [
    (0, "smile", "甜美微笑"), (2, "laugh", "开心大笑"), (11, "grin", "自信露齿笑"),
    (18, "surprised", "惊讶 O 嘴"), (28, "smirk", "得意歪嘴笑"), (29, "shy", "害羞抿嘴"),
    (14, "frown", "撇嘴"), (24, "tongue", "吐舌调皮"),
]


def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


def write_svg(path, root):
    path.parent.mkdir(exist_ok=True)
    path.write_text(ET.tostring(root, encoding="unicode") + "\n", encoding="utf-8", newline="\n")


def view_box(root):
    if root.get("viewBox"):
        return [float(n) for n in re.split(r"[ ,]+", root.get("viewBox").strip())]
    return [0, 0, float(root.get("width").removesuffix("px")), float(root.get("height").removesuffix("px"))]


def svg_root(box, children=()):
    result = ET.Element(SVG + "svg", {"viewBox": " ".join(f"{n:g}" for n in box)})
    result.extend(children)
    return result


def source_reference(path, detail, url=None):
    source = {"path": path, "detail": detail}
    if url:
        source["url"] = url
    return source


def xfl_source(symbol, layers, frame=None):
    detail = f"CS5 XFL / {symbol} / layers {', '.join(map(str, layers))}"
    if frame is not None:
        detail += f" / nested frame {frame}"
    return source_reference(FLA_RELATIVE, detail)


def empty_group(root, transform=None):
    return ET.SubElement(root, SVG + "g", {"transform": transform} if transform else {})


def remove_invisible(root):
    for parent in list(root.iter()):
        for child in list(parent):
            transparent = all(
                child.get(kind) in (None, "none") or float(child.get(kind + "-opacity", 1)) == 0
                for kind in ("fill", "stroke")
            )
            if child.tag == SVG + "path" and transparent and child.get("fill") is not None:
                parent.remove(child)


def close_antialias_gaps(root):
    # Flash joins complementary filled edges before antialiasing. A subpixel
    # stroke of the same color also closes those seams in a layered SVG.
    for path in root.iter(SVG + "path"):
        paint = path.get("fill", "")
        if paint.startswith("#") and path.get("stroke") is None and path.get("fill-opacity") is None:
            path.set("stroke", paint)
            path.set("stroke-width", "0.36")
            path.set("stroke-linejoin", "round")


def export_xfl(xfl, symbol, layers, frame=None, close_gaps=False):
    root = ET.fromstring(xfl.export_layers_to_svg(symbol, set(layers), first_frame_override=frame))
    remove_invisible(root)
    if not list(root.iter(SVG + "path")):
        raise ValueError(f"No vector paths for {symbol} layers {layers}, frame {frame}")
    if close_gaps:
        close_antialias_gaps(root)
    return root


def write_mare_base(xfl):
    # The library's cast-shadow layer 37 is separate from the transparent pony.
    body = [36, 31, 32, 33, 34, 35, 26, 25, 24, 22, 21, 20, 19, 18, 15]
    for file, layers in (("mare-base-left.svg", body), ("mare-ear-left.svg", [1])):
        root = export_xfl(xfl, PUPPET + "Twilight", layers, close_gaps=True)
        for node in root.iter(SVG + "path"):
            # The animation neck contains a solid navy patch for Twilight's hair.
            # The common template exposes that surface as coat for every mane.
            for attr in ("fill", "stroke"):
                if node.get(attr) == "#16224a":
                    node.set(attr, "#d19fe4")
        bx, by, bw, bh = view_box(root)
        x, y = MARE_WORLD_ORIGIN
        local = svg_root([bx - x, by - y, bw, bh])
        empty_group(local, f"translate({-x} {-y})").extend(root)
        write_svg(LIBRARY / "base" / file, local)


def project_stage_origin(stage_anchor, scale, scene_origin):
    return [(target - origin) / scale for target, origin in zip(stage_anchor, scene_origin)]


def mare_anchor(slot):
    return [point + origin for point, origin in zip(
        project_stage_origin(MARE_ANCHORS[slot], MARE_SCALE, MARE_ORIGIN), MARE_WORLD_ORIGIN
    )]


def paint_colors(root, attribs=("fill", "stroke", "stop-color")):
    return sorted({node.get(attr).lower() for node in root.iter() for attr in attribs
                   if re.fullmatch(r"#[\da-fA-F]{6}", node.get(attr, ""))})


def eye_colors(root):
    iris = [color for color in paint_colors(root, ("stop-color",))
            if max(bytes.fromhex(color[1:])) - min(bytes.fromhex(color[1:])) >= 30]
    return {"iris": iris} if iris else {}


def rotate_svg(root, pivot, offset, degrees):
    x, y = pivot
    dx, dy = offset
    radians = math.radians(degrees)
    sin, cos = math.sin(radians), math.cos(radians)
    bx, by, width, height = view_box(root)
    corners = [(col - x, row - y) for col in (bx, bx + width) for row in (by, by + height)]
    xs, ys = zip(*[(x + dx + col * cos - row * sin, y + dy + col * sin + row * cos) for col, row in corners])
    result = svg_root([min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys)])
    empty_group(result, f"translate({x + dx:g} {y + dy:g}) rotate({degrees}) translate({-x:g} {-y:g})").extend(root)
    return result


def add_part(parts, folder, part_id, slot, label, root, source, anchor, scale, **options):
    box = view_box(root)
    file = part_id + ".svg"
    write_svg(LIBRARY / folder / file, root)
    parts.append({
        "id": part_id, "slot": slot, "category": CATEGORIES[slot], "label": label,
        "file": file, "viewBox": box, "anchor": [round(n, 5) for n in anchor],
        "targetWidth": round(box[2] * scale, 5), "source": source, **options,
    })


def add_xfl_part(xfl, parts, part_id, slot, label, symbol, layers, *, frame=None, anchor=None,
                 scale=MARE_SCALE, rotation=None, **options):
    root = export_xfl(xfl, symbol, layers, frame, close_gaps=slot in {"mane-front", "mane-back", "mane-far", "tail"})
    if rotation:
        root = rotate_svg(root, *rotation)
    if slot == "eye" and "colorMap" not in options:
        options["colorMap"] = eye_colors(root)
    default_scale = 0.72 if slot == "mouth" else 0.9 if slot == "eye" else 1
    options.setdefault("baseOffsets", {"stallion": [0, 0, default_scale]})
    add_part(parts, "mane-six", part_id, slot, label, root, xfl_source(symbol, layers, frame),
             anchor if anchor is not None else mare_anchor(slot), scale, **options)


def write_mane_six(xfl):
    parts = []
    for prefix, _, name, puppet, _, _, _, front, back, tail, eye, mark in PONIES:
        symbol = PUPPET + puppet
        for slot, label, layers in (
            ("mane-front", "前鬃", front), ("mane-back", "后鬃", back), ("tail", "尾巴", tail),
            ("eye", "眼型", eye), ("cutie-mark", "可爱标志", mark),
        ):
            options = {}
            if slot == "mane-front" and prefix == "twilight":
                options["layerOverride"] = "above-horn"
            if slot == "mane-back" and prefix in {"twilight", "rainbow", "applejack"}:
                options["layerOverride"] = "above-face"
            if slot == "tail" and prefix == "fluttershy":
                options["baseOffsets"] = {body: [-2, -5, 0.72] for body in ("mare", "stallion")}
            if slot == "eye" and prefix == "rarity":
                root = export_xfl(xfl, symbol, eye)
                colors = eye_colors(root)
                colors["eyeShadow"] = [color for color in paint_colors(root, ("fill",))
                                        if color not in ("#000000", "#ffffff") and color not in colors.get("iris", [])]
                options["colorMap"] = colors
            add_xfl_part(xfl, parts, f"{prefix}-{slot}", slot, f"{name}{label}", symbol, layers, **options)

    add_xfl_part(xfl, parts, "fluttershy-mane-far", "mane-far", "柔柔远侧长发", PUPPET + "Fluttershy", [42, 43])
    add_xfl_part(xfl, parts, "applejack-stetson", "hat", "苹果嘉儿牛仔帽", PUPPET + "Applejack", [2],
                 rotation=((-454, -338), (-29, 15), -35), baseOffsets={"stallion": [7, -2, 0.98]})
    add_xfl_part(xfl, parts, "applejack-freckles", "face-mark", "苹果嘉儿雀斑", PUPPET + "Applejack", [26])
    for frame, suffix, label in MOUTHS:
        add_xfl_part(xfl, parts, f"twilight-mouth-{suffix}", "mouth", label, PUPPET + "Twilight", [7],
                     frame=frame, colorMap=MARE_COLOR)
    add_xfl_part(xfl, parts, "twilight-eye-blink", "eye", "闭眼眨眼", PUPPET + "Twilight", [8], frame=3,
                 colorMap={"coat": MARE_COLOR["coat"]})

    add_xfl_part(xfl, parts, "unicorn-horn-standard", "horn", "标准独角", PUPPET + "Twilight", [3],
                 inheritCoat=True, colorMap={**MARE_COLOR, "hornGroove": ["#795b8a"]})
    add_xfl_part(xfl, parts, "alicorn-horn-tall", "horn", "天角兽长角", "COMPONENTS_ALL/CELESTIA/Celestia_Horn_Side", [0],
                 anchor=(4, -6), scale=0.41, inheritCoat=True,
                 colorMap={"coat": ["#fff9fd"], "coatOutline": ["#f0d0e2"], "hornGroove": ["#4abcac"]})

    for style, symbol, near, back, label, colors in (
        ("dynamic", "RD", 13, 39, "动感羽翼", ("#9edbf8", "#6dabdd", "#88c6eb", "#6dabdc")),
        ("soft", "Fluttershy", 12, 41, "柔和羽翼", ("#fff8ad", "#ebd463", "#f6e688", "#ecd464")),
    ):
        wing_id = f"pegasus-wing-{style}"
        add_xfl_part(xfl, parts, f"{wing_id}-top", "wing", label, PUPPET + symbol, [near],
                     inheritCoat=True, linkedBack=f"{wing_id}-back",
                     colorMap={"coat": [colors[0]], "coatOutline": [colors[1]]})
        add_xfl_part(xfl, parts, f"{wing_id}-back", "wing-back", f"{label}（远侧）", PUPPET + symbol, [back],
                     inheritCoat=True, colorMap={"coatFar": [colors[2]], "coatFarOutline": [colors[3]]})
    return parts


def write_stallion(parts):
    root = ET.parse(REPO / STALLION_RELATIVE).getroot()
    head = next(group for group in root if group.get("transform") == "matrix(1 0 0 1 -72.6 -1.8)")
    # Isolate the eye group, closed smile, and ear from the original layered export.
    mouth_group = next(group for group in head if group.get("transform") == "matrix(1 0 0 1 70.7 -0.85)")
    mouth = deepcopy(mouth_group)
    for node in list(mouth)[:2]:
        mouth.remove(node)
    for node in list(mouth_group)[2:]:
        mouth_group.remove(node)
    eye = [group for group in head if group.get("clip-path") == "url(#c1)" or group.get("transform") in {
        "matrix(1 0 0 1 -6.35 -91)", "matrix(1 0 0 1 -6.1 -90.9)",
    }]
    ear = next(group for group in head if group.get("transform") == "matrix(1 0 0 1 69.75 1.9)")
    for node in [*eye, ear]:
        head.remove(node)
    defs = root.find(SVG + "defs")
    root.remove(defs)
    for node in list(head):
        if node.get("clip-path", "").startswith("url(") or any(child.get("clip-path") for child in node):
            head.remove(node)
    remove_invisible(root)
    write_svg(LIBRARY / "base" / "neon-lights-stallion-left.svg", root)

    ear_svg = svg_root([-39, -139, 36, 65])
    empty_group(ear_svg, head.get("transform")).append(ear)
    write_svg(LIBRARY / "base" / "neon-lights-stallion-ear-left.svg", ear_svg)

    eye_svg = svg_root([-81, -95, 47, 48])
    eye_defs = ET.SubElement(eye_svg, SVG + "defs")
    eye_defs.extend(node for node in defs if node.get("id") in {"c1", "g2"})
    empty_group(eye_svg, head.get("transform")).extend(eye)
    mouth_svg = svg_root([-104, -62, 28, 26])
    empty_group(mouth_svg, head.get("transform")).append(mouth)
    for slot, label, svg, colors in (
        ("eye", "标准公马眼型", eye_svg, eye_colors(eye_svg)),
        ("mouth", "公马浅笑", mouth_svg, {"coatOutline": ["#8eb3ba"]}),
    ):
        add_part(parts, "mane-six", f"stallion-{slot}", slot, label, svg,
                 source_reference(STALLION_RELATIVE, "Neon Lights frame 8, Ponies in Reverse / playerdotexe", STALLION_URL),
                 project_stage_origin(STALLION_ANCHORS[slot], STALLION_SCALE, STALLION_ORIGIN),
                 STALLION_SCALE, colorMap=colors)


def write_presets():
    presets = []
    for prefix, preset_id, label, _, species, coat, coat_outline, *_ in PONIES:
        parts = {slot: f"{prefix}-{slot}" for slot in ("mane-front", "mane-back", "tail", "eye", "cutie-mark")}
        parts["mouth"] = "twilight-mouth-grin" if prefix == "rainbow" else "twilight-mouth-smile"
        if species == "unicorn":
            parts["horn"] = "unicorn-horn-standard"
        if prefix == "rainbow":
            parts["wing"] = "pegasus-wing-dynamic-top"
        if prefix == "fluttershy":
            parts.update({"wing": "pegasus-wing-soft-top", "mane-far": "fluttershy-mane-far"})
        if prefix == "applejack":
            parts.update({"face-mark": "applejack-freckles", "hat": "applejack-stetson"})
        presets.append({"id": preset_id, "label": label, "base": "mare", "species": species,
                        "parts": parts, "colors": {"coat": coat, "coatOutline": coat_outline}})

    presets.extend([
        {"id": "king-sombra", "label": "黑晶王", "base": "stallion", "species": "unicorn",
         "parts": {"mane-front": "sombra-mane-front-left", "mane-back": "sombra-mane-back-left",
                   "tail": "sombra-tail-left", "hat": "sombra-helmet-left", "neck": "sombra-neck-armor-left",
                   "eye": "stallion-eye", "mouth": "stallion-mouth", "horn": "unicorn-horn-standard"},
         "colors": {"coat": "#545663", "coatOutline": "#363747", "eye": "#d44c66"}},
        {"id": "mint-starlight", "label": "薄荷星光天角兽", "base": "mare", "species": "alicorn",
         "parts": {"mane-front": "rarity-mane-front", "mane-back": "rarity-mane-back", "tail": "rainbow-tail",
                   "eye": "fluttershy-eye", "mouth": "twilight-mouth-smile", "horn": "alicorn-horn-tall",
                   "wing": "pegasus-wing-soft-top", "cutie-mark": "twilight-cutie-mark"},
         "colors": {"coat": "#a8e7d4", "coatOutline": "#64bca7", "eye": "#68c8bc"}},
    ])
    write_json(LIBRARY / "presets.json", presets)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--renderer", required=True, type=Path, help="local xfl_renderer.py")
    parser.add_argument("--fla", type=Path, default=REPO / FLA_RELATIVE, help="CS5 resource archive")
    args = parser.parse_args()

    module_spec = importlib.util.spec_from_file_location("xfl_renderer", args.renderer)
    renderer = importlib.util.module_from_spec(module_spec)
    sys.dont_write_bytecode = True
    module_spec.loader.exec_module(renderer)
    xfl = renderer.XFLArchive(args.fla)
    write_mare_base(xfl)
    parts = write_mane_six(xfl)
    write_stallion(parts)
    write_json(LIBRARY / "mane-six" / "parts.json", parts)
    write_presets()


if __name__ == "__main__":
    main()
