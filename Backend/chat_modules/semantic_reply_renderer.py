"""Turn a Harness delivery plan into typed PonyChat message text."""
from __future__ import annotations

import asyncio
import json
import re
import time

import httpx

from .agent_logging import write
from .AgentPlanPrompts import PLAN_CONTRACT, attribution_prompt
from .AgentPrompts import character_body
from .autonomous_contracts import delivery_metadata
from .autonomous_delivery import _spoken_text
from .autonomous_history import historical_image_attachments
from .autonomous_reply import render_envelope, reply_envelope
from .expression_context import (
    STICKER_REACTION_GUIDANCE, emoji_occurrences, emoji_symbols, has_user_sticker,
)
from .history_rounds import recent_round_messages
from .normal_parts import _NORMAL_STAGE3_PART_KINDS
from .normal_plain_text import normal_plain_text
from .normal_reply_count import has_multiple_sentences, requested_ascii_action_suffixes
from .prompt_surface_rules import dash_policy, writer_punctuation_instruction
from .reply_json import close_complete_json
from .semantic_delivery import (
    ATTACHMENT_RECEIPT_FEEDBACK, attachment_protocol_echo,
    conflicting_image_delivery_claim, conflicting_sticker_delivery_claim, has_unprovided_image_link,
    is_sticker_delivery,
)
from .system_instructions import RANDOM_EVENT_CONTINUATION, description_self_reference, description_user_reference
from .source_verbatim import LIMIT as SOURCE_VERBATIM_LIMIT
from .WriterPrompts import (
    BODY_PLACEMENT_EN_PHRASES, BODY_PLACEMENT_PHRASES, BODY_PLACEMENT_WRITING, DESCRIPTION_TARGET_WRITING,
    DESCRIPTION_WRITING, GROUP_CHAT_WRITING, INNER_STANCE_WRITING, INSTANT_ANATOMY, INSTANT_WRITING,
    MAMMARY_LOCATION_WRITING, PHYSICAL_SCENE_WRITING,
    POSTURE_ONLY_WRITING, ROLEPLAY_WRITING, ROLEPLAY_DIALOGUE_FORMAT, ROLEPLAY_DIALOGUE_REMINDER,
    STAGED_MEDIA_PROSE, THOUGHT_THIRD_PARTY_GUIDANCE, build_writer_system_prompt,
)


MODEL = 'gemma4-12b-hauhau-balanced'
RENDERER_CONFIG_KEY = 'normal_reply_renderer'
ENDPOINT = 'http://127.0.0.1:18797/v1/chat/completions'
EMOJI_POLICIES = {'forbidden', 'allowed', 'preferred'}
BUBBLE_SUGGESTIONS = ('1-2', '2-3', '3-5', '4-6')
MAX_CHAT_BUBBLES = 6
_MAMMARY_TOPIC = re.compile(r'乳房|乳腺|乳头|\b(?:mammae|mammary|udders?|teats?|breasts?)\b', re.IGNORECASE)
_PHYSICAL_TEXT_FIELDS = {'location', 'surroundings', 'character_position', 'user_position', 'contact', 'line_of_sight'}
_PHYSICAL_LIST_FIELDS = {'visible', 'not_visible', 'visible_changes'}
_BODY_PLACEMENT_FIELDS = {'subject', 'part', 'relation', 'target'}
_VISUAL_THREE_PARAGRAPHS = r'''root ::= paragraph "\n\n" paragraph "\n\n" paragraph
paragraph ::= line ("\n" line)*
line ::= [^ \t\r\n] [^\r\n]*'''
THOUGHT_PERSPECTIVE_FEEDBACK = (
    '每段保持当前角色的第一人称，角色的经历用“我”或“我的”，用户用本轮指定人称（默认“你”）。'
    + THOUGHT_THIRD_PARTY_GUIDANCE + '逐字引文保留原文。'
)
_THOUGHT_PRONOUN = re.compile(r'她(?!们)|(?<![其利排憎厌无别任])他(?![人乡国处方者日法们])')
_DESCRIPTION_QUOTATION = re.compile(r'(“[^”]*”|「[^」]*」|『[^』]*』|"[^"]*")')
_THIRD_PARTY_ROLE = re.compile(
    r'(?:姐姐|妹妹|哥哥|弟弟|[大二三四小]?[姐妹哥弟]|父亲|母亲|爸爸|妈妈|爸|妈|'
    r'爷爷|奶奶|外公|外婆|老师|校长|店主|老板|医生|同事|同学|邻居|室友|前辈|公主|殿下|夫人|先生|小姐)'
)
_ADDITIONAL_THIRD_PARTY_NAMES = {'石青派', '石灰派', '玉琪派', '火岩派', '云母', '穗龙'}
_NAMED_THIRD_PARTY = re.compile(
    rf'(?:(?:{_THIRD_PARTY_ROLE.pattern}|朋友)\s*(?:[：:]|名叫|叫作)\s*'
    r'|(?i:\b(?:sister|brother|mother|father|friend|teacher|classmate|neighbor|roommate)\s+(?:named\s+)?))'
    r'[「“]?([\u3400-\u9fff·]{2,12})(?![\u3400-\u9fff·])'
)
_CHINESE_LANG_NAMES = frozenset({'chinese', 'zh', 'zh-cn', 'zh-tw', 'zh-hans', 'zh-hant', '中文', '简体中文', '繁体中文'})
_ENGLISH_WORD = re.compile(r'[A-Za-z]{3,}')
_URL_SPAN = re.compile(r'https?://\S+', re.IGNORECASE)
_FENCED_CODE = re.compile(r'```[\s\S]*?```')
_CODE_SPAN = re.compile(r'`[^`\n]+`')
_COMMON_ZH_LOANWORDS = frozenset({
    'okay', 'app', 'gif', 'jpg', 'jpeg', 'png', 'webp', 'pdf', 'mp3', 'mp4', 'url', 'http', 'https',
    'vip', 'diy', 'bgm', 'cos', 'mlp', 'api', 'cpu', 'gpu', 'ios', 'mac', 'usb', 'wifi', 'bluetooth',
    'email', 'gps', 'atm', 'ktv', 'ppt', 'doc', 'docx', 'xls', 'xlsx', 'zip', 'rar', 'json', 'html',
    'css', 'sql', 'ssh', 'vpn', 'dns', 'cdn', 'tts', 'asr', 'llm', 'ocr', 'sdk', 'ide', 'git',
})


