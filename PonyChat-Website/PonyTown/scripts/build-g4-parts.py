"""Validate the G4 artwork and build deterministic inline libraries."""

import argparse
import json
import math
import re
from pathlib import Path
from xml.etree import ElementTree

from g4_palette import PATH_ARITY, PATH_TOKEN, SOLID, infer_color_slots
from g4_svg import GEOMETRY, NUMBER, PAINT, SVG, canonical_color, normalize_svg, serialize_svg, tag_name


ROOT = Path(__file__).resolve().parents[1] / "assets" / "g4-parts"
PART_ID = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
# Mirrors PixelPonyActivity.SAFE_PATH_SEGMENT_REGEX.
SAFE_PATH_SEGMENT = re.compile(r"[A-Za-z0-9._-]+")
JSON_OPTIONS = {"ensure_ascii": False, "allow_nan": False}
TRANSFORM_OP = re.compile(r"(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)", re.I)
IDENTITY_MATRIX = (1.0, 0.0, 0.0, 1.0, 0.0, 0.0)


def mat_mul(m1, m2):
    a1, b1, c1, d1, e1, f1 = m1
    a2, b2, c2, d2, e2, f2 = m2
    return (
        a1 * a2 + c1 * b2,
        b1 * a2 + d1 * b2,
        a1 * c2 + c1 * d2,
        b1 * c2 + d1 * d2,
        a1 * e2 + c1 * f2 + e1,
        b1 * e2 + d1 * f2 + f1,
    )


def mat_apply(m, x, y):
    a, b, c, d, e, f = m
    return a * x + c * y + e, b * x + d * y + f


def parse_transform(value):
    m = IDENTITY_MATRIX
    if not value:
        return m
    for match in TRANSFORM_OP.finditer(value):
        op = match[1].lower()
        nums = [float(v) for v in NUMBER.findall(match[2])]
        if op == "matrix" and len(nums) == 6:
            op_m = tuple(nums)
        elif op == "translate" and len(nums) >= 1:
            op_m = (1.0, 0.0, 0.0, 1.0, nums[0], nums[1] if len(nums) > 1 else 0.0)
        elif op == "scale" and len(nums) >= 1:
            sx = nums[0]
            sy = nums[1] if len(nums) > 1 else sx
            op_m = (sx, 0.0, 0.0, sy, 0.0, 0.0)
        elif op == "rotate" and len(nums) >= 1:
            rad = math.radians(nums[0])
            cos_a, sin_a = math.cos(rad), math.sin(rad)
            op_m = (cos_a, sin_a, -sin_a, cos_a, 0.0, 0.0)
            if len(nums) >= 3:
                cx, cy = nums[1], nums[2]
                op_m = mat_mul((1.0, 0.0, 0.0, 1.0, cx, cy), mat_mul(op_m, (1.0, 0.0, 0.0, 1.0, -cx, -cy)))
        elif op == "skewx" and len(nums) >= 1:
            op_m = (1.0, 0.0, math.tan(math.radians(nums[0])), 1.0, 0.0, 0.0)
        elif op == "skewy" and len(nums) >= 1:
            op_m = (1.0, math.tan(math.radians(nums[0])), 0.0, 1.0, 0.0, 0.0)
        else:
            continue
        m = mat_mul(m, op_m)
    return m


def _quad_extrema(v0, v1, v2):
    denom = v0 - 2.0 * v1 + v2
    if abs(denom) > 1e-12:
        t = (v0 - v1) / denom
        if 0.0 < t < 1.0:
            mt = 1.0 - t
            return [mt * mt * v0 + 2.0 * mt * t * v1 + t * t * v2]
    return []


def _cubic_extrema(v0, v1, v2, v3):
    out = []
    a = -v0 + 3.0 * v1 - 3.0 * v2 + v3
    b = 2.0 * (v0 - 2.0 * v1 + v2)
    c = v1 - v0
    roots = []
    if abs(a) < 1e-12:
        if abs(b) > 1e-12:
            roots.append(-c / b)
    else:
        disc = b * b - 4.0 * a * c
        if disc >= 0.0:
            sq = math.sqrt(disc)
            roots.extend(((-b + sq) / (2.0 * a), (-b - sq) / (2.0 * a)))
    for t in roots:
        if 0.0 < t < 1.0:
            mt = 1.0 - t
            out.append(mt**3 * v0 + 3.0 * mt**2 * t * v1 + 3.0 * mt * t**2 * v2 + t**3 * v3)
    return out


