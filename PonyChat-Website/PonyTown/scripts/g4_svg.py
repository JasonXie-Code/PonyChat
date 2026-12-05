"""Normalize standalone part artwork for the inline G4 renderer."""

import math
import re
from xml.etree import ElementTree


SVG = "{http://www.w3.org/2000/svg}"
XLINK_HREF = "{http://www.w3.org/1999/xlink}href"
GEOMETRY = {"path", "rect", "polygon", "polyline", "ellipse", "circle", "line", "use"}
ELEMENTS = GEOMETRY | {
    "svg", "defs", "g", "clipPath", "linearGradient", "radialGradient",
    "stop", "mask", "pattern", "symbol", "marker",
}
PAINT = {"fill", "stroke", "stop-color"}
PRESENTATION = PAINT | {
    "clip-path", "clip-rule", "color", "color-interpolation", "display",
    "fill-opacity", "fill-rule", "marker-end", "marker-mid", "marker-start", "mask",
    "opacity", "overflow", "paint-order", "shape-rendering", "stop-opacity",
    "stroke-dasharray", "stroke-dashoffset", "stroke-linecap", "stroke-linejoin",
    "stroke-miterlimit", "stroke-opacity", "stroke-width", "vector-effect", "visibility",
}
NUMERIC_ATTRIBUTES = {
    "cx", "cy", "d", "fr", "fx", "fy", "gradientTransform", "height",
    "markerHeight", "markerWidth", "offset", "opacity", "fill-opacity",
    "patternTransform", "points", "r", "refX", "refY", "rx", "ry",
    "stop-opacity", "stroke-dasharray", "stroke-dashoffset", "stroke-miterlimit",
    "stroke-opacity", "stroke-width", "transform", "viewBox", "width", "x",
    "x1", "x2", "y", "y1", "y2",
}
GEOMETRY_ATTRIBUTES = NUMERIC_ATTRIBUTES | {
    "clipPathUnits", "data-eye-layer", "gradientUnits", "href", "id", "maskContentUnits", "maskUnits",
    "markerUnits", "orient", "pathLength", "patternContentUnits", "patternUnits",
    "preserveAspectRatio", "spreadMethod",
}
NUMBER = re.compile(r"[+-]?(?:\d*\.\d+|\d+\.?)(?:[eE][+-]?\d+)?")
PIXELS = re.compile(rf"({NUMBER.pattern})(?:px)?")
LOCAL_ID = re.compile(r"[^#\s[\](),\"']+")
URL_START = re.compile(r"url\s*\(", re.IGNORECASE)
URL = re.compile(r"""url\s*\(\s*(?:(['"])(.*?)\1|([^)]*))\s*\)""", re.IGNORECASE)
CLASS_RULE = re.compile(r"\.([A-Za-z_][\w-]*)\s*\{([^{}]*)\}")
HEX = re.compile(r"#(?:[a-fA-F\d]{3}|[a-fA-F\d]{6})")
RGB = re.compile(r"rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)", re.I)

ElementTree.register_namespace("", SVG[1:-1])


def tag_name(element):
    return element.tag.removeprefix(SVG)


def canonical_color(value):
    value = value.strip()
    if HEX.fullmatch(value):
        digits = value[1:].lower()
        return "#" + (digits if len(digits) == 6 else "".join(c * 2 for c in digits))
    rgb = RGB.fullmatch(value)
    if rgb:
        channels = tuple(map(int, rgb.groups()))
        if max(channels) <= 255:
            return "#%02x%02x%02x" % channels
    return {"white": "#ffffff", "black": "#000000"}.get(value.lower(), value)


def local_url_matches(value, label):
    """Reject malformed or non-fragment URL references before selecting attributes."""
    if "\\" in value or URL_START.search(URL.sub("", value)):
        raise ValueError(f"{label}: malformed SVG URL reference")
    matches = list(URL.finditer(value))
    for match in matches:
        target = (match[2] if match[1] else match[3]).strip()
        if not target.startswith("#") or not LOCAL_ID.fullmatch(target[1:]):
            raise ValueError(f"{label}: external SVG URL reference")
        yield match, target[1:]


