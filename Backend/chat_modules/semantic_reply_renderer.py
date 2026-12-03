"""Turn a Harness delivery plan into typed PonyChat message text."""
from __future__ import annotations

import asyncio
import json
import re
import time

import httpx

from .agent_logging import write
from .AgentPlanPrompts import PLAN_CONTRACT, PLAN_CONTRACT_CORE, attribution_prompt
from .AgentPrompts import character_body
from .autonomous_contracts import delivery_metadata
from .autonomous_delivery import _spoken_text
from .autonomous_history import historical_image_attachments
from .autonomous_reply import render_envelope, render_envelope_parts, reply_envelope
from .expression_context import (
    STICKER_REACTION_GUIDANCE, emoji_occurrences, emoji_symbols, has_user_sticker,
)
from .history_rounds import recent_round_messages
from .normal_plain_text import normal_plain_text
from .speaker_labels import strip_generated_speaker_labels
from .normal_reply_count import has_multiple_sentences, requested_ascii_action_suffixes
from .prompt_surface_rules import dash_policy, writer_punctuation_instruction
from .reply_json import close_complete_json
from .semantic_delivery import (
    ATTACHMENT_RECEIPT_FEEDBACK, _is_attachment_protocol_object, attachment_protocol_echo,
    conflicting_image_delivery_claim, conflicting_sticker_delivery_claim, has_unprovided_image_link,
    is_sticker_delivery,
)
from .semantic_reply_plan import MAX_CHAT_BUBBLES, _plan
from .story_questions import story_question_violations
from .scene_location import fill_location_ancestors, location_for_writer, reconcile_confirmed_location
from .system_instructions import RANDOM_EVENT_CONTINUATION, description_self_reference, description_user_reference
from .source_verbatim import LIMIT as SOURCE_VERBATIM_LIMIT
from .WriterPrompts import (
    BODY_PLACEMENT_EN_PHRASES, BODY_PLACEMENT_PHRASES, BODY_PLACEMENT_WRITING,
    CHINESE_FOREIGN_TOKEN_REVIEW_SYSTEM, DESCRIPTION_TARGET_WRITING,
    DESCRIPTION_WRITING, GROUP_CHAT_WRITING, INNER_STANCE_WRITING, INSTANT_ANATOMY, INSTANT_WRITING,
    MAMMARY_LOCATION_WRITING, PHYSICAL_SCENE_WRITING,
    POSTURE_ONLY_WRITING, ROLEPLAY_WRITING, ROLEPLAY_DIALOGUE_FORMAT, ROLEPLAY_DIALOGUE_REMINDER,
    STAGED_MEDIA_PROSE, STORY_PROGRESSION_WRITING, THOUGHT_THIRD_PARTY_GUIDANCE, build_writer_system_prompt,
)