def _path_bounds(d, m):
    tokens = PATH_TOKEN.findall(d or "")
    xs, ys = [], []

    def add_pt(px, py):
        tx, ty = mat_apply(m, px, py)
        xs.append(tx)
        ys.append(ty)
        return tx, ty

    x = y = sx = sy = 0.0
    prev_cx = prev_cy = None
    prev_op = ""
    cmd = ""
    idx = 0
    while idx < len(tokens):
        if tokens[idx].isalpha():
            cmd = tokens[idx]
            idx += 1
        op = cmd.upper()
        if op == "Z":
            x, y = sx, sy
            prev_cx = prev_cy = None
            prev_op = "Z"
            cmd = ""
            continue
        arity = PATH_ARITY.get(op, 0)
        if not arity or idx + arity > len(tokens):
            break
        args = [float(tok) for tok in tokens[idx:idx + arity]]
        idx += arity
        dx, dy = (x, y) if cmd.islower() else (0.0, 0.0)
        if op == "M":
            x, y = args[0] + dx, args[1] + dy
            sx, sy = x, y
            add_pt(x, y)
            prev_cx = prev_cy = None
            cmd = "l" if cmd.islower() else "L"
        elif op == "L":
            x, y = args[0] + dx, args[1] + dy
            add_pt(x, y)
            prev_cx = prev_cy = None
        elif op == "H":
            x = args[0] + dx
            add_pt(x, y)
            prev_cx = prev_cy = None
        elif op == "V":
            y = args[0] + dy
            add_pt(x, y)
            prev_cx = prev_cy = None
        elif op in {"Q", "T"}:
            x0, y0 = x, y
            if op == "Q":
                qx, qy = args[0] + dx, args[1] + dy
                nx, ny = args[2] + dx, args[3] + dy
            else:
                if prev_op in {"Q", "T"} and prev_cx is not None:
                    qx, qy = 2.0 * x0 - prev_cx, 2.0 * y0 - prev_cy
                else:
                    qx, qy = x0, y0
                nx, ny = args[0] + dx, args[1] + dy
            tx0, ty0 = mat_apply(m, x0, y0)
            tqx, tqy = mat_apply(m, qx, qy)
            tx2, ty2 = mat_apply(m, nx, ny)
            xs.extend((tx0, tx2, *_quad_extrema(tx0, tqx, tx2)))
            ys.extend((ty0, ty2, *_quad_extrema(ty0, tqy, ty2)))
            prev_cx, prev_cy = qx, qy
            x, y = nx, ny
        elif op in {"C", "S"}:
            x0, y0 = x, y
            if op == "C":
                c1x, c1y = args[0] + dx, args[1] + dy
                c2x, c2y = args[2] + dx, args[3] + dy
                nx, ny = args[4] + dx, args[5] + dy
            else:
                if prev_op in {"C", "S"} and prev_cx is not None:
                    c1x, c1y = 2.0 * x0 - prev_cx, 2.0 * y0 - prev_cy
                else:
                    c1x, c1y = x0, y0
                c2x, c2y = args[0] + dx, args[1] + dy
                nx, ny = args[2] + dx, args[3] + dy
            tx0, ty0 = mat_apply(m, x0, y0)
            tc1x, tc1y = mat_apply(m, c1x, c1y)
            tc2x, tc2y = mat_apply(m, c2x, c2y)
            tx3, ty3 = mat_apply(m, nx, ny)
            xs.extend((tx0, tx3, *_cubic_extrema(tx0, tc1x, tc2x, tx3)))
            ys.extend((ty0, ty3, *_cubic_extrema(ty0, tc1y, tc2y, ty3)))
            prev_cx, prev_cy = c2x, c2y
            x, y = nx, ny
        elif op == "A":
            rx, ry, _, _, _, ex, ey = args
            ex, ey = ex + dx, ey + dy
            for px, py in ((x, y), (ex, ey), (min(x, ex) - rx, min(y, ey) - ry), (max(x, ex) + rx, max(y, ey) + ry)):
                add_pt(px, py)
            x, y = ex, ey
            prev_cx = prev_cy = None
        prev_op = op
    if not xs:
        return None
    return min(xs), min(ys), max(xs), max(ys)


def subtree_bbox(root, start_matrix=IDENTITY_MATRIX):
    min_x = min_y = math.inf
    max_x = max_y = -math.inf

    def expand(x0, y0, x1, y1, pad=0.0):
        nonlocal min_x, min_y, max_x, max_y
        min_x = min(min_x, x0 - pad)
        min_y = min(min_y, y0 - pad)
        max_x = max(max_x, x1 + pad)
        max_y = max(max_y, y1 + pad)

    def walk(node, m, fill="black", stroke="none"):
        tname = tag_name(node)
        if tname in {"defs", "clipPath", "mask", "pattern"} or node.get("display") == "none":
            return
        cur_m = mat_mul(m, parse_transform(node.get("transform", "")))
        cur_fill = node.get("fill", fill)
        cur_stroke = node.get("stroke", stroke)
        if tname in GEOMETRY:
            if cur_fill != "none" or cur_stroke not in {None, "none"}:
                pad = 0.0
                if cur_stroke not in {None, "none"}:
                    sw_match = NUMBER.match(node.get("stroke-width", "1"))
                    sw = float(sw_match[0]) if sw_match else 1.0
                    det = abs(cur_m[0] * cur_m[3] - cur_m[1] * cur_m[2])
                    pad = 0.5 * sw * math.sqrt(det) if det > 0 else 0.0
                if tname == "path":
                    bounds = _path_bounds(node.get("d", ""), cur_m)
                    if bounds:
                        expand(*bounds, pad=pad)
                elif tname in {"circle", "ellipse"}:
                    cx = float(node.get("cx", "0"))
                    cy = float(node.get("cy", "0"))
                    rx = float(node.get("r", node.get("rx", "0")))
                    ry = float(node.get("r", node.get("ry", "0")))
                    pts = [mat_apply(cur_m, cx + dx, cy + dy) for dx, dy in ((-rx, 0), (rx, 0), (0, -ry), (0, ry))]
                    expand(min(p[0] for p in pts), min(p[1] for p in pts), max(p[0] for p in pts), max(p[1] for p in pts), pad=pad)
                elif tname == "rect":
                    rx0 = float(node.get("x", "0"))
                    ry0 = float(node.get("y", "0"))
                    rw = float(node.get("width", "0"))
                    rh = float(node.get("height", "0"))
                    pts = [mat_apply(cur_m, rx0 + dx, ry0 + dy) for dx in (0, rw) for dy in (0, rh)]
                    expand(min(p[0] for p in pts), min(p[1] for p in pts), max(p[0] for p in pts), max(p[1] for p in pts), pad=pad)
                elif tname in {"polygon", "polyline"}:
                    coords = [float(v) for v in NUMBER.findall(node.get("points", ""))]
                    pts = [mat_apply(cur_m, px, py) for px, py in zip(coords[::2], coords[1::2])]
                    if pts:
                        expand(min(p[0] for p in pts), min(p[1] for p in pts), max(p[0] for p in pts), max(p[1] for p in pts), pad=pad)
        for child in node:
            walk(child, cur_m, cur_fill, cur_stroke)

    walk(root, start_matrix)
    if not math.isfinite(min_x):
        return None
    return [round(min_x, 2), round(min_y, 2), round(max_x - min_x, 2), round(max_y - min_y, 2)]


