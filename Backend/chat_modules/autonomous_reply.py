"""Validate the Agent's normal-chat envelope and render through legacy parts."""
from __future__ import annotations
from .Prompts import AUTONOMOUS_REPLY_TEXT

from .Prompts import OUTPUT_CONTRACT

import json
import re

from .normal_parts import _normal_stage3_render_parts_bubble
from .normal_plain_text import normal_plain_text
from .speaker_labels import strip_generated_speaker_labels
from .autonomous_wire_format import normalize_used_facts


PRESERVE_REPLY_TEXT = "_preserve_reply_text"




def reply_envelope(raw: str, *, preserve_text: bool = False, source_quote: str | None = None) -> tuple[str, int]:
    if not raw or len(raw) > 16000 or re.search(r"<｜|<\||<(?:think|analysis|tool_call)\b", raw, re.I):
        raise ValueError(AUTONOMOUS_REPLY_TEXT['reply_envelope_1'])
    try:
        data = json.loads(raw)
    except (ValueError, TypeError) as exc:
        raise ValueError(AUTONOMOUS_REPLY_TEXT['reply_envelope_5']) from exc
    if not isinstance(data, dict):
        raise ValueError(AUTONOMOUS_REPLY_TEXT['reply_envelope_2'])
    bubbles, count = data.get("bubbles"), data.get("bubble_count")
    if (type(count) is not int or count < 0 or (not preserve_text and count > 6)
            or not isinstance(bubbles, list) or len(bubbles) != count):
        raise ValueError(AUTONOMOUS_REPLY_TEXT['reply_envelope_3'])
    if count == 0 and not (data.get('delivery_mode') == 'assets_only' or
                          isinstance(data.get('no_reply_reason'), str) and data['no_reply_reason'].strip()):
        raise ValueError(AUTONOMOUS_REPLY_TEXT['reply_envelope_4'])
    clean = []
    for pos, bubble in enumerate(bubbles, 1):
        if not isinstance(bubble, dict) or type(bubble.get("index")) is not int or bubble["index"] != pos:
            raise ValueError(AUTONOMOUS_REPLY_TEXT['reply_envelope_6'])
        if bubble.get("type") != "text" or not isinstance(bubble.get("purpose"), str) or not bubble["purpose"].strip():
            raise ValueError(AUTONOMOUS_REPLY_TEXT['reply_envelope_7'])
        parts = bubble.get("parts")
        if not isinstance(parts, list) or not 1 <= len(parts) <= 32:
            raise ValueError(AUTONOMOUS_REPLY_TEXT['reply_envelope_8'])
        normalized = []
        for part in parts:
            if not isinstance(part, dict) or not isinstance(part.get("text"), str):
                raise ValueError(AUTONOMOUS_REPLY_TEXT['reply_envelope_11'])
            if source_quote is not None and bubble['purpose'] == 'source_verbatim':
                # This text is server-owned tool data, outside the model's raw envelope.
                part = {"kind": "speech", "text": source_quote}
            else:
                text = strip_generated_speaker_labels(part["text"])
                if text != part["text"]:
                    if not text.strip():
                        continue
                    part = {**part, "text": text}
            # Validate the model's original boundaries before general text normalization.
            _, _, error = _normal_stage3_render_parts_bubble({"parts": [part]}, pos, preserve_text=preserve_text)
            if error:
                raise ValueError(error)
            kind = part["kind"].strip().lower()
            text = part["text"] if preserve_text else normal_plain_text(part["text"])
            normalized.append({"kind": kind, "text": text})
        item = {"index": pos, "type": "text", "purpose": bubble["purpose"].strip()[:80], "parts": normalized}
        _, _, error = _normal_stage3_render_parts_bubble(item, pos, preserve_text=preserve_text)
        if error:
            raise ValueError(error)
        clean.append(item)
    facts = normalize_used_facts(data.get("used_facts", []))
    extra = {k: data[k] for k in ('voice_reply','reply_language','no_reply_reason','delivery_mode') if k in data}
    if preserve_text:
        extra[PRESERVE_REPLY_TEXT] = True
    observation = data.get('image_observation')
    if observation is not None:
        if not isinstance(observation, dict) or set(observation) - {
                'image_summary', 'visible_text', 'identified_entities', 'uncertainty', 'error'}:
            raise ValueError(AUTONOMOUS_REPLY_TEXT['reply_envelope_9'])
        strings = {}
        for key in ('image_summary', 'visible_text', 'uncertainty', 'error'):
            value = observation.get(key, '')
            if not isinstance(value, str):
                raise ValueError(AUTONOMOUS_REPLY_TEXT['reply_envelope_12'])
            strings[key] = value.strip()[:4000]
        entities = observation.get('identified_entities', [])
        if not isinstance(entities, list) or len(entities) > 30 or any(
                not isinstance(value, str) or not value.strip() for value in entities):
            raise ValueError(AUTONOMOUS_REPLY_TEXT['reply_envelope_10'])
        extra['image_observation'] = {**strings, 'identified_entities': [v.strip()[:200] for v in entities]}
    return json.dumps({"bubble_count": count, "bubbles": clean, "used_facts": facts[:32], **extra}, ensure_ascii=False), count


def render_envelope_parts(data: dict) -> list[str]:
    preserve_text = data.get(PRESERVE_REPLY_TEXT) is True
    paragraphs = []
    for pos, bubble in enumerate(data["bubbles"], 1):
        text, _, error = _normal_stage3_render_parts_bubble(bubble, pos, preserve_text=preserve_text)
        if error:
            raise ValueError(error)
        paragraphs.append(text)
    if not paragraphs and data.get('bubble_count') != 0:
        raise ValueError("Empty autonomous reply")
    return paragraphs


def render_envelope(data: dict) -> str:
    """Render the Agent envelope locally; never expose JSON to the App."""
    return "\n\n".join(render_envelope_parts(data))
