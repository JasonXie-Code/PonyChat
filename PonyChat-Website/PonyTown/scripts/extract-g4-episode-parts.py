"""Extract calibrated workshop parts from the local television animation XFLs."""

import argparse
from dataclasses import dataclass
import importlib.util
from pathlib import Path
import sys
from xml.etree import ElementTree as ET


sys.dont_write_bytecode = True
SPEC = importlib.util.spec_from_file_location("rig_additions", Path(__file__).with_name("extract-g4-rig-additions.py"))
RIG = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(RIG)
G4 = RIG.G4
FOLDER = "phase-four-rigs"
SOURCES = {
    "puppets": "community/mlp-fim-flash-resource-v2.4-cs5.fla",
    "students": "archives/corrected/710_C08_Students.fla",
    "daybreaker": "archives/corrected/710_c13_daybreaker.fla",
    "derpy": "archives/corrected/WB_academy_derpy.CS6.fla",
    "shadow-play": "animation-sources/selected/s07e26-shadow-play-scenes-update--ksuh19.fla",
    "geese": "animation-sources/selected/s09e04-sparkles-seven-assets--904_C02_Glare_Geese.fla",
}


@dataclass(frozen=True)
class Part:
    id: str
    slot: str
    label: str
    symbol: str
    width: float
    mount: tuple[float, float]
    frame: int = 0
    layers: tuple[int, ...] | None = None
    flip: bool = False
    over_shoulder: bool = False
    far_wing: str | None = None
    adjustment: tuple[float, float, float] | None = None


def puppet(name):
    return "Basic Puppets/BasicPuppet_" + name


def foal(name):
    return "Basic Puppets/Fillies and Colts/BasicPuppet_" + name