def tag_eye_svg(svg, box):
    """Tag open-eye sub-layers inside <g clip-path> and compute exact pupil/highlight boxes."""
    found = None

    def find_clip(node, m):
        nonlocal found
        if found is not None:
            return
        cur_m = mat_mul(m, parse_transform(node.get("transform", "")))
        if node.get("clip-path"):
            found = (node, cur_m)
            return
        for child in node:
            if tag_name(child) != "defs":
                find_clip(child, cur_m)

    find_clip(svg, IDENTITY_MATRIX)
    if found is None:
        return None
    clip_group, clip_matrix = found
    children = [child for child in clip_group if tag_name(child) == "g"]
    if len(children) == 4 and len(clip_group) == 4:
        for child, role in zip(children, ("sclera", "iris", "pupil", "highlight")):
            child.set("data-eye-layer", role)
        sclera_node, pupil_node, highlight_node = children[0], children[2], children[3]
        is_baby_eye = False
    elif len(children) == 2 and len(clip_group) == 2:
        children[0].set("data-eye-layer", "pupil")
        children[1].set("data-eye-layer", "highlight")
        sclera_node, pupil_node, highlight_node = children[0], children[0], children[1]
        is_baby_eye = True
    else:
        raise ValueError(f"Unexpected eye clip-group child structure ({len(clip_group)} children)")

    pupil_box = subtree_bbox(pupil_node, clip_matrix)
    highlight_box = subtree_bbox(highlight_node, clip_matrix)
    clip_pupil_box = subtree_bbox(pupil_node, IDENTITY_MATRIX)
    clip_highlight_box = subtree_bbox(highlight_node, IDENTITY_MATRIX)
    clip_sclera_box = subtree_bbox(sclera_node, IDENTITY_MATRIX)
    if not all((pupil_box, highlight_box, clip_pupil_box, clip_highlight_box, clip_sclera_box)):
        raise ValueError("Unable to compute eye sub-layer bounding boxes")
    return {
        "pupilBox": pupil_box,
        "highlightBox": highlight_box,
        "clipPupilBox": clip_pupil_box,
        "clipHighlightBox": clip_highlight_box,
        "clipScleraBox": clip_sclera_box,
        "isBabyEye": is_baby_eye,
    }


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def vector(values, size):
    return (
        isinstance(values, list)
        and len(values) == size
        and all(type(value) in {float, int} and math.isfinite(value) for value in values)
    )


def box_valid(box):
    return vector(box, 4) and min(box[2:]) > 0


def text_valid(value):
    return isinstance(value, str) and bool(value.strip())


def validate_path(path, segments):
    components = path.split("/")
    allowed = {segments} if isinstance(segments, int) else set(segments)
    if len(components) not in allowed or any(
        component in {".", ".."} or not SAFE_PATH_SEGMENT.fullmatch(component)
        for component in components
    ):
        raise ValueError(f"{path}: invalid Android asset path")
    if not all(PART_ID.fullmatch(component) for component in components[:-1]):
        raise ValueError(f"{path}: use kebab-case directory names")
    if not components[-1].endswith(".svg") or not PART_ID.fullmatch(components[-1][:-4]):
        raise ValueError(f"{path}: expected a kebab-case SVG filename")


def color_map(mapping, label):
    if not isinstance(mapping, dict):
        raise ValueError(f"{label}: expected a color map")
    result = {}
    for role, values in mapping.items():
        if not isinstance(values, list) or not values or not all(map(text_valid, values)):
            raise ValueError(f"{label}: expected a non-empty color list for {role}")
        paints = [canonical_color(value) for value in values]
        if not all(SOLID.fullmatch(paint) for paint in paints):
            raise ValueError(f"{label}: expected hex colors for {role}")
        result[role] = paints
    return result


def visible_svg_colors(nodes):
    colors = set()

    def walk(node):
        if tag_name(node) in {"mask", "clipPath"}:
            return
        for attribute in PAINT:
            val = node.get(attribute)
            if val:
                colors.add(val)
        for child in node:
            walk(child)

    for root in nodes:
        walk(root)
    return colors


def validate_registered_colors(piece, nodes, label):
    available = {
        node.get(attribute) for root in nodes for node in root.iter() for attribute in PAINT
    }
    missing = {value for values in piece.values() for value in values} - available
    if missing:
        raise ValueError(f"{label}: color map refers to absent colors {', '.join(sorted(missing))}")


def compute_eye3q_color_slots(svg, box, base_color_map, is_baby_eye):
    coat_colors = set(base_color_map.get("coat", []))
    outline_colors = set(base_color_map.get("coatOutline", []))
    available = visible_svg_colors([svg])
    slots = {}
    present_coat = sorted(coat_colors & available)
    if present_coat:
        slots["coat"] = present_coat
    present_outline = sorted(outline_colors & available)
    if present_outline:
        slots["coatOutline"] = present_outline
    inferred = infer_color_slots(svg, box, "eye").get("iris", [])
    iris_colors = [c for c in inferred if c not in coat_colors and c not in outline_colors]
    if is_baby_eye:
        for node in svg.iter():
            if node.get("data-eye-layer") == "pupil":
                for sub in node.iter():
                    for attr in PAINT:
                        val = sub.get(attr, "")
                        if SOLID.fullmatch(val) and val not in {"#000000", "#ffffff", "#0b090d"}:
                            if val not in coat_colors and val not in outline_colors and val not in iris_colors:
                                iris_colors.append(val)
    if iris_colors:
        slots["iris"] = iris_colors
    return slots


def register_svg(filename, key, bundle):
    if key in bundle:
        raise ValueError(f"Duplicate SVG bundle key {key!r}")
    box, svg = normalize_svg(ROOT / filename, key)
    bundle[key] = serialize_svg(svg)
    return box, svg


