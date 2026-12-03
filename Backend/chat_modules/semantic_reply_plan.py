"""Normalize safe planner formatting variations and validate the reply plan."""

import logging

from .normal_parts import _NORMAL_STAGE3_PART_KINDS
from .WriterPrompts import BODY_PLACEMENT_PHRASES


MAX_CHAT_BUBBLES = 6
_EMOJI_POLICIES = {'forbidden', 'allowed', 'preferred'}
_BUBBLE_SUGGESTIONS = ('1-2', '2-3', '3-5', '4-6')
_PACKET_FIELDS = {
    'intent', 'state', 'verbatim', 'forbidden', 'emoji_policy', 'needs_anatomy',
    'suggested_bubble_range', 'continuity_facts', 'writing_preferences',
    'description_user_pronoun_evidence', 'description_self_pronoun_evidence',
    'physical_scene', 'omit_reply_history',
}
_PART_FIELDS = {'kind', 'required', 'optional'}
_PHYSICAL_TEXT_FIELDS = {'location', 'surroundings', 'character_position', 'user_position', 'contact', 'line_of_sight'}
_PHYSICAL_LIST_FIELDS = {'visible', 'not_visible', 'visible_changes'}
_BODY_PLACEMENT_FIELDS = {'subject', 'part', 'relation', 'target'}
_TOP_LEVEL_PACKET_RESCUE_FIELDS = (
    _PACKET_FIELDS - {'intent', 'state', 'verbatim', 'forbidden'}
)
_LOGGER = logging.getLogger(__name__)


def _normalize_physical_scene_field(field, value):
    if field in _PHYSICAL_TEXT_FIELDS:
        if isinstance(value, list) and all(isinstance(item, str) for item in value):
            joined = '; '.join(item.strip() for item in value if item.strip())
            return joined or None
        if isinstance(value, str) and not value.strip():
            return None
    return value


def _known_fields(data, allowed, name):
    if unknown := data.keys() - allowed:
        _LOGGER.debug('Ignoring unknown %s fields: %s', name, sorted(unknown))
    return {key: value for key, value in data.items() if key in allowed}


def normalize_semantic_plan(data):
    """Return a draft with recoverable omissions fixed before staging delivery."""
    if not isinstance(data, dict):
        raise ValueError('语义包必须是一个 JSON 对象')
    bubbles = data.get('bubbles')
    if not isinstance(bubbles, list) or not bubbles:
        return data
    plan = dict(data)
    if 'bubble_count' not in plan or type(plan['bubble_count']) is int:
        plan['bubble_count'] = len(bubbles)
    packet = plan.get('semantic_packet')
    if isinstance(packet, dict):
        if 'source_verbatim' in packet:
            raise ValueError('语义包不能直接携带未经核验的原文')
        packet = _known_fields(packet, _PACKET_FIELDS, 'semantic_packet')
        plan['semantic_packet'] = packet
        for rescue_field in _TOP_LEVEL_PACKET_RESCUE_FIELDS:
            if rescue_field in plan:
                packet.setdefault(rescue_field, plan.pop(rescue_field))
        if isinstance(scene := packet.get('physical_scene'), dict):
            packet['physical_scene'] = {
                field: _normalize_physical_scene_field(field, value)
                for field, value in scene.items()
            }
        packet.setdefault('verbatim', [])
        if isinstance(forbidden := packet.get('forbidden', {}), dict):
            packet['forbidden'] = {'literal': [], 'semantic': [], **forbidden}

    normalized_bubbles = []
    for bubble in bubbles:
        if isinstance(bubble, dict):
            if ('parts' not in bubble or bubble.get('parts') is None) and 'required' in bubble:
                if 'text' in bubble:
                    raise ValueError('语义片段不能包含最终回复正文')
                part_kind = bubble.get('kind') if bubble.get('kind') in _NORMAL_STAGE3_PART_KINDS else 'speech'
                wrapped_part = {'kind': part_kind, 'required': bubble['required']}
                if 'optional' in bubble:
                    wrapped_part['optional'] = bubble['optional']
                bubble = {
                    **{k: v for k, v in bubble.items() if k not in ('required', 'optional', 'kind')},
                    'parts': [wrapped_part],
                }
            if isinstance(parts := bubble.get('parts'), list):
                normalized_parts = []
                for part in parts:
                    if isinstance(part, dict):
                        if 'text' in part:
                            raise ValueError('语义片段不能包含最终回复正文')
                        part = _known_fields(part, _PART_FIELDS, 'semantic_packet bubble part')
                        if isinstance(optional := part.get('optional', {}), dict):
                            part['optional'] = {'preferred': [], 'allowed': [], **optional}
                    normalized_parts.append(part)
                bubble = {**bubble, 'parts': normalized_parts}
        normalized_bubbles.append(bubble)
    plan['bubbles'] = normalized_bubbles
    return plan


def _notes(value, maximum):
    if (not isinstance(value, list) or len(value) > maximum
            or any(not isinstance(item, str) or not item.strip() or len(item) > 1200 for item in value)):
        raise ValueError('语义包的内容或约束必须是有效的字符串数组')


