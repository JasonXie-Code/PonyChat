"""Keep established scene geography when a more local fact changes."""
import re


LOCATION_LEVELS = (
    'location_region', 'location_town', 'location_building', 'location_room', 'location_spot',
)
_LEVEL_LABEL = re.compile(r'^(地区|区域|城镇|城市|建筑|房间|具体位置)\s*[:：]\s*(.+)$')
_LABELS = dict(zip(('地区', '城镇', '建筑', '房间', '具体位置'), LOCATION_LEVELS),
               区域='location_region', 城市='location_town')
_LEVEL_PATTERNS = tuple(re.compile(pattern, re.I) for pattern in (
    r'(?:地区|大区|王国|山脉|森林|山谷|郡|州|省|大陆|岛|谷|小马利亚)$',
    r'(?:城镇|城|镇|村|市|Ponyville|Canterlot)$',
    r'(?:家|住所|小屋|屋子|木屋|树屋|糖块屋|甜点屋|蛋糕屋|方糖屋|房子|公寓|旅店|酒店|城堡|图书馆|医院|学校|车站|农场|店铺|商店|住宅)$',
    r'(?:卧室|客厅|书房|浴室|洗漱间|厨房|餐厅|走廊|房间|阳台|露台|阁楼|地下室|卫生间)$',
    r'(?:床上|床边|床沿|床头|门口|门边|窗边|窗前|桌边|桌旁|桌前|桌上|椅子上|沙发上|地毯上|入口|角落|台阶上|台阶旁)$',
))
_LEGACY_SEPARATOR = re.compile(r'\s*(?:[，、,›>／]| · )\s*')
_PARENT_SEPARATOR = re.compile(r'(?:的|之内的|里面的)')
_CLAUSE = re.compile(r'[，。！？；,!?;\n]+')
_PLAN = re.compile(
    r'明天|明晚|改天|下[次周个]|将来|以后|想去|想回|打算|计划|准备|还[没未](?:去|到|回)|没到|尚未到|'
    r'不在|不住|并非在|如果|假如|要不要去|\b(?:tomorrow|next time|plan to|want to|not (?:in|at))\b',
    re.I,
)
_CURRENT = re.compile(r'现在|此刻|已经|到了|抵达|回到了|就在|位于|住在|(?:家|住所)(?:就)?在|\b(?:currently|already|we are|arrived)\b', re.I)


def _level(component):
    label = _LEVEL_LABEL.fullmatch(component)
    if label:
        return _LABELS[label[1]], label[2]
    if len(component) <= 60 and not _PLAN.search(component):
        for key, pattern in zip(LOCATION_LEVELS, _LEVEL_PATTERNS):
            if pattern.search(component):
                return key, component
    return None


def parse_legacy_location(location):
    """Split an unambiguous old card without guessing missing levels."""
    if not isinstance(location, str):
        return {}
    result = {}
    for component in _LEGACY_SEPARATOR.split(location.strip(' \t\r\n。')):
        # Split "Jason家的卧室" and "小马镇的Jason家", but keep names like
        # "用户的家" whole when the part in front of 的 is just an owner.
        parts = [_level(value) for value in _PARENT_SEPARATOR.split(component)]
        if not parts or any(part is None for part in parts):
            parts = [_level(component)]
        if any(part is None for part in parts):
            return {}
        for key, text in parts:
            if key in result or (result and LOCATION_LEVELS.index(key) <= LOCATION_LEVELS.index(next(reversed(result)))):
                return {}
            result[key] = text
    return result


def location_fields(fields):
    return {key: fields[key] for key in LOCATION_LEVELS
            if isinstance(fields.get(key), dict) and fields[key].get('value')}


def location_for_writer(scene):
    fields = expand_legacy_location((scene or {}).get('fields') or {})
    return {key: item['value'] for key, item in location_fields(fields).items()}