def load_layout(bundle):
    layout = read_json(ROOT / "layout.json")
    bases, slots = layout["bases"], layout["slots"]
    if layout["version"] != 2 or layout["facing"] != "left" or not box_valid(layout["viewBox"]):
        raise ValueError("Expected a left-facing version 2 layout with a valid viewBox")
    if not {"mare", "stallion"} <= bases.keys() or layout["defaultBase"] not in bases:
        raise ValueError("The library requires mare and stallion bases and a valid default")
    if sorted(layout["layers"]) != sorted([*slots, "base", "base-ear"]):
        raise ValueError("Layers must contain each slot, the base, and the ear once")
    for name, slot in slots.items():
        if not text_valid(slot["label"]) or not text_valid(slot["recolorGroup"]):
            raise ValueError(f"{name}: missing slot label or recolor group")
        if "linkedTo" in slot and slot["linkedTo"] not in slots.keys() - {name}:
            raise ValueError(f"{name}: invalid linked slot")
    for name, base in bases.items():
        if not PART_ID.fullmatch(name) or not text_valid(base["label"]):
            raise ValueError(f"{name}: invalid base key or label")
        if not vector(base["origin"], 2) or not vector([base["scale"]], 1) or base["scale"] <= 0:
            raise ValueError(f"{name}: invalid base transform")
        if base["anchors"].keys() != slots.keys() or any(
            not vector(anchor, 2) for anchor in base["anchors"].values()
        ):
            raise ValueError(f"{name}: scene anchors must match the slots")
        if "avatarViewBox" in base and not box_valid(base["avatarViewBox"]):
            raise ValueError(f"{name}: invalid avatar viewBox")
        validate_path(base["file"], 2)
        base["viewBox"], svg = register_svg(base["file"], f"base-{name}", bundle)
        nodes = [svg]
        if "earFile" in base:
            validate_path(base["earFile"], 2)
            base["earViewBox"], ear = register_svg(base["earFile"], f"base-{name}-ear", bundle)
            nodes.append(ear)
        if "blinkFile" in base:
            validate_path(base["blinkFile"], 2)
            base["blinkViewBox"], blink = register_svg(base["blinkFile"], f"base-{name}-blink", bundle)
            nodes.append(blink)
        if "partScale" in base and (not vector([base["partScale"]], 1) or base["partScale"] <= 0):
            raise ValueError(f"{name}: invalid partScale")
        if "earPivot" in base and not vector(base["earPivot"], 2):
            raise ValueError(f"{name}: invalid earPivot")
        base["colorMap"] = color_map(base["colorMap"], name)
        validate_registered_colors(base["colorMap"], nodes, name)
        allowed_base_colors = {c for vals in base["colorMap"].values() for c in vals}
        if "earStates" in base:
            es = base["earStates"]
            if not isinstance(es, dict):
                raise ValueError(f"{name}: invalid earStates metadata")
            ear_state_vbs = {}
            for view_key, key_prefix in (
                ("side", "ear"),
                ("near3q", "ear-near-3q"),
                ("far3q", "ear-far-3q"),
            ):
                view_map = es.get(view_key)
                if not isinstance(view_map, dict):
                    raise ValueError(f"{name}: missing earStates.{view_key}")
                ear_state_vbs[view_key] = {}
                for pose_key in ("perked", "relaxed", "droop", "pinned"):
                    efile = view_map.get(pose_key)
                    if not text_valid(efile):
                        raise ValueError(f"{name}: missing earStates.{view_key}.{pose_key}")
                    validate_path(efile, (2, 3))
                    b_key = f"base-{name}-{key_prefix}-{pose_key}"
                    ebox, esvg = register_svg(efile, b_key, bundle)
                    ear_state_vbs[view_key][pose_key] = ebox
                    extra_colors = {
                        c for c in visible_svg_colors([esvg]) if SOLID.fullmatch(c)
                    } - allowed_base_colors
                    if extra_colors:
                        raise ValueError(
                            f"{name}: earStates.{view_key}.{pose_key} contains unmapped colors {', '.join(sorted(extra_colors))}"
                        )
            base["earStateViewBoxes"] = ear_state_vbs
        if "head3q" in base:
            h3 = base["head3q"]
            if not isinstance(h3, dict):
                raise ValueError(f"{name}: invalid head3q metadata")
            for field, key_suffix, vb_field in (
                ("body90File", "body90", "body90ViewBox"),
                ("head90File", "head90", "head90ViewBox"),
                ("head3qFile", "head3q", "head3qViewBox"),
                ("earNear3qFile", "ear-near-3q", "earNear3qViewBox"),
                ("earFar3qFile", "ear-far-3q", "earFar3qViewBox"),
                ("blinkNear3qFile", "blink-near-3q", "blinkNear3qViewBox"),
                ("blinkFar3qFile", "blink-far-3q", "blinkFar3qViewBox"),
            ):
                if field == "head90File" and field not in h3:
                    continue
                validate_path(h3[field], (2, 3))
                h3[vb_field], _ = register_svg(h3[field], f"base-{name}-{key_suffix}", bundle)
            pivots = h3.get("earPivots3q", {})
            if not vector(pivots.get("near"), 2) or not vector(pivots.get("far"), 2):
                raise ValueError(f"{name}: invalid head3q earPivots3q")
            eye_meta_3q = {}
            eye_slots_3q = {}
            for side_key, field, key_suffix, vb_field in (
                ("near", "eyeNear3qFile", "eye-near-3q", "eyeNear3qViewBox"),
                ("far", "eyeFar3qFile", "eye-far-3q", "eyeFar3qViewBox"),
            ):
                validate_path(h3[field], (2, 3))
                b_key = f"base-{name}-{key_suffix}"
                box_e, svg_e = register_svg(h3[field], b_key, bundle)
                h3[vb_field] = box_e
                meta_e = tag_eye_svg(svg_e, box_e)
                if meta_e is None:
                    raise ValueError(f"{name}: {field} missing clip-path eye layers")
                bundle[b_key] = serialize_svg(svg_e)
                eye_meta_3q[side_key] = meta_e
                eye_slots_3q[side_key] = compute_eye3q_color_slots(
                    svg_e, box_e, base["colorMap"], meta_e["isBabyEye"]
                )
            h3["eyeMeta3q"] = eye_meta_3q
            h3["eyeColorSlots3q"] = eye_slots_3q
            mouths3q = h3.get("mouths3q")
            if not isinstance(mouths3q, dict) or "default" not in mouths3q:
                raise ValueError(f"{name}: head3q.mouths3q must include 'default'")
            for mood, mfile in mouths3q.items():
                if not PART_ID.fullmatch(mood):
                    raise ValueError(f"{name}: invalid mouths3q mood {mood!r}")
                validate_path(mfile, (2, 3))
                register_svg(mfile, f"base-{name}-mouth-3q-{mood}", bundle)
            if "mouthColorMap" in h3:
                h3["mouthColorMap"] = color_map(h3["mouthColorMap"], f"{name}.head3q.mouthColorMap")
            if "freckles3qFile" in h3 and h3["freckles3qFile"]:
                validate_path(h3["freckles3qFile"], (2, 3))
                h3["freckles3qViewBox"], _ = register_svg(
                    h3["freckles3qFile"], f"base-{name}-freckles-3q", bundle
                )
        if "rig" in base:
            rig = base["rig"]
            if not isinstance(rig, dict):
                raise ValueError(f"{name}: invalid rig metadata")
            if not vector([rig.get("groundY")], 1) or not vector([rig.get("stageGroundY")], 1):
                raise ValueError(f"{name}: invalid rig groundY / stageGroundY")
            expected_order = [
                "shadow",
                "hindleg-far-upper",
                "hindleg-far-lower",
                "frontleg-far-upper",
                "frontleg-far-lower",
                "torso",
                "neck",
                "hindleg-near-upper",
                "hindleg-near-lower",
                "frontleg-near-upper",
                "frontleg-near-lower",
            ]
            if rig.get("renderOrder") != expected_order:
                raise ValueError(f"{name}: invalid rig renderOrder")
            if rig.get("cutieParent") not in {"hindLegNearUpper", "hindLegNear", "torso"}:
                raise ValueError(f"{name}: invalid rig cutieParent")
            rig_bones = rig.get("bones")
            required_bones = (
                "shadow",
                "torso",
                "neck",
                "head",
                "tail",
                "wing",
                "wingBack",
                "frontLegNearUpper",
                "frontLegNearLower",
                "frontLegFarUpper",
                "frontLegFarLower",
                "hindLegNearUpper",
                "hindLegNearLower",
                "hindLegFarUpper",
                "hindLegFarLower",
                "cutieMark",
            )
            if not isinstance(rig_bones, dict) or any(
                b not in rig_bones or not vector(rig_bones[b].get("pivot"), 2)
                for b in required_bones
            ):
                raise ValueError(f"{name}: invalid rig bones")
            rig_files = rig.get("files")
            if not isinstance(rig_files, dict):
                raise ValueError(f"{name}: invalid rig files")
            rig_viewboxes = {}
            for part_key in expected_order:
                if not text_valid(rig_files.get(part_key)):
                    raise ValueError(f"{name}: missing rig.files.{part_key}")
                validate_path(rig_files[part_key], (2, 3))
                b_key = f"base-{name}-rig-{part_key}"
                rbox, rsvg = register_svg(rig_files[part_key], b_key, bundle)
                rig_viewboxes[part_key] = rbox
                if part_key != "shadow":
                    extra_colors = {
                        c for c in visible_svg_colors([rsvg]) if SOLID.fullmatch(c)
                    } - allowed_base_colors
                    if extra_colors:
                        raise ValueError(
                            f"{name}: rig {part_key} contains unmapped colors {', '.join(sorted(extra_colors))}"
                        )
            rig["viewBoxes"] = rig_viewboxes
            if "poseFiles" in rig:
                pose_files = rig["poseFiles"]
                expected_pose_keys = (
                    "hindleg-near-sit",
                    "hindleg-far-sit",
                    "frontleg-near-lie",
                    "frontleg-far-lie",
                    "hindleg-near-lie",
                    "hindleg-far-lie",
                )
                if not isinstance(pose_files, dict):
                    raise ValueError(f"{name}: invalid rig.poseFiles")
                pose_viewboxes = {}
                for pose_key in expected_pose_keys:
                    if not text_valid(pose_files.get(pose_key)):
                        raise ValueError(f"{name}: missing rig.poseFiles.{pose_key}")
                    validate_path(pose_files[pose_key], (2, 3))
                    b_key = f"base-{name}-rig-{pose_key}"
                    pbox, psvg = register_svg(pose_files[pose_key], b_key, bundle)
                    pose_viewboxes[pose_key] = pbox
                    extra_colors = {
                        c for c in visible_svg_colors([psvg]) if SOLID.fullmatch(c)
                    } - allowed_base_colors
                    if extra_colors:
                        raise ValueError(
                            f"{name}: rig.poseFiles.{pose_key} contains unmapped colors {', '.join(sorted(extra_colors))}"
                        )
                rig["poseViewBoxes"] = pose_viewboxes
            if "poseCalibration" in rig:
                pc = rig["poseCalibration"]
                if not isinstance(pc, dict) or not isinstance(pc.get("sit"), dict) or not isinstance(pc.get("lie"), dict):
                    raise ValueError(f"{name}: invalid rig.poseCalibration")
                for mode_key, req_keys in (
                    ("sit", ("torso", "neck", "head", "frontLegNear", "frontLegFar", "hindLegNearSit", "hindLegFarSit", "cutieMark", "tail", "wing", "shadow")),
                    ("lie", ("torso", "neck", "head", "frontLegNearLie", "frontLegFarLie", "hindLegNearLie", "hindLegFarLie", "cutieMark", "tail", "wing", "shadow")),
                ):
                    if any(not isinstance(pc[mode_key].get(k), dict) for k in req_keys):
                        raise ValueError(f"{name}: incomplete rig.poseCalibration.{mode_key}")
            if "bboxes" in rig:
                rbb = rig["bboxes"]
                if not isinstance(rbb, dict) or any(
                    k not in rbb or not vector(rbb[k], 4) for k in expected_order
                ):
                    raise ValueError(f"{name}: invalid rig bboxes")
    if "wingFlap" in layout:
        wf = layout["wingFlap"]
        if not isinstance(wf, dict) or not isinstance(wf.get("frames"), list) or len(wf["frames"]) < 2:
            raise ValueError("wingFlap must define at least 2 frames")
        for idx, frame in enumerate(wf["frames"]):
            fid = frame.get("id")
            if not PART_ID.fullmatch(str(fid or "")):
                raise ValueError(f"wingFlap.frames[{idx}]: invalid id")
            for side_key, prefix in (("near", "base-wing-flap-"), ("back", "base-wing-flap-back-")):
                side = frame.get(side_key)
                if not isinstance(side, dict) or not text_valid(side.get("file")):
                    raise ValueError(f"wingFlap.{fid}.{side_key}: missing file")
                validate_path(side["file"], (2, 3))
                b_key = f"{prefix}{fid}"
                wbox, wsvg = register_svg(side["file"], b_key, bundle)
                side["viewBox"] = wbox
                side["bundleKey"] = b_key
                if not vector(side.get("anchor"), 2) or not vector([side.get("targetWidth")], 1) or side["targetWidth"] <= 0:
                    raise ValueError(f"wingFlap.{fid}.{side_key}: invalid anchor or targetWidth")
                for b_name, offset in side.get("baseOffsets", {}).items():
                    if b_name not in bases or not (vector(offset, 3) or vector(offset, 4)) or offset[2] <= 0:
                        raise ValueError(f"wingFlap.{fid}.{side_key}: invalid baseOffsets.{b_name}")
                side["colorSlots"] = color_map(side.pop("colorMap"), f"wingFlap.{fid}.{side_key}")
                validate_registered_colors(side["colorSlots"], [wsvg], f"wingFlap.{fid}.{side_key}")
    if "changelingEars" in layout:
        ce = layout["changelingEars"]
        if not isinstance(ce, dict) or not {"side", "3q"} <= ce.keys():
            raise ValueError("changelingEars must define 'side' and '3q'")
        for view_key in ("side", "3q"):
            entry = ce[view_key]
            validate_path(entry["file"], (2, 3))
            b_key = f"base-changeling-ear-{view_key}"
            box_c, svg_c = register_svg(entry["file"], b_key, bundle)
            entry["viewBox"] = box_c
            if not vector(entry.get("anchor"), 2):
                raise ValueError(f"changelingEars.{view_key}: invalid anchor")
            entry["colorSlots"] = color_map(entry.pop("colorMap"), f"changelingEars.{view_key}")
            validate_registered_colors(entry["colorSlots"], [svg_c], f"changelingEars.{view_key}")
    return layout