def _plan(data, *, include_physical_scene):
    data = normalize_semantic_plan(data)
    bubbles, count = data.get('bubbles'), data.get('bubble_count')
    if (type(count) is not int or not 0 <= count <= MAX_CHAT_BUBBLES
            or not isinstance(bubbles, list) or len(bubbles) != count):
        raise ValueError('语义包的气泡数量无效')
    if not count:
        reason = data.get('no_reply_reason')
        if data.get('delivery_mode') != 'assets_only' and not (isinstance(reason, str) and reason.strip()):
            raise ValueError('零文字气泡必须说明no_reply_reason或delivery_mode=assets_only')
        return [], {}

    packet = data.get('semantic_packet')
    if not isinstance(packet, dict) or not {'intent', 'state'} <= packet.keys():
        raise ValueError('语义包必须包含 intent 和 state')
    if type(packet.get('needs_anatomy', False)) is not bool:
        raise ValueError('needs_anatomy 必须是布尔值')
    if type(packet.get('omit_reply_history', False)) is not bool:
        raise ValueError('omit_reply_history 必须是布尔值')
    emoji_policy = packet.get('emoji_policy', 'forbidden')
    if not isinstance(emoji_policy, str) or emoji_policy not in _EMOJI_POLICIES:
        raise ValueError('emoji_policy 必须是 forbidden、allowed 或 preferred')
    packet = {**packet, 'emoji_policy': emoji_policy}
    if not include_physical_scene:
        packet.pop('physical_scene', None)
    if packet.get('suggested_bubble_range') not in _BUBBLE_SUGGESTIONS:
        packet.pop('suggested_bubble_range', None)
    intent, state = packet['intent'], packet['state']
    if (not isinstance(intent, str) or not intent.strip() or len(intent) > 500
            or not isinstance(state, dict) or set(state) - {'inner_stance'} != {'emotion', 'physical', 'relationship'}
            or any(not isinstance(value, str) or len(value) > (180 if key == 'inner_stance' else 300)
                   for key, value in state.items())):
        raise ValueError('语义包的意图或状态格式无效')
    if 'physical_scene' in packet:
        scene = packet['physical_scene']
        extra_fields = {'body_placements', 'describe_posture_only'}
        if not isinstance(scene, dict) or set(scene) - (_PHYSICAL_TEXT_FIELDS | _PHYSICAL_LIST_FIELDS | extra_fields):
            raise ValueError('physical_scene 的当前姿势与视线格式无效')
        if (type(scene.get('describe_posture_only', False)) is not bool
                or (scene.get('describe_posture_only') and 'body_placements' not in scene)):
            raise ValueError('physical_scene.describe_posture_only 必须是布尔值，启用时需提供 body_placements')
        for field, value in scene.items():
            if field in _PHYSICAL_LIST_FIELDS:
                _notes(value, 8)
            elif field == 'body_placements':
                if (not isinstance(value, list) or len(value) > 8 or any(
                        not isinstance(item, dict) or set(item) != _BODY_PLACEMENT_FIELDS
                        or any(not isinstance(text, str) or not text.strip() or len(text) > 120 for text in item.values())
                        or item['relation'] not in BODY_PLACEMENT_PHRASES for item in value)):
                    raise ValueError('physical_scene.body_placements 需要有效的部位、关系和落点')
            elif field in _PHYSICAL_TEXT_FIELDS and value is not None and (
                    not isinstance(value, str) or len(value) > 600):
                raise ValueError(f'physical_scene 的朝向或接触状态无效（{field} 须为不超过600字的字符串）')
    _notes(packet['verbatim'], 16)
    _notes(packet.get('continuity_facts', []), 6)
    _notes(packet.get('writing_preferences', []), 8)
    forbidden = packet['forbidden']
    if not isinstance(forbidden, dict) or set(forbidden) != {'literal', 'semantic'}:
        raise ValueError('forbidden 必须包含 literal 和 semantic 数组')
    _notes(forbidden['literal'], 8)
    _notes(forbidden['semantic'], 8)
    slots = []
    for index, bubble in enumerate(bubbles, 1):
        if (not isinstance(bubble, dict) or type(bubble.get('index')) is not int
                or bubble['index'] != index):
            raise ValueError('语义包气泡序号无效')
        parts = bubble.get('parts')
        if not isinstance(parts, list) or not 1 <= len(parts) <= 32:
            raise ValueError('语义包的气泡片段数量无效')
        for part in parts:
            if (not isinstance(part, dict) or not {'kind', 'required'} <= part.keys()
                    or not isinstance(part['kind'], str) or part['kind'] not in _NORMAL_STAGE3_PART_KINDS):
                raise ValueError('语义片段必须包含有效的 kind 和 required')
            _notes(part['required'], 8)
            optional = part['optional']
            if not isinstance(optional, dict) or set(optional) != {'preferred', 'allowed'}:
                raise ValueError('optional 必须包含 preferred 和 allowed 数组')
            _notes(optional['preferred'], 6)
            _notes(optional['allowed'], 6)
            slots.append(part)
    return slots, packet