CELESTIA = "COMPONENTS_ALL/CELESTIA/"
JOBS = {
    "puppets": [
        Part("celestia-sun-crown", "hat", "宇宙公主太阳王冠", CELESTIA + "Celestia_Crown_Side", 62, (0.61, 0.8)),
        Part("celestia-sun-collar", "neck", "宇宙公主太阳项圈", CELESTIA + "Celestia_Collar01_Side", 67, (0.59, 0.3)),
        Part("celestia-aurora-bangs", "mane-front", "宇宙公主极光前鬃", CELESTIA + "Celestia_Hair01_Side", 83, (0.51, 0.42)),
        Part("celestia-aurora-tail", "tail", "宇宙公主极光尾", CELESTIA + "Celestia_Tail_Side", 97, (0.14, 0.31), adjustment=(-8, 6, 1)),
        Part("celestia-royal-wing-near", "wing", "宇宙公主舒展羽翼", CELESTIA + "Celestia_WingStatic_Near_Side", 125, (0.28, 0.77), far_wing="celestia-royal-wing-far"),
        Part("celestia-royal-wing-far", "wing-back", "宇宙公主舒展羽翼（远侧）", CELESTIA + "Celestia_WingStatic_Far_Side", 125, (0.28, 0.77)),
        Part("celestia-sun-mark", "cutie-mark", "宇宙公主太阳标志", CELESTIA + "Celestia_CutieMark_Side", 22, (0.5, 0.5)),
        Part("zecora-mohawk", "mane-front", "泽科拉立鬃", puppet("Zecora"), 103, (0.42, 0.8), layers=(4,)),
        Part("zecora-rear-stripes", "mane-back", "泽科拉条纹后鬃", puppet("Zecora"), 65, (0.37, 0.17), layers=(11,)),
        Part("zecora-stripe-tail", "tail", "泽科拉条纹尾", puppet("Zecora"), 85, (0.08, 0.13), layers=(24, 25)),
        Part("zecora-swirl-mark", "cutie-mark", "泽科拉旋纹标志", puppet("Zecora"), 22, (0.5, 0.5), layers=(13,)),
        Part("cheerilee-bangs", "mane-front", "车厘子亮粉前鬃", puppet("cheerilee3Q"), 91, (0.5, 0.52), layers=(1, 2, 3)),
        Part("cheerilee-mane", "mane-back", "车厘子条纹长鬃", puppet("cheerilee3Q"), 62, (0.35, 0.2), layers=(5, 6, 7), over_shoulder=True),
        Part("cheerilee-tail", "tail", "车厘子长尾", puppet("cheerilee3Q"), 89, (0.1, 0.13), layers=(41, 44)),
        Part("cheerilee-flower-mark", "cutie-mark", "车厘子花朵标志", puppet("cheerilee3Q"), 22, (0.5, 0.5), layers=(23,)),
        Part("apple-bloom-ribbon", "hat", "苹果丽丽蝴蝶结", foal("AppleBloom"), 71, (0.31, 0.78), layers=(16,)),
        Part("apple-bloom-bangs", "mane-front", "苹果丽丽红色卷鬃", foal("AppleBloom"), 91, (0.51, 0.61), layers=(2,)),
        Part("apple-bloom-mane", "mane-back", "苹果丽丽束后鬃", foal("AppleBloom"), 52, (0.48, 0.23), layers=(12, 13, 14), over_shoulder=True),
        Part("apple-bloom-tail", "tail", "苹果丽丽红色卷尾", foal("AppleBloom"), 77, (0.14, 0.27), layers=(40,)),
        Part("scootaloo-bangs", "mane-front", "醒目露露短鬃", foal("scootaloo"), 87, (0.54, 0.59), layers=(2, 3, 4)),
        Part("scootaloo-mane", "mane-back", "醒目露露短后鬃", foal("scootaloo"), 45, (0.43, 0.21), layers=(19,)),
        Part("scootaloo-tail", "tail", "醒目露露短尾", foal("scootaloo"), 68, (0.13, 0.31), layers=(43,)),
        Part("sweetie-belle-bangs", "mane-front", "甜心宝宝双色卷鬃", foal("Sweetie"), 104, (0.53, 0.63), layers=(1, 5, 6)),
        Part("sweetie-belle-mane", "mane-back", "甜心宝宝双色后鬃", foal("Sweetie"), 53, (0.43, 0.21), layers=(2, 7, 8), over_shoulder=True),
        Part("snails-orange-bangs", "mane-front", "蜗蜗橙色尖刘海", foal("Snails"), 86, (0.51, 0.57), layers=(1, 4, 5, 6)),
        Part("snails-orange-tail", "tail", "蜗蜗橙色尖尾", foal("Snails"), 68, (0.1, 0.42), layers=(37, 38, 39)),
        Part("snips-short-mane", "mane-front", "剪剪蓝色短鬃", foal("Snips"), 83, (0.57, 0.66), layers=(3,)),
        Part("snips-short-tail", "tail", "剪剪蓝色短尾", foal("Snips"), 58, (0.14, 0.22), layers=(33,)),
    ],
    "students": [
        Part("magic-school-pigtail", "mane-back", "魔法学校卷束马鬃", "YFS1_Pony_Tail", 64, (0.22, 0.18)),
        Part("magic-school-striped-tie", "neck", "魔法学校条纹颈饰", "YFS1_Tie", 30, (0.59, 0.2)),
        Part("magic-school-wave-tail", "tail", "魔法学校波浪尾", "YFS2_Tail", 82, (0.11, 0.22)),
        Part("magic-school-braided-tail", "tail", "魔法学校编发尾", "YFS3_Tail", 74, (0.12, 0.15)),
        Part("magic-school-swept-bangs", "mane-front", "魔法学校侧梳刘海", "YMS_Mane_Top", 92, (0.53, 0.64)),
        Part("magic-school-tuft-tail", "tail", "魔法学校蓬松短尾", "YMS_Tail", 70, (0.13, 0.22)),
    ],
    "daybreaker": [
        Part("daybreaker-gold-helm", "hat", "日耀焰纹金盔", "DBR_helmet", 73, (0.57, 0.38)),
        Part("daybreaker-fiery-horn", "horn", "日耀火焰长角", "DBR_horn", 13, (0.55, 0.92)),
        Part("daybreaker-flame-mane", "mane-back", "日耀火焰鬃毛", "DBR_Mane", 114, (0.24, 0.24)),
        Part("daybreaker-flame-tail", "tail", "日耀火焰尾", "DBR_tail", 97, (0.13, 0.36)),
        Part("daybreaker-sun-mark", "cutie-mark", "日耀烈日标志", "DBR_Cutie_Mark", 21, (0.5, 0.5)),
    ],
    "derpy": [
        Part("derpy-wonderbolt-tail", "tail", "小呆浅金卷尾", "DP&#042Tail", 79, (0.12, 0.2)),
        Part("derpy-cloud-cutie-mark", "cutie-mark", "小呆气泡标志", "DP&#042CutieMark", 22, (0.5, 0.5)),
    ],
    "shadow-play": [
        Part("mistmane-swept-bangs", "mane-front", "雾鬃卷发", "MMO/MMO_hair01", 72, (0.5, 0.76)),
        Part("mistmane-flower-collar", "neck", "雾鬃花形项圈", "MMO/MMO_collar", 45, (0.54, 0.32)),
        Part("meadowbrook-herbal-necklace", "neck", "草药医师吊坠", "MB_Necklace_1", 49, (0.61, 0.3)),
        Part("meadowbrook-tied-tail", "tail", "草药医师束尾", "MB_Tail", 82, (0.11, 0.25)),
        Part("meadowbrook-healer-mask", "hat", "草药医师木雕面具", "PR_Healer_Mask_17", 71, (0.62, 0.25)),
    ],
    "geese": [
        Part("goose-flight-wing-near", "wing", "白鹅羽翼", "GG_wing_side", 95, (0.24, 0.56), far_wing="goose-flight-wing-far"),
        Part("goose-flight-wing-far", "wing-back", "白鹅羽翼（远侧）", "GG_wing_side_far", 92, (0.24, 0.56)),
    ],
}