MODEL = 'gemma4-12b-hauhau-balanced'
RENDERER_CONFIG_KEY = 'normal_reply_renderer'
ENDPOINT = 'http://127.0.0.1:18797/v1/chat/completions'
DEFAULT_MIN_P = 0.05
DEFAULT_REPEAT_PENALTY = None
_MAMMARY_TOPIC = re.compile(r'乳房|乳腺|乳头|\b(?:mammae|mammary|udders?|teats?|breasts?)\b', re.IGNORECASE)
_VISUAL_THREE_PARAGRAPHS = r'''root ::= paragraph "\n\n" paragraph "\n\n" paragraph
paragraph ::= line ("\n" line)*
line ::= [^ \t\r\n] [^\r\n]*'''
THOUGHT_PERSPECTIVE_FEEDBACK = (
    '每段保持当前角色的第一人称，角色的经历用“我”或“我的”，用户用本轮指定人称（默认“你”）。'
    + THOUGHT_THIRD_PARTY_GUIDANCE + '逐字引文保留原文。'
)
_STORY_REWRITE_TIMEOUT_SECONDS = 2.5
_STORY_QUESTION_REWRITE = (
    '保留上一稿的事实、意愿、情绪、人称、逐字引文和交付格式。只留必要的关键提问，最多两句且气泡不相邻；'
    '其他问句改成有进展的陈述、感叹或成对括号内的具体动作。只输出完整修订稿。'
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
_LATIN_DIACRITIC_CHAR = r'\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F\u1E00-\u1EFF\u0300-\u036F'
_FOREIGN_LATIN_WORD = re.compile(
    rf"(?:[A-Za-z{_LATIN_DIACRITIC_CHAR}]*[{_LATIN_DIACRITIC_CHAR}][A-Za-z{_LATIN_DIACRITIC_CHAR}'’]*|"
    rf"[A-Za-z{_LATIN_DIACRITIC_CHAR}]+['’][A-Za-z{_LATIN_DIACRITIC_CHAR}]+|"
    rf"[A-Za-z]{{2,}}(?:['’][A-Za-z]+)*)"
)
# 匹配英文缩略词（如 haven't / I'm）、含非 ASCII 拉丁重音/越南语字母的任意长度串语词（如 đón / để / là / todavía），
# 以及 3 字母及以上拉丁串语词与全大写乱码（如 PLATES / datang）
_ENGLISH_WORD = re.compile(
    r"(?:[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]*[\u00C0-\u024F\u1E00-\u1EFF][A-Za-z\u00C0-\u024F\u1E00-\u1EFF'’]*|"
    r"[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]+['’][A-Za-z\u00C0-\u024F\u1E00-\u1EFF]+|"
    r"[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]{3,}(?:['’][A-Za-z\u00C0-\u024F\u1E00-\u1EFF]+)*)"
)
# 匹配中文回复中意外混入的非拉丁外语字符（俄文/希伯来文/阿拉伯文/南亚文字/泰老缅/韩文/日文假名及 2 字母以上希腊词）
_NON_LATIN_FOREIGN_SCRIPT = re.compile(
    r"[\u0400-\u04FF\u0590-\u05FF\u0600-\u06FF\u0900-\u0DFF\u0E00-\u0EFF\u1000-\u109F"
    r"\u1100-\u11FF\u3040-\u30FF\u3130-\u318F\uAC00-\uD7AF]+|[\u0370-\u03FF]{2,}"
)
_URL_SPAN = re.compile(r'https?://\S+', re.IGNORECASE)
_FENCED_CODE = re.compile(r'```[\s\S]*?```')
_CODE_SPAN = re.compile(r'`[^`\n]+`')
_COMMON_ZH_LOANWORDS = frozenset({
    'ok', 'okay', 'app', 'ai', 'gif', 'jpg', 'jpeg', 'png', 'webp', 'pdf', 'mp3', 'mp4', 'wav',
    'url', 'http', 'https', 'vip', 'diy', 'bgm', 'ost', 'cos', 'mlp', 'api', 'cpu', 'gpu',
    'ios', 'mac', 'usb', 'wifi', 'bluetooth', 'email', 'gps', 'atm', 'ktv', 'ppt', 'doc', 'docx',
    'xls', 'xlsx', 'zip', 'rar', 'json', 'html', 'css', 'sql', 'ssh', 'vpn', 'dns', 'cdn',
    'tts', 'asr', 'llm', 'ocr', 'sdk', 'ide', 'git', 'tv', 'pc', 'ui', 'ux', 'id', 'qq', 'vs',
    'mini', 'mbti', 'bun', 'cre', 'egfr', 'emoji', 'logo',
})
_THINK_BLOCK_RE = re.compile(r'<(?:think|thinking)>[\s\S]*?(?:</(?:think|thinking)>|$)', re.IGNORECASE)
_THINK_FENCE_RE = re.compile(r'```[ \t]*(?:think|thinking)[^\n\r]*[\r\n]+[\s\S]*?(?:```|$)', re.IGNORECASE)
_FENCED_JSON_RE = re.compile(r'```(?:json)?[ \t]*\n([\s\S]*?)```', re.IGNORECASE)
_ELLIPSIS_SPAN_RE = re.compile(r'…+|\.{3,}')
_NESTED_QUOTE_CHARS = frozenset('“”"「」『』')
_ACTION_PARENS_SPAN_RE = re.compile(r'（([^（）\n]+)）|\(([^()\n]+)\)')
_PONY_SPECIES_RE = re.compile(
    r'小马|独角兽|飞马|陆马|天角兽|小马镇|小马利亚|坎特洛特|\b(?:pony|ponies|unicorn|pegasus|alicorn|earth\s+pony|equestria)\b',
    re.IGNORECASE,
)
_HUMANOID_FORM_RE = re.compile(
    r'人类形态|人形态|人形|化身为人|变成人|拟人|\b(?:human\s+form|humanoid)\b',
    re.IGNORECASE,
)
_PONY_HAND_WORDS_RE = re.compile(
    r'手指|指尖|指腹|五指|十指|大拇指|拇指|食指|中指|无名指|小拇指|小指|指甲|'
    r'手掌|掌心|手心|手背|手腕|拳头|双掌|双手|手中|手里|捧在手|伸出手|伸手|抬起手|举起手|拍手|牵着手|握紧手'
)
_OTHER_PERSON_HAND_PREFIX_RE = re.compile(r'(?:你的|你那|用户的|对方的|人类的|他的|她的|他那|她那|你)[^，。！？；\n]{0,4}$')
_PROFILE_CODE_FENCE_RE = re.compile(r'^[ \t]*```(?:md|markdown)?[ \t]*$', re.IGNORECASE)
_PROFILE_HEADING_RE = re.compile(r'^[ \t]*(#{1,6})[ \t]+(.+?)[ \t]*$')
_PROFILE_STRIP_HEADING_RE = re.compile(
    r'内在矛盾|深层性格|深度问答|成长弧光|情绪安抚|金融货币体系|隐藏特质|剧集|'
    r'心理剖析|心理学分析|角色剖析|角色弧光|第四面墙|百科附录|设定附录|常见问答|Q\s*&\s*A',
    re.IGNORECASE,
)
_PROFILE_NAME_LINE_RE = re.compile(r'^(?:名称|英文名|别名|昵称|Name)[：:][ \t]*(.+)$', re.MULTILINE | re.IGNORECASE)


def _sanitize_profile_for_expression(profile_text: str) -> str:
    """剥离第三方心理剖析与打破第四面墙的百科/元章节，仅保留表达所需角色档案。"""
    if not isinstance(profile_text, str) or not profile_text.strip():
        return profile_text
    lines = profile_text.replace('\r\n', '\n').replace('\r', '\n').split('\n')
    has_fence = any(_PROFILE_CODE_FENCE_RE.match(line) for line in lines)
    has_strip_heading = any(
        (m := _PROFILE_HEADING_RE.match(line)) and _PROFILE_STRIP_HEADING_RE.search(m.group(2))
        for line in lines
    )
    if not has_fence and not has_strip_heading:
        return profile_text
    kept: list[str] = []
    skip_level: int | None = None
    for line in lines:
        if _PROFILE_CODE_FENCE_RE.match(line):
            continue
        heading = _PROFILE_HEADING_RE.match(line)
        if heading:
            level = len(heading.group(1))
            title = heading.group(2)
            if skip_level is not None and level <= skip_level:
                skip_level = None
            if skip_level is None and _PROFILE_STRIP_HEADING_RE.search(title):
                skip_level = level
                continue
        if skip_level is not None:
            continue
        kept.append(line)
    cleaned = re.sub(r'\n{3,}', '\n\n', '\n'.join(kept)).strip()
    if cleaned:
        return cleaned
    fallback = '\n'.join(line for line in lines if not _PROFILE_CODE_FENCE_RE.match(line)).strip()
    return fallback or profile_text


def _profile_name_sources(profile) -> tuple[str, ...]:
    """仅提取角色档案中的名称/英文名/别名行，避免把整份档案词表塞入串语白名单。"""
    if not isinstance(profile, str) or not profile.strip():
        return ()
    names = [match.group(1).strip() for match in _PROFILE_NAME_LINE_RE.finditer(profile) if match.group(1).strip()]
    if not names:
        first_line = profile.strip().splitlines()[0].strip()
        if len(first_line) <= 40 and not any(ch in first_line for ch in '，。！？；：:'):
            names.append(first_line)
    return tuple(names)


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


def _stray_english_in_text(text: str, *, verbatim=(), allowed=frozenset()) -> list[str]:
    visible = text
    if visible.lstrip().startswith('{') and visible.rstrip().endswith('}'):
        return []
    for literal in verbatim:
        if literal:
            visible = visible.replace(literal, ' ')
    visible = _FENCED_CODE.sub(' ', visible)
    visible = _URL_SPAN.sub(' ', visible)
    visible = _CODE_SPAN.sub(' ', visible)
    leaked = []
    for word in _ENGLISH_WORD.findall(visible):
        if word.lower() not in allowed and word not in leaked:
            leaked.append(word)
    for token in _NON_LATIN_FOREIGN_SCRIPT.findall(visible):
        if token.lower() not in allowed and token not in leaked:
            leaked.append(token)
    return leaked


def _allowed_english_words(allowed_sources=()) -> set[str]:
    allowed = set(_COMMON_ZH_LOANWORDS)
    for source in allowed_sources:
        if isinstance(source, str) and source:
            allowed.update(word.lower() for word in _ENGLISH_WORD.findall(source))
            allowed.update(token.lower() for token in _NON_LATIN_FOREIGN_SCRIPT.findall(source))
    return allowed


def _is_chinese_reply_language(reply_language) -> bool:
    lang = str((reply_language or {}).get('language') if isinstance(reply_language, dict)
               else (reply_language or '')).strip().lower()
    return lang in _CHINESE_LANG_NAMES


def _foreign_tokens_in_text(text: str, *, verbatim=(), allowed=frozenset()) -> list[str]:
    visible = text
    if visible.lstrip().startswith('{') and visible.rstrip().endswith('}'):
        return []
    for literal in verbatim:
        if literal:
            visible = visible.replace(literal, ' ')
    visible = _FENCED_CODE.sub(' ', visible)
    visible = _URL_SPAN.sub(' ', visible)
    visible = _CODE_SPAN.sub(' ', visible)
    flagged: list[str] = []
    for word in _FOREIGN_LATIN_WORD.findall(visible):
        if word.lower() not in allowed and word not in flagged:
            flagged.append(word)
    for token in _NON_LATIN_FOREIGN_SCRIPT.findall(visible):
        if token.lower() not in allowed and token not in flagged:
            flagged.append(token)
    return flagged


def _allowed_identity_foreign_tokens(allowed_sources=()) -> set[str]:
    allowed: set[str] = set()
    for source in allowed_sources:
        if isinstance(source, str) and source:
            allowed.update(word.lower() for word in _FOREIGN_LATIN_WORD.findall(source))
            allowed.update(token.lower() for token in _NON_LATIN_FOREIGN_SCRIPT.findall(source))
    return allowed


def unexpected_foreign_tokens_in_bubble(text: str, *, reply_language, verbatim=(), allowed_sources=()) -> list[str]:
    """Detect unexpected foreign/other-language tokens in a single Chinese bubble for 12B review."""
    if not _is_chinese_reply_language(reply_language):
        return []
    allowed = _allowed_identity_foreign_tokens(allowed_sources)
    return _foreign_tokens_in_text(text, verbatim=verbatim, allowed=allowed)


def stray_semantic_english_words(envelope, *, reply_language, verbatim, semantic_sources=(), allowed_sources=()):
    """Catch stray foreign/garbled Latin words in Chinese replies (even when semantic notes are pure Chinese)."""
    _ = semantic_sources  # 保留参数签名以兼容既有调用方
    if not _is_chinese_reply_language(reply_language):
        return []
    visible = render_envelope(json.loads(envelope))
    allowed = _allowed_english_words(allowed_sources)
    return _stray_english_in_text(visible, verbatim=verbatim, allowed=allowed)




class SemanticRenderError(ValueError):
    """The local model could not deliver a valid composition."""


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


def sanitize_unrequested_self_verbatim(verbatim, *, character_name: str = '', self_reference: str = '我',
                                       user_rows=(), instruction=None) -> list[str]:
    """Strip unrequested self-name entries from verbatim when self_reference == '我'."""
    if not isinstance(verbatim, list):
        return []
    if self_reference != '我' or not verbatim:
        return list(verbatim)
    self_name = character_name.strip() if isinstance(character_name, str) else ''
    if not self_name:
        return list(verbatim)
    sources = [
        str(row.get('content') or '') for row in (user_rows or ())
        if isinstance(row, dict) and row.get('role') == 'user'
    ]
    if isinstance(instruction, dict) and isinstance(instruction.get('content'), str):
        sources.append(instruction['content'])
    if any(self_name in text for text in sources):
        return list(verbatim)
    self_folded = self_name.casefold()
    return [
        item for item in verbatim
        if not (isinstance(item, str) and item.strip().casefold() == self_folded)
    ]


def thought_perspective_issue(envelope, *, self_reference, user_reference, verbatim, third_party_names=(),
                              participant_names=(), self_name=''):
    """In first-person thoughts, ask for an explicit referent for other people and reject unquoted self-naming."""
    if self_reference != '我':
        return False
    names = tuple(name.casefold() for name in third_party_names if len(name) >= 2)
    clean_self_name = self_name.strip() if isinstance(self_name, str) else ''
    for bubble in json.loads(envelope)['bubbles']:
        for part in bubble['parts']:
            if part['kind'] != 'thought':
                continue
            prose = part['text']
            for literal in verbatim:
                if literal:
                    prose = prose.replace(literal, ' ', 1)
            prose = _DESCRIPTION_QUOTATION.sub(' ', prose)
            if len(clean_self_name) >= 2 and clean_self_name.casefold() in prose.casefold():
                if clean_self_name.isascii():
                    if re.search(rf'(?<![A-Za-z0-9_]){re.escape(clean_self_name)}(?![A-Za-z0-9_])', prose, re.IGNORECASE):
                        return True
                else:
                    return True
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
    name_line = re.search(r'^名称[：:][ \t]*(.+)$', profile, re.MULTILINE) if isinstance(profile, str) else None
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
            'third_party_names': _extract_third_party_names(packet, slots, context, participants),
            'self_name': character_name.strip() if isinstance(character_name, str) else ''}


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