def declarations(value, label):
    result = {}
    for declaration in value.split(";"):
        if not declaration.strip():
            continue
        name, sep, data = declaration.partition(":")
        if not sep:
            raise ValueError(f"{label}: invalid SVG style")
        name, data = name.strip().lower(), data.strip()
        if name in PRESENTATION:
            if "!" in data or "(" in data and name not in PAINT and not URL_START.search(data):
                raise ValueError(f"{label}: unsupported SVG style {name}")
            result[name] = data
    return result


def read_classes(root, label):
    classes = []
    for stylesheet in root.iter(SVG + "style"):
        css = re.sub(r"/\*.*?\*/", "", stylesheet.text or "", flags=re.S)
        if CLASS_RULE.sub("", css).strip():
            raise ValueError(f"{label}: only standalone SVG class styles are supported")
        for rule in CLASS_RULE.finditer(css):
            list(local_url_matches(rule[2], label))
            classes.append((rule[1], declarations(rule[2], label)))
    return classes


def read_view_box(root, label):
    values = re.split(r"[\s,]+", root.get("viewBox", "").strip())
    if values == [""]:
        sizes = [PIXELS.fullmatch(root.get(name, "")) for name in ("width", "height")]
        if all(sizes):
            values = ["0", "0", *(size[1] for size in sizes)]
    if len(values) != 4 or not all(NUMBER.fullmatch(value) for value in values):
        raise ValueError(f"{label}: invalid viewBox")
    box = list(map(float, values))
    if not all(map(math.isfinite, box)) or min(box[2:]) <= 0:
        raise ValueError(f"{label}: invalid viewBox")
    return box


def compact_numbers(value, label):
    pieces = []
    end = 0
    for match in NUMBER.finditer(value):
        text = match[0]
        if "." in text or "e" in text.lower():
            number = float(text)
            if not math.isfinite(number):
                raise ValueError(f"{label}: non-finite SVG number")
            text = f"{number:.2f}".rstrip("0").rstrip(".")
            if text == "-0":
                text = "0"
        if match.start() == end and end and not text.startswith(("-", "+")):
            # Adjacent values such as 1.2.3 can lose their separator when rounded.
            pieces.append(" ")
        pieces.extend((value[end:match.start()], text))
        end = match.end()
    return "".join([*pieces, value[end:]])


def normalize_attributes(element, classes, label):
    attrs = {}
    for name, value in element.attrib.items():
        if name == XLINK_HREF:
            name = "href"
        if name.startswith("{"):
            continue
        list(local_url_matches(value, label))
        if name.lower().startswith("on") or (
            name == "href" and (not value.startswith("#") or not LOCAL_ID.fullmatch(value[1:]))
        ):
            raise ValueError(f"{label}: unsupported SVG attribute {name}")
        if name in GEOMETRY_ATTRIBUTES | PRESENTATION:
            attrs[name] = value
    used_classes = set(element.get("class", "").split())
    # Equal-specificity CSS classes apply in stylesheet source order.
    for name, values in classes:
        if name in used_classes:
            attrs.update(values)
    attrs.update(declarations(element.get("style", ""), label))
    for name, value in attrs.items():
        if name in PAINT:
            attrs[name] = canonical_color(value)
        if name in NUMERIC_ATTRIBUTES:
            attrs[name] = compact_numbers(value, label)
    element.attrib.clear()
    element.attrib.update(attrs)


def zero_opacity(value):
    return value is not None and value.rstrip("%") == "0"