def fill_location_ancestors(location, known):
    """Join an abbreviated writer location to its confirmed, matching hierarchy."""
    parts = parse_legacy_location(location)
    shared = parts.keys() & known.keys()
    if not shared or any(parts[key] != known[key] for key in shared):
        return location
    first = LOCATION_LEVELS.index(next(iter(parts)))
    parents = [known[key] for key in LOCATION_LEVELS[:first] if key in known]
    return ' · '.join([*parents, *parts.values()]) if parents else location


def expand_legacy_location(fields):
    if any(key in fields for key in LOCATION_LEVELS):
        return fields
    legacy = fields.get('location')
    if not legacy or not (parts := parse_legacy_location(legacy.get('value'))):
        return fields
    # A standalone legacy position remains readable through the original key.
    if len(parts) == 1 and next(iter(parts)) in {'location_room', 'location_spot'}:
        return fields
    return {**fields, **{key: {**legacy, 'value': name} for key, name in parts.items()}}


def visible_location(fields):
    """Expose the original string or a compatible projection of the new fields."""
    original = fields
    fields = expand_legacy_location(fields)
    levels = location_fields(fields)
    if not levels or (len(levels) == 1 and not any(key in original for key in LOCATION_LEVELS)):
        return fields
    references = dict.fromkeys(ref for item in levels.values() for ref in item['source_message_ids'])
    return {**fields, 'location': {'value': ' · '.join(item['value'] for item in levels.values()),
                                  'source_message_ids': list(references)}}


def mentioned_only_as_destination(name, sources):
    """Reject clear plans and negatives, preserving a separate current assertion."""
    if not isinstance(name, str) or not name:
        return False
    mentioned = []
    for source in sources:
        for clause in _CLAUSE.split(source):
            for match in re.finditer(re.escape(name), clause, re.I):
                prefix = clause[:match.start()]
                # "已经在镇里了，明天要去店里" confirms the town in its own clause.
                plan = list(_PLAN.finditer(prefix))
                current = list(_CURRENT.finditer(prefix))
                mentioned.append(bool(plan and (not current or plan[-1].start() > current[-1].start())
                                      or re.match(r'\s*(?:[，, ]*是)?(?:的计划|的话|了吗|吗|么|\?|？)', clause[match.end():])))
    return bool(mentioned) and all(mentioned)


def apply_location_changes(fields, changes, sources, *, check_destination=True):
    """Apply independently evidenced components. A changed parent invalidates old children."""
    if not ('location' in changes or any(key in changes for key in LOCATION_LEVELS)):
        return fields
    current = expand_legacy_location(fields)
    legacy = changes.get('location')
    if legacy and legacy['value'] is None and not any(key in changes for key in LOCATION_LEVELS):
        return current if location_fields(current) else {**current, 'location': legacy}
    parsed = parse_legacy_location(legacy['value']) if legacy else {}
    if legacy and not parsed and (not check_destination or not mentioned_only_as_destination(legacy['value'], sources['location'])):
        # Existing structured geography can only be changed with a level or a
        # recognizable legacy path. After a scene reset the flat field still works.
        if not location_fields(current):
            current = {**current, 'location': legacy}
    delta = {key: ({**legacy, 'value': parsed[key]}, sources['location']) for key in parsed}
    delta.update({key: (changes[key], sources[key]) for key in LOCATION_LEVELS if key in changes})
    if check_destination:
        delta = {key: item for key, (item, facts) in delta.items()
                 if not mentioned_only_as_destination(item['value'], facts)}
    else:
        delta = {key: item for key, (item, _facts) in delta.items()}
    if not delta:
        return current
    # Preserve the text of old, single-field patches when no new layer is present.
    if legacy and not location_fields(current) and not any(key in changes for key in LOCATION_LEVELS):
        return {**current, 'location': legacy} if len(delta) == len(parsed) else current
    current = {**current}
    current.pop('location', None)
    for index, key in enumerate(LOCATION_LEVELS):
        if key not in delta:
            continue
        old = (current.get(key) or {}).get('value')
        if old and old != delta[key]['value']:
            for child in LOCATION_LEVELS[index + 1:]:
                if child not in delta:
                    current.pop(child, None)
        current[key] = delta[key]
    return current