def _verbatim_preserved(original: str, updated: str, verbatim) -> bool:
    return all(literal not in original or literal in updated for literal in verbatim if literal)


def _protected_spans(text: str, verbatim) -> list[tuple[int, int]]:
    spans: list[tuple[int, int]] = []
    for literal in verbatim:
        if not isinstance(literal, str) or not literal:
            continue
        start = 0
        while (pos := text.find(literal, start)) >= 0:
            spans.append((pos, pos + len(literal)))
            start = pos + len(literal)
    return spans


def _overlaps_spans(start: int, end: int, spans: list[tuple[int, int]]) -> bool:
    return any(not (end <= s or start >= e) for s, e in spans)


def _strip_thinking_blocks(text: str, verbatim) -> str:
    if not text:
        return text
    lower = text.lower()
    if '<think' not in lower and '```think' not in lower and '``` think' not in lower:
        return text
    if any(isinstance(v, str) and ('<think' in v.lower() or '```think' in v.lower()) for v in verbatim):
        return text
    cleaned = _THINK_BLOCK_RE.sub('', text)
    cleaned = _THINK_FENCE_RE.sub('', cleaned).strip()
    return cleaned if _verbatim_preserved(text, cleaned, verbatim) else text


def _is_leaked_protocol_json_obj(value) -> bool:
    if not isinstance(value, dict):
        return False
    if _is_attachment_protocol_object(value):
        return True
    attachments = value.get('attachments')
    if isinstance(attachments, list) and attachments:
        return any(
            isinstance(item, dict) and (
                _is_attachment_protocol_object(item)
                or item.get('status') == 'staged'
                or 'staged' in item
                or item.get('type') in ('sticker', 'emoji_asset', 'history_image', 'web_image')
            )
            for item in attachments
        )
    return False


