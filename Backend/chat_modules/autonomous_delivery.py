"""Apply the replying Agent's language/modality decision to existing TTS delivery."""
import json
import logging
import re
import sqlite3

from .autonomous_reply import PRESERVE_REPLY_TEXT, render_envelope_parts
from .text_limits import truncate_prompt_text

# 语音风格提示的长度上限；裁剪必须停在词边界，不能把单词切成半个。
EMOTION_PROMPT_MAX_CHARS = 100
# 决策没有给出风格提示时的兜底 instruct（验收脚本也用它判断“用了兜底”而非“丢了提示”）。
DEFAULT_EMOTION_PROMPT = "Warm, relaxed, conversational."

# Deterministic recovery for explicit text switches whose saved delivery
# metadata mistakenly treated a rewrite as an exception. Ambiguous requests
# still go through the Agent's language and voice skills.
_TEXT_SWITCH = re.compile(
    r"(?:用|发|以|回复|改成|改回|改用|切回|切换到|切换为|输出)\s*(?:中文[的\s]*)?(?:文字|文本)(?!编辑|文件|格式|框)"
    r"|(?:请|就|继续|以后|改为|用|别再发语音[，, ]*)\s*打字"
    r"|(?:只|请)?(?:用文字|用文本|打字)(?:回复|回答|重[说写发]|重新|告诉)"
    r"|\b(?:reply|respond|answer|rewrite|send)\b[^。！？.!?]{0,24}\b(?:in|as) (?:plain )?text\b",
    re.IGNORECASE,
)
_VOICE_MENTION = re.compile(r"语音|音频|朗读|[念读说]给我听|voice|audio|aloud", re.IGNORECASE)
_VOICE_SWITCH = re.compile(
    r"(?:请|用|发|改[成回用]|切[成回]|继续)[^。！？!?]{0,10}(?:语音|音频)|朗读|[念读说]给我听"
    r"|\b(?:reply|send|switch|respond|read)\b[^.?!]{0,24}\b(?:voice|audio|aloud)\b",
    re.IGNORECASE,
)
_ONE_TURN = re.compile(r"这(?:一)?(?:次|条|轮)|本(?:次|条|轮)|暂时|临时|仅此|this (?:time|one|turn)|once", re.IGNORECASE)
_LANGUAGE_MENTION = re.compile(r"中文|汉语|普通话|英文|英语|日语|日文|法语|西语|德语|韩语|翻译|translate|chinese|english|japanese|french|spanish|german|korean", re.IGNORECASE)
_CHINESE_MENTION = re.compile(r"中文|汉语|普通话|chinese", re.IGNORECASE)


def _text_switch(text):
    if _ONE_TURN.search(text) or re.search(
            r"(?:不要|不用|别|无需|不必)(?:再)?\s*(?:用|发|以)?\s*(?:中文[的\s]*)?(?:文本|文字|打字)",
            text):
        return False
    return bool(_TEXT_SWITCH.search(text))


def _saved_text_switch(pairs):
    from .reply_language_state import voice_metadata
    for message, user in reversed(pairs):
        source = str(user.get('content') or '')
        voice = voice_metadata(message.get('voice_reply'))
        if not voice or _ONE_TURN.search(source):
            continue
        if not voice['enabled'] and _text_switch(source):
            return {'language': 'Chinese' if _CHINESE_MENTION.search(source) else None}
        if voice['enabled'] and _VOICE_SWITCH.search(source) and not _text_switch(source):
            break
    return None


def _speaker_matches(message, *, speaker, main):
    message_speaker = str(message.get("speaker_character_id") or message.get("speakerCharacterId") or main or "")
    return not speaker or message_speaker == str(speaker)


def voice_delivery_capability(username, character_id):
    """Return whether the chat TTS path is available for this speaker now."""
    if not username or not character_id:
        return False
    from .voice_messages import chat_voice_service_enabled, _character_voice_config
    try:
        return chat_voice_service_enabled() and bool(_character_voice_config(username, character_id)["enabled"])
    except (sqlite3.Error, OSError, ValueError, TypeError) as exc:
        logging.getLogger(__name__).warning("Voice capability preflight failed: %s", type(exc).__name__)
        return False


