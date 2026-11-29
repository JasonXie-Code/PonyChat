"""The visible acknowledgement and explicit stop for a normal retrieval turn."""
import logging
import re
import time


logger = logging.getLogger(__name__)

FACT_RETRIEVAL_TOOLS = frozenset({'web_search', 'read_copy_source'})
RETRIEVAL_TOOLS = FACT_RETRIEVAL_TOOLS | {
    'search_images', 'read_web_image',
    'search_stickers', 'list_history_images', 'read_history_image',
}

WORKING_REPLY_FIELD = 'working_reply'
FACT_RETRIEVAL_GUIDANCE = (
    '决定为了回答用户而查资料时，在第一次检索调用的 working_reply 写一句会立刻发给用户的短台词。'
    '即使用户没说要查，只要需要联网核实时效事实、核对冷门设定或深入查证，就先告诉用户具体要核实哪一项。'
    '用角色自己的口吻和对话语言直接说，省去外层引号、旁白和工具名。'
    '后续检索或打开正文时沿用这句，用户只会看到一次。最终回复直接给查到的结果，省去重复的预告。'
)
WORKING_REPLY_GUIDANCE = (
    '用户请你找图或找表情时，在本轮第一次检索调用的 working_reply 写一句会立刻发给用户的短台词。'
    '用角色自己的口吻和当前聊天语言承接请求，表示接下来要做什么。直接写台词，省去外层引号、旁白和附件占位。工具运行前会先发这句话。'
    '自动挑表情和后续工具调用可以省略。等查完再直接给结果，别在最终正文重复这句。'
)

_STOP_PREFIX = re.compile(
    r'^(?:等等[，,、 ]*|算了[，,、 ]*)?(?:先|暂时)?'
    r'(?:(?:不要|不用|不必|别|请(?:停止|取消))(?:再|继续|去|帮我|替我)?(?:上网)?(?:查|搜索|搜|查找|查询|找)'
    r'(?:一下|了|资料|东西|图片|照片|表情包|这(?:个|张|些)(?:资料|图片|照片|表情包)?)?'
    r'|(?:停止|取消)(?:这次|本次|刚才的)?(?:搜索|查找|查询|搜图|找图))'
    r'(?:了|吧|啦)?\s*(?=$|[。！!，,；;、])',
)
_STOP_ENGLISH = re.compile(
    r"^(?:please\s+)?(?:stop (?:the )?(?:search(?:ing)?|looking)|cancel (?:the |that )?search"
    r"|(?:don't|do not) (?:search|look)(?: for (?:it|that))?(?: anymore)?)"
    r"\s*(?=$|[.!;,])", re.I,
)


def is_stop_command(message):
    if getattr(message, 'system_instruction', None) or message.attachments or message.image_url or message.images:
        return False
    text = (message.content or '').strip()
    return bool(_STOP_PREFIX.match(text) or _STOP_ENGLISH.match(text))


def stop_reply(message, tool):
    if _STOP_ENGLISH.match((message.content or '').strip()):
        return "Okay, I'll stop looking."
    if tool in FACT_RETRIEVAL_TOOLS:
        return '好，我先不查了。'
    return '好，我先不找了。'


def working_reply_text(text):
    if not isinstance(text, str):
        return ''
    text = text.strip()
    return text if len(text) <= 160 and not any(ch in text for ch in '\r\n<>') else ''


async def persist_interim_reply(request, text):
    from .live_reply_batch import clean_request
    from .normal_speaker import speaker_event_fields
    from .runtime import run_conversation_persistence

    text = working_reply_text(text)
    if not text:
        return None
    reply = clean_request(request)
    reply._normal_persist_append_only = True
    for name, value in vars(request).items():
        if name.startswith('_normal_speaker_character_') or name == '_normal_speaker_is_guest':
            setattr(reply, name, value)
    saved, reason, ids = await run_conversation_persistence(reply, 'normal_retrieval_reply', text)
    if not saved or not ids:
        logger.warning('Could not persist retrieval acknowledgement: %s', reason)
        return None
    meta = reply._assistant_message_meta[0]
    return {
        'type': 'assistant_paragraph', 'id': ids[0], 'content': text, 'index': 0, 'total': 1,
        'timestamp': meta['timestamp'], 'sequence_number': meta['sequence_number'],
        'delivery_paced': True, 'server_now_ms': int(time.time() * 1000),
        **speaker_event_fields(reply),
    }