def _semantic_note_texts(packet, required_items, optional):
    texts = []
    if isinstance(packet, dict):
        if isinstance(packet.get('intent'), str):
            texts.append(packet['intent'])
        if isinstance(packet.get('state'), dict):
            texts.extend(v for v in packet['state'].values() if isinstance(v, str))
        for key in ('continuity_facts', 'writing_preferences'):
            texts.extend(v for v in (packet.get(key) or ()) if isinstance(v, str))
    texts.extend(v for v in (required_items or ()) if isinstance(v, str))
    if isinstance(optional, dict):
        for items in optional.values():
            texts.extend(v for v in (items or ()) if isinstance(v, str))
    return texts


def stray_semantic_english_words(envelope, *, reply_language, verbatim, semantic_sources=(), allowed_sources=()):
    """Catch stray English words leaked from cross-lingual semantic notes into Chinese replies."""
    lang = str((reply_language or {}).get('language') if isinstance(reply_language, dict)
               else (reply_language or '')).strip().lower()
    if lang not in _CHINESE_LANG_NAMES:
        return []
    if not any(_ENGLISH_WORD.search(text) for text in semantic_sources if isinstance(text, str)):
        return []
    visible = render_envelope(json.loads(envelope))
    if visible.lstrip().startswith('{') and visible.rstrip().endswith('}'):
        return []
    for literal in verbatim:
        visible = visible.replace(literal, ' ')
    visible = _FENCED_CODE.sub(' ', visible)
    visible = _URL_SPAN.sub(' ', visible)
    visible = _CODE_SPAN.sub(' ', visible)
    allowed = set(_COMMON_ZH_LOANWORDS)
    for source in allowed_sources:
        if isinstance(source, str) and source:
            allowed.update(word.lower() for word in _ENGLISH_WORD.findall(source))
    leaked = []
    for word in _ENGLISH_WORD.findall(visible):
        if word.lower() not in allowed and word not in leaked:
            leaked.append(word)
    return leaked




class SemanticRenderError(ValueError):
    """The local model could not deliver a valid composition."""


def _notes(value, maximum):
    if (not isinstance(value, list) or len(value) > maximum
            or any(not isinstance(item, str) or not item.strip() or len(item) > 1200 for item in value)):
        raise ValueError('语义包的内容或约束必须是有效的字符串数组')
    return value


def _plan(data, *, include_physical_scene):
    bubbles, count = data.get('bubbles'), data.get('bubble_count')
    if type(count) is not int or not 0 <= count <= 6 or not isinstance(bubbles, list) or len(bubbles) != count:
        raise ValueError('语义包的气泡数量无效')
    if not count:
        return [], {}
    packet = data.get('semantic_packet')
    optional_fields = {'emoji_policy', 'needs_anatomy', 'suggested_bubble_range', 'continuity_facts', 'writing_preferences',
                       'description_user_pronoun_evidence', 'description_self_pronoun_evidence', 'physical_scene',
                       'omit_reply_history'}
    if not isinstance(packet, dict) or set(packet) - optional_fields != {'intent', 'state', 'verbatim', 'forbidden'}:
        raise ValueError('语义包必须包含 intent、state、verbatim 和 forbidden')
    if type(packet.get('needs_anatomy', False)) is not bool:
        raise ValueError('needs_anatomy 必须是布尔值')
    if type(packet.get('omit_reply_history', False)) is not bool:
        raise ValueError('omit_reply_history 必须是布尔值')
    emoji_policy = packet.get('emoji_policy', 'forbidden')
    if not isinstance(emoji_policy, str) or emoji_policy not in EMOJI_POLICIES:
        raise ValueError('emoji_policy 必须是 forbidden、allowed 或 preferred')
    packet = {**packet, 'emoji_policy': emoji_policy}
    if not include_physical_scene:
        packet.pop('physical_scene', None)
    if packet.get('suggested_bubble_range') not in BUBBLE_SUGGESTIONS:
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
                    not isinstance(value, str) or not value.strip() or len(value) > 600):
                raise ValueError('physical_scene 的朝向或接触状态无效')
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
            if (not isinstance(part, dict) or set(part) != {'kind', 'required', 'optional'}
                    or not isinstance(part['kind'], str) or part['kind'] not in _NORMAL_STAGE3_PART_KINDS):
                raise ValueError('语义片段只接受 kind、required 和 optional')
            _notes(part['required'], 8)
            optional = part['optional']
            if not isinstance(optional, dict) or set(optional) != {'preferred', 'allowed'}:
                raise ValueError('optional 必须包含 preferred 和 allowed 数组')
            _notes(optional['preferred'], 6)
            _notes(optional['allowed'], 6)
            slots.append(part)
    return slots, packet


def reply_emoji_constraints(packet: dict, messages: list, *, shortcut: bool, approved_options=()) -> dict:
    options = list(approved_options) if not shortcut else []
    constraints = {'emoji_policy': 'allowed' if options else 'forbidden'}
    if options:
        constraints['emoji_options'] = options
    if not shortcut:
        user_texts = [str(row.get('content') or '') for row in messages
                      if isinstance(row, dict) and row.get('role') == 'user']
        exact = [literal for literal in packet['verbatim']
                 if literal not in options and emoji_symbols(literal) and any(literal in text for text in user_texts)]
        if exact:
            constraints['emoji_verbatim'] = exact
    return constraints


