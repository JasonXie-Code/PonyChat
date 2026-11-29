"""Read staged media for the reply renderer while leaving delivery with the Agent."""
from __future__ import annotations

import json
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
_STICKER_UNAVAILABLE = re.compile(
    r'(?:没(?:有)?办法|没法|无法|不能|不支持|做不到).{0,18}'
    r'(?:发送|发出|发给|发一|发任何|发真实|发图|发表情|发这|发贴|变出|展示|提供)'
    r'|(?:发|送)不(?:出|了|过去)|(?:发送|发出|传送)失败'
    r'|(?:没(?:有)?找到|找不到|搜不到|未找到).{0,18}(?:表情包|贴纸|贴图|反应图)'
    r'|(?:没有|没).{0,12}(?:表情包|贴纸|贴图|反应图).{0,8}(?:可发|能发|可用)'
    r'|\b(?:can(?:not|[’\x27]t)|unable to|failed to|couldn[’\x27]t)\s+(?:send|attach|find|show)\b',
    re.IGNORECASE,
)
_MEDIA_QUOTE = re.compile(r'“[^”\n]*”|「[^」\n]*」|『[^』\n]*』|"[^"\n]*"')
_MEDIA_CLAUSE = re.compile(_MEDIA_QUOTE.pattern + r'|([，,。；;！？!?…\n])')
_TEXT_SUBSTITUTE = re.compile(r'(?:用文字|用描述|用想象|用心情).{0,10}(?:代替|替代)')
_STICKER_LIMITATION = re.compile(
    r'上次|上轮|此前|之前|过去|曾经|先前|昨天|刚才|一模一样|同款|原图|指定|特定|某张|'
    r'这款|那款|这张|那张|动图|GIF|动态|静态|视频|链接|这(?:张|个|款).{0,4}格式|'
    r'\b(?:same|specific|animated|static|a link)\b', re.IGNORECASE)
_INCOMING_OR_PAST = re.compile(
    r'^(?:(?:本轮|这轮|当前|刚刚|刚才)\s*)?(?:用户|对方)(?!\s*(?:本轮|这轮)?\s*(?:已经|已|会|将)收到)'
    r'|^(?:上次|上轮|此前|之前|过去|历史中|曾经|昨天|先前|聊到|询问|讨论|引用|不要|别|你说|你问|如果|要是|万一|假如)'
    r'|^(?:the\s+)?(?:user|they|previously|last time)\b',
    re.IGNORECASE,
)


_ATTACHMENT_KINDS = ('sticker', 'emoji_asset', 'image', 'history_image', 'web_image')
_ATTACHMENT_POSITIONS = ('before_text', 'between_text', 'after_text')
_ATTACHMENT_RESULT_FIELDS = (
    {'asset_ref', 'request_id', 'sticker'},
    {'image_ref', 'purpose', 'match_kind'},
    {'message_id', 'image_index', 'source_role'},
)
ATTACHMENT_RECEIPT_FEEDBACK = '正文只写角色给用户的内容，省略附件回执、附件字段和图片工具结果。'


def _is_attachment_protocol_object(value):
    if (value.get('type') in _ATTACHMENT_KINDS and value.get('status') == 'staged'
            and value.get('position') in _ATTACHMENT_POSITIONS):
        return True
    if type(value.get('staged')) is bool:
        return (any(fields <= value.keys() for fields in _ATTACHMENT_RESULT_FIELDS)
                or value.get('reason') == 'transfer_unavailable' and 'note' in value)
    if value.get('type') in _ATTACHMENT_KINDS and value.get('delivery_status') == 'sent':
        return True
    return {'image_summary', 'visible_text', 'identified_entities'} <= value.keys()


def attachment_protocol_echo(text, quoted=()):
    """Find serialized media records outside complete, sourced quotes."""
    quote_spans = [(start, start + len(literal)) for literal in quoted if (start := text.find(literal)) >= 0]
    decoder = json.JSONDecoder()
    for match in re.finditer(r'\{(?=\s*")', text):
        start = match.start()
        try:
            value, end = decoder.raw_decode(text, start)
        except (ValueError, RecursionError):
            continue
        if (_is_attachment_protocol_object(value)
                and not any(quote_start <= start and end <= quote_end for quote_start, quote_end in quote_spans)):
            return True
    return False


def is_sticker_delivery(attachment):
    return attachment.get('type') in ('sticker', 'emoji_asset') or attachment.get('purpose') == 'sticker'