def delivery_state(history, *, speaker, main):
    """Read the current speaker's last visible delivery mode and language."""
    from .autonomous_contracts import user_batch
    from .system_instructions import BUILT_IN_INSTRUCTIONS, current_system_instruction
    history = [m for m in (history or []) if isinstance(m, dict) and "role" in m]

    def follows_builtin(index):
        instruction = current_system_instruction(user_batch(history[:index]))
        return instruction is not None and instruction["kind"] in BUILT_IN_INSTRUCTIONS

    for index in range(len(history) - 1, -1, -1):
        message = history[index]
        if not isinstance(message, dict) or message.get("role") != "assistant":
            continue
        if not _speaker_matches(message, speaker=speaker, main=main):
            continue
        if follows_builtin(index):
            continue
        content = str(message.get("content") or "")
        status = str(message.get("voice_status") or message.get("voiceStatus") or "").lower()
        voice_state = message.get("voice_state") or message.get("voiceState") or {}
        if isinstance(voice_state, dict):
            status = str(voice_state.get("voice_status") or voice_state.get("voiceStatus") or voice_state.get("status") or status).lower()
        is_voice = bool(message.get("audio_transfer") or message.get("audioTransfer")) or status in {"ready", "generated", "playing", "voice"}
        break
    else:
        is_voice = False
    from .reply_language_state import language_metadata, infer_legacy_language, voice_metadata
    pairs = []
    for index, message in enumerate(history):
        if not isinstance(message, dict) or message.get('role') != 'assistant' or not _speaker_matches(message, speaker=speaker, main=main):
            continue
        user = next((m for m in reversed(history[:index]) if isinstance(m, dict) and m.get('role') == 'user'), {})
        if not follows_builtin(index):
            pairs.append((message, user))
    language_rows = [message for message, _ in pairs]
    for message in reversed(language_rows):
        voice = voice_metadata(message.get('voice_reply'))
        if voice:
            is_voice = voice['continuation_enabled']
            break
    typed = _saved_text_switch(pairs)
    override = {}
    if typed is not None:
        is_voice = False
        override['text_continuity'] = typed
        if typed['language']:
            # Allow a newer explicit language choice made while still typing.
            for message, user in reversed(pairs):
                source = str(user.get('content') or '')
                if _ONE_TURN.search(source):
                    continue
                if _text_switch(source):
                    return {'voice_reply': False, 'previous_reply_language': typed['language'],
                            'has_delivery_history': True, 'has_language_history': True, **override}
                if _LANGUAGE_MENTION.search(source):
                    override['text_continuity'] = {'language': None}
                    break
    # Recorded decisions take precedence over guesses from newer legacy text.
    for message in reversed(language_rows):
        meta = language_metadata(message.get('reply_language'))
        if meta:
            return {'voice_reply': is_voice, 'previous_reply_language': meta['continuation_language'],
                    'has_delivery_history': bool(language_rows), 'has_language_history': True, **override}
    for message in reversed(language_rows):
        language = infer_legacy_language(message.get('content'))
        if language:
            return {'voice_reply': is_voice, 'previous_reply_language': language,
                    'has_delivery_history': bool(language_rows), 'has_language_history': True, **override}
    return {'voice_reply': is_voice, 'previous_reply_language': 'Chinese',
            'has_delivery_history': bool(language_rows), 'has_language_history': False, **override}


def keep_text_delivery(raw, history, batch, *, speaker, main):
    """Keep a confirmed text switch in effect through final delivery."""
    from .system_instructions import current_system_instruction
    instruction = current_system_instruction(batch)
    text = instruction['content'] if instruction else '\n'.join(str(message.get('content') or '') for message in batch)
    explicit = _text_switch(text)
    if not explicit and (_VOICE_MENTION.search(text) or _ONE_TURN.search(text)):
        return raw
    state = ({'language': 'Chinese' if _CHINESE_MENTION.search(text) else None} if explicit else
             delivery_state(history, speaker=speaker, main=main).get('text_continuity'))
    if state is None:
        return raw
    data = json.loads(raw)
    if not isinstance(data, dict):
        return raw
    voice = data.get('voice_reply')
    if isinstance(voice, dict) and (voice.get('enabled') is True or voice.get('continuation_enabled') is not False):
        data['voice_reply'] = {'enabled': False, 'continuation_enabled': False,
                               'reason': '沿用用户明确要求的文字回复'}
    language = data.get('reply_language')
    if (state['language'] and (explicit or not _LANGUAGE_MENTION.search(text)) and isinstance(language, dict)):
        if str(language.get('language') or '').strip().lower() not in {'chinese', 'zh', 'zh-cn', '中文', '汉语', '普通话'}:
            raise ValueError('用户已切换到中文文字。保持结构及业务结果，使用中文提交本轮回复。')
        language['continuation_language'] = state['language']
    return json.dumps(data, ensure_ascii=False)



_UNSPOKEN_BRACKETS = dict(zip("（(「『[【{［｛", "）)」』]】}］｝"))