def _strip_leaked_protocol_json(text: str, verbatim) -> str:
    if not text or '{' not in text:
        return text
    protected = _protected_spans(text, verbatim)
    removals: list[tuple[int, int]] = []
    for match in _FENCED_JSON_RE.finditer(text):
        start, end = match.start(), match.end()
        if _overlaps_spans(start, end, protected):
            continue
        try:
            parsed = json.loads(match.group(1).strip())
        except (ValueError, RecursionError):
            continue
        if _is_leaked_protocol_json_obj(parsed):
            removals.append((start, end))
    decoder = json.JSONDecoder()
    for match in re.finditer(r'\{(?=\s*")', text):
        start = match.start()
        if _overlaps_spans(start, start + 1, removals):
            continue
        try:
            value, end = decoder.raw_decode(text, start)
        except (ValueError, RecursionError):
            continue
        if _is_leaked_protocol_json_obj(value) and not _overlaps_spans(start, end, protected):
            removals.append((start, end))
    if not removals:
        return text
    removals.sort()
    merged: list[tuple[int, int]] = []
    for start, end in removals:
        if merged and start <= merged[-1][1]:
            merged[-1] = (merged[-1][0], max(merged[-1][1], end))
        else:
            merged.append((start, end))
    pieces = []
    cursor = 0
    for start, end in merged:
        pieces.append(text[cursor:start])
        cursor = end
    pieces.append(text[cursor:])
    cleaned = ''.join(pieces)
    cleaned = re.sub(r'[ \t]+\n', '\n', cleaned)
    cleaned = re.sub(r'\n{3,}', '\n\n', cleaned)
    cleaned = re.sub(r'[ \t]{2,}', ' ', cleaned).strip()
    return cleaned if _verbatim_preserved(text, cleaned, verbatim) else text


def _repair_unclosed_parens_single(text: str, verbatim) -> str:
    if not text or not any(ch in text for ch in '（）()'):
        return text
    unbalanced_pairs = tuple(
        (op, cl) for op, cl in (('（', '）'), ('(', ')'))
        if text.count(op) != text.count(cl)
    )
    if not unbalanced_pairs:
        return text
    parts = re.split(r'(\n+)', text)
    fixed: list[str] = []
    for part in parts:
        if not part or part.startswith('\n'):
            fixed.append(part)
            continue
        for op, cl in unbalanced_pairs:
            stripped = part.strip()
            opens = stripped.count(op)
            closes = stripped.count(cl)
            if stripped.startswith(op) and opens > closes:
                right_ws = len(part) - len(part.rstrip())
                suffix = part[len(part) - right_ws:] if right_ws else ''
                body = part[:len(part) - right_ws] if right_ws else part
                part = body + cl + suffix
            elif stripped.endswith(cl) and closes > opens:
                left_ws = len(part) - len(part.lstrip())
                prefix = part[:left_ws] if left_ws else ''
                body = part[left_ws:] if left_ws else part
                part = prefix + op + body
        fixed.append(part)
    updated = ''.join(fixed).strip()
    return updated if _verbatim_preserved(text, updated, verbatim) else text


def _repair_unclosed_parens_across_bubbles(items: list[tuple[str, str]], verbatim, *, can_drop: bool) -> list[tuple[str, str]]:
    result = list(items)
    i = 0
    while i < len(result) - 1:
        purpose_cur, cur = result[i]
        purpose_nxt, nxt = result[i + 1]
        if purpose_cur == 'answer_user' and purpose_nxt == 'answer_user':
            for op, cl in (('（', '）'), ('(', ')')):
                if cur.count(op) > cur.count(cl) and nxt.count(cl) > nxt.count(op):
                    nxt_stripped = nxt.strip()
                    new_cur = cur.rstrip() + cl
                    if not _verbatim_preserved(cur, new_cur, verbatim):
                        continue
                    if nxt_stripped == cl:
                        if can_drop and not any(v and v in nxt for v in verbatim):
                            result[i] = (purpose_cur, new_cur)
                            result.pop(i + 1)
                            cur = new_cur
                            break
                    elif nxt_stripped.startswith(cl):
                        new_nxt = nxt_stripped[1:].lstrip()
                        if new_nxt and _verbatim_preserved(nxt, new_nxt, verbatim):
                            result[i] = (purpose_cur, new_cur)
                            result[i + 1] = (purpose_nxt, new_nxt)
                            cur, nxt = new_cur, new_nxt
                            break
                        if not new_nxt and can_drop and not any(v and v in nxt for v in verbatim):
                            result[i] = (purpose_cur, new_cur)
                            result.pop(i + 1)
                            cur = new_cur
                            break
                    elif cl in nxt_stripped and (op not in nxt_stripped or nxt_stripped.index(cl) < nxt_stripped.index(op)):
                        new_nxt = op + nxt_stripped
                        if _verbatim_preserved(nxt, new_nxt, verbatim):
                            result[i] = (purpose_cur, new_cur)
                            result[i + 1] = (purpose_nxt, new_nxt)
                            cur, nxt = new_cur, new_nxt
                            break
        i += 1
    return [
        (purpose, _repair_unclosed_parens_single(text, verbatim) if purpose == 'answer_user' else text)
        for purpose, text in result
    ]


_LEADING_ACTION_PARENS_RE = re.compile(r'^(?:(?:（[^（）\n]+）|\([^()\n]+\))\s*)+')
_TRAILING_ACTION_PARENS_RE = re.compile(r'(?:\s*(?:（[^（）\n]+）|\([^()\n]+\)))+$')


