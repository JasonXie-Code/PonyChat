"""Infer editable color roles for SVG parts without an explicit palette."""

import colorsys
import math
import re
from collections import Counter

from g4_svg import GEOMETRY, NUMBER, SVG, tag_name


SOLID = re.compile(r"#[0-9a-f]{6}")
PATH_TOKEN = re.compile(rf"[AaCcHhLlMmQqSsTtVvZz]|{NUMBER.pattern}")
PATH_ARITY = {"M": 2, "L": 2, "H": 1, "V": 1, "C": 6, "S": 4, "Q": 4, "T": 2, "A": 7}
TRANSFORM = re.compile(r"(scale|matrix)\(([^)]*)\)", re.I)


def hsv(color):
    return colorsys.rgb_to_hsv(*(int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)))


def paint_color(value, slot):
    if not SOLID.fullmatch(value):
        return False
    if slot != "eye":
        return value not in {"#000000", "#ffffff"}
    _, saturation, brightness = hsv(value)
    return brightness >= 0.08 and (saturation >= 0.14 or brightness < 0.86)


def extent_area(points):
    if len(points) < 2:
        return 1
    xs, ys = zip(*points)
    return max(1.0, (max(xs) - min(xs)) * (max(ys) - min(ys)))


def path_area(path):
    # The control points bound the painted curves without rasterizing the part.
    tokens = PATH_TOKEN.findall(path)
    points = []
    x = y = start_x = start_y = 0.0
    command = ""
    index = 0
    while index < len(tokens):
        if tokens[index].isalpha():
            command = tokens[index]
            index += 1
        opcode = command.upper()
        if opcode == "Z":
            x, y = start_x, start_y
            command = ""
            continue
        arity = PATH_ARITY.get(opcode, 0)
        if not arity or index + arity > len(tokens):
            break
        try:
            args = [float(token) for token in tokens[index:index + arity]]
        except ValueError:
            break
        index += arity
        dx, dy = (x, y) if command.islower() else (0.0, 0.0)
        if opcode == "H":
            x = args[0] + dx
            points.append((x, y))
        elif opcode == "V":
            y = args[0] + dy
            points.append((x, y))
        elif opcode == "A":
            rx, ry, _, _, _, end_x, end_y = args
            end_x, end_y = end_x + dx, end_y + dy
            points.extend(((min(x, end_x) - rx, min(y, end_y) - ry),
                           (max(x, end_x) + rx, max(y, end_y) + ry)))
            x, y = end_x, end_y
        else:
            coordinates = [(px + dx, py + dy) for px, py in zip(args[::2], args[1::2])]
            points.extend(coordinates)
            x, y = coordinates[-1]
            if opcode == "M":
                start_x, start_y = x, y
                command = "l" if command.islower() else "L"
    return extent_area(points)


def numeric_attribute(node, name, default=0.0):
    number = NUMBER.match(node.get(name, ""))
    return float(number[0]) if number else default


def part_area(node):
    name = tag_name(node)
    if name == "path":
        return path_area(node.get("d", ""))
    if name in {"polygon", "polyline"}:
        coords = list(map(float, NUMBER.findall(node.get("points", ""))))
        return extent_area(list(zip(coords[::2], coords[1::2])))
    if name == "circle":
        return math.pi * numeric_attribute(node, "r") ** 2
    if name == "ellipse":
        return math.pi * numeric_attribute(node, "rx") * numeric_attribute(node, "ry")
    return max(1.0, numeric_attribute(node, "width") * numeric_attribute(node, "height"))


def transform_area(transform):
    scale = 1.0
    for match in TRANSFORM.finditer(transform):
        values = list(map(float, NUMBER.findall(match[2])))
        if match[1].lower() == "matrix" and len(values) == 6:
            a, b, c, d = values[:4]
            scale *= abs(a * d - b * c)
        if match[1].lower() == "scale" and values:
            scale *= abs(values[0] * values[-1])
    return scale


def paint_weights(root, view_box, slot):
    fills, strokes = Counter(), Counter()
    gradients = {node.get("id"): node for node in root.iter()
                 if tag_name(node) in {"linearGradient", "radialGradient"} and node.get("id")}
    viewport_area = view_box[2] * view_box[3]

    def gradient_stops(value):
        seen = set()
        while value in gradients and value not in seen:
            gradient = gradients[value]
            stops = [stop.get("stop-color", "") for stop in gradient.findall(SVG + "stop")]
            if stops:
                return stops
            seen.add(value)
            value = gradient.get("href", "")[1:]
        return []

    def count(counter, paint, area):
        colors = gradient_stops(paint[5:-1]) if paint.startswith("url(#") else [paint]
        for color in colors:
            if paint_color(color, slot):
                counter[color] += area / len(colors)

    def walk(node, fill="none", stroke="none", scale=1):
        if tag_name(node) in {"defs", "clipPath", "mask", "pattern"}:
            return
        scale *= transform_area(node.get("transform", ""))
        fill, stroke = node.get("fill", fill), node.get("stroke", stroke)
        if tag_name(node) in GEOMETRY:
            area = min(viewport_area, part_area(node) * scale)
            count(fills, fill, area)
            count(strokes, stroke, area)
        for child in node:
            walk(child, fill, stroke, scale)

    walk(root)
    if not fills and not strokes:
        # Symbols referenced through <use> can carry their paint in <defs>.
        for node in root.iter():
            for name in ("fill", "stroke", "stop-color"):
                count(fills, node.get(name, ""), 1)
    return fills, strokes


def hue_distance(left, right):
    shift = abs(left[0] - right[0])
    if max(left[1], right[1]) < 0.20:
        return 0
    return min(shift, 1 - shift)


def infer_color_slots(root, view_box, slot):
    fills, strokes = paint_weights(root, view_box, slot)
    colors = set(fills) | set(strokes)
    if not colors:
        return {}
    values = {color: hsv(color) for color in colors}

    def order(color):
        return -(fills[color] + strokes[color]), -values[color][2], color

    if slot == "eye":
        return {"iris": sorted(colors, key=order)}

    primary = min(fills or strokes, key=order)
    related = [
        color for color in colors
        if fills[color] >= 0.5 * fills[primary]
        and hue_distance(values[color], values[primary]) <= 0.08
    ]
    if related:
        # Flash outline paths can enclose just as much area as the corresponding fill.
        primary = max(related, key=lambda color: (values[color][2], fills[color], color))

    outline = sorted((
        color for color in colors - {primary}
        if values[primary][2] - values[color][2] >= 0.08 and (
            hue_distance(values[color], values[primary]) <= 0.08
            or strokes[color] > fills[color]
        )
    ), key=order)
    groups = {"primary": [primary]}
    if outline:
        groups["primaryOutline"] = outline
    remaining = sorted(colors - {primary} - set(outline), key=order)
    if remaining:
        secondary = remaining[0]
        for color in remaining:
            distances = (
                hue_distance(values[color], values[primary]),
                hue_distance(values[color], values[secondary]),
            )
            if distances[0] < min(0.045, distances[1]):
                groups["primary"].append(color)
            else:
                role = "secondary" if distances[1] <= 0.075 else "accent"
                groups.setdefault(role, []).append(color)
    return groups
