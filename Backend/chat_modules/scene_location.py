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
    r'(?:家|住所|小屋|房子|公寓|旅店|酒店|城堡|图书馆|医院|学校|车站|农场|店铺|商店|住宅)$',
    r'(?:卧室|客厅|书房|浴室|洗漱间|厨房|餐厅|走廊|房间|阳台|露台|阁楼|地下室|卫生间)$',
    r'(?:床上|床边|床沿|床头|门口|门边|窗边|窗前|桌边|桌旁|椅子上|沙发上|地毯上|入口|角落|台阶上|台阶旁)$',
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


def apply_location_changes(fields, changes, sources):
    """Apply independently evidenced components. A changed parent invalidates old children."""
    if not ('location' in changes or any(key in changes for key in LOCATION_LEVELS)):
        return fields
    current = expand_legacy_location(fields)
    legacy = changes.get('location')
    if legacy and legacy['value'] is None and not any(key in changes for key in LOCATION_LEVELS):
        return current if location_fields(current) else {**current, 'location': legacy}
    parsed = parse_legacy_location(legacy['value']) if legacy else {}
    if legacy and not parsed and not mentioned_only_as_destination(legacy['value'], sources['location']):
        # Existing structured geography can only be changed with a level or a
        # recognizable legacy path. After a scene reset the flat field still works.
        if not location_fields(current):
            current = {**current, 'location': legacy}
    delta = {key: ({**legacy, 'value': parsed[key]}, sources['location']) for key in parsed}
    delta.update({key: (changes[key], sources[key]) for key in LOCATION_LEVELS if key in changes})
    delta = {key: item for key, (item, facts) in delta.items()
             if not mentioned_only_as_destination(item['value'], facts)}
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