def _unwrap_outer_quote_pair(segment: str) -> str | None:
    s = segment.strip()
    if len(s) >= 2 and ((s[0] == '“' and s[-1] == '”') or (s[0] == '"' and s[-1] == '"')):
        inner = s[1:-1]
        if inner.strip() and not any(ch in _NESTED_QUOTE_CHARS for ch in inner):
            return inner
    return None


def _strip_redundant_outer_quotes(text: str, verbatim) -> str:
    if not text or not any(ch in text for ch in '“”"'):
        return text
    if (unwrapped := _unwrap_outer_quote_pair(text)) is not None:
        return unwrapped if _verbatim_preserved(text, unwrapped, verbatim) else text
    lead_match = _LEADING_ACTION_PARENS_RE.match(text)
    prefix = lead_match.group(0) if lead_match else ''
    rest = text[len(prefix):]
    trail_match = _TRAILING_ACTION_PARENS_RE.search(rest) if rest else None
    suffix = trail_match.group(0) if trail_match else ''
    middle = rest[:len(rest) - len(suffix)] if suffix else rest
    if (prefix or suffix) and middle.strip():
        if (unwrapped := _unwrap_outer_quote_pair(middle)) is not None:
            lead_ws = middle[:len(middle) - len(middle.lstrip())]
            trail_ws = middle[len(middle.rstrip()):]
            candidate = f'{prefix}{lead_ws}{unwrapped}{trail_ws}{suffix}'
            if _verbatim_preserved(text, candidate, verbatim):
                return candidate
    return text


_PAUSE_PUNCT = frozenset('，。！？；：、（）()「」『』“”"\'.,!?;:\n')


def _dedensify_ellipses(text: str, verbatim) -> str:
    matches = list(_ELLIPSIS_SPAN_RE.finditer(text))
    if len(matches) <= 4:
        return text
    protected = _protected_spans(text, verbatim)
    keep_indices = {0, len(matches) - 1, len(matches) // 2}
    for idx, match in enumerate(matches):
        if _overlaps_spans(match.start(), match.end(), protected):
            keep_indices.add(idx)
    out: list[str] = []
    cursor = 0
    chars_since_pause = 0
    for idx, match in enumerate(matches):
        segment = text[cursor:match.start()]
        out.append(segment)
        for ch in segment:
            if ch in _PAUSE_PUNCT:
                chars_since_pause = 0
            elif not ch.isspace():
                chars_since_pause += 1
        if idx in keep_indices:
            out.append(match.group(0))
            chars_since_pause = 0
        else:
            prev_text = ''.join(out).rstrip()
            next_text = text[match.end():].lstrip()
            prev_ch = prev_text[-1] if prev_text else ''
            next_ch = next_text[0] if next_text else ''
            if not prev_ch or not next_ch or prev_ch in _PAUSE_PUNCT or next_ch in _PAUSE_PUNCT:
                pass
            elif prev_ch.isascii() and prev_ch.isalnum() and next_ch.isascii() and next_ch.isalnum():
                out.append(' ')
            elif chars_since_pause >= 6:
                out.append('，')
                chars_since_pause = 0
        cursor = match.end()
    out.append(text[cursor:])
    cleaned = re.sub(r'，{2,}', '，', ''.join(out)).strip()
    return cleaned if _verbatim_preserved(text, cleaned, verbatim) else text


def pony_hand_anatomy_violation(envelope: str, *, character_profile, physical_scene=None,
                                physical_state=None, verbatim=(), user_rows=()) -> bool:
    """检测非人类小马在动作括号内误写自身手指/掌心/手掌等人类手部器官的穿帮。"""
    profile_str = str(character_profile or '')
    if not _PONY_SPECIES_RE.search(profile_str):
        return False
    user_texts = [str(row.get('content') or '') for row in user_rows
                  if isinstance(row, dict) and row.get('role') == 'user']
    form_context = '\n'.join([
        profile_str,
        str(physical_state or ''),
        json.dumps(physical_scene, ensure_ascii=False) if physical_scene else '',
        *user_texts,
    ])
    if _HUMANOID_FORM_RE.search(form_context):
        return False
    if any(isinstance(v, str) and _PONY_HAND_WORDS_RE.search(v) for v in verbatim):
        return False
    for bubble in json.loads(envelope).get('bubbles', ()):
        for part in bubble.get('parts', ()):
            text = str(part.get('text') or '')
            for literal in verbatim:
                if literal:
                    text = text.replace(literal, ' ')
            spans = [m.group(1) or m.group(2) for m in _ACTION_PARENS_SPAN_RE.finditer(text)]
            for action_text in spans:
                for match in _PONY_HAND_WORDS_RE.finditer(action_text):
                    prefix = action_text[:match.start()]
                    if not _OTHER_PERSON_HAND_PREFIX_RE.search(prefix):
                        return True
    return False


def _sanitize_answer_bubble_text(text: str, verbatim) -> str:
    cleaned = _strip_redundant_outer_quotes(text, verbatim)
    cleaned = _dedensify_ellipses(cleaned, verbatim)
    return cleaned


def _with_model_text(data, output, *, kind, expected_count, ascii_action_suffixes, verbatim, reply_layout=(),
                     attachments=(), strip_protocol_json=True):
    normalized = output.replace('\r\n', '\n').replace('\r', '\n').strip()
    normalized = _strip_thinking_blocks(normalized, verbatim)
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
    if strip_protocol_json:
        cleaned_texts = [_strip_leaked_protocol_json(text, verbatim) for text in texts]
        if not reply_layout and expected_count is None:
            texts = [text for text in cleaned_texts if text.strip()]
        else:
            texts = [new if new.strip() else old for old, new in zip(texts, cleaned_texts)]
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
    prepared: list[tuple[str, str]] = []
    for index, text in enumerate(texts, 1):
        purpose = 'long_text' if reply_layout and reply_layout[index - 1] == 'long_text' else 'answer_user'
        stripped = strip_generated_speaker_labels(text)
        if all(literal not in text or literal in stripped for literal in verbatim):
            text = stripped
        if not text.strip() and not reply_layout and expected_count is None:
            continue
        if purpose == 'answer_user':
            plain = normal_plain_text(text)
            if not plain:
                raise SemanticRenderError('invalid_composition', '普通气泡必须包含可读正文。')
            if all(literal not in text or literal in plain for literal in verbatim):
                text = plain
        prepared.append((purpose, text))
    if not prepared:
        raise SemanticRenderError('invalid_composition', '回复没有可见正文。')
    can_drop = not reply_layout and expected_count is None
    prepared = _repair_unclosed_parens_across_bubbles(prepared, verbatim, can_drop=can_drop)
    bubbles = []
    for index, (purpose, text) in enumerate(prepared, 1):
        if purpose == 'answer_user':
            text = _sanitize_answer_bubble_text(text, verbatim)
        if not text.strip():
            raise SemanticRenderError('invalid_composition', '普通气泡必须包含可读正文。')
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
    if profile_text := _sanitize_profile_for_expression(material.get('character_profile')):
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
                'reply_constraints', 'confirmed_body_placements', 'group_chat', 'image_observation',
                'avoid_recent_action_repetition', 'confirmed_location', 'delivery'):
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