def _media_clauses(text):
    start = 0
    for match in _MEDIA_CLAUSE.finditer(text):
        if match.group(1):
            yield text[start:match.end()]
            start = match.end()
    if start < len(text):
        yield text[start:]


def _sticker_unavailable(text):
    return bool(_STICKER_UNAVAILABLE.search(text) and not _STICKER_LIMITATION.search(text))


def conflicting_sticker_delivery_claim(text, attachments):
    """Catch an unqualified denial of a sticker that this reply already staged."""
    if not any(is_sticker_delivery(asset) for asset in attachments):
        return False
    for clause in _media_clauses(text):
        claim = _MEDIA_QUOTE.sub('', clause).lstrip()
        if (_STICKER_MENTION.search(claim) and _sticker_unavailable(claim)
                and not _INCOMING_OR_PAST.match(claim)):
            return True
    return False


def _without_sticker_receipts(value, titles):
    if not isinstance(value, str):
        return value
    retained = []
    removed_unavailable = False
    removed = False
    for clause in _media_clauses(value):
        text = _MEDIA_QUOTE.sub('', clause).lstrip()
        identifies_sticker = _STICKER_MENTION.search(text) or any(title in text.casefold() for title in titles)
        unavailable = _sticker_unavailable(text)
        if not _INCOMING_OR_PAST.match(text) and (
            (identifies_sticker and (unavailable or _OUTBOUND_STICKER.search(text)
                                    or _TEXT_SUBSTITUTE.search(text)))
            or (removed_unavailable and _TEXT_SUBSTITUTE.search(text))
        ):
            removed_unavailable = unavailable
            removed = True
            continue
        retained.append(clause)
        removed_unavailable = False
    return ''.join(retained).strip(' ，,；;') if removed else value


def _project_notes(container, key, clean):
    if isinstance(container.get(key), list):
        container[key] = [note for value in container[key] if (note := clean(value)) != '']


def reconcile_media_plan(plan, attachments):
    """Resolve conflicting media prose using the actual staged attachments."""
    stickers = [asset for asset in attachments if is_sticker_delivery(asset)]
    images = any(_is_picture_delivery(asset) for asset in attachments)
    if not isinstance(plan, dict) or not (stickers or images):
        return
    titles = tuple(asset['name'].casefold() for asset in stickers if asset.get('name'))

    def clean(value):
        if not isinstance(value, str):
            return value
        if stickers:
            value = _without_sticker_receipts(value, titles)
        return _without_picture_denials(value) if images else value

    packet = plan.get('semantic_packet')
    if not isinstance(packet, dict):
        return
    intent = clean(packet.get('intent'))
    if isinstance(intent, str):
        packet['intent'] = intent or '自然承接用户本轮的话题和情绪'
    state = packet.get('state')
    if isinstance(state, dict):
        for key, value in state.items():
            state[key] = clean(value)
    for key in ('continuity_facts', 'writing_preferences'):
        _project_notes(packet, key, clean)
    bubbles = plan.get('bubbles')
    for bubble in bubbles if isinstance(bubbles, list) else ():
        parts = bubble.get('parts') if isinstance(bubble, dict) else None
        for part in parts if isinstance(parts, list) else ():
            if isinstance(part, dict):
                _project_notes(part, 'required', clean)
                optional = part.get('optional')
                if isinstance(optional, dict):
                    for key in ('preferred', 'allowed'):
                        _project_notes(optional, key, clean)


def has_unprovided_image_link(text, sources):
    """Identify external image markup invented while delivering an actual attachment."""
    return any(not any(match[1] in source for source in sources) for match in _MARKDOWN_IMAGE.finditer(text))


_IMAGE_NOUN = r'(?:图片|照片|图像|图)(?=$|[，,。！!？?；;\s呀啊呢哦啦吧]|给你|过来|到(?:这里|聊天室))'
_IMAGE_SEND_DENIAL = re.compile(
    r'(?:没(?:有)?办法|没法|无法|不能|不支持|不可以)'
    r'(?:(?:现(?:在|下)|暂时|直接|真的?|给你|在这里|在聊天里)\s*){0,5}'
    r'(?:发送|发出|转发|发|传送|传)(?:给你)?(?:一[张幅]|任何|真实的|实际的){0,3}' + _IMAGE_NOUN +
    r'|(?:发|传)不(?:了|出去|过去)(?:一[张幅]|任何)?' + _IMAGE_NOUN +
    r'|(?:图片|照片|图像)(?:现在|暂时|也)?(?:发|传)不(?:了|出去|过去)'
    r"|\b(?:can(?:not|['’]t)|unable to)\s+(?:send|attach|share)\s+(?:(?:an?|any|real)\s+)*"
    r"(?:photos?|pictures?|images?)(?=\s*(?:[,.!?;]|$)|\s+(?:here|now|to you)\b)",
    re.IGNORECASE,
)
_IMAGE_SEND_QUALIFIER = re.compile(
    r'原图|原件|原版|指定|那张|这张|那一张|这类|这种|同一张|你要的|想要的|高清|静态|动图|GIF|截图|'
    r'自拍|链接|定制|如果|假如|万一|刚才|上次|之前|昨[天晚]|尚未|'
    r'\b(?:original|exact|animated|static|specific|selfie|before|earlier|previous|if)\b',
    re.IGNORECASE,
)


