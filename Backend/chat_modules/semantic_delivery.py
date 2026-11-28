"""Read staged media for the reply renderer while leaving delivery with the Agent."""
from __future__ import annotations

import re


_DESCRIPTION_LINK = re.compile(r"(?:https?://|data:[^,\s]+,|/api/)\S+", re.IGNORECASE)
_MARKDOWN_IMAGE = re.compile(r"(?<!\\)!\[[^\]\r\n]*\]\(\s*<?((?:https?://|/chat_images/)[^\s<>)]+)", re.IGNORECASE)


_STICKER_MENTION = re.compile(r'表情包|贴纸|贴图|反应图|\bstickers?\b', re.IGNORECASE)
_OUTBOUND_STICKER = re.compile(
    r'(?:已(?:经)?|刚刚|本轮|这轮|由后端)[^，,。；;]{0,18}(?:发出|发送|回发|贴出|暂存|选中|发给|送上|回了一张|发了一张)'
    r'|^(?:向用户|给用户|再|直接)?(?:发出|发送|回发|贴出|暂存|发送了|发了)'
    r'|(?:已(?:经)?|本轮|这轮)\s*(?:决定|会|将)?用[^，,。；;]{0,180}(?:回应|接梗|承接)'
    r'|^(?:用户|对方)(?:本轮|这轮)?(?:已经|已|会|将)收到'
    r'|\b(?:has been|was|is being|will be|already)\s+(?:sent|staged|attached)\b',
    re.IGNORECASE,
)
_INCOMING_OR_PAST = re.compile(
    r'^(?:(?:本轮|这轮|当前|刚刚|刚才)\s*)?(?:用户|对方)(?!\s*(?:本轮|这轮)?\s*(?:已经|已|会|将)收到)'
    r'|^(?:上次|上轮|此前|之前|过去|历史中|曾经|昨天|先前|聊到|询问|讨论|承接|回应|接住|引用|不要|别|没有|未)'
    r'|^(?:the\s+)?(?:user|they|previously|last time)\b',
    re.IGNORECASE,
)


def is_sticker_delivery(attachment):
    return attachment.get('type') in ('sticker', 'emoji_asset') or attachment.get('purpose') == 'sticker'


def _without_sticker_receipts(value, titles):
    if not isinstance(value, str):
        return value
    clauses = re.split(r'(?<=[，,。；;])', value)
    retained = []
    for clause in clauses:
        text = clause.lstrip()
        identifies_sticker = _STICKER_MENTION.search(text) or any(title in text.casefold() for title in titles)
        if (identifies_sticker and _OUTBOUND_STICKER.search(text)
                and not _INCOMING_OR_PAST.match(text)):
            continue
        retained.append(clause)
    return value if len(retained) == len(clauses) else ''.join(retained).strip(' ，,；;')


def _project_notes(container, key, titles):
    if isinstance(container.get(key), list):
        container[key] = [clean for note in container[key]
                          if (clean := _without_sticker_receipts(note, titles)) != '']


def separate_sticker_receipts(plan, attachments):
    """Keep outgoing sticker receipts out of the Agent's prose plan."""
    stickers = [asset for asset in attachments if is_sticker_delivery(asset)]
    if not isinstance(plan, dict) or not stickers:
        return
    titles = tuple(asset['receipt_title'].casefold() for asset in stickers if asset.get('receipt_title'))
    packet = plan.get('semantic_packet')
    if not isinstance(packet, dict):
        return
    intent = _without_sticker_receipts(packet.get('intent'), titles)
    if isinstance(intent, str):
        packet['intent'] = intent or '自然承接用户本轮的话题和情绪'
    state = packet.get('state')
    if isinstance(state, dict):
        for key, value in state.items():
            state[key] = _without_sticker_receipts(value, titles)
    for key in ('continuity_facts', 'writing_preferences'):
        _project_notes(packet, key, titles)
    bubbles = plan.get('bubbles')
    for bubble in bubbles if isinstance(bubbles, list) else ():
        parts = bubble.get('parts') if isinstance(bubble, dict) else None
        for part in parts if isinstance(parts, list) else ():
            if isinstance(part, dict):
                _project_notes(part, 'required', titles)
                optional = part.get('optional')
                if isinstance(optional, dict):
                    for key in ('preferred', 'allowed'):
                        _project_notes(optional, key, titles)