def make_part(xfl, part):
    if part.layers is not None:
        root = G4.export_xfl(xfl, part.symbol, part.layers, close_gaps=True)
    else:
        root = RIG.export(xfl, part.symbol, part.frame)
    if part.flip:
        x, y, w, h = G4.view_box(root)
        flipped = G4.svg_root([-x - w, y, w, h])
        G4.empty_group(flipped, "scale(-1 1)").extend(root)
        root = flipped
    return root


def write_parts(renderer, selected, allow_dropped):
    parts = []
    for source, group in JOBS.items():
        path = G4.RAW / SOURCES[source]
        xfl = renderer.XFLArchive(RIG.corrected_xfl(path.read_bytes()))
        relative = path.relative_to(G4.REPO).as_posix()
        for part in group:
            if selected and part.id not in selected:
                continue
            try:
                svg = make_part(xfl, part)
            except ValueError as error:
                if not allow_dropped:
                    raise
                print(f"DROP {part.id}: {error}")
                continue
            x, y, w, h = G4.view_box(svg)
            options = {}
            if part.slot in ("wing", "wing-back", "horn"):
                options["inheritCoat"] = False
            if part.far_wing:
                options["linkedBack"] = part.far_wing
            if part.over_shoulder:
                options["layerOverride"] = "above-face"
            if part.adjustment:
                options["baseOffsets"] = {"mare": part.adjustment, "stallion": part.adjustment}
            anchor = (x + part.mount[0] * w, y + part.mount[1] * h)
            detail = f"{path.stem} / {part.symbol}, frame {part.frame}"
            if part.layers is not None:
                detail += " / layers " + ", ".join(map(str, part.layers))
            G4.add_part(parts, FOLDER, part.id, part.slot, part.label, svg, G4.source_reference(relative, detail),
                        anchor, part.width / w, **options)
    G4.write_json(G4.LIBRARY / FOLDER / "parts.json", parts)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--renderer", required=True, type=Path, help="local xfl_renderer.py")
    parser.add_argument("--review-candidates", action="store_true", help="skip empty draft symbols for visual inspection")
    args = parser.parse_args()
    spec = importlib.util.spec_from_file_location("xfl_renderer", args.renderer)
    renderer = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(renderer)
    write_parts(renderer, None, args.review_candidates)


if __name__ == "__main__":
    main()