def load_parts(layout, bundle):
    bases, slots = layout["bases"], layout["slots"]
    parts = {}
    for manifest in sorted(ROOT.glob("*/parts.json")):
        for part in read_json(manifest):
            part_id = part["id"]
            if not PART_ID.fullmatch(part_id) or part_id in parts:
                raise ValueError(f"Invalid or duplicate part ID {part_id!r}")
            slot = slots[part["slot"]]
            if slot["category"] != part["category"]:
                raise ValueError(f"{part_id}: category does not match its slot")
            if not text_valid(part["label"]) or not vector(part["anchor"], 2):
                raise ValueError(f"{part_id}: missing label or anchor")
            if not vector([part["targetWidth"]], 1) or part["targetWidth"] <= 0:
                raise ValueError(f"{part_id}: invalid size")
            if not all(text_valid(part["source"].get(key)) for key in ("path", "detail")):
                raise ValueError(f"{part_id}: missing source reference")
            for name, offset in part.get("baseOffsets", {}).items():
                if name not in bases or not (vector(offset, 3) or vector(offset, 4)) or offset[2] <= 0:
                    raise ValueError(f"{part_id}: invalid fit offset for {name}")
            if "baseTypes" in part and (
                not isinstance(part["baseTypes"], list) or not part["baseTypes"]
                or any(name not in bases for name in part["baseTypes"])
            ):
                raise ValueError(f"{part_id}: invalid baseTypes")
            if part.get("layerOverride") not in {
                None,
                "behind-body",
                "between-body-head",
                "behind-head",
                "under-eye",
                "above-face",
                "under-ear",
                "above-horn-under-ear",
                "above-ear",
                "above-horn",
                "above-ear-under-horn",
                "above-mane",
            }:
                raise ValueError(f"{part_id}: invalid layer override")
            if "hornAboveHat" in part and type(part["hornAboveHat"]) is not bool:
                raise ValueError(f"{part_id}: invalid hornAboveHat setting")
            all_16_bones = {
                "shadow", "torso", "neck", "head", "tail", "wing", "wingBack",
                "frontLegNearUpper", "frontLegNearLower", "frontLegFarUpper", "frontLegFarLower",
                "hindLegNearUpper", "hindLegNearLower", "hindLegFarUpper", "hindLegFarLower",
                "cutieMark",
            }
            if "rigBone" in part:
                allowed_rig_bones = {"neck", "torso"} if part["slot"] == "neck" else all_16_bones
                if part["rigBone"] not in allowed_rig_bones:
                    raise ValueError(f"{part_id}: invalid rigBone {part['rigBone']!r}")
            if "rigPartsBases" in part and (
                not isinstance(part["rigPartsBases"], list) or not part["rigPartsBases"]
                or any(name not in bases for name in part["rigPartsBases"])
            ):
                raise ValueError(f"{part_id}: invalid rigPartsBases")
            if part["slot"] in {"wing", "wing-back"}:
                part.setdefault("inheritCoat", False)
            if "inheritCoat" in part and type(part["inheritCoat"]) is not bool:
                raise ValueError(f"{part_id}: invalid inheritance setting")
            part["file"] = f"{manifest.parent.name}/{part['file']}" if "/" not in part["file"] else part["file"]
            validate_path(part["file"], (2, 3))
            box, svg = register_svg(part["file"], part_id, bundle)
            if not box_valid(part["viewBox"]) or box != part["viewBox"]:
                raise ValueError(f"{part_id}: SVG viewBox differs from manifest")
            if "colorMap" in part:
                part["colorSlots"] = color_map(part.pop("colorMap"), part_id)
                validate_registered_colors(part["colorSlots"], [svg], part_id)
            else:
                part["colorSlots"] = infer_color_slots(svg, box, part["slot"])
            if part["slot"] == "eye":
                eye_meta = tag_eye_svg(svg, box)
                if eye_meta is not None:
                    part["eyeMeta"] = eye_meta
                    bundle[part_id] = serialize_svg(svg)
            if "variant3q" in part:
                v3 = part["variant3q"]
                if not isinstance(v3, dict) or not text_valid(v3.get("file")):
                    raise ValueError(f"{part_id}: invalid variant3q")
                v3["file"] = f"{manifest.parent.name}/{v3['file']}" if "/" not in v3["file"] else v3["file"]
                validate_path(v3["file"], (2, 3))
                v3_key = f"{part_id}-v3q"
                box3, svg3 = register_svg(v3["file"], v3_key, bundle)
                if "viewBox" in v3:
                    if not box_valid(v3["viewBox"]) or box3 != v3["viewBox"]:
                        raise ValueError(f"{part_id}.variant3q: SVG viewBox differs from manifest")
                else:
                    v3["viewBox"] = box3
                v3["bundleKey"] = v3_key
                if "anchor" in v3 and not vector(v3["anchor"], 2):
                    raise ValueError(f"{part_id}.variant3q: invalid anchor")
                if "targetWidth" in v3 and (not vector([v3["targetWidth"]], 1) or v3["targetWidth"] <= 0):
                    raise ValueError(f"{part_id}.variant3q: invalid targetWidth")
                if "nativeSpace" in v3 and type(v3["nativeSpace"]) is not bool:
                    raise ValueError(f"{part_id}.variant3q: invalid nativeSpace")
                if "hornAboveHat" in v3 and type(v3["hornAboveHat"]) is not bool:
                    raise ValueError(f"{part_id}.variant3q: invalid hornAboveHat")
                if "layerOverride" in v3 and v3["layerOverride"] not in {
                    None,
                    "default",
                    "behind-body",
                    "between-body-head",
                    "behind-head",
                    "under-eye",
                    "above-face",
                    "under-ear",
                    "above-horn-under-ear",
                    "above-ear",
                    "above-horn",
                    "above-ear-under-horn",
                    "above-mane",
                }:
                    raise ValueError(f"{part_id}.variant3q: invalid layerOverride")
                for b_name, offset in v3.get("baseOffsets", {}).items():
                    if b_name not in bases or not (vector(offset, 3) or vector(offset, 4)) or offset[2] <= 0:
                        raise ValueError(f"{part_id}.variant3q: invalid fit offset for {b_name}")
                if "colorMap" in v3:
                    v3["colorSlots"] = color_map(v3.pop("colorMap"), f"{part_id}.variant3q")
                    validate_registered_colors(v3["colorSlots"], [svg3], f"{part_id}.variant3q")
                else:
                    avail3 = visible_svg_colors([svg3])
                    filtered = {
                        role: [c for c in vals if c in avail3]
                        for role, vals in part["colorSlots"].items()
                    }
                    filtered = {role: vals for role, vals in filtered.items() if vals}
                    v3["colorSlots"] = filtered or infer_color_slots(svg3, box3, part["slot"])
                if "linkedFarFile" in v3 and v3["linkedFarFile"]:
                    lf = v3["linkedFarFile"]
                    v3["linkedFarFile"] = f"{manifest.parent.name}/{lf}" if "/" not in lf else lf
                    validate_path(v3["linkedFarFile"], (2, 3))
                    lf_key = f"{part_id}-v3q-far"
                    lf_box, _ = register_svg(v3["linkedFarFile"], lf_key, bundle)
                    v3["linkedFarBundleKey"] = lf_key
                    v3["linkedFarViewBox"] = lf_box
            if "rigParts" in part:
                rparts = part["rigParts"]
                if not isinstance(rparts, list) or not rparts:
                    raise ValueError(f"{part_id}: rigParts must be a non-empty list")
                for rp in rparts:
                    if not isinstance(rp, dict):
                        raise ValueError(f"{part_id}: invalid rigParts entry")
                    rp_key = rp.get("key")
                    if not PART_ID.fullmatch(str(rp_key or "")):
                        raise ValueError(f"{part_id}: invalid rigParts key {rp_key!r}")
                    if rp.get("bone") not in all_16_bones:
                        raise ValueError(f"{part_id}.{rp_key}: invalid rigParts bone {rp.get('bone')!r}")
                    if not vector([rp.get("plane")], 1):
                        raise ValueError(f"{part_id}.{rp_key}: invalid rigParts plane")
                    if not vector(rp.get("anchor"), 2) or not vector([rp.get("targetWidth")], 1) or rp["targetWidth"] <= 0:
                        raise ValueError(f"{part_id}.{rp_key}: invalid anchor or targetWidth")
                    if not text_valid(rp.get("file")):
                        raise ValueError(f"{part_id}.{rp_key}: missing file")
                    if not rp["file"].startswith(f"{manifest.parent.name}/"):
                        rp["file"] = f"{manifest.parent.name}/{rp['file']}"
                    validate_path(rp["file"], (2, 3))
                    rp_box, rp_svg = register_svg(rp["file"], rp_key, bundle)
                    if "viewBox" in rp:
                        if not box_valid(rp["viewBox"]) or rp_box != rp["viewBox"]:
                            raise ValueError(f"{part_id}.{rp_key}: SVG viewBox differs from manifest")
                    else:
                        rp["viewBox"] = rp_box
                    for b_name, offset in rp.get("baseOffsets", {}).items():
                        if b_name not in bases or not (vector(offset, 3) or vector(offset, 4)) or offset[2] <= 0:
                            raise ValueError(f"{part_id}.{rp_key}: invalid baseOffsets.{b_name}")
                    if "colorMap" in rp:
                        rp["colorSlots"] = color_map(rp.pop("colorMap"), f"{part_id}.{rp_key}")
                        validate_registered_colors(rp["colorSlots"], [rp_svg], f"{part_id}.{rp_key}")
                    else:
                        avail_rp = visible_svg_colors([rp_svg])
                        filtered = {
                            role: [c for c in vals if c in avail_rp]
                            for role, vals in part["colorSlots"].items()
                        }
                        filtered = {role: vals for role, vals in filtered.items() if vals}
                        rp["colorSlots"] = filtered or infer_color_slots(rp_svg, rp_box, part["slot"])
            parts[part_id] = part
    for name, slot in slots.items():
        if not slot.get("optional") and not any(part["slot"] == name for part in parts.values()):
            raise ValueError(f"No part registered for {name}")
    return parts