_ROOM_FAMILIES = (
    ('bedroom', re.compile(r'卧室|睡房|寝室|卧房|\bbedroom\b', re.I)),
    ('living_room', re.compile(r'客厅|起居室|大厅|堂屋|\bliving\s*room\b|\blounge\b', re.I)),
    ('kitchen', re.compile(r'厨房|灶房|后厨|\bkitchen\b', re.I)),
    ('dining', re.compile(r'餐厅|饭厅|\bdining\s*room\b', re.I)),
    ('bathroom', re.compile(r'浴室|卫生间|洗手间|洗漱间|浴房|\bbathroom\b|\bwashroom\b', re.I)),
    ('study', re.compile(r'书房|阅览室|办公室|\bstudy\b|\boffice\b', re.I)),
    ('balcony', re.compile(r'阳台|露台|院子|花园|后院|\bbalcony\b|\bterrace\b|\bgarden\b|\byard\b|\bporch\b', re.I)),
    ('hallway', re.compile(r'走廊|过道|楼梯|楼道|\bhallway\b|\bcorridor\b', re.I)),
    ('attic', re.compile(r'阁楼|\battic\b', re.I)),
    ('basement', re.compile(r'地下室|\bbasement\b', re.I)),
    ('shop_floor', re.compile(
        r'店面|柜台|一楼店|一楼|大厅|蛋糕桌|甜品台|柜台前|柜台边|\bcounter\b|\bshop\s*floor\b|\bdownstairs\b|\bcake\s*table\b',
        re.I,
    )),
    ('outdoor', re.compile(
        r'街上|街道|集市|广场|公园|河边|湖边|树林|草地|野外|路上|外面|门口外|\bstreet\b|\bmarket\b|\bpark\b|\bforest\b|\boutside\b|\boutdoors\b',
        re.I,
    )),
)

_SPOT_FAMILIES = (
    ('bed', re.compile(r'床上|床边|床沿|床头|被窝|\bbedside\b|\bbed\b', re.I)),
    ('table', re.compile(r'桌前|桌边|桌旁|桌上|餐桌|蛋糕桌|书桌|\btable\b|\bdesk\b', re.I)),
    ('sofa', re.compile(r'沙发|\bsofa\b|\bcouch\b', re.I)),
    ('window', re.compile(r'窗边|窗前|窗台|\bwindow\b', re.I)),
    ('door', re.compile(r'门口|门边|门前|\bdoorway\b|\bdoor\b|\bentrance\b', re.I)),
    ('chair', re.compile(r'椅子|\bchair\b', re.I)),
    ('carpet', re.compile(r'地毯|\bcarpet\b|\brug\b', re.I)),
    ('counter', re.compile(r'柜台|\bcounter\b', re.I)),
    ('bathtub', re.compile(r'浴缸|木桶|\bbathtub\b|\btub\b', re.I)),
)

_BUILDING_ALIASES = (
    ('sugarcube_corner', re.compile(r'糖块屋|方糖甜点屋|方糖屋|甜点屋|sugarcube\s*corner', re.I)),
    ('sweet_apple_acres', re.compile(r'甜苹果园|苹果园|sweet\s*apple\s*acres', re.I)),
    ('carousel_boutique', re.compile(r'旋转木马精品店|精品店|carousel\s*boutique', re.I)),
    ('friendship_castle', re.compile(r'友谊城堡|城堡|castle\s*of\s*friendship|\bcastle\b', re.I)),
    ('library', re.compile(r'图书馆|金橡树|golden\s*oak|\blibrary\b', re.I)),
    ('fluttershy_cottage', re.compile(r'柔柔的小屋|小屋|\bcottage\b', re.I)),
    ('hospital', re.compile(r'医院|\bhospital\b', re.I)),
    ('school', re.compile(r'学校|\bschool\b', re.I)),
    ('station', re.compile(r'车站|火车站|\bstation\b', re.I)),
)