def _parse_foreign_token_review_json(raw_output: str) -> tuple[str, str] | None:
    if not isinstance(raw_output, str) or not raw_output.strip():
        return None
    cleaned = _THINK_BLOCK_RE.sub('', raw_output)
    cleaned = _THINK_FENCE_RE.sub('', cleaned).strip()
    if fenced := _FENCED_JSON_RE.search(cleaned):
        cleaned = fenced.group(1).strip()
    candidates = [cleaned]
    start = cleaned.find('{')
    end = cleaned.rfind('}')
    if start >= 0:
        snippet = cleaned[start:end + 1] if end > start else cleaned[start:]
        if snippet not in candidates:
            candidates.append(snippet)
    parsed = None
    for candidate in candidates:
        for attempt_text in (candidate, close_complete_json(candidate)):
            try:
                value = json.loads(attempt_text)
            except (ValueError, RecursionError):
                continue
            if isinstance(value, dict):
                parsed = value
                break
        if parsed is not None:
            break
    if not isinstance(parsed, dict):
        return None
    verdict = str(parsed.get('verdict') or '').strip().lower()
    if verdict == 'pass':
        return ('pass', '')
    if verdict == 'rewrite':
        rewritten = parsed.get('rewritten_text')
        if isinstance(rewritten, str) and rewritten.strip():
            return ('rewrite', rewritten.strip())
    return None


def _recent_user_messages_for_review(recent_messages, current_batch, *, limit: int = 4) -> list[str]:
    messages: list[str] = []
    for row in (*recent_messages, *current_batch):
        if not isinstance(row, dict) or row.get('role') != 'user' or row.get('system_instruction'):
            continue
        text = str(row.get('content') or '').strip()
        if text:
            messages.append(text[:240])
    return messages[-limit:]


def _has_unpermitted_im_action_parens(text: str, verbatim) -> bool:
    visible = text
    for literal in verbatim:
        if literal:
            visible = visible.replace(literal, ' ')
    return bool(_ACTION_PARENS_SPAN_RE.search(visible))