def validate_selection(selection, parts, slots, label, base=None):
    for slot, part_id in selection.items():
        if slot not in slots or part_id is not None and (
            part_id not in parts or parts[part_id]["slot"] != slot
        ):
            raise ValueError(f"{label}: invalid {slot} selection {part_id!r}")
        if base and part_id is not None and base not in parts[part_id].get("baseTypes", [base]):
            raise ValueError(f"{label}: {part_id} cannot be used on the {base} body")


def load_presets(layout, parts):
    bases, slots, species = layout["bases"], layout["slots"], layout["speciesDefaults"]
    for name, base in bases.items():
        validate_selection(base.get("defaultParts", {}), parts, slots, name, name)
    for name, selection in species.items():
        validate_selection(selection, parts, slots, name)
    for part in parts.values():
        if "linkedBack" in part:
            if part["slot"] != slots["wing-back"]["linkedTo"]:
                raise ValueError(f"{part['id']}: only a near wing can link a far wing")
            validate_selection({"wing-back": part["linkedBack"]}, parts, slots, part["id"])
        if "linkedFar" in part:
            if part["slot"] not in {"mane-front", "mane-back"}:
                raise ValueError(f"{part['id']}: only a front or back mane can link a far mane")
            validate_selection({"mane-far": part["linkedFar"]}, parts, slots, part["id"])
        if isinstance(part.get("variant3q"), dict) and "linkedFar" in part["variant3q"]:
            if part["slot"] not in {"mane-front", "mane-back"}:
                raise ValueError(f"{part['id']}.variant3q: only a front or back mane can link a far mane")
            validate_selection({"mane-far": part["variant3q"]["linkedFar"]}, parts, slots, f"{part['id']}.variant3q")

    presets = read_json(ROOT / "presets.json")
    ids = set()
    for preset in presets:
        name = preset["id"]
        if not PART_ID.fullmatch(name) or name in ids or not text_valid(preset["label"]):
            raise ValueError(f"Invalid or duplicate preset {name!r}")
        if preset["base"] not in bases or preset["species"] not in species:
            raise ValueError(f"{name}: invalid preset base or species")
        validate_selection(preset["parts"], parts, slots, name, preset["base"])
        ids.add(name)
    if layout["defaultPreset"] not in ids:
        raise ValueError("Missing default preset")
    return presets