_TOWN_ALIASES = (
    ('ponyville', re.compile(r'小马镇|\bponyville\b', re.I)),
    ('canterlot', re.compile(r'坎特洛特|\bcanterlot\b', re.I)),
    ('cloudsdale', re.compile(r'云中城|\bcloudsdale\b', re.I)),
    ('manehattan', re.compile(r'马哈顿|\bmanehattan\b', re.I)),
    ('crystal_empire', re.compile(r'水晶帝国|\bcrystal\s*empire\b', re.I)),
)


def _match_families(text, families):
    if not isinstance(text, str) or not text.strip():
        return set()
    return {name for name, pattern in families if pattern.search(text)}


def _normalize_building_text(text: str) -> str:
    return re.sub(r'[\s·•\-_，,。]+', '', str(text or '')).casefold()


def _same_named_place(old_val: str, new_val: str, aliases) -> bool:
    if not old_val or not new_val:
        return True
    old_n, new_n = _normalize_building_text(old_val), _normalize_building_text(new_val)
    if old_n == new_n or old_n in new_n or new_n in old_n:
        return True
    old_a = _match_families(old_val, aliases)
    new_a = _match_families(new_val, aliases)
    return bool(old_a and new_a and (old_a & new_a))


def reconcile_confirmed_location(scene_location: str | None, known_location: dict | None) -> dict:
    """Filter stale confirmed_location levels when physical_scene.location moves elsewhere."""
    if not isinstance(known_location, dict) or not known_location:
        return {}
    if not isinstance(scene_location, str) or not scene_location.strip():
        return dict(known_location)
    filtered = dict(known_location)
    parsed = parse_legacy_location(scene_location)

    # 1. Check structured hierarchy mismatches top-down.
    alias_by_level = {'location_town': _TOWN_ALIASES, 'location_building': _BUILDING_ALIASES}
    for index, key in enumerate(LOCATION_LEVELS):
        if key in parsed and key in filtered:
            old_val, new_val = filtered[key], parsed[key]
            aliases = alias_by_level.get(key, ())
            same = _same_named_place(old_val, new_val, aliases)
            if key == 'location_room' and not same:
                old_r, new_r = _match_families(old_val, _ROOM_FAMILIES), _match_families(new_val, _ROOM_FAMILIES)
                same = bool(old_r and new_r and (old_r & new_r))
            elif key == 'location_spot' and not same:
                old_s, new_s = _match_families(old_val, _SPOT_FAMILIES), _match_families(new_val, _SPOT_FAMILIES)
                same = bool(old_s and new_s and (old_s & new_s))
            if not same:
                for drop in LOCATION_LEVELS[index:]:
                    filtered.pop(drop, None)
                return filtered

    # 2. Check cross-lingual / semantic town, building, room, and spot transitions.
    new_towns = _match_families(scene_location, _TOWN_ALIASES)
    old_towns = _match_families(filtered.get('location_town', ''), _TOWN_ALIASES)
    if new_towns and old_towns and not (new_towns & old_towns):
        for drop in ('location_town', 'location_building', 'location_room', 'location_spot'):
            filtered.pop(drop, None)
        return filtered

    new_buildings = _match_families(scene_location, _BUILDING_ALIASES)
    old_buildings = _match_families(filtered.get('location_building', ''), _BUILDING_ALIASES)
    if new_buildings and old_buildings and not (new_buildings & old_buildings):
        for drop in ('location_building', 'location_room', 'location_spot'):
            filtered.pop(drop, None)
        return filtered

    new_rooms = _match_families(scene_location, _ROOM_FAMILIES)
    if 'outdoor' in new_rooms and 'location_building' in filtered and not new_buildings:
        for drop in ('location_building', 'location_room', 'location_spot'):
            filtered.pop(drop, None)
        return filtered

    old_room_text = filtered.get('location_room', '')
    old_spot_text = filtered.get('location_spot', '')
    old_rooms = _match_families(old_room_text, _ROOM_FAMILIES) | _match_families(old_spot_text, _ROOM_FAMILIES)
    old_spots = _match_families(old_spot_text, _SPOT_FAMILIES)
    new_spots = _match_families(scene_location, _SPOT_FAMILIES)

    if new_rooms:
        if old_rooms and not (new_rooms & old_rooms):
            filtered.pop('location_room', None)
            filtered.pop('location_spot', None)
        elif not old_room_text and old_spot_text:
            if not (old_spots and new_spots and (old_spots & new_spots)) and old_spot_text not in scene_location:
                filtered.pop('location_spot', None)
    if new_spots and old_spots and not (new_spots & old_spots):
        filtered.pop('location_spot', None)
    return filtered