def reply_constraint_violation(envelope: str, constraints: dict) -> str | None:
    verbatim = constraints['verbatim']
    no_emoji = constraints.get('emoji_policy') == 'forbidden'
    one_sentence = constraints.get('required_sentence_count') == 1
    emoji_options = constraints.get('emoji_options')
    if not (verbatim or no_emoji or emoji_options or one_sentence):
        return None
    data = json.loads(envelope)
    visible = render_envelope(data)
    parts = [part for bubble in data['bubbles'] for part in bubble['parts']]
    if any(literal not in visible or not any(literal in part['text'] for part in parts) for literal in verbatim):
        return 'missing_verbatim'
    if no_emoji or emoji_options:
        outside_quotes = visible
        for literal in constraints.get('emoji_verbatim', ()):
            outside_quotes = outside_quotes.replace(literal, '', 1)
        sequence = emoji_occurrences(outside_quotes)
        if no_emoji and sequence:
            return 'forbidden_emoji'
        if emoji_options and sequence not in [emoji_occurrences(option) for option in emoji_options]:
            return 'unapproved_emoji_choice'
    if one_sentence:
        speech = '\n'.join(_spoken_text(part['text']) for part in parts if part['kind'] == 'speech')
        if has_multiple_sentences(speech):
            return 'plain_sentence_count'
    return None


def thought_perspective_issue(envelope, *, self_reference, user_reference, verbatim, third_party_names=(),
                              participant_names=()):
    """In first-person thoughts, ask for an explicit referent for other people."""
    if self_reference != '我':
        return False
    names = tuple(name.casefold() for name in third_party_names if len(name) >= 2)
    for bubble in json.loads(envelope)['bubbles']:
        for part in bubble['parts']:
            if part['kind'] != 'thought':
                continue
            prose = part['text']
            for literal in verbatim:
                prose = prose.replace(literal, ' ', 1)
            prose = _DESCRIPTION_QUOTATION.sub(' ', prose)
            for match in _THOUGHT_PRONOUN.finditer(prose):
                if match[0] == user_reference:
                    continue
                prefix = prose[:match.start()].casefold()
                # A title inside a participant's name (such as 月亮公主) is not a third-party antecedent.
                for name in participant_names:
                    prefix = prefix.replace(name, ' ')
                if not (_THIRD_PARTY_ROLE.search(prefix) or any(name in prefix for name in names)):
                    return True
    return False


def _profile_character_name(profile):
    name_line = re.search(r'^名称：[ \t]*(.+)$', profile, re.MULTILINE) if isinstance(profile, str) else None
    return name_line[1].strip() if name_line else ''


def _extract_third_party_names(packet, slots, context, participants):
    from Backend.official_characters import OFFICIAL_CHARACTER_SOURCES

    known_names = OFFICIAL_CHARACTER_SOURCES.keys() | _ADDITIONAL_THIRD_PARTY_NAMES
    evidence = {key: packet[key] for key in ('intent', 'state', 'continuity_facts') if key in packet}
    required = [fact for slot in slots for fact in slot['required']]
    optional = {tier: [note for slot in slots for note in slot['optional'][tier]] for tier in ('preferred', 'allowed')}
    sources = _semantic_note_texts(evidence, required, optional)
    if isinstance(context.get('character_profile'), str):
        sources.append(context['character_profile'])
    names = set()
    for row in context.get('recent_raw_messages', []):
        if not isinstance(row, dict) or row.get('system_instruction'):
            continue
        if isinstance(row.get('content'), str):
            sources.append(row['content'])
        if row.get('role') == 'assistant' and isinstance(row.get('speaker_name'), str):
            names.add(row['speaker_name'].strip())
    for source in sources:
        names.update(name for name in known_names if name in source)
        names.update(_NAMED_THIRD_PARTY.findall(source))
    return {name for name in names if len(name) >= 2 and name.casefold() not in participants}


def thought_antecedent_names(packet, slots, context):
    group_chat = context.get('group_chat') or {}
    character_name = (group_chat.get('current_speaker', {}).get('name')
                      or _profile_character_name(context.get('character_profile')))
    user_profile = context.get('user_profile')
    user_name = user_profile.get('display_name') if isinstance(user_profile, dict) else None
    participants = sorted({name.strip().casefold() for name in (character_name, user_name)
                           if isinstance(name, str) and name.strip()}, key=len, reverse=True)
    return {'participant_names': participants,
            'third_party_names': _extract_third_party_names(packet, slots, context, participants)}


def _transcript(rows, instruction_ids, group_chat=None):
    transcript = []
    main = group_chat['main_character'] if group_chat else None
    names = {actor['id']: actor['name'] for actor in (main, group_chat['current_speaker'])} if main else {}
    for row in rows:
        if not isinstance(row, dict) or row.get('system_instruction'):
            continue
        visible = {key: row[key] for key in ('role', 'speaker_name', 'content', 'voice_delivery') if key in row}
        if main and row.get('role') == 'assistant':
            speaker_id = row.get('speaker_character_id') or main['id']
            visible['speaker_character_id'] = speaker_id
            if speaker_id in names:
                visible.setdefault('speaker_name', names[speaker_id])
        if attachments := historical_image_attachments(row, include_user_sticker_details=False):
            visible['attachments'] = attachments
        quote = row.get('quoted_message')
        if isinstance(quote, dict) and not quote.get('system_instruction') and quote.get('message_id') not in instruction_ids:
            visible['quoted_message'] = quote
        transcript.append(visible)
    return transcript


_ATTACHMENT_PLACEHOLDER = re.compile(
    r'(?:\[(?P<ascii>[^\[\]\r\n]+)\]|【(?P<wide>[^【】\r\n]+)】)',
)
_ATTACHMENT_LABEL = re.compile(
    r'(?:表情包|贴纸|反应图|动图|图片|照片|sticker|image|photo|gif)(?:\s*[-:：]\s*.+)?',
    re.IGNORECASE,
)


def _attachment_placeholder(line, attachments, verbatim):
    line = line.strip()
    match = _ATTACHMENT_PLACEHOLDER.fullmatch(line)
    if not match or any(line in quote for quote in verbatim):
        return False
    label = (match['ascii'] or match['wide']).strip()
    return bool(_ATTACHMENT_LABEL.fullmatch(label) or any(
        label == asset.get('name') for asset in attachments))