async def review_chinese_foreign_tokens_per_bubble(
    composed: dict,
    raw_reply: str,
    envelope: str,
    *,
    reply_language,
    allowed_sources,
    verbatim,
    character_name: str,
    instant_messaging: bool,
    kind: str,
    packet: dict,
    emoji: dict,
    reply_constraints: dict,
    attachments,
    recent_messages,
    current_batch,
    shortcut_validator,
    attempt: int,
    started: float,
    timeout_seconds: float,
) -> tuple[dict, str, str]:
    """Per-bubble 12B semantic review and targeted single-bubble rewrite for Chinese replies."""
    if not _is_chinese_reply_language(reply_language):
        return composed, raw_reply, envelope
    allowed_tokens = _allowed_identity_foreign_tokens(allowed_sources)
    flagged_items: list[tuple[int, str, list[str]]] = []
    for idx, bubble in enumerate(composed.get('bubbles', ())):
        parts = bubble.get('parts') or ()
        if not parts:
            continue
        orig_text = str(parts[0].get('text') or '')
        flagged = _foreign_tokens_in_text(orig_text, verbatim=verbatim, allowed=allowed_tokens)
        if flagged:
            flagged_items.append((idx, orig_text, flagged))
    if not flagged_items:
        return composed, raw_reply, envelope

    recent_user_messages = _recent_user_messages_for_review(recent_messages, current_batch)
    mode_label = 'instant_messaging' if instant_messaging else 'virtual_roleplay'

    async def _review_one(idx: int, orig_text: str, flagged: list[str]):
        remaining = timeout_seconds - (time.monotonic() - started)
        if remaining <= 0.2:
            return (idx, orig_text, flagged, 'fallback', '')
        preserved = [v for v in verbatim if isinstance(v, str) and v and v in orig_text]
        review_payload = {
            'bubble_text': orig_text,
            'flagged_tokens': flagged[:12],
            'recent_user_messages': recent_user_messages,
            'character_name': character_name or '',
            'interaction_mode': mode_label,
            **({'bubble_kind': kind} if kind != 'speech' else {}),
            **({'preserve_verbatim': preserved} if preserved else {}),
        }
        review_request = {
            'model': MODEL,
            'messages': [
                {'role': 'system', 'content': CHINESE_FOREIGN_TOKEN_REVIEW_SYSTEM},
                {'role': 'user', 'content': json.dumps(review_payload, ensure_ascii=False)},
            ],
            'chat_template_kwargs': {'enable_thinking': False},
            'temperature': 0.15,
            'top_p': 0.9,
            'top_k': 20,
            'max_tokens': 320,
        }
        try:
            review_resp = await asyncio.wait_for(_complete(review_request, remaining), remaining)
            choice = review_resp['choices'][0]
            if choice.get('finish_reason') == 'length':
                return (idx, orig_text, flagged, 'fallback', '')
            parsed = _parse_foreign_token_review_json(choice['message']['content'])
            if parsed is None:
                return (idx, orig_text, flagged, 'fallback', '')
            verdict, rewritten = parsed
            return (idx, orig_text, flagged, verdict, rewritten)
        except asyncio.CancelledError:
            raise
        except Exception:
            return (idx, orig_text, flagged, 'fallback', '')

    results = await asyncio.gather(*(_review_one(*item) for item in flagged_items))
    current = composed
    current_raw = raw_reply
    current_env = envelope

    for idx, orig_text, flagged, verdict, rewritten in results:
        if verdict == 'pass':
            await write('GEMMA_RENDER_NOTICE', {
                'kind': 'gemma_render_notice',
                'reason': 'foreign_token_review_pass',
                'model': MODEL,
                'attempt': attempt,
                'bubble_index': idx + 1,
                'words': flagged[:8],
            })
            continue
        if verdict != 'rewrite' or not rewritten:
            await write('GEMMA_RENDER_NOTICE', {
                'kind': 'gemma_render_notice',
                'reason': 'foreign_token_review_fallback',
                'model': MODEL,
                'attempt': attempt,
                'bubble_index': idx + 1,
                'words': flagged[:8],
            })
            continue

        bubble = current['bubbles'][idx]
        candidate_text = _strip_thinking_blocks(
            rewritten.replace('\r\n', '\n').replace('\r', '\n').strip(), verbatim,
        )
        candidate_text = _strip_leaked_protocol_json(candidate_text, verbatim)
        stripped_label = strip_generated_speaker_labels(candidate_text)
        if _verbatim_preserved(candidate_text, stripped_label, verbatim):
            candidate_text = stripped_label
        if kind != 'speech' and _spoken_text(candidate_text):
            candidate_text = f'（{candidate_text}）'
        if bubble.get('purpose') == 'answer_user':
            plain = normal_plain_text(candidate_text)
            if not plain:
                await write('GEMMA_RENDER_NOTICE', {
                    'kind': 'gemma_render_notice',
                    'reason': 'foreign_token_review_fallback',
                    'model': MODEL,
                    'attempt': attempt,
                    'bubble_index': idx + 1,
                    'words': flagged[:8],
                })
                continue
            if _verbatim_preserved(candidate_text, plain, verbatim):
                candidate_text = plain
            candidate_text = _repair_unclosed_parens_single(candidate_text, verbatim)
            candidate_text = _sanitize_answer_bubble_text(candidate_text, verbatim)

        valid_rewrite = bool(candidate_text.strip()) and _verbatim_preserved(orig_text, candidate_text, verbatim)
        if valid_rewrite and instant_messaging and kind == 'speech':
            if _has_unpermitted_im_action_parens(candidate_text, verbatim):
                valid_rewrite = False
        if valid_rewrite:
            new_flagged = _foreign_tokens_in_text(candidate_text, verbatim=verbatim, allowed=allowed_tokens)
            orig_set = {tok.lower() for tok in flagged}
            new_set = {tok.lower() for tok in new_flagged}
            if len(new_flagged) >= len(flagged) or not (new_set <= orig_set):
                valid_rewrite = False

        applied = False
        if valid_rewrite:
            candidate_bubbles = [
                ({**b, 'parts': [{**b['parts'][0], 'text': candidate_text}]} if i == idx else b)
                for i, b in enumerate(current['bubbles'])
            ]
            candidate = {**current, 'bubbles': candidate_bubbles}
            try:
                cand_raw = json.dumps(candidate, ensure_ascii=False)
                cand_env, _ = reply_envelope(cand_raw, preserve_text=True)
                if (
                    not staged_media_reply_issue(cand_env, attachments, verbatim, user_rows=current_batch)
                    and not reply_constraint_violation(cand_env, {**packet, **emoji, **reply_constraints})
                    and (shortcut_validator is None or not shortcut_validator(json.loads(cand_env)))
                ):
                    delivery_metadata(cand_raw)
                    current = candidate
                    current_raw = cand_raw
                    current_env = cand_env
                    applied = True
            except (ValueError, TypeError, KeyError):
                applied = False

        await write('GEMMA_RENDER_NOTICE', {
            'kind': 'gemma_render_notice',
            'reason': 'foreign_token_bubble_rewritten' if applied else 'foreign_token_review_fallback',
            'model': MODEL,
            'attempt': attempt,
            'bubble_index': idx + 1,
            'words': flagged[:8],
        })

    return current, current_raw, current_env