def location_transition_detected(old_fields: dict | None, new_location: str | None) -> bool:
    """Conservatively detect a genuine room, building, town, or area transition."""
    if not isinstance(old_fields, dict) or not old_fields:
        return False
    if not isinstance(new_location, str) or not new_location.strip():
        return False
    new_loc = new_location.strip()
    if mentioned_only_as_destination(new_loc, [new_loc]):
        return False
    expanded = expand_legacy_location(old_fields)
    known = {key: item['value'] for key, item in location_fields(expanded).items()}
    old_flat = str((expanded.get('location') or {}).get('value') or '').strip()
    old_combined = ' · '.join(known.values()) if known else old_flat
    if not old_combined:
        return False
    if _normalize_building_text(old_combined) == _normalize_building_text(new_loc):
        return False

    # Structured level mismatch at region / town / building / room.
    parsed_new = parse_legacy_location(new_loc)
    alias_by_level = {'location_town': _TOWN_ALIASES, 'location_building': _BUILDING_ALIASES}
    for key in ('location_region', 'location_town', 'location_building', 'location_room'):
        if key in parsed_new and key in known:
            aliases = alias_by_level.get(key, ())
            same = _same_named_place(known[key], parsed_new[key], aliases)
            if key == 'location_room' and not same:
                old_r = _match_families(known[key], _ROOM_FAMILIES)
                new_r = _match_families(parsed_new[key], _ROOM_FAMILIES)
                same = bool(old_r and new_r and (old_r & new_r))
            if not same:
                return True

    # Semantic town or building transition.
    old_towns = _match_families(old_combined, _TOWN_ALIASES)
    new_towns = _match_families(new_loc, _TOWN_ALIASES)
    if old_towns and new_towns and not (old_towns & new_towns):
        return True

    old_buildings = _match_families(old_combined, _BUILDING_ALIASES)
    new_buildings = _match_families(new_loc, _BUILDING_ALIASES)
    if old_buildings and new_buildings and not (old_buildings & new_buildings):
        return True

    # Semantic room transition (including shop_floor/cake-table -> bedroom, indoor -> outdoor).
    old_rooms = _match_families(old_combined, _ROOM_FAMILIES)
    new_rooms = _match_families(new_loc, _ROOM_FAMILIES)
    if old_rooms and new_rooms and not (old_rooms & new_rooms):
        return True
    if 'outdoor' in new_rooms and (old_buildings or (old_rooms and 'outdoor' not in old_rooms)):
        return True
    if 'outdoor' in old_rooms and (new_buildings or (new_rooms and 'outdoor' not in new_rooms)):
        return True

    # Old scene was pinned to a specific non-room spot (e.g., 蛋糕桌前 / table) and new scene enters a distinct room (e.g., 卧室) or incompatible spot (e.g., 床边).
    old_spots = _match_families(old_combined, _SPOT_FAMILIES)
    new_spots = _match_families(new_loc, _SPOT_FAMILIES)
    if not old_rooms and new_rooms and old_spots:
        # Entering a named room when old card only had a spot like 桌前 -> transition unless same spot stays.
        if not (new_spots and (old_spots & new_spots)):
            return True
    if not old_rooms and not new_rooms and old_spots and new_spots and not (old_spots & new_spots):
        if ({'bed'} <= new_spots and {'table', 'counter', 'bathtub'} & old_spots) or (
            {'bed'} <= old_spots and {'table', 'counter', 'bathtub'} & new_spots
        ):
            return True
    return False