def staged_media_reply_issue(envelope, attachments, verbatim, *, user_rows=(), source_quote=None):
    text = render_envelope(json.loads(envelope))
    user_text = [row['content'] for row in user_rows if isinstance(row, dict)
                 and row.get('role') == 'user' and isinstance(row.get('content'), str)]
    quoted = [literal for literal in verbatim if any(literal in source for source in user_text)]
    if source_quote:
        quoted.append(source_quote)
    if attachment_protocol_echo(text, quoted):
        return 'staged_media_receipt'
    if not attachments:
        return ''
    if any(_attachment_placeholder(line, attachments, verbatim) for line in text.splitlines()):
        return 'staged_media_placeholder'
    for quote in verbatim:
        text = text.replace(quote, '')
    if (conflicting_sticker_delivery_claim(text, attachments)
            or conflicting_image_delivery_claim(text, attachments)):
        return 'staged_media_denial'
    return ''


async def _complete(request: dict, timeout_seconds: float) -> dict:
    async with httpx.AsyncClient(timeout=timeout_seconds, trust_env=False) as client:
        response = await client.post(ENDPOINT, json=request)
        response.raise_for_status()
        return response.json()


def _message_array_grammar(count):
    elements = ' "," ws '.join(['text'] * count)
    return f'root ::= "[" ws {elements} "]" ws\n' + r'''text ::= "\"" ([^"\\\x00-\x1f] | "\\" ["\\/bfnrt] | "\\u" [0-9a-fA-F]{4})* "\"" ws
ws ::= [ \t\r\n]*'''


def _with_model_text(data, output, *, kind, expected_count, ascii_action_suffixes, verbatim, reply_layout=(),
                     attachments=()):
    normalized = output.replace('\r\n', '\n').replace('\r', '\n').strip()
    if normalized.startswith(('{', chr(96) * 3)):
        try:
            wrapped = json.loads(close_complete_json(normalized))
        except json.JSONDecodeError:
            wrapped = None
        if isinstance(wrapped, dict) and (
                set(wrapped) == {'parts'} or {'bubbles', 'bubble_count'} <= set(wrapped)):
            raise SemanticRenderError('unexpected_render_json')
    if len(reply_layout) > 1:
        texts = json.loads(normalized)
        if not isinstance(texts, list) or len(texts) != len(reply_layout) or any(
                not isinstance(part, str) or not part.strip() for part in texts):
            raise SemanticRenderError('plain_message_layout', f'应交付包含 {len(reply_layout)} 条消息的字符串数组')
    elif reply_layout:
        texts = [normalized]
    else:
        texts = [paragraph.strip() for paragraph in re.split(r'\n(?:[^\S\n]*\n)+', normalized)
                 if paragraph.strip()]
    ordinary_web_photos = all(asset.get('type') == 'web_image' and asset.get('match_kind') == 'exact'
                              and asset.get('is_animated') is False and not is_sticker_delivery(asset)
                              for asset in attachments)
    if attachments and not ordinary_web_photos and not reply_layout and expected_count is None and kind == 'speech':
        texts = ['\n'.join(line for line in text.split('\n')
                           if not _attachment_placeholder(line, attachments, verbatim))
                 for text in texts]
        texts = [text.strip() for text in texts if text.strip()]
    if not texts:
        raise SemanticRenderError('invalid_composition')
    if expected_count is not None and expected_count != len(texts):
        raise SemanticRenderError('plain_bubble_count', f'需要 {expected_count} 条，收到 {len(texts)} 条')
    formatted = False
    for index in ascii_action_suffixes:
        if index <= len(texts):
            text = texts[index - 1]
            suffix = re.search(r'（([^（）()\n]+)）$', text)
            if suffix and _spoken_text(text[:suffix.start()]):
                updated = text[:suffix.start()] + f'({suffix[1]})'
                if all(literal not in text or literal in updated for literal in verbatim):
                    texts[index - 1] = updated
                    formatted = True
    if kind != 'speech':
        # The shortcut already identifies each paragraph as pure description.
        texts = [f'（{text}）' if _spoken_text(text) else text for text in texts]
    bubbles = []
    for index, text in enumerate(texts, 1):
        purpose = 'long_text' if reply_layout and reply_layout[index - 1] == 'long_text' else 'answer_user'
        if purpose == 'answer_user':
            plain = normal_plain_text(text)
            if not plain:
                raise SemanticRenderError('invalid_composition', '普通气泡必须包含可读正文。')
            if all(literal not in text or literal in plain for literal in verbatim):
                text = plain
        bubbles.append({'index': index, 'type': 'text', 'purpose': purpose,
                        'parts': [{'kind': kind, 'text': text}]})
    return {**data, 'bubble_count': len(bubbles), 'bubbles': bubbles}, formatted


def _format_turn_content(row, group_chat=None):
    parts = []
    text = str(row.get('content') or '').strip()
    if group_chat and row.get('role') == 'assistant':
        current_id = (group_chat.get('current_speaker') or {}).get('id')
        speaker_name = row.get('speaker_name')
        if speaker_name and row.get('speaker_character_id') != current_id:
            text = f'[发言者：{speaker_name}] {text}' if text else f'[发言者：{speaker_name}]'
    if text:
        parts.append(text)
    quote = row.get('quoted_message')
    if isinstance(quote, dict):
        qtext = str(quote.get('content') or '').strip()
        if qtext:
            parts.append(f'[引用：{qtext}]')
    if atts := row.get('attachments'):
        parts.append(f'[附件：{json.dumps(atts, ensure_ascii=False)}]')
    if vd := row.get('voice_delivery'):
        parts.append(f'[语音：{json.dumps(vd, ensure_ascii=False)}]')
    return '\n'.join(parts)