def _spoken_text(text: str) -> str:
    """Discard balanced bracket groups from the voice transcript."""
    opened = []
    matched = []
    for index, char in enumerate(text):
        if char in _UNSPOKEN_BRACKETS:
            opened.append((index, _UNSPOKEN_BRACKETS[char]))
        elif opened and char == opened[-1][1]:
            start, _ = opened.pop()
            matched.append((start, index + 1))

    pieces = []
    offset = 0
    for start, end in sorted(matched):
        if start >= offset:
            pieces.append(text[offset:start])
            offset = end
    pieces.append(text[offset:])
    return "".join(pieces).strip()


def configure_delivery(request, result):
    # Raw output is retained for audit and may lack a safely recovered closer.
    # Delivery must use the already validated envelope, including its metadata.
    envelope = json.loads(result["envelope"])
    request._autonomous_preserve_reply_text = envelope.get(PRESERVE_REPLY_TEXT) is True
    from .reply_language_state import SOURCE_QUOTE_FORMAT
    renderer = result.get('reply_renderer') or {}
    request._autonomous_exact_copy = renderer.get('source_verbatim') is True
    layout = renderer.get('reply_layout') or ()
    text_units = []
    bubbles = envelope['bubbles']
    rendered = render_envelope_parts(envelope) if bubbles else []
    for index, (bubble, text) in enumerate(zip(bubbles, rendered)):
        verbatim_quote = request._autonomous_exact_copy and bubble['purpose'] == 'source_verbatim'
        unit = {'type': 'text', 'content': text}
        if verbatim_quote or (index < len(layout) and layout[index] == 'long_text'):
            # Android's existing source_quote display is the full-width Markdown surface.
            unit.update(content_format=SOURCE_QUOTE_FORMAT, source_quote_has_intro=index > 0,
                        skip_voice=True, immediate=verbatim_quote)
        text_units.append(unit)
    request._autonomous_text_units = text_units
    voice = envelope.get("voice_reply") if isinstance(envelope.get("voice_reply"), dict) else {}
    language = envelope.get("reply_language") if isinstance(envelope.get("reply_language"), dict) else {}
    from .reply_language_state import language_metadata, voice_metadata
    request._normal_reply_language = language_metadata(language)
    request._normal_reply_voice = voice_metadata(voice)
    enabled = voice.get("enabled") is True
    username = getattr(request, "username", None)
    character_id = getattr(request, "_normal_speaker_character_id", None) or getattr(request, "character_id", None)
    capability = getattr(request, "_normal_voice_available", None)
    if enabled and capability is False:
        enabled = False
        voice = {**voice, "enabled": False, "reason": "voice_service_unavailable"}
        request._normal_reply_voice = voice_metadata(voice)
    elif enabled and capability is None and username and character_id:
        from ..certified_voice_policy import character_supports_voice
        try:
            supported = character_supports_voice(username, character_id)
        except (sqlite3.Error, OSError, ValueError, TypeError):
            supported = False
        if not supported:
            enabled = False
            voice = {"enabled": False, "continuation_enabled": False, "reason": "character_voice_unavailable"}
            request._normal_reply_voice = voice_metadata(voice)
    request._normal_planner_result.update({"reply_language": {"language": str(language.get("language") or "auto")[:40],
        "reason": str(language.get("reason") or "")[:300]},
        "voice_reply": {"enabled": enabled, "reason": str(voice.get("reason") or "agent_delivery_choice")[:300]}})
    sentences = {}
    if enabled:
        emotion = truncate_prompt_text(
            voice.get("emotion_prompt") or DEFAULT_EMOTION_PROMPT,
            EMOTION_PROMPT_MAX_CHARS,
        )
        for index, bubble in enumerate(envelope["bubbles"]):
            if text_units[index].get('skip_voice'):
                continue
            entries = []
            for part in bubble["parts"]:
                if part["kind"] == "speech":
                    spoken = _spoken_text(part["text"])
                    if any(char.isalnum() for char in spoken):
                        entries.append({"text": spoken, "emotion_prompt": emotion})
            sentences[index] = entries
    request._normal_voice_sentences_by_text_index = sentences


def agent_delivery_guidance(history, *, speaker, main):
    state = delivery_state(history, speaker=speaker, main=main)
    result = "【当前角色回复状态】\n" + json.dumps(state, ensure_ascii=False)
    if 'text_continuity' in state:
        result += '\n用户已明确切换到文字回复。沿用文字，直到用户提出切换或明确要求本轮使用语音。'
    return result