def clean_elements(parent, classes, label, stroke="none", in_defs=False):
    for element in list(parent):
        name = tag_name(element)
        if name in {"style", "metadata", "title", "desc"} or name.startswith("{"):
            parent.remove(element)
            continue
        if name not in ELEMENTS:
            raise ValueError(f"{label}: unsupported SVG element {name}")
        normalize_attributes(element, classes, label)
        inherited_stroke = element.get("stroke", stroke)
        if (
            element.get("display") == "none"
            or zero_opacity(element.get("opacity"))
            or not in_defs and name in GEOMETRY - {"use"} and inherited_stroke == "none"
            and not element.get("id")
            and zero_opacity(element.get("fill-opacity"))
        ):
            parent.remove(element)
            continue
        clean_elements(element, classes, label, inherited_stroke, in_defs or name == "defs")
        element.text = None
        element.tail = None
        if name == "g" and len(element) == 0 and not element.get("id"):
            parent.remove(element)


def canonicalize_ids(root, part_id, label):
    elements = list(root.iter())
    ids = {}
    for element in elements:
        original = element.get("id")
        if original is None:
            continue
        if not LOCAL_ID.fullmatch(original) or original in ids:
            raise ValueError(f"{label}: invalid or duplicate SVG ID {original!r}")
        ids[original] = f"g4-{part_id}-n{len(ids)}"
        element.set("id", ids[original])

    def reference(original):
        if original not in ids:
            raise ValueError(f"{label}: unresolved SVG reference #{original}")
        return "#" + ids[original]

    for element in elements:
        for name, value in element.attrib.items():
            if name == "href":
                element.set(name, reference(value[1:]))
            for match, target in reversed(list(local_url_matches(value, label))):
                value = value[:match.start()] + f"url({reference(target)})" + value[match.end():]
                element.set(name, value)


def flatten_clip_groups(root, label):
    """Convert Flash clip groups into direct SVG clip geometry for Chromium."""
    def geometry(node, transform="", inherited=None):
        attrs = dict(inherited or {})
        for name in ("clip-rule", "fill-rule", "display", "visibility"):
            if name in node.attrib:
                attrs[name] = node.attrib[name]
        combined = " ".join(value for value in (transform, node.get("transform")) if value)
        if node.tag == SVG + "g":
            if node.get("id") or node.get("clip-path") or node.get("mask"):
                raise ValueError(f"{label}: SVG clip group requires manual flattening")
            for child in node:
                yield from geometry(child, combined, attrs)
            return
        if tag_name(node) not in GEOMETRY:
            raise ValueError(f"{label}: unsupported SVG clip shape {tag_name(node)}")
        if combined:
            node.set("transform", combined)
        if "fill-rule" in attrs and "clip-rule" not in attrs:
            attrs["clip-rule"] = attrs["fill-rule"]
        node.attrib.update(attrs)
        yield node

    for clip in root.iter(SVG + "clipPath"):
        clip[:] = [shape for node in clip for shape in geometry(node)]


def normalize_svg(path, part_id):
    source = path.read_bytes()
    if re.search(br"<!ENTITY\b", source, re.I):
        raise ValueError(f"{path}: SVG entity declarations are unsupported")
    root = ElementTree.fromstring(source)
    if root.tag != SVG + "svg":
        raise ValueError(f"{path}: invalid SVG namespace")
    box = read_view_box(root, path)
    classes = read_classes(root, path)
    normalize_attributes(root, classes, path)
    clean_elements(root, classes, path, root.get("stroke", "none"))
    flatten_clip_groups(root, path)
    root.text = None
    attrs = {name: value for name, value in root.attrib.items()
             if name in PRESENTATION | {"id", "transform"}}
    if attrs:
        # The renderer mounts root children without the standalone SVG viewport.
        group = ElementTree.Element(SVG + "g", attrs)
        for node in list(root):
            if node.tag != SVG + "defs":
                root.remove(node)
                group.append(node)
        root.append(group)
    root.attrib.clear()
    root.set("viewBox", " ".join(f"{value:.12g}" for value in box))
    canonicalize_ids(root, part_id, path)
    if not any(tag_name(node) in GEOMETRY for node in root.iter()):
        raise ValueError(f"{path}: no standalone vector geometry")
    return box, root


def serialize_svg(root):
    return ElementTree.tostring(root, encoding="unicode").replace(" />", "/>")