def local_script(library, bundle):
    def object_value(rows):
        return "{\n" + ",\n".join(rows) + "\n}"

    def manifest_value(name, value):
        if name != "parts":
            return json.dumps(value, **JSON_OPTIONS)
        return "[\n" + ",\n".join(
            f"    {json.dumps(part, **JSON_OPTIONS)}" for part in value
        ) + "\n  ]"

    manifest = object_value(
        f"  {json.dumps(name)}: {manifest_value(name, value)}" for name, value in library.items()
    )
    svg = object_value(
        f"  {json.dumps(name)}: {json.dumps(value, **JSON_OPTIONS)}"
        for name, value in bundle.items()
    )
    return (
        "// Generated by scripts/build-g4-parts.py for file:// pages.\n"
        f"window.PonyChatG4PartsData = {manifest};\n"
        f"window.PonyChatG4SvgBundle = {svg};\n"
    )


def build_files():
    bundle = {}
    layout = load_layout(bundle)
    parts = load_parts(layout, bundle)
    presets = load_presets(layout, parts)
    library = {**layout, "parts": list(parts.values()), "presets": presets}
    return {
        "library.json": json.dumps(library, indent=2, **JSON_OPTIONS) + "\n",
        "svg-bundle.json": json.dumps(bundle, indent=2, **JSON_OPTIONS) + "\n",
        "library.local.js": local_script(library, bundle),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="verify the generated files")
    args = parser.parse_args()
    try:
        files = build_files()
    except (OSError, ValueError, KeyError, TypeError, ElementTree.ParseError) as exc:
        parser.exit(1, f"{exc}\n")
    for name, content in files.items():
        path = ROOT / name
        if args.check:
            if not path.is_file() or path.read_text(encoding="utf-8") != content:
                parser.exit(1, f"{path}: generated file needs regeneration\n")
        else:
            path.write_text(content, encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
