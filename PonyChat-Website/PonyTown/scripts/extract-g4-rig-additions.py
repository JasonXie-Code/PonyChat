"""Add offline parts from The Perfect Pear and compatible community XFL rigs."""

import argparse
import importlib.util
import io
from pathlib import Path
import struct
import sys
import zipfile
from xml.etree import ElementTree as ET


SPEC = importlib.util.spec_from_file_location("g4_mane_six", Path(__file__).with_name("extract-g4-mane-six.py"))
G4 = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(G4)
EPISODE = G4.RAW / "animation-sources" / "selected" / "s07e13-pear-butter" / "scenes" / "MLP713_200.fla"
PEAR_TURNAROUND = EPISODE.parents[1] / "713_C15_Young_Adult_Pear_Butter.fla"
PEAR_PROFILE_FRAME = 110
PEAR_PROFILE_SCALE = 0.68
PEAR_PROFILE_EYE = (-90.5, -47.81)
COMMUNITY = G4.RAW / "community" / "zeffdakilla-pony-rigs.zip"
COMMUNITY_URL = "https://zeffdakilla.neocities.org/"
COMMUNITY_CREDIT = "zeffdakilla, SunBusting, TiredBrony, MintyRoot"

# Mount coordinates are in the original symbols, before scaling to the common
# studio viewport. Frame indices are Flash's zero-based timeline indices.
EPISODE_PARTS = [
    ("pear-butter-tail", "tail", "梨子酱卷尾", "YAP_tailcomp", 0, (2, 1), 90),
    ("bright-mac-bangs", "mane-front", "亮麦刘海", "BRM_Hair_Bangs_Comp", 0, (-57, -19), 100),
    ("bright-mac-mane", "mane-back", "亮麦后鬃", "BRM_manecomp", 0, (4, 3), 42),
    ("bright-mac-tail", "tail", "亮麦卷尾", "BRM_tailcomp", 0, (2, 1), 81),
    ("bright-mac-hat", "hat", "亮麦宽檐帽", "BRM_Hat01", 3, (0, 18), 121),
    ("bright-mac-mark", "cutie-mark", "亮麦可爱标志", "BRM_Cutiemark", 0, (0, 0), 22),
]
COMMUNITY_PARTS = [
    ("Applejack", "community-applejack-stetson", "hat", "苹果嘉儿宽檐牛仔帽", "Applejack/Aj.Hat", 3, (0.5, 0.52), 113),
    ("Alicorn Twilight Sparkle", "community-twilight-folded-wing", "wing", "紫悦收拢羽翼", "Twilight Sparkle/Twilight  WINGS", 0, (0.2, 0.6), 79),
    ("Fluttershy", "community-fluttershy-hair-curl", "mane-back", "柔柔披肩长发", "Fluttershy/ManeParts/Hair", 4, (0.52, 0.16), 46),
    ("Pinkie Pie", "community-pinkie-hair", "mane-front", "碧琪蓬松前发", "Pinkie Pie/PP►Hair", 0, (0.51, 0.42), 119),
    ("Rainbow Dash", "community-rainbow-open-wing", "wing", "云宝舒展羽翼", "Rainbow Dash/RBD►Side Wing Front", 0, (0.16, 0.86), 71),
    ("Rarity", "community-rarity-hair", "mane-front", "珍奇卷曲刘海", "Rarity/Rarity Hair", 1, (0.5, 0.65), 88),
    ("Twilight Sparkle", "community-twilight-rear-mane", "mane-back", "紫悦层叠后鬃", "Twilight Sparkle/Twilight &#062 NeckManeBack", 1, (0.54, 0.13), 42),
]


def corrected_xfl(data):
    # Adobe Animate sets some older archives' central-directory size to a
    # value 54 bytes too large. Correct the header in memory, leaving all
    # original compressed members and the local source archives intact.
    end = data.rfind(b"PK\x05\x06")
    if end >= 0:
        size, offset = struct.unpack_from("<II", data, end + 12)
        if data[offset:offset + 4] == b"PK\x01\x02" and size - (end - offset) == 54:
            data = data[:end + 12] + struct.pack("<I", end - offset) + data[end + 16:]
    return io.BytesIO(data)


def export(xfl, symbol, frame):
    svg = ET.fromstring(xfl.export_layers_to_svg(symbol, frame_idx=frame))
    G4.remove_invisible(svg)
    if next(svg.iter(G4.SVG + "path"), None) is None:
        raise ValueError(f"No geometry: {symbol}, frame {frame}")
    G4.close_antialias_gaps(svg)
    return svg


def add_episode_parts(factory, parts):
    xfl = factory(corrected_xfl(EPISODE.read_bytes()))
    source_path = EPISODE.relative_to(G4.REPO).as_posix()
    for part_id, slot, label, symbol, frame, anchor, width in EPISODE_PARTS:
        root = export(xfl, symbol, frame)
        G4.add_part(parts, "rig-additions", part_id, slot, label, root,
                    G4.source_reference(source_path, f"The Perfect Pear / {symbol}, frame {frame}"),
                    anchor, width / G4.view_box(root)[2])