def _build_writer_messages(system, material, *, recent_messages, current_batch,
                           use_agent_material_only, source_summary, group_chat):
    if source_summary:
        return [{'role': 'system', 'content': system},
                {'role': 'user', 'content': json.dumps(material, ensure_ascii=False)}]
    identity_blocks = []
    if profile_text := material.get('character_profile'):
        identity_blocks.append(f'【当前扮演角色档案】\n{profile_text}')
    participants = material.get('participants') or {}
    assistant_info = participants.get('assistant') or {}
    user_info = participants.get('user') or {}
    user_profile = material.get('user_profile') or {}
    user_bits = [f"{k}={v}" for k, v in user_profile.items() if v]
    party_line = (f"【对话双方】当前扮演角色：{assistant_info.get('display_name') or '当前角色'}（语义标签 character / 角色）；"
                  f"用户：{user_info.get('display_name') or '用户'}（语义标签 user / 用户）"
                  + (f"（{'，'.join(user_bits)}）" if user_bits else ''))
    identity_blocks.append(party_line)
    if anatomy := material.get('anatomy_constraints'):
        identity_blocks.append(f'【身体规则】\n{anatomy}')
    persona_section = '\n\n'.join(identity_blocks)
    lead_prefixes = (STICKER_REACTION_GUIDANCE, STAGED_MEDIA_PROSE, ROLEPLAY_DIALOGUE_FORMAT)
    leading = []
    rest = system
    while True:
        matched = next((prefix for prefix in lead_prefixes if rest.startswith(prefix)), None)
        if not matched:
            break
        leading.append(matched)
        rest = rest[len(matched):].lstrip('\n')
    full_system = '\n\n'.join([*leading, persona_section, rest])

    director_note = {}
    for key in ('reply_language', 'semantic_packet', 'required', 'required_speech', 'required_action',
                'reply_constraints', 'confirmed_body_placements', 'group_chat', 'image_observation', 'delivery'):
        if key in material:
            director_note[key] = material[key]
    if 'optional' in material:
        opt = {tier: items for tier, items in material['optional'].items() if items}
        if opt:
            director_note['optional'] = opt
    note_block = '<director_note>\n' + json.dumps(director_note, ensure_ascii=False) + '\n</director_note>'

    turns = []
    if not use_agent_material_only:
        for row in recent_messages:
            role = 'assistant' if row.get('role') == 'assistant' else 'user'
            content = _format_turn_content(row, group_chat)
            if not content:
                continue
            if turns and turns[-1]['role'] == role:
                turns[-1]['content'] += '\n\n' + content
            else:
                turns.append({'role': role, 'content': content})
        if turns and turns[0]['role'] == 'assistant':
            turns.insert(0, {'role': 'user', 'content': '（延续此前对话）'})
        batch_texts = [text for row in current_batch if (text := _format_turn_content(row, group_chat))]
        if batch_texts:
            batch_block = '\n\n'.join(batch_texts)
            if turns and turns[-1]['role'] == 'user':
                turns.append({'role': 'assistant', 'content': '（前文已回应）'})
            turns.append({'role': 'user', 'content': batch_block})
    if turns and turns[-1]['role'] == 'user':
        turns[-1]['content'] += '\n\n' + note_block
    else:
        turns.append({'role': 'user', 'content': note_block})
    return [{'role': 'system', 'content': full_system}, *turns]


_SCENE_FALLBACK_KEYS = ('location', 'surroundings', 'character_position', 'user_position', 'contact')


def _fallback_physical_scene(context: dict) -> dict:
    """Extract clean verified scene fields as a fallback when the planner omits physical_scene."""
    fields = (context.get('current_scene') or {}).get('fields') or {}
    if not isinstance(fields, dict):
        return {}
    result = {}
    for key in _SCENE_FALLBACK_KEYS:
        item = fields.get(key)
        if isinstance(item, dict) and isinstance(item.get('value'), str):
            text = item['value'].strip()
            if text:
                result[key] = text[:600]
    return result