def _extract_overused_action_cues(context: dict) -> list[str]:
    rep_ctx = context.get('reply_repetition_context')
    if not isinstance(rep_ctx, dict):
        return []
    cues: list[str] = []
    for item in rep_ctx.get('overused_action_cues') or ():
        text = item.get('text') if isinstance(item, dict) else item
        if isinstance(text, str) and text.strip() and text.strip() not in cues:
            cues.append(text.strip())
    return cues[:8]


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
    data.pop('physical_scene', None)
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
    if is_roleplay and (known_location := location_for_writer(context.get('current_scene'))):
        filtered_location = reconcile_confirmed_location(scene.get('location'), known_location)
        if filtered_location:
            material['confirmed_location'] = filtered_location
        if scene.get('location') and filtered_location:
            scene['location'] = fill_location_ancestors(scene['location'], filtered_location)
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
    packet['verbatim'] = sanitize_unrequested_self_verbatim(
        packet['verbatim'],
        character_name=character_name,
        self_reference=self_reference,
        user_rows=current_batch,
        instruction=instruction,
    )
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
        material['semantic_packet'] = {
            key: packet[key]
            for key in ('intent', 'state', 'verbatim', 'forbidden', 'writing_preferences')
            if key in packet
        }
    raw_character_profile = material.get('character_profile')
    raw_user_profile = material.get('user_profile') or {}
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
    story_question_budget = is_story and not (is_description or describe_posture_only)
    if story_question_budget:
        guidance += '\n' + STORY_PROGRESSION_WRITING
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
        if isinstance(group_chat.get('cut_in'), dict):
            from .TempGroupPrompts import TEMP_GROUP_WRITER_CUT_IN_NOTE
            system += '\n\n' + TEMP_GROUP_WRITER_CUT_IN_NOTE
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
    if not source_summary and not use_agent_material_only:
        if overused_cues := _extract_overused_action_cues(context):
            material['avoid_recent_action_repetition'] = overused_cues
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
        **({'min_p': DEFAULT_MIN_P} if DEFAULT_MIN_P is not None else {}),
        **({'repeat_penalty': DEFAULT_REPEAT_PENALTY} if DEFAULT_REPEAT_PENALTY is not None else {}),
        'max_tokens': 3072 if reply_layout else 1024 if is_description or is_roleplay else 768,
    }
    if len(reply_layout) > 1:
        request['grammar'] = _message_array_grammar(len(reply_layout))
    group_name_sources: list[str] = []
    if isinstance(group_chat, dict):
        for p in (group_chat.get('participants') or ()):
            if isinstance(p, dict) and p.get('name'):
                group_name_sources.append(str(p['name']))
        for info_key in ('current_speaker', 'main_character'):
            info = group_chat.get(info_key)
            if isinstance(info, dict) and info.get('name'):
                group_name_sources.append(str(info['name']))
    stray_allowed_sources = (
        character_name, user_name,
        *_profile_name_sources(raw_character_profile),
        *(str(v) for v in raw_user_profile.values()),
        *group_name_sources,
        *(str(row.get('content') or '') for row in current_batch
          if isinstance(row, dict) and row.get('role') == 'user'),
        *(str(asset.get('name') or '') for asset in attachments if isinstance(asset, dict)),
    )
    started = time.monotonic()
    story_rewrite_fallback = None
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
            if story_rewrite_fallback is not None:
                remaining = min(remaining, _STORY_REWRITE_TIMEOUT_SECONDS)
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
            composed, formatted = _with_model_text(
                data, output, kind=kind, expected_count=expected_count,
                ascii_action_suffixes=ascii_action_suffixes, verbatim=packet['verbatim'],
                reply_layout=reply_layout, attachments=attachments,
                strip_protocol_json=(attempt == 2),
            )
            raw_reply = json.dumps(composed, ensure_ascii=False)
            phase = 'reply_envelope'
            envelope, _ = reply_envelope(raw_reply, preserve_text=True)
            phase = 'semantic_constraints'
            has_thought_part = thought_only or any(
                part.get('kind') == 'thought'
                for bubble in json.loads(envelope).get('bubbles', ())
                for part in bubble.get('parts', ())
            )
            if has_thought_part:
                active_thought_names = thought_names or thought_antecedent_names(packet, slots, context)
                if thought_perspective_issue(
                        envelope, self_reference=self_reference, user_reference=user_reference, verbatim=packet['verbatim'],
                        **active_thought_names):
                    raise SemanticRenderError('thought_perspective', THOUGHT_PERSPECTIVE_FEEDBACK)
            if issue := staged_media_reply_issue(envelope, attachments, packet['verbatim'], user_rows=current_batch):
                feedback = (ATTACHMENT_RECEIPT_FEEDBACK if issue == 'staged_media_receipt'
                            else '附件已备好，会随回复单独发出。正文省略发送失败、替代说明和附件占位符。')
                raise SemanticRenderError(issue, feedback)
            violation = reply_constraint_violation(envelope, {**packet, **emoji, **reply_constraints})
            if violation:
                raise SemanticRenderError(violation)
            if pony_hand_anatomy_violation(
                    envelope, character_profile=raw_character_profile,
                    physical_scene=packet.get('physical_scene'),
                    physical_state=(packet.get('state') or {}).get('physical'),
                    verbatim=packet['verbatim'], user_rows=current_batch):
                await write('GEMMA_RENDER_NOTICE', {
                    'kind': 'gemma_render_notice', 'reason': 'pony_hand_anatomy',
                    'model': MODEL, 'attempt': attempt,
                })
            phase = 'delivery_metadata'
            delivery_metadata(raw_reply)
            if shortcut_validator is not None:
                phase = 'shortcut_delivery'
                error = shortcut_validator(json.loads(envelope))
                if error:
                    raise SemanticRenderError('shortcut_delivery_invalid', error)
            if story_question_budget:
                visible_bubbles = render_envelope_parts(json.loads(envelope))
                question_budget = story_question_violations(visible_bubbles, verbatim=packet['verbatim'])
                if question_budget['violation']:
                    await write('GEMMA_RENDER_NOTICE', {
                        'kind': 'gemma_render_notice', 'reason': 'story_question_limit',
                        'model': MODEL, 'attempt': attempt, **question_budget,
                    })
                    if attempt == 1 and time.monotonic() - started < timeout_seconds:
                        story_rewrite_fallback = raw_reply, response
                        draft = (json.dumps(visible_bubbles, ensure_ascii=False) if len(reply_layout) > 1
                                 else '\n\n'.join(visible_bubbles))
                        request = {**request, 'messages': [
                            *writer_messages, {'role': 'assistant', 'content': draft},
                            {'role': 'user', 'content': _STORY_QUESTION_REWRITE},
                        ]}
                        continue
            composed, raw_reply, envelope = await review_chinese_foreign_tokens_per_bubble(
                composed, raw_reply, envelope,
                reply_language=data.get('reply_language'),
                allowed_sources=stray_allowed_sources,
                verbatim=packet['verbatim'],
                character_name=character_name,
                instant_messaging=instant_messaging,
                kind=kind,
                packet=packet,
                emoji=emoji,
                reply_constraints=reply_constraints,
                attachments=attachments,
                recent_messages=recent_messages,
                current_batch=current_batch,
                shortcut_validator=shortcut_validator,
                attempt=attempt,
                started=started,
                timeout_seconds=timeout_seconds,
            )
            if formatted:
                await write('GEMMA_RENDER_RESULT', {
                    'kind': 'gemma_render_result', 'status': 'success', 'model': MODEL,
                    'output_format': 'plain', 'attempt': attempt, 'finish_reason': finish_reason,
                    'raw_output': output, 'display_format': 'requested_ascii_action_suffix',
                })
            break
        except Exception as exc:
            has_attempt2_fallback = story_rewrite_fallback is not None
            if not has_attempt2_fallback and not isinstance(
                    exc, (httpx.HTTPError, asyncio.TimeoutError, ValueError, TypeError, KeyError, IndexError)):
                raise
            reason = str(exc.args[0]) if isinstance(exc, SemanticRenderError) else type(exc).__name__
            detail = str(exc.args[1]) if isinstance(exc, SemanticRenderError) and len(exc.args) > 1 else str(exc)
            await write('GEMMA_RENDER_RESULT', {
                'kind': 'gemma_render_result', 'status': 'error', 'model': MODEL,
                'output_format': 'plain', 'attempt': attempt, 'finish_reason': finish_reason,
                'raw_output': output if isinstance(output, str) else None,
                'error': {'phase': phase, 'reason': reason, 'detail': detail},
            })
            if story_rewrite_fallback is not None:
                raw_reply, response = story_rewrite_fallback
                await write('GEMMA_RENDER_NOTICE', {
                    'kind': 'gemma_render_notice', 'reason': 'story_question_rewrite_failed',
                    'model': MODEL, 'attempt': attempt, 'error_type': reason,
                })
                break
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