def pear_profile_layers(xfl, symbol, layers, close_gaps=True):
    svg = ET.fromstring(xfl.export_layers_to_svg(symbol, set(layers), frame_idx=PEAR_PROFILE_FRAME))
    G4.remove_invisible(svg)
    if close_gaps:
        G4.close_antialias_gaps(svg)
    if symbol == "~YAP_Head":
        # The turnaround's head is translated and tilted relative to the body.
        return G4.rotate_svg(svg, (0, 0), (-76.35, -43.8), -2)
    return svg


def enclose_shapes(*roots):
    boxes = [G4.view_box(root) for root in roots]
    left = min(box[0] for box in boxes)
    top = min(box[1] for box in boxes)
    right = max(box[0] + box[2] for box in boxes)
    bottom = max(box[1] + box[3] for box in boxes)
    return G4.svg_root((left, top, right - left, bottom - top), (node for root in roots for node in root))


def add_pear_profile(factory, parts):
    xfl = factory(corrected_xfl(PEAR_TURNAROUND.read_bytes()))
    path = PEAR_TURNAROUND.relative_to(G4.REPO).as_posix()
    char = "~YAP_Character"
    head = "~YAP_Head"
    profile = [
        ("pear-butter-bangs", "mane-front", "金梨果酱原版卷刘海",
         pear_profile_layers(xfl, head, (2, 4, 6)), f"{head} layers 2, 4, 6", {}),
        ("pear-butter-mane", "mane-back", "金梨果酱青色发圈束发",
         # The head's lower curl overlaps the neck and sits under the tied lock.
         enclose_shapes(pear_profile_layers(xfl, head, (34,)), pear_profile_layers(xfl, char, (4,))),
         f"{head} layer 34 and {char} layer 4",
         {"layerOverride": "above-face"}),
        ("pear-butter-mane-far", "mane-far", "金梨果酱远侧卷鬃",
         enclose_shapes(pear_profile_layers(xfl, char, (33,)), pear_profile_layers(xfl, head, (36,))),
         f"{char} layer 33 and {head} layer 36", {}),
        ("pear-butter-eye", "eye", "金梨果酱原版青绿眼",
         pear_profile_layers(xfl, head, (15, 17, 18, 19, 20, 21), close_gaps=False),
         f"{head} layers 15, 17–21", {}),
        ("pear-butter-freckles", "face-mark", "金梨果酱雀斑",
         pear_profile_layers(xfl, head, (27,), close_gaps=False), f"{head} layer 27", {}),
    ]
    target_eye = G4.MARE_ANCHORS["eye"]
    for part_id, slot, label, root, layers, options in profile:
        target = G4.MARE_ANCHORS[slot]
        anchor = tuple(source + (point - eye) / PEAR_PROFILE_SCALE
                       for source, point, eye in zip(PEAR_PROFILE_EYE, target, target_eye))
        if slot == "eye":
            options["colorMap"] = G4.eye_colors(root)
        detail = f"The Perfect Pear / left profile, frame {PEAR_PROFILE_FRAME}, {layers}"
        G4.add_part(parts, "rig-additions", part_id, slot, label, root,
                    G4.source_reference(path, detail), anchor, PEAR_PROFILE_SCALE, **options)


def add_community_parts(factory, parts):
    source_path = COMMUNITY.relative_to(G4.REPO).as_posix()
    with zipfile.ZipFile(COMMUNITY) as archive:
        for rig, part_id, slot, label, symbol, frame, fraction, width in COMMUNITY_PARTS:
            member = f"MLP Rigs/{rig}.fla"
            xfl = factory(corrected_xfl(archive.read(member)))
            root = export(xfl, symbol, frame)
            x, y, w, h = G4.view_box(root)
            if part_id == "community-applejack-stetson":
                root = G4.rotate_svg(root, (x + w / 2, y + h / 2), (0, 0), -35)
                x, y, w, h = G4.view_box(root)
            anchor = (x + fraction[0] * w, y + fraction[1] * h)
            options = {}
            if slot == "wing":
                options["inheritCoat"] = False
            if slot == "mane-back":
                options["layerOverride"] = "above-face"
            G4.add_part(parts, "rig-additions", part_id, slot, label, root,
                        G4.source_reference(source_path, f"{COMMUNITY_CREDIT} / {member} / {symbol}, frame {frame}", COMMUNITY_URL),
                        anchor, width / w, **options)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--renderer", required=True, type=Path, help="local xfl_renderer.py")
    args = parser.parse_args()
    spec = importlib.util.spec_from_file_location("xfl_renderer", args.renderer)
    renderer = importlib.util.module_from_spec(spec)
    sys.dont_write_bytecode = True
    spec.loader.exec_module(renderer)
    parts = []
    add_episode_parts(renderer.XFLArchive, parts)
    add_pear_profile(renderer.XFLArchive, parts)
    add_community_parts(renderer.XFLArchive, parts)
    G4.write_json(G4.LIBRARY / "rig-additions" / "parts.json", parts)


if __name__ == "__main__":
    main()