def has_unprovided_image_link(text, sources):
    """Identify external image markup invented while delivering an actual attachment."""
    return any(not any(match[1] in source for source in sources) for match in _MARKDOWN_IMAGE.finditer(text))


def _description(*values):
    pieces = []
    for value in values:
        if isinstance(value, str):
            text = ' '.join(_DESCRIPTION_LINK.sub('', value).split())[:180]
            if text and text not in pieces:
                pieces.append(text)
    return '；'.join(pieces)[:480]


def _position(placement, bubble_count):
    if placement == 'before_text' or (type(placement) is int and placement == 0):
        return 0, 'before_text'
    if type(placement) is not int or placement >= bubble_count:
        return bubble_count, 'after_text'
    return placement, 'between_text'


def semantic_delivery_attachments(*, sticker_tools, history_image_tools, web_image_tools, bubble_count):
    """Describe staged deliveries and keep sticker receipt titles for backend use."""
    staged = []

    def add(kind, placement, *, description='', **details):
        index, position = _position(placement, bubble_count)
        asset = {'type': kind, 'position': position, **details}
        if description:
            asset['description'] = description
        staged.append((index, asset))

    if sticker_tools is not None:
        for ref, attachment in getattr(sticker_tools, '_selected', {}).items():
            title = _description(attachment.get('name'))
            receipt = {'receipt_title': title} if title else {}
            add('sticker', sticker_tools._placements[ref], **receipt)

    if history_image_tools is not None:
        for attachment, placement in getattr(history_image_tools, 'repeated', ()):
            metadata = attachment.get('metadata') or {}
            role = metadata.get('source_role')
            source = {'source_role': role} if role in ('user', 'assistant') else {}
            if is_sticker_delivery({**attachment, 'purpose': metadata.get('purpose')}):
                source['purpose'] = 'sticker'
            add('history_image', placement, **source)

    if web_image_tools is not None:
        for ref, placement in getattr(web_image_tools, 'selected', {}).items():
            if ref not in web_image_tools.downloaded or ref not in web_image_tools.transfers:
                continue
            candidate = web_image_tools.candidates[ref]
            # Booru search titles are generated from raw indexing tags.
            purpose = web_image_tools.purposes.get(ref, 'image')
            title = '' if purpose == 'sticker' or candidate.get('tags') else _description(candidate.get('title'), candidate.get('snippet'))
            add('web_image', placement, description=title, purpose=purpose)

    # Existing delivery appends stickers, history images, and then web images.
    # Sorting by anchor keeps that original order for attachments in one slot.
    return [asset for _, asset in sorted(staged, key=lambda item: item[0])]


def reanchor_semantic_delivery(*, sticker_tools, history_image_tools, web_image_tools, old_count, new_count):
    """Keep boundary intent and valid interior indices after accepted text changes."""

    def anchor(placement):
        if type(placement) is not int or placement == 0:
            return placement
        if placement >= old_count:
            return new_count
        return min(placement, new_count)

    if sticker_tools is not None:
        placements = getattr(sticker_tools, '_placements', {})
        for ref, placement in placements.items():
            placements[ref] = anchor(placement)

    if history_image_tools is not None:
        images = getattr(history_image_tools, 'repeated', [])
        images[:] = [(attachment, anchor(placement)) for attachment, placement in images]

    if web_image_tools is not None:
        selected = getattr(web_image_tools, 'selected', {})
        for ref, placement in selected.items():
            selected[ref] = anchor(placement)