async def render_semantic_reply(raw: str, context: dict, *, timeout_seconds: float,
                                shortcut_validator=None) -> tuple[str, dict]:
    data = json.loads(raw)
    if not isinstance(data, dict):
        raise ValueError('语义包必须是一个 JSON 对象')
    constraints = context.get('reply_constraints') or {}
    instruction = constraints.get('system_instruction')
    fallback_scene = _fallback_physical_scene(context)
    is_random_event = isinstance(instruction, dict) and instruction.get('kind') == 'random_event'
    is_scene_random_event = (
        is_random_event
        and bool(fallback_scene.get('location'))
        and any(fallback_scene.get(key) for key in ('character_position', 'user_position', 'contact'))
    )
    uses_physical_scene = context.get('interaction_mode') == 'virtual_roleplay' or is_scene_random_event
    slots, packet = _plan(data, include_physical_scene=uses_physical_scene)
    reply_layout = data.pop('reply_layout', None)
    if reply_layout is not None and (not isinstance(reply_layout, list) or not 1 <= len(reply_layout) <= MAX_CHAT_BUBBLES
                                     or any(item not in ('bubble', 'long_text') for item in reply_layout)):
        raise ValueError('reply_layout 每项必须是 bubble 或 long_text。')
    reply_layout = reply_layout if reply_layout and 'long_text' in reply_layout else []
    delivery_metadata(raw)
    data.pop('semantic_packet', None)
    if not slots:
        return json.dumps(data, ensure_ascii=False), {'status': 'no_text'}
    is_description = bool(context.get('description_shortcut_contract'))
    kind = context.get('description_kind') if is_description else 'speech'
    if is_description and kind not in DESCRIPTION_TARGET_WRITING:
        raise ValueError('描写系统指令缺少后端指定的描写类型')
    thought_only = kind == 'thought'
    is_story = bool(context.get('story_shortcut_contract'))
    is_roleplay = is_story or uses_physical_scene
    instant_messaging = not (is_description or is_roleplay)
    needs_anatomy = packet.pop('needs_anatomy', False)
    anatomy = INSTANT_ANATOMY if instant_messaging and not needs_anatomy else character_body
    material = {'anatomy_constraints': anatomy}
    if 'character_profile' in context:
        material['character_profile'] = context['character_profile']
    profile = context.get('user_profile')
    if isinstance(profile, dict):
        basics = {key: profile[key] for key in ('display_name', 'gender', 'species', 'age') if profile.get(key)}
        if basics:
            material['user_profile'] = basics
    group_chat = context.get('group_chat')
    speaker_name = group_chat['current_speaker'].get('name') if group_chat else None
    character_name = speaker_name or _profile_character_name(material.get('character_profile'))
    user_name = material.get('user_profile', {}).get('display_name')
    material['participants'] = {
        'user': {'reference': '用户', **({'display_name': user_name} if user_name else {})},
        'assistant': {'reference': '角色', **({'display_name': character_name} if character_name else {})},
    }
    # Older plans may still carry this field. The writer owns the history window.
    packet.pop('omit_reply_history', None)
    history = context.get('recent_raw_messages', [])
    current_batch = context.get('current_user_batch', [])
    reacting_to_sticker = has_user_sticker(current_batch)
    instruction_ids = {row['message_id'] for row in history + current_batch
                       if isinstance(row, dict) and row.get('system_instruction') and row.get('message_id')}
    if uses_physical_scene and not is_description and 'physical_scene' not in packet and fallback_scene:
        packet['physical_scene'] = fallback_scene
    scene = packet.get('physical_scene') or {}
    placements = None if thought_only else scene.get('body_placements')
    describe_posture_only = not thought_only and scene.get('describe_posture_only', False)
    use_agent_material_only = thought_only or describe_posture_only
    recent_messages = [] if use_agent_material_only else recent_round_messages(
        _transcript(history, instruction_ids, group_chat), 20)
    if placements is not None:
        recent_messages = [row for row in recent_messages if row.get('role') != 'assistant']
        material['confirmed_body_placements'] = [
            (f"{entry['subject']}'s {entry['part']} "
             + BODY_PLACEMENT_EN_PHRASES[entry['relation']].format(target=entry['target']))
            if entry['subject'].isascii() and entry['part'].isascii()
            else (f"{entry['subject']}的{entry['part']}"
                  + BODY_PLACEMENT_PHRASES[entry['relation']].format(target=entry['target']))
            for entry in placements
        ]
    material.update({
        'recent_raw_messages': recent_messages,
        'current_user_batch': [] if use_agent_material_only else _transcript(current_batch, instruction_ids, group_chat),
        'reply_language': data.get('reply_language'),
        'semantic_packet': packet,
    })
    user_reference = description_user_reference(packet.pop('description_user_pronoun_evidence', None),
                                                current_batch, instruction,
                                                display_name=profile.get('display_name') if isinstance(profile, dict) else None)
    self_reference = description_self_reference(packet.pop('description_self_pronoun_evidence', None),
                                                current_batch, instruction)
    request_rows = [{'role': 'user', 'content': instruction['content']}] if instruction else material['current_user_batch']
    emoji = reply_emoji_constraints(packet, request_rows, shortcut=is_description or is_story,
                                   approved_options=context.get('approved_emoji_options', ()))
    packet['emoji_policy'] = emoji['emoji_policy']
    if uses_physical_scene and is_description and kind == 'visual' and 'physical_scene' not in packet:
        raise ValueError('画面描写必须在 semantic_packet.physical_scene 提供本轮已核对的姿势和视线，未知可见内容填空数组。')
    expected_count = constraints.get('required_bubble_count')
    if type(expected_count) is not int or not 1 <= expected_count <= MAX_CHAT_BUBBLES:
        expected_count = None
    if is_description:
        expected_count = 3
        reply_layout = []
    if reply_layout and expected_count is not None and len(reply_layout) != expected_count:
        raise ValueError(f'本轮明确要求 {expected_count} 条消息，reply_layout 必须提供对应条数。')
    if expected_count is not None:
        packet.pop('suggested_bubble_range', None)
    if (is_description or is_story) and data.get('image_observation'):
        material['image_observation'] = data['image_observation']
    reply_constraints = {}
    if expected_count is not None:
        reply_constraints.update(required_bubble_count=expected_count, paragraph_unit='one_bubble')
    if not is_description and not reply_layout and constraints.get('required_sentence_count') == 1:
        reply_constraints['required_sentence_count'] = 1
    if reply_constraints:
        material['reply_constraints'] = reply_constraints
    all_required = list(dict.fromkeys(fact for slot in slots for fact in slot['required']))
    thought_names = thought_antecedent_names(packet, slots, context) if thought_only else {}
    source_summary = context.get('overlength_source_summary')
    has_roleplay_dialogue = is_roleplay and not (is_description or describe_posture_only or source_summary)
    if has_roleplay_dialogue:
        speech_required = list(dict.fromkeys(
            fact for slot in slots if slot['kind'] == 'speech' for fact in slot['required']
        ))
        speech_set = set(speech_required)
        action_required = list(dict.fromkeys(
            fact for slot in slots if slot['kind'] != 'speech' for fact in slot['required'] if fact not in speech_set
        ))
        material['required_speech'] = speech_required
        if action_required:
            material['required_action'] = action_required
    else:
        material['required'] = all_required
    material['optional'] = {
        tier: list(dict.fromkeys(note for slot in slots for note in slot['optional'][tier]))
        for tier in ('preferred', 'allowed')
    }
    if is_description and 'user_profile' in material:
        material['user_profile'].pop('display_name', None)
    if thought_only:
        material['semantic_packet'] = {key: packet[key] for key in ('intent', 'state', 'verbatim', 'writing_preferences')
                                       if key in packet}
    attachments = context.get('delivery_attachments', [])
    voice_available = context.get('voice_available')
    voice = data['voice_reply']['enabled'] and voice_available is not False
    material['delivery'] = {
        'voice': voice,
        'voice_status': 'pending_synthesis' if voice else 'unavailable' if voice_available is False else 'text',
        **emoji,
        'attachments': attachments,
    }
    image_link_sources = None
    if attachments:
        image_link_sources = [*all_required, *packet['verbatim']]
        image_link_sources.extend(str(row.get('content') or '') for row in material['current_user_batch'])
    ascii_action_suffixes = set()
    if not is_description and expected_count is not None:
        current_text = '\n'.join(str(row.get('content') or '') for row in request_rows)
        ascii_action_suffixes = requested_ascii_action_suffixes(current_text)
    if is_description:
        guidance = DESCRIPTION_WRITING + DESCRIPTION_TARGET_WRITING[kind]
    elif describe_posture_only:
        guidance = ''
    else:
        guidance = ROLEPLAY_WRITING if is_roleplay else INSTANT_WRITING
    if packet['state'].get('inner_stance') and not describe_posture_only:
        guidance += '\n' + INNER_STANCE_WRITING
    if uses_physical_scene and not use_agent_material_only:
        guidance += '\n' + PHYSICAL_SCENE_WRITING
    if not emoji.get('emoji_options'):
        guidance += '\n本轮没有批准的 Emoji。回复中不加任何 Emoji，逐字引文里原有的符号照常保留。'
    if relation_boundary := context.get('relationship_writing_boundary'):
        guidance += '\n当前关系边界优先于旧互动和可选素材。' + relation_boundary
    punctuation = context.get('visible_punctuation_policy')
    if punctuation is None:
        punctuation = dash_policy({'current_user_batch': request_rows}, '')
    system = build_writer_system_prompt(guidance, writer_punctuation_instruction(punctuation),
                                        user_reference=user_reference, self_reference=self_reference,
                                        thought_only=thought_only, instant_messaging=instant_messaging)
    if not group_chat and self_reference == '我' and user_reference == '你':
        cue = attribution_prompt(history, current_batch, thought=thought_only,
                                 roleplay=uses_physical_scene and not is_description, writing=True)
        if cue:
            system += '\n' + cue
    if has_roleplay_dialogue:
        system = ROLEPLAY_DIALOGUE_FORMAT + '\n\n' + system + '\n\n' + ROLEPLAY_DIALOGUE_REMINDER
    if placements is not None:
        system += '\n\n' + BODY_PLACEMENT_WRITING
    if describe_posture_only:
        # The query needs the checked facts and constraints, without optional scene progression.
        system += '\n' + POSTURE_ONLY_WRITING
        material['semantic_packet'] = {
            'intent': packet['intent'],
            'state': {'relationship': packet['state']['relationship']},
            'verbatim': packet['verbatim'],
            'forbidden': packet['forbidden'],
            'writing_preferences': packet.get('writing_preferences', []),
            'physical_scene': {key: scene[key] for key in ('location', 'character_position', 'user_position',
                                                           'contact', 'line_of_sight', 'body_placements') if key in scene},
        }
        material['required'] = material['required'] or material.get('confirmed_body_placements', [])
        material.pop('optional', None)
    if source_summary:
        length_markers = (str(source_summary['characters']), str(SOURCE_VERBATIM_LIMIT))
        summary_points = [fact for fact in all_required if all(n not in fact for n in length_markers)]
        profile = str(material.get('character_profile') or '')
        persona = [line for line in profile.splitlines() if line.startswith(('名称：', '性格：'))][:2]
        material = {
            'role': persona, 'participants': material['participants'],
            'language': (data.get('reply_language') or {}).get('language'),
            'summary_points': summary_points, 'source_characters': source_summary['characters'],
            'copy_limit': SOURCE_VERBATIM_LIMIT, 'coverage': source_summary['coverage'],
        }
        system = ('你负责用角色口吻向用户介绍一份查到的资料。第一句直接讲正文里的实际内容。'
                  '先根据 summary_points 写两三个重点，省去找到了、超长了、以下是摘要之类的开场，也省去追问。'
                  '写完内容后才在最后一句交代原文的字数和复制上限，两个数字都用阿拉伯数字。'
                  'coverage 为 excerpts 时，说明摘要只覆盖读到的部分。只输出会发给用户的文字。')
    if group_chat:
        material['group_chat'] = group_chat
        system += '\n\n' + GROUP_CHAT_WRITING
    if reply_layout:
        system += ('\n本轮按以下顺序交付消息，此处覆盖普通的空行分隔规则。'
                   'bubble 是纯文本气泡，按需要使用单换行，省略 Markdown。'
                   'long_text 是一条全宽正文，可以用 Markdown，不铺垫发送过程。正文内保留段落换行。'
                   '\n消息顺序 ' + json.dumps(reply_layout))
        if len(reply_layout) > 1:
            system += ('\n输出一个 JSON 字符串数组，按上面的顺序，每项只包含一条消息的正文。'
                       '用 JSON 转义表示正文中的换行，不加代码围栏，不输出样式名称。')
        else:
            system += '\n直接输出一份完整的 Markdown 正文。'
    if attachments:
        system = STAGED_MEDIA_PROSE + '\n\n' + system
    if reacting_to_sticker:
        system = STICKER_REACTION_GUIDANCE + '\n\n' + system
    if is_random_event:
        system += '\n\n' + RANDOM_EVENT_CONTINUATION
    anatomy_material = [packet, all_required, material.get('optional'),
                        [row.get('content', '') for row in request_rows]]
    if not source_summary and _MAMMARY_TOPIC.search(json.dumps(anatomy_material, ensure_ascii=False)):
        system += '\n\n' + MAMMARY_LOCATION_WRITING
    writer_messages = _build_writer_messages(
        system, material,
        recent_messages=recent_messages,
        current_batch=material.get('current_user_batch', []),
        use_agent_material_only=use_agent_material_only,
        source_summary=source_summary,
        group_chat=group_chat,
    )
    request = {
        'model': MODEL,
        'messages': writer_messages,
        'chat_template_kwargs': {'enable_thinking': False},
        'temperature': 0.35 if source_summary else 0.75,
        'top_p': 0.92, 'top_k': 40,
        'max_tokens': 3072 if reply_layout else 1024 if is_description or is_roleplay else 768,
    }
    if len(reply_layout) > 1:
        request['grammar'] = _message_array_grammar(len(reply_layout))
    started = time.monotonic()
    for attempt in (1, 2):
        await write('GEMMA_RENDER_REQUEST', {
            'kind': 'gemma_render_request', 'status': 'dispatching', 'model': MODEL,
            'output_format': 'message_array' if len(reply_layout) > 1 else 'plain', 'attempt': attempt,
            'system_prompt': request['messages'][0]['content'],
            **{key: material[key] for key in ('participants', 'semantic_packet', 'delivery', 'reply_language', 'anatomy_constraints',
                                             'required', 'required_speech', 'required_action', 'optional', 'reply_constraints',
                                             'confirmed_body_placements', 'group_chat')
               if key in material},
            'system_instruction_type': instruction['kind'] if instruction else None,
        })
        output, finish_reason = None, None
        phase = 'transport'
        try:
            remaining = timeout_seconds - (time.monotonic() - started)
            if remaining <= 0:
                raise asyncio.TimeoutError
            response = await asyncio.wait_for(_complete(request, remaining), remaining)
            phase = 'response'
            choice = response['choices'][0]
            finish_reason = choice.get('finish_reason')
            output = choice['message']['content']
            phase = 'decode_output'
            if finish_reason == 'length':
                raise SemanticRenderError('truncated_output')
            if not isinstance(output, str):
                raise SemanticRenderError('invalid_composition')
            if image_link_sources is not None and has_unprovided_image_link(output, image_link_sources):
                raise SemanticRenderError('unprovided_image_link', '图片由后端发送，正文只保留角色台词，省略额外的图片链接。')
            composed, formatted = _with_model_text(data, output, kind=kind, expected_count=expected_count,
                                                   ascii_action_suffixes=ascii_action_suffixes, verbatim=packet['verbatim'],
                                                   reply_layout=reply_layout, attachments=attachments)
            raw_reply = json.dumps(composed, ensure_ascii=False)
            phase = 'reply_envelope'
            envelope, _ = reply_envelope(raw_reply, preserve_text=True)
            phase = 'semantic_constraints'
            if thought_only and thought_perspective_issue(
                    envelope, self_reference=self_reference, user_reference=user_reference, verbatim=packet['verbatim'],
                    **thought_names):
                raise SemanticRenderError('thought_perspective', THOUGHT_PERSPECTIVE_FEEDBACK)
            if leaked_en := stray_semantic_english_words(
                    envelope, reply_language=data.get('reply_language'), verbatim=packet['verbatim'],
                    semantic_sources=_semantic_note_texts(packet, all_required, material.get('optional')),
                    allowed_sources=(
                        character_name, user_name,
                        material.get('character_profile'),
                        *(str(v) for v in (material.get('user_profile') or {}).values()),
                        *(str(row.get('content') or '') for row in history + current_batch if isinstance(row, dict)),
                        *(str(asset.get('name') or '') for asset in attachments if isinstance(asset, dict)),
                    )):
                await write('GEMMA_RENDER_NOTICE', {
                    'kind': 'gemma_render_notice', 'reason': 'stray_semantic_english',
                    'model': MODEL, 'attempt': attempt, 'words': leaked_en[:8],
                })
            if issue := staged_media_reply_issue(envelope, attachments, packet['verbatim'], user_rows=current_batch):
                feedback = (ATTACHMENT_RECEIPT_FEEDBACK if issue == 'staged_media_receipt'
                            else '附件已备好，会随回复单独发出。正文省略发送失败、替代说明和附件占位符。')
                raise SemanticRenderError(issue, feedback)
            violation = reply_constraint_violation(envelope, {**packet, **emoji, **reply_constraints})
            if violation:
                raise SemanticRenderError(violation)
            phase = 'delivery_metadata'
            delivery_metadata(raw_reply)
            if shortcut_validator is not None:
                phase = 'shortcut_delivery'
                error = shortcut_validator(json.loads(envelope))
                if error:
                    raise SemanticRenderError('shortcut_delivery_invalid', error)
            if formatted:
                await write('GEMMA_RENDER_RESULT', {
                    'kind': 'gemma_render_result', 'status': 'success', 'model': MODEL,
                    'output_format': 'plain', 'attempt': attempt, 'finish_reason': finish_reason,
                    'raw_output': output, 'display_format': 'requested_ascii_action_suffix',
                })
            break
        except (httpx.HTTPError, asyncio.TimeoutError, ValueError, TypeError, KeyError, IndexError) as exc:
            reason = str(exc.args[0]) if isinstance(exc, SemanticRenderError) else type(exc).__name__
            detail = str(exc.args[1]) if isinstance(exc, SemanticRenderError) and len(exc.args) > 1 else str(exc)
            await write('GEMMA_RENDER_RESULT', {
                'kind': 'gemma_render_result', 'status': 'error', 'model': MODEL,
                'output_format': 'plain', 'attempt': attempt, 'finish_reason': finish_reason,
                'raw_output': output if isinstance(output, str) else None,
                'error': {'phase': phase, 'reason': reason, 'detail': detail},
            })
            if attempt == 2 or phase == 'transport' or time.monotonic() - started >= timeout_seconds:
                raise SemanticRenderError(reason) from exc
            correction = (f'上一次输出未通过 {phase} 校验（{reason}）。'
                          + (detail if phase in {'decode_output', 'reply_envelope', 'shortcut_delivery'}
                             or reason.startswith('staged_media_')
                             or reason == 'thought_perspective' else '')
                          + ('台词只保留一句完整的话。' if reason == 'plain_sentence_count' else '')
                          + ('去掉额外 Emoji，逐字引文里的原符号照常保留。' if reason == 'forbidden_emoji' else '')
                          + ('从 delivery.emoji_options 选一个候选原样使用一次。' if reason == 'unapproved_emoji_choice' else '')
                          + '按同一份语义和交付要求重新写完整消息，遵守原输出格式。')
            request = {**request, 'messages': [
                {'role': 'system', 'content': writer_messages[0]['content'] + '\n' + correction},
                *writer_messages[1:],
            ]}
            if uses_physical_scene and kind == 'visual' and reason == 'plain_bubble_count':
                request['grammar'] = _VISUAL_THREE_PARAGRAPHS
    usage = response.get('usage') or {}
    return raw_reply, {'status': 'rendered', 'model': MODEL,
                       **({'reply_layout': reply_layout} if reply_layout else {}),
                       'output_format': 'message_array' if len(reply_layout) > 1 else 'plain', 'attempts': attempt,
                       'elapsed_ms': round((time.monotonic() - started) * 1000),
                       'usage': {key: usage[key] for key in ('prompt_tokens', 'completion_tokens')
                                 if isinstance(usage.get(key), int)}}