def _is_picture_delivery(asset):
    return asset.get('type') in ('image', 'web_image', 'history_image') and not is_sticker_delivery(asset)


def _image_denial_clause(clause):
    claim = _MEDIA_QUOTE.sub('', clause).lstrip()
    return bool(_IMAGE_SEND_DENIAL.search(claim) and not _IMAGE_SEND_QUALIFIER.search(claim)
                and not _INCOMING_OR_PAST.match(claim) and not claim.startswith(('你', '您')))


def conflicting_image_delivery_claim(text, attachments):
    """Catch a generic refusal to send pictures when this reply includes one."""
    return any(_is_picture_delivery(asset) for asset in attachments) and any(
        _image_denial_clause(clause) for clause in _media_clauses(text))


def _without_picture_denials(value):
    retained = []
    denied = False
    for clause in _media_clauses(value):
        if _image_denial_clause(clause):
            denied = True
            continue
        if not denied or not _TEXT_SUBSTITUTE.search(clause):
            retained.append(clause)
        denied = False
    result = ''.join(retained)
    return result.strip(' ，,；;') if result != value else value


def _description(*values):
    pieces = []
    for value in values:
        if isinstance(value, str):
            text = ' '.join(_DESCRIPTION_LINK.sub('', value).split())[:180]
            if text and text not in pieces:
                pieces.append(text)
    return '；'.join(pieces)[:480]


def sticker_delivery_details(attachment):
    """Return bounded, human-readable facts from the selected platform asset."""
    metadata = attachment.get('metadata') or {}
    fields = {
        'name': _description(attachment.get('name')),
        'description': _description(metadata.get('intro'), metadata.get('detail')),
        'image_text': _description(metadata.get('image_text')),
    }
    return {key: value for key, value in fields.items() if value}


def _position(placement, bubble_count):
    if placement == 'before_text' or (type(placement) is int and placement == 0):
        return 0, 'before_text'
    if type(placement) is not int or placement >= bubble_count:
        return bubble_count, 'after_text'
    return placement, 'between_text'


def semantic_delivery_attachments(*, sticker_tools, history_image_tools, web_image_tools, bubble_count):
    """Describe the attachments currently staged for the same reply."""
    staged = []

    def add(kind, placement, **details):
        index, position = _position(placement, bubble_count)
        asset = {'type': kind, 'status': 'staged', 'position': position, **details}
        staged.append((index, asset))

    if sticker_tools is not None:
        for ref, attachment in getattr(sticker_tools, '_selected', {}).items():
            add('sticker', sticker_tools._placements[ref], **sticker_delivery_details(attachment))

    if history_image_tools is not None:
        for attachment, placement in getattr(history_image_tools, 'repeated', ()):
            metadata = attachment.get('metadata') or {}
            source = {key: metadata[key] for key in ('source', 'source_role', 'source_image_index', 'is_animated')
                      if key in metadata}
            if is_sticker_delivery({**attachment, 'purpose': metadata.get('purpose')}):
                source['purpose'] = 'sticker'
            add('history_image', placement, **source)

    if web_image_tools is not None:
        for ref, placement in getattr(web_image_tools, 'selected', {}).items():
            if ref not in web_image_tools.downloaded or ref not in web_image_tools.transfers:
                continue
            candidate = web_image_tools.candidates[ref]
            # Booru search titles are generated from raw indexing tags.
            details = web_image_tools.delivery_receipt(ref)
            purpose = details.setdefault('purpose', 'image')
            title = '' if purpose == 'sticker' or candidate.get('tags') else _description(candidate.get('title'), candidate.get('snippet'))
            if title:
                details['source_caption'] = title
            add('web_image', placement, **details)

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
