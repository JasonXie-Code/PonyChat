"""Narrow local reply path for ordinary solo chat and short roleplay."""
from __future__ import annotations

import asyncio
from dataclasses import dataclass
import json
import logging
import os
import re
import time
import unicodedata

import httpx

from . import interaction_modes
from .autonomous_contracts import delivery_metadata, explicit_search
from .autonomous_reply import reply_envelope
from .prompt_surface_rules import dash_policy, writer_punctuation_instruction
from .reply_language_state import infer_legacy_language
from .semantic_reply_renderer import (
    _CHINESE_LANG_NAMES, DEFAULT_MIN_P, DEFAULT_REPEAT_PENALTY, ENDPOINT, MODEL,
    _allowed_english_words, _extract_overused_action_cues, _profile_character_name,
    _profile_name_sources, _sanitize_profile_for_expression, _stray_english_in_text,
    _with_model_text, pony_hand_anatomy_violation, stray_semantic_english_words,
)
from .TempGroupPrompts import (
    TEMP_GROUP_FAST_PATH_AUTO_CONTINUE_TASK,
    TEMP_GROUP_FAST_PATH_CUT_IN_TASK,
    TEMP_GROUP_FAST_PATH_IM_RULE,
    TEMP_GROUP_FAST_PATH_STRAY_EN_REPAIR_SYSTEM,
    TEMP_GROUP_FAST_PATH_SYSTEM,
    TEMP_GROUP_FAST_PATH_THINKING_NOTE,
    TEMP_GROUP_WRITER_CUT_IN_NOTE,
)
from .temp_group_arbiter import filter_non_thought_messages
from .WriterPrompts import GROUP_CHAT_WRITING, ROLEPLAY_WRITING

_logger = logging.getLogger(__name__)
DEFAULT_THINKING_BUDGET = 120
_MIN_REPLY_TOKENS = 320
_GROUP_MIN_REPLY_TOKENS = 512
_GROUP_MAX_BUBBLES = 4
_GROUP_MAX_OUTPUT_CHARS = 1000
_USER_PROFILE_BASIC_KEYS = ('display_name', 'gender', 'species', 'age')
_UNTAGGED_COT_MARKER = re.compile(
    r'\b(?:Final\s+Polish|Option\s+[12]|Draft|Thinking|Reasoning|Analysis)\b\*{0,2}\s*:'
    r'|(?:^|[|｜\n])\s*(?:内部思考|思考|思路|分析|草稿)\s*[：:]',
    re.I,
)
_SPEAKER_PREFIX_RE = re.compile(
    r'^\s*(?:\[发言者[：:][^\]\n]{1,30}\]|【发言者[：:][^】\n]{1,30}】)\s*',
    re.MULTILINE,
)
_REQUEST_TIMEOUT = 6.0
_GROUP_REQUEST_TIMEOUT = 20.0
_MAX_PROFILE_CHARS = 12000
_SCENE_SUMMARY_KEYS = (
    'location', 'surroundings', 'user_position', 'character_position',
    'contact', 'interaction_mode', 'activity', 'time_of_day',
)
_GROUP_SUMMON_RE = re.compile(r'(?:叫|让).{0,15}(?:一起来|来接话|也说|也回答)', re.I)
_ESCALATE = 'escalate_to_deepseek'
_NEED_TYPES = ('memory', 'emotion', 'relationship', 'schedule', 'search', 'fact', 'math',
               'media', 'voice', 'scene_transition', 'long_text', 'instruction', 'other')
_TOOLS = [{
    'type': 'function',
    'function': {
        'name': _ESCALATE,
        'description': '请求需要资料、回忆、关系或情绪判断、真实动作、长文或外部工具时，调用此工具并省略正文。',
        'parameters': {'type': 'object', 'properties': {
            'need_type': {'type': 'string', 'enum': list(_NEED_TYPES)},
        }, 'required': ['need_type'], 'additionalProperties': False},
    },
}]
_CONFLICT_STAGES = {'broken_up', 'in_conflict', 'mutual_dislike', 'hurtful_dynamic'}
_EXPLICIT_RECALL_RE = re.compile(
    r'记得|记不记得|还记得|上次|上回|之前|以前|曾经|那次|那回|那天|那条|那个(?:约定|细节|时候|地方)|'
    r'当初|当年|后来|还留着|还放着|还压着|那时候|'
    r'\b(?:remember|last time|back then|that time|previously)\b',
    re.I,
)
_MEMORY_PARTICLE_SPLIT_RE = re.compile(
    r'[的了着过把被给让在是有不没很太都就也还又再才只最挺更真这那我你他她它咱谁哪啊吧吗嘛呢呀哦哟喔呗'
    r'\s，。！？、；：“”‘’（）()【】\[\]《》,.!?;:\'"~—\-…/\\]+'
)
_MEMORY_GENERIC_TERMS = frozenset({
    '今天', '明天', '昨天', '今晚', '昨晚', '早上', '晚上', '上午', '下午', '傍晚',
    '刚才', '刚刚', '现在', '时候', '时间', '一直', '已经', '开始', '继续', '结束',
    '这次', '上次', '一下', '一点', '一些', '一起', '一样', '一般', '一定', '有点',
    '觉得', '感觉', '感受', '知道', '明白', '意思', '以为', '希望', '想要', '喜欢',
    '可以', '可能', '应该', '需要', '必须', '不能', '不会', '没有', '不是', '不要',
    '不想', '不用', '怎么', '什么', '哪里', '这样', '那样', '这个', '那个', '这些',
    '那些', '这里', '那里', '自己', '我们', '你们', '他们', '她们', '大家', '别人',
    '对方', '东西', '事情', '地方', '问题', '情况', '样子', '心情', '心理', '状态',
    '身体', '动作', '声音', '说话', '告诉', '问问', '看看', '听听', '试试', '慢慢',
    '轻轻', '好好', '真的', '确实', '其实', '不过', '但是', '因为', '所以', '如果',
    '虽然', '还是', '或者', '然后', '接着', '而且', '只是', '就是', '出来', '进去',
    '回来', '过去', '起来', '下来', '过来', '上去', '当前', '前面', '后面', '里面',
    '外面', '旁边', '上面', '下面', '最近', '以后', '平时', '本来', '原来', '实在',
    '非常', '特别', '比较', '稍微', '挺好', '不错', '开心', '高兴', '舒服', '难受',
    '没事', '好的', '好吧', '行吧', '算了', '等等', '一步', '一次', '一遍', '一会',
    '用力', '轻点', '好像', '有点儿', '一点点', '为什么', '没关系', '一会儿',
    '休息', '休息一下', '有点累', '累了', '困了', '早安', '晚安', '你好', '谢谢',
    '辛苦', '聊天', '聊聊', '吃饭', '睡觉', '没事吧', '还好', '还行', '挺好',
    'the', 'and', 'for', 'that', 'this', 'with', 'from', 'have', 'just', 'like',
    'know', 'feel', 'want', 'think', 'today', 'about', 'really', 'would', 'could',
    'should', 'there', 'here', 'what', 'when', 'where', 'very', 'good', 'well',
    'okay', 'sure', 'yeah', 'hello', 'morning', 'night', 'please', 'thanks',
})
_MEMORY_GENERIC_CJK_RE = re.compile(
    '|'.join(re.escape(term) for term in sorted(
        (t for t in _MEMORY_GENERIC_TERMS if not t.isascii()), key=len, reverse=True
    ))
)
_ROUTE_RULES = {
    'schedule': r'提醒我|提醒一下我|闹钟|定时(?:发|提醒)|(?:到时|等会|记得).{0,10}(?:叫我|发消息|提醒)|帮我(?:安排|规划|排|定).{0,10}(?:行程|日程|计划)|\b(?:remind me|set (?:an? )?alarm|schedule (?:a )?reminder|plan my (?:day|schedule))\b',
    'live_fact': r'天气|气温|下雨|带伞|实时|今天.{0,8}(?:新闻|汇率|股价)|\b(?:weather|forecast|stock price|exchange rate|latest news)\b',
    'source': r'维基|小马百科|原著|官方设定|原版|原文|原句|歌词|逐字|一字不差|原封不动|\b(?:wiki|lyrics|canon|verbatim)\b',
    'precision': r'算一下|算一算|算出来|验算|精确计算|别估算|\d+(?:\.\d+)?\s*[+*/×÷−\-]\s*\d+|\b(?:calculate|compute|arithmetic)\b',
    'media': r'(?:发|给|找|搜|画|看|生成).{0,12}(?:图片|照片|图|壁纸|表情包|贴纸|自拍)|(?:图片|照片|表情包).{0,8}(?:发|找|搜)|\b(?:send|show|find|generate|draw)\b.{0,20}\b(?:image|picture|photo|sticker|gif|meme)\b',
    'voice': r'语音|录音|声音读|念给我听|读给我听|\b(?:voice (?:only|message|note)|audio|read (?:it )?aloud)\b',
    'lifecycle': r'复活|重生|灵魂|幽灵|(?:死|杀)(?:了|掉|你|我|亡)|自尽|自杀|\b(?:death|dead|died|kill|resurrect|ghost|spirit)\b',
    'random_event': r'骰[子盅点]|掷骰|随机|掷硬币|\b(?:roll|throw) (?:the |a )?(?:d\d+|dice|die)\b|\broll for\b',
    'memory_request': r'记住我|请记住|记下来|记一下|你还记得|以前那次|我们上次|我们以前|\b(?:do you remember|remember (?:that|this|when)|last time we)\b',
    'relationship_signal': r'同时欣赏好几个|排在.{0,6}后面|(?:一开始|本来|最初)最喜欢你.{0,28}(?:现在|后来|仔细想想).{0,14}最喜欢|忘了跟你说.{0,12}陪别人|临时陪别人|爽约|放我鸽子|鸽了你|别生气了|别在意了.{0,10}总行了吧|画大饼|能者多劳|荣誉称号|太[“"][^”"\n]{1,8}[”"]了|\b(?:second choice|you stood me up|favorite partner)\b',
    'delivery_request': r'不用回(?:复|我)?|别回(?:复|我)?|不许说话|保持沉默|闭嘴|停一下|结束聊天|写.{0,10}(?:长文|故事|文章|小说|剧本|报告|代码)|(?:换|改|用|说).{0,5}(?:英文|英语|日语|法语|中文)|\b(?:don.t reply|stop replying|switch to|write me a story|in English please)\b',
    'group': r'(?:叫|让).{0,15}(?:一起来|来接话|也说|也回答)|你们几个|你俩|回复.{0,12}和.{0,12}两(?:个|位)',
}
_COMPILED_RULES = {key: re.compile(pattern, re.I) for key, pattern in _ROUTE_RULES.items()}
_PROTOCOL = re.compile(r'<\s*/?\s*(?:[|｜]\s*)?(?:thought|think(?:ing)?|analysis|channel|tool[_. -]?(?:call|response)|(?:start|end)_of_turn)\b'
                       r'|[|｜]tool_call[|｜]|\bescalate_to_deepseek\b', re.I)
_FOREIGN_SCRIPT = re.compile(r'[\u3040-\u30ff\u0400-\u04ff\uac00-\ud7af\u0600-\u06ff\u0900-\u097f\u0e00-\u0e7f]')
_IM_BRACKET_SPAN_RE = re.compile(r'（([^（）\n]{2,})）|\(([^()\n]{2,})\)')
_IM_ACTION_CUE_RE = re.compile(
    r'微微|轻轻|缓缓|慢慢|默默|悄悄|突然|有些(?:惊讶|好奇|无奈|挑剔|害羞|犹豫|生气|不满|得意)|'
    r'侧过头|歪着头|歪头|低头|抬头|仰头|转过头|转头|回头|垂下|挑起|凑近|凑过去|凑过来|靠过去|直起腰|停下手|停下动作|'
    r'点点头|点头|摇摇头|摇头|叹了口气|叹气|轻笑|冷笑|嗤笑|微笑|苦笑|傻笑|笑着|笑了笑|撇嘴|鼓起脸|翻了个白眼|耸耸肩|摊手|摆摆手|哼了一声|'
    r'眨了眨|眨眼|睁大|眯起|瞪着|打量|注视|盯着|看着你|望着你|看向|'
    r'目光|眼神|视线|嘴角|唇角|眉头|眼帘|下巴|耳朵|尾巴|翅膀|前蹄|后蹄|蹄子|蹄尖|坐姿|站姿|神情|表情|'
    r'语气(?:平稳|柔和|轻快|平静|冷淡|严肃|认真|敷衍)|声音(?:很轻|柔和|低沉|响亮|微弱)|压低声音|小声说|轻声说|'
    r'趴在|坐在|站在|靠在|倚在|走过来|走过去|转身|跑过来|跳了一下|跳起来|蹦了一下|甩了甩|晃了晃|拍了拍|拍手|挥了挥|挥手|抱起|抱住|搂住|拉了拉|拽了拽|蹭了蹭|捂嘴|托腮|叉腰|交叉双臂|双手|'
    r'\b(?:smiles?|sighs?|nods?|shrugs?|laughs?|grins?|frowns?|looks?\s+at|tilts?\s+head)\b',
    re.I,
)
_PROFILE_SPECIES_LINE_RE = re.compile(r'^种族[：:][ \t]*(.+)$', re.MULTILINE)
_PROFILE_PERSONALITY_LINE_RE = re.compile(r'^性格[：:][ \t]*(.+)$', re.MULTILINE)
_LACONIC_CUE_RE = re.compile(r'寡言|少言|话少|沉默寡言|言简意赅|惜字如金|\b(?:laconic|terse|taciturn|few words)\b', re.I)
_ASSISTANT_ROLE_RE = re.compile(
    r'通用助手|个人.{0,6}助手|效率.{0,6}助手|知识助手|AI助手|人工智能助手|私人秘书|私人管家|专业顾问|心理咨询师|'
    r'\b(?:ai assistant|personal assistant|general assistant|butler|secretary|therapist)\b',
    re.I,
)
_MODERN_WORLD_RE = re.compile(r'现代科技|现代社会|智能手机|互联网|电脑|现代.{0,4}(?:人类|世界|助手)', re.I)
_EQUESTRIA_SPECIES_RE = re.compile(r'陆马|独角兽|飞马|天角兽|斑马|混沌生物|小马|^龙$|\b(?:earth pony|unicorn|pegasus|alicorn|zebra|pony|dragon)\b', re.I)
_SYSTEM = (
    '你扮演资料中指定的角色，用该角色的第一人称与用户聊天，一切身份、态度、世界观与职责严格以角色资料为准。优先遵守当前关系边界、对话世界与用户偏好。\n'
    '【角色立场】\n'
    '- 若角色资料明确设定为通用助手、秘书、管家、顾问、导师或现代专业人士，则完全按资料履行助人、规划日程与专业解答职责。\n'
    '- 否则角色是独立个体，绝不退化为AI助手、管家或心理咨询师：面对偷懒使唤按真实脾气拒绝/吐槽/让对方自己来，不默认包办也不转成远程安排；用户说“算了不提了/没事”就干脆翻篇，严禁追加“随时倾诉/随时倾听/想说再告诉我”；被轻视爱好时直接表态，不套“各有各的好”式端水；普通闲聊（如喝冰水发呆）顺着自己生活口吻接话，严禁抛“是A还是B？”式二选一追问、鸡汤或无端健康说教。\n'
    '【世界观与体态】\n'
    '- 若资料属现代世界或现代知识助手则自然用现代知识；若锚点标明非现代小马国世界，对手机/刷手机/屏幕/App/外卖及现代学术词（如贝叶斯、量子纠缠）绝不顺嘴当日常谈论，也不科普解释，只自然流露陌生、好奇或略过。\n'
    '- 寡言、冷淡、害羞或直率角色严格保持1–2句简短利落，不注水客套；无翼角色不说“飞过去”，小马四蹄无手指。\n'
    '【格式与归属】\n'
    '- 分清说话者与归属（我=角色，你=用户，第三者用名字）；沿用已确认场景与动作，避免复用提示中的动作。\n'
    '- 对话世界为 instant_messaging 时，只输出角色直接打出的纯聊天文字，严格禁止任何（...）或(...)动作、神态、心理旁白括号，且只回应用户描述的场景；未确认在场或亲历时不声称亲见或参与。虚拟场景可写符合身体的简短动作。\n'
    '- 直接输出1–2段简短可见回复（段间空一行），绝不输出“思考：”或任何内部思考/标题/JSON，不编造旧事、事实或真实动作。\n'
    '- 涉及回忆核验、关系转折、未消退情绪、外部资料或动作、图片、语音、多角色、指令、场景切换、长文，或当前材料无法稳妥完成时，只调用 escalate_to_deepseek，正文留空。'
)


@dataclass(frozen=True)
class FastPathResult:
    envelope: str
    bubble_count: int
    interaction_mode: str


def enabled() -> bool:
    return os.getenv('PONYCHAT_12B_FAST_PATH_ENABLED', '1') == '1'


def thinking_request_options() -> dict:
    thinking = os.getenv('PONYCHAT_12B_FAST_PATH_THINKING', '1') == '1'
    options = {'chat_template_kwargs': {'enable_thinking': thinking}}
    if thinking:
        try:
            budget = int(os.getenv('PONYCHAT_12B_FAST_PATH_THINKING_BUDGET', str(DEFAULT_THINKING_BUDGET)))
        except ValueError:
            budget = DEFAULT_THINKING_BUDGET
        budget = min(512, max(1, budget))
        options.update(reasoning_budget_tokens=budget, max_tokens=budget + _MIN_REPLY_TOKENS)
    else:
        options['max_tokens'] = _MIN_REPLY_TOKENS
    return options


def _compact_user_profile(context: dict) -> dict:
    raw = context.get('user_profile')
    if not isinstance(raw, dict):
        return {}
    return {key: raw[key] for key in _USER_PROFILE_BASIC_KEYS if raw.get(key)}


def _compact_character_anchors(context: dict) -> dict:
    meta = context.get('character_cognitive_meta')
    profile = context.get('character_profile')
    profile_text = profile if isinstance(profile, str) else ''
    species = str(meta.get('species') or '').strip() if isinstance(meta, dict) else ''
    if not species and profile_text:
        match = _PROFILE_SPECIES_LINE_RE.search(profile_text)
        if match:
            species = match.group(1).strip()
    personality = ''
    if profile_text:
        match = _PROFILE_PERSONALITY_LINE_RE.search(profile_text)
        if match:
            personality = match.group(1).strip()[:80]
    anchors: dict[str, str] = {}
    is_assistant = bool(_ASSISTANT_ROLE_RE.search(profile_text))
    is_modern = bool(_MODERN_WORLD_RE.search(profile_text))
    if species:
        anchors['物种'] = species
        low = species.lower()
        has_wings = any(token in species for token in ('飞马', '天角兽')) or any(token in low for token in ('pegasus', 'alicorn'))
        if not has_wings and (any(token in species for token in ('陆马', '斑马')) or any(token in low for token in ('earth pony', 'zebra'))):
            anchors['体态边界'] = '无翅膀不会飞，四蹄无手指，不说“飞过去”'
        elif not has_wings and ('独角兽' in species or 'unicorn' in low):
            anchors['体态边界'] = '独角兽无翅膀不会飞，四蹄无手指，不说“飞过去”'
        elif has_wings or '小马' in species or 'pony' in low:
            anchors['体态边界'] = '四蹄无手指'
        if not is_assistant and not is_modern and _EQUESTRIA_SPECIES_RE.search(species):
            anchors['世界观边界'] = '小马国非现代世界：不懂手机/刷手机/屏幕/App及现代学术术语，绝不顺嘴当日常谈论或科普，遇陌生词只自然疑惑或略过'
    if personality:
        anchors['性格锚点'] = personality
        if _LACONIC_CUE_RE.search(personality):
            anchors['表达节奏'] = '极简寡言（1–2句即停，切忌长篇客套）'
    if not is_assistant and (species or personality):
        anchors['互动立场'] = '独立个体（非助手/管家/咨询师）：可拒绝使唤、不加“随时倾诉/倾听”尾句、不抛“是A还是B？”二选一盘问'
    return anchors


def _has_im_action_bracket_leak(output: str) -> bool:
    if not isinstance(output, str) or not output.strip():
        return False
    for match in _IM_BRACKET_SPAN_RE.finditer(output):
        inner = (match.group(1) or match.group(2) or '').strip()
        if inner and _IM_ACTION_CUE_RE.search(inner):
            return True
    return False


def _looks_like_untagged_english_cot(output: str, stray_words) -> bool:
    if len(stray_words or ()) >= 6:
        return True
    return bool(isinstance(output, str) and _UNTAGGED_COT_MARKER.search(output))


def _participant_name_terms(context: dict) -> set[str]:
    terms: set[str] = set()
    sources = list(_profile_name_sources(context.get('character_profile')))
    user_name = _compact_user_profile(context).get('display_name')
    if user_name:
        sources.append(str(user_name))
    for raw in sources:
        norm = unicodedata.normalize('NFKC', str(raw or '')).strip().lower()
        if not norm:
            continue
        terms.add(norm)
        for seg in re.findall(r'[\u3400-\u9fff]{2,}|[a-z0-9]{2,}', norm):
            terms.add(seg)
            if not seg.isascii() and len(seg) >= 3:
                for size in (3, 2):
                    for i in range(len(seg) - size + 1):
                        terms.add(seg[i:i + size])
    return terms


def _specific_memory_terms(text: str, excluded: set[str]) -> tuple[list[str], list[str]]:
    """Extract (long_terms, short_terms) filtering particles, generic filler, and participant names."""
    norm = unicodedata.normalize('NFKC', str(text or '')).lower()
    norm = _MEMORY_GENERIC_CJK_RE.sub(' ', norm)
    long_terms: dict[str, None] = {}
    short_terms: dict[str, None] = {}
    for chunk in _MEMORY_PARTICLE_SPLIT_RE.split(norm):
        chunk = chunk.strip()
        if not chunk:
            continue
        for seg in re.findall(r'[\u3400-\u9fff]{2,}|[a-z0-9]{3,}', chunk):
            if seg.isdecimal() or seg in _MEMORY_GENERIC_TERMS or seg in excluded:
                continue
            if seg.isascii():
                if len(seg) >= 4:
                    long_terms.setdefault(seg, None)
                else:
                    short_terms.setdefault(seg, None)
                continue
            if len(seg) >= 3:
                long_terms.setdefault(seg, None)
                for i in range(len(seg) - 2):
                    tri = seg[i:i + 3]
                    if tri not in _MEMORY_GENERIC_TERMS and tri not in excluded:
                        long_terms.setdefault(tri, None)
            for i in range(len(seg) - 1):
                bi = seg[i:i + 2]
                if bi not in _MEMORY_GENERIC_TERMS and bi not in excluded:
                    short_terms.setdefault(bi, None)
    return list(long_terms), list(short_terms)


def _match_texts(entries, *, is_history: bool) -> list[str]:
    texts = []
    for item in entries or ():
        if not isinstance(item, dict):
            continue
        if is_history and isinstance(item.get('messages'), list):
            joined = '\n'.join(str(m.get('content') or '') for m in item['messages'] if isinstance(m, dict))
            if joined.strip():
                texts.append(joined.lower())
            continue
        body = str(item.get('content') or item.get('text') or '').strip()
        if body:
            texts.append(body.lower())
    return texts


def _distinct_hit_count(terms: list[str], target: str, *, recent_text: str) -> int:
    """Count non-overlapping matched terms in target that are not already active in recent turns."""
    hits: list[str] = []
    for term in terms:
        if term in target and term not in recent_text:
            if not any(term in prev or prev in term for prev in hits):
                hits.append(term)
    return len(hits)


def _has_strong_memory_hit(text: str, context: dict) -> bool:
    """Escalate on explicit recall cues or high-specificity novel continuity matches."""
    memory_matches = context.get('continuity_memory_matches') or []
    history_matches = context.get('continuity_history_matches') or []
    if not memory_matches and not history_matches:
        return False
    if _EXPLICIT_RECALL_RE.search(text or ''):
        return True
    excluded = _participant_name_terms(context)
    long_terms, short_terms = _specific_memory_terms(text, excluded)
    if not long_terms and not short_terms:
        return False
    recent_rows = (context.get('recent_raw_messages') or [])[-8:]
    recent_text = '\n'.join(str(r.get('content') or '').lower() for r in recent_rows if isinstance(r, dict))

    for body in _match_texts(memory_matches, is_history=False):
        if any(term in body and term not in recent_text for term in long_terms):
            return True
        if _distinct_hit_count(short_terms, body, recent_text=recent_text) >= 2:
            return True

    for body in _match_texts(history_matches, is_history=True):
        if any(term in body and term not in recent_text for term in long_terms):
            return True
        if _distinct_hit_count(short_terms, body, recent_text=recent_text) >= 2:
            return True

    return False


def _is_temp_group_turn(context: dict, request=None) -> bool:
    if getattr(request, 'reply_character_ids', None):
        return False
    group_chat = context.get('group_chat')
    return bool(
        getattr(request, '_normal_temp_group_auto_continue', False)
        or getattr(request, '_temp_group_active_for_turn', False)
        or (isinstance(group_chat, dict) and group_chat.get('temp_group_active'))
    )


def _active_temp_group(context: dict) -> dict | None:
    group_chat = context.get('group_chat')
    if isinstance(group_chat, dict) and group_chat.get('temp_group_active'):
        return group_chat
    return None


def _compact_scene_for_group_fast_path(current_scene) -> dict | None:
    if not isinstance(current_scene, dict):
        return None
    fields = current_scene.get('fields')
    if not isinstance(fields, dict):
        return current_scene
    summary = {}
    for key in _SCENE_SUMMARY_KEYS:
        item = fields.get(key)
        val = item.get('value') if isinstance(item, dict) else item
        if isinstance(val, str) and val.strip():
            summary[key] = val.strip()[:400]
    return summary or None


def _format_group_recent_turns(context: dict, group_chat: dict) -> list[dict[str, str]]:
    main_info = group_chat.get('main_character') or {}
    speaker_info = group_chat.get('current_speaker') or {}
    main_id = str(main_info.get('id') or '').strip()
    main_name = str(main_info.get('name') or main_id).strip()
    speaker_id = str(speaker_info.get('id') or '').strip()
    raw_source = group_chat.get('chronological_messages')
    if not isinstance(raw_source, list) or not raw_source:
        raw_source = context.get('recent_raw_messages') or []
    filtered = filter_non_thought_messages(
        raw_source,
        main_character_id=main_id,
        main_name=main_name,
        limit=12,
    )
    turns: list[dict[str, str]] = []
    for row in filtered:
        content = str(row.get('content') or '')[:700]
        if not content:
            continue
        if row['role'] == 'assistant':
            sid = str(row.get('speaker_id') or '').strip()
            sname = str(row.get('speaker_name') or '').strip()
            if sname and (not speaker_id or sid != speaker_id):
                content = f'[发言者：{sname}] {content}'
        turns.append({'role': row['role'], 'content': content})
    return turns


def pre_escalation_reason(context: dict, text: str, *, delivery: dict, request=None,
                          business_tools=None, source_copy=False, speaker=None) -> str | None:
    is_temp_group = _is_temp_group_turn(context, request)
    is_auto_continue = bool(
        getattr(request, '_normal_temp_group_auto_continue', False)
        or (isinstance(context.get('group_chat'), dict) and context['group_chat'].get('auto_continue'))
    )
    if _has_strong_memory_hit(text, context):
        return 'memory_hit'
    carryover = context.get('recent_emotional_carryover') or {}
    if carryover.get('unresolved') is True:
        # autonomous_service already filters this record against its age window.
        emotion = str(carryover.get('emotion') or '').strip()
        inner_stance = str(carryover.get('inner_stance') or '').strip()
        if not emotion and not inner_stance:
            return 'emotion_carryover'
        from .autonomous_normal import is_unresolved_emotional_state
        if is_unresolved_emotional_state(emotion, inner_stance):
            return 'emotion_carryover'
    state = context.get('relationship_state') or context.get('relationship_context') or {}
    if state.get('relationship_stage') in _CONFLICT_STAGES or state.get('user_pressure_level') == 'high':
        return 'relationship_state'
    from .expression_core_bootstrap import relationship_skill_needed, strict_expression_skills
    if relationship_skill_needed(text, {}):
        return 'relationship_signal'
    skills = strict_expression_skills(context, text, mode=interaction_modes.previous_mode(context))
    if 'intimacy_expression' in skills or 'speech' in skills:
        return 'expression_constraint'
    constraints = context.get('reply_constraints') or {}
    if (constraints.get('system_instruction') or context.get('description_shortcut_contract')
            or context.get('story_shortcut_contract') or context.get('internal_task')):
        return 'instruction'
    if (getattr(business_tools, 'death_expected', False) or getattr(request, '_normal_dead_spirit_reply', False)
            or getattr(request, '_normal_internal_proactive_trigger', False)):
        return 'lifecycle'
    if getattr(request, 'reply_character_ids', None):
        return 'group'
    if not is_temp_group and (
            getattr(request, '_normal_speaker_is_guest', False)
            or getattr(request, 'reply_character_id', None) or context.get('group_chat')
            or any(row.get('speaker_character_id') not in (None, '', speaker)
                   for row in context.get('recent_raw_messages', []) if row.get('role') == 'assistant')):
        return 'group'
    batch = context.get('current_user_batch') or []
    if context.get('current_images_available') or any(row.get('attachments') for row in batch):
        return 'media'
    if any(row.get('quoted_message') for row in batch):
        return 'quoted_message'
    if delivery.get('voice_reply') or getattr(business_tools, 'reminder_expected', False):
        return 'voice' if delivery.get('voice_reply') else 'schedule'
    if source_copy:
        return 'source'
    if explicit_search(text):
        return 'search'
    for reason, pattern in _COMPILED_RULES.items():
        if reason == 'group' and is_temp_group:
            if is_auto_continue or not _GROUP_SUMMON_RE.search(text or ''):
                continue
        if pattern.search(text):
            return reason
    if constraints.get('required_bubble_count') is not None or constraints.get('required_sentence_count'):
        return 'format'
    has_group_history = is_auto_continue and bool(context.get('recent_raw_messages'))
    if ((not text.strip() and not has_group_history) or len(text) > 360
            or (len(batch) > 2 and not is_auto_continue)
            or (context.get('expression_context') or {}).get('user_sticker_reaction')):
        return 'complex_input'
    if (_FOREIGN_SCRIPT.search(text) or delivery.get('previous_reply_language') not in (None, 'Chinese', 'English')
            or (not delivery.get('has_language_history') and re.search(r'[A-Za-z]', text)
                and not re.search(r'[\u3400-\u9fff]', text) and infer_legacy_language(text) is None)):
        return 'language'
    return None


def _build_request(context, profile, text, delivery, preferences):
    group_chat = _active_temp_group(context)
    options = thinking_request_options()
    mode = interaction_modes.previous_mode(context)
    # Stick to an established output language. On a fresh dialogue infer it from the user's text.
    language = (delivery.get('previous_reply_language') if delivery.get('has_language_history')
                else infer_legacy_language(text)) or 'Chinese'
    user_profile = _compact_user_profile(context)
    character_anchors = _compact_character_anchors(context)
    character_name = _profile_character_name(context.get('character_profile'))
    user_name = user_profile.get('display_name')

    if group_chat is None:
        system = _SYSTEM
        if options['chat_template_kwargs']['enable_thinking']:
            system += '内部思考最多两句，简短确认情绪、主客体和边界后立即作答。'
        system += writer_punctuation_instruction(dash_policy(context, preferences))
        participants = {
            'user': {'reference': '用户', **({'display_name': user_name} if user_name else {})},
            'assistant': {'reference': '角色', **({'display_name': character_name} if character_name else {})},
        }
        material = {
            '角色资料': profile,
            **({'角色体态与节奏锚点': character_anchors} if character_anchors else {}),
            **({'用户资料': user_profile} if user_profile else {}),
            '参与者': participants,
            '用户偏好': preferences,
            '角色所处环境': context.get('environment'),
            '语言': language,
            '语言风格': context.get('response_style_guidance'),
            '对话世界': mode,
            '关系边界': context.get('relationship_execution_contract'),
            '已确认场景': context.get('current_scene'),
            '避免重复的动作': _extract_overused_action_cues(context),
            '近期对话': [{'role': row['role'], 'content': str(row.get('content') or '')[:700]}
                        for row in context['recent_raw_messages'][-12:]],
            '当前用户消息': text,
        }
        payload = {
            'model': MODEL, 'messages': [{'role': 'system', 'content': system},
                {'role': 'user', 'content': json.dumps(material, ensure_ascii=False)}],
            'tools': _TOOLS, 'tool_choice': 'auto',
            'temperature': 0.55, 'top_p': 0.92, 'top_k': 40, **options,
            **({'min_p': DEFAULT_MIN_P} if DEFAULT_MIN_P is not None else {}),
            **({'repeat_penalty': DEFAULT_REPEAT_PENALTY} if DEFAULT_REPEAT_PENALTY is not None else {}),
        }
        return payload, mode, language

    # Temporary group chat fast path
    if options['chat_template_kwargs']['enable_thinking']:
        options = {**options, 'max_tokens': int(options.get('reasoning_budget_tokens', DEFAULT_THINKING_BUDGET)) + _GROUP_MIN_REPLY_TOKENS}
    else:
        options = {**options, 'max_tokens': _GROUP_MIN_REPLY_TOKENS}

    speaker_info = group_chat.get('current_speaker') or {}
    speaker_name = str(speaker_info.get('name') or character_name or '').strip() or character_name
    system = TEMP_GROUP_FAST_PATH_SYSTEM
    if options['chat_template_kwargs']['enable_thinking']:
        system += '\n' + TEMP_GROUP_FAST_PATH_THINKING_NOTE
    system += '\n' + writer_punctuation_instruction(dash_policy(context, preferences))
    system += '\n\n' + GROUP_CHAT_WRITING
    if mode == 'instant_messaging':
        system += '\n\n' + TEMP_GROUP_FAST_PATH_IM_RULE
    else:
        system += '\n\n' + ROLEPLAY_WRITING
    if isinstance(group_chat.get('cut_in'), dict):
        system += '\n\n' + TEMP_GROUP_WRITER_CUT_IN_NOTE

    participants = {
        'user': {'reference': '用户', **({'display_name': user_name} if user_name else {})},
        'assistant': {'reference': '角色', **({'display_name': speaker_name} if speaker_name else {})},
    }
    group_payload = {
        k: v for k, v in group_chat.items()
        if k not in {'chronological_messages', 'latest_is_user', 'temp_group_active'} and v is not None
    }
    recent_turns = _format_group_recent_turns(context, group_chat)
    is_auto_continue = bool(group_chat.get('auto_continue'))
    latest_is_user = bool(group_chat.get('latest_is_user', not is_auto_continue))
    cut_in = group_chat.get('cut_in') if isinstance(group_chat.get('cut_in'), dict) else None
    task_note = None
    if cut_in:
        task_note = TEMP_GROUP_FAST_PATH_CUT_IN_TASK.format(
            interrupted_speaker=str(cut_in.get('interrupted_speaker') or '').strip() or '对方',
            cut_in_hook=str(cut_in.get('hook') or '').strip() or '刚才的话',
            speaker_name=speaker_name or '当前角色',
        )
    elif is_auto_continue:
        last_sp = group_chat.get('last_speaker') or {}
        last_name = str(last_sp.get('name') or last_sp.get('id') or '').strip() or '另一位角色'
        task_note = TEMP_GROUP_FAST_PATH_AUTO_CONTINUE_TASK.format(
            last_speaker=last_name,
            speaker_name=speaker_name or '当前角色',
        )
    elif latest_is_user and recent_turns and recent_turns[-1]['role'] == 'user' and recent_turns[-1]['content'].strip() == str(text or '').strip():
        recent_turns = recent_turns[:-1]

    material = {
        '角色资料': profile,
        **({'角色体态与节奏锚点': character_anchors} if character_anchors else {}),
        **({'用户资料': user_profile} if user_profile else {}),
        '参与者': participants,
        'group_chat': group_payload,
        '用户偏好': preferences,
        '语言': language,
        '语言风格': context.get('response_style_guidance'),
        '对话世界': mode,
        '关系边界': context.get('relationship_execution_contract'),
        '已确认场景': _compact_scene_for_group_fast_path(context.get('current_scene')),
        '避免重复的动作': _extract_overused_action_cues(context),
        '近期对话': recent_turns,
        **({'当前群聊任务': task_note} if task_note else {'当前用户消息': text}),
    }
    payload = {
        'model': MODEL, 'messages': [{'role': 'system', 'content': system},
            {'role': 'user', 'content': json.dumps(material, ensure_ascii=False)}],
        'tools': _TOOLS, 'tool_choice': 'auto',
        'temperature': 0.62, 'top_p': 0.92, 'top_k': 40, **options,
        **({'min_p': DEFAULT_MIN_P} if DEFAULT_MIN_P is not None else {}),
        **({'repeat_penalty': DEFAULT_REPEAT_PENALTY} if DEFAULT_REPEAT_PENALTY is not None else {}),
    }
    return payload, mode, language


async def _repair_fast_path_stray_english(
    data: dict,
    *,
    allowed_words: set[str],
    speaker_name: str,
    mode: str,
    timeout_seconds: float,
) -> tuple[dict, int]:
    """Attempt lightweight single-bubble stray English rewrite on Chinese group fast-path turns."""
    repaired = 0
    started = time.monotonic()
    bubbles = data.get('bubbles') or []
    if not isinstance(bubbles, list):
        return data, 0
    new_bubbles = [dict(b) for b in bubbles]
    async with httpx.AsyncClient(timeout=max(1.0, timeout_seconds), trust_env=False) as client:
        for idx, bubble in enumerate(new_bubbles):
            if repaired >= 2:
                break
            parts = bubble.get('parts') or ()
            if not parts or not isinstance(parts[0], dict):
                continue
            orig_text = str(parts[0].get('text') or '')
            leaked = _stray_english_in_text(orig_text, verbatim=(), allowed=allowed_words)
            if not leaked:
                continue
            remaining = timeout_seconds - (time.monotonic() - started)
            if remaining <= 0.5:
                break
            repair_payload = {
                'model': MODEL,
                'messages': [
                    {'role': 'system', 'content': TEMP_GROUP_FAST_PATH_STRAY_EN_REPAIR_SYSTEM.format(
                        character_name=speaker_name or '当前角色',
                    )},
                    {'role': 'user', 'content': json.dumps({
                        'original_bubble': orig_text,
                        'stray_words_to_replace': leaked[:8],
                    }, ensure_ascii=False)},
                ],
                'chat_template_kwargs': {'enable_thinking': False},
                'temperature': 0.25,
                'top_p': 0.9,
                'max_tokens': 320,
            }
            try:
                resp = await asyncio.wait_for(client.post(ENDPOINT, json=repair_payload), remaining)
                resp.raise_for_status()
                cand = (resp.json()['choices'][0]['message'].get('content') or '').strip()
                cand = _SPEAKER_PREFIX_RE.sub('', cand).strip()
            except Exception:
                continue
            if not cand or _PROTOCOL.search(cand) or re.search(r'https?://', cand, re.I):
                continue
            if mode == 'instant_messaging' and _has_im_action_bracket_leak(cand):
                continue
            cand_leaked = _stray_english_in_text(cand, verbatim=(), allowed=allowed_words)
            if len(cand_leaked) < len(leaked):
                new_parts = [dict(p) for p in parts]
                new_parts[0]['text'] = cand
                new_bubbles[idx] = {**bubble, 'parts': new_parts}
                repaired += 1
    if repaired:
        return {**data, 'bubbles': new_bubbles}, repaired
    return data, 0


def _thinking_tokens(reply: dict, reasoning: str) -> int:
    if not reasoning:
        return 0
    usage = reply.get('usage') or {}
    details = usage.get('completion_tokens_details') or {}
    timings = reply.get('timings') or {}
    for candidate in (
        details.get('reasoning_tokens'),
        usage.get('reasoning_tokens'),
        timings.get('reasoning_n'),
        timings.get('reasoning_tokens'),
    ):
        if type(candidate) is int and candidate >= 0:
            return candidate
    return max(1, round(len(reasoning) / 3.5))


def _tool_need(calls: list) -> str:
    try:
        function = calls[0]['function']
        need = json.loads(function['arguments']).get('need_type')
        if function['name'] == _ESCALATE and need in _NEED_TYPES:
            return need
    except (IndexError, KeyError, TypeError, ValueError, AttributeError):
        pass
    return 'other'


async def run_fast_reply(context, text, *, delivery, preferences, trace, write, timeout_seconds=None):
    """Return a validated envelope or leave the ordinary chain to handle delivery."""
    started = time.monotonic()
    trace.update(route_path='fallback_dual', thinking_tokens=0, thinking_chars=0, gemma_perf={})
    profile = _sanitize_profile_for_expression(context['character_profile']) or ''
    group_chat = _active_temp_group(context)
    is_group = group_chat is not None
    try:
        if len(profile) > _MAX_PROFILE_CHARS:
            trace.update(route_path='pre_escalate:profile_size')
            return None
        payload, mode, language = _build_request(context, profile, text, delivery, preferences)
        base_timeout = _GROUP_REQUEST_TIMEOUT if is_group else _REQUEST_TIMEOUT
        timeout = min(base_timeout, timeout_seconds) if timeout_seconds is not None else base_timeout
        if timeout <= 0:
            raise asyncio.TimeoutError
        trace['attempted'] = True
        async with httpx.AsyncClient(timeout=timeout, trust_env=False) as client:
            response = await asyncio.wait_for(client.post(ENDPOINT, json=payload), timeout)
            response.raise_for_status()
            reply = response.json()
            choice = reply['choices'][0]
            message = choice['message']
            reasoning = message.get('reasoning_content') or ''
            trace.update(thinking_chars=len(reasoning),
                         thinking_tokens=_thinking_tokens(reply, reasoning),
                         gemma_perf=reply.get('timings') or {},
                         usage={key: value for key, value in (reply.get('usage') or {}).items()
                                if key in {'prompt_tokens', 'completion_tokens'} and type(value) is int})
        output = message.get('content') or ''
        calls = message.get('tool_calls')
        if calls or choice.get('finish_reason') == 'tool_calls':
            trace.update(route_path=f'tool_escalate:{_tool_need(calls or [])}', tool_body_present=bool(isinstance(output, str) and output.strip()))
            return None
        if is_group and isinstance(output, str) and output:
            output = _SPEAKER_PREFIX_RE.sub('', output).strip()
        if (choice.get('finish_reason') != 'stop' or not isinstance(output, str) or not output.strip()
                or _PROTOCOL.search(output) or re.search(r'https?://', output, re.I)):
            trace['fallback_reason'] = 'invalid_model_output'
            return None
        if mode == 'instant_messaging' and _has_im_action_bracket_leak(output):
            _logger.warning('Fast path 12B output triggered im_action_bracket_leak fallback')
            trace['fallback_reason'] = 'im_action_bracket_leak'
            return None
        data, _ = _with_model_text({
            'voice_reply': {'enabled': False, 'continuation_enabled': False, 'reason': 'ordinary_text'},
            'reply_language': {'language': language, 'continuation_language': language, 'reason': 'conversation_language'},
        }, output, kind='speech', expected_count=None, ascii_action_suffixes=(), verbatim=())
        raw = json.dumps(data, ensure_ascii=False)
        delivery_metadata(raw)
        envelope, count = reply_envelope(raw, preserve_text=True)
        max_bubbles = _GROUP_MAX_BUBBLES if is_group else 3
        max_chars = _GROUP_MAX_OUTPUT_CHARS if is_group else 600
        if not 1 <= count <= max_bubbles or len(output) > max_chars:
            trace['fallback_reason'] = 'outside_reply_scope'
            return None
        user_profile = _compact_user_profile(context)
        group_name_sources: list[str] = []
        if is_group:
            for p in (group_chat.get('participants') or ()):
                if isinstance(p, dict) and p.get('name'):
                    group_name_sources.append(str(p['name']))
            for info_key in ('current_speaker', 'main_character'):
                info = group_chat.get(info_key)
                if isinstance(info, dict) and info.get('name'):
                    group_name_sources.append(str(info['name']))
        allowed_sources = (
            *_profile_name_sources(context['character_profile']),
            *(str(v) for v in user_profile.values()),
            *group_name_sources,
            text,
        )
        words = stray_semantic_english_words(
            envelope, reply_language=data['reply_language'], verbatim=(),
            allowed_sources=allowed_sources,
        )
        is_chinese = str(language or '').strip().lower() in _CHINESE_LANG_NAMES
        if is_chinese and _looks_like_untagged_english_cot(output, words):
            _logger.warning(
                'Fast path 12B output triggered untagged_cot_leak fallback (stray_words=%d): %r',
                len(words), words[:8],
            )
            trace['fallback_reason'] = 'untagged_cot_leak'
            return None
        batch = context.get('current_user_batch') or []
        if pony_hand_anatomy_violation(envelope, character_profile=context['character_profile'],
                                        verbatim=(), user_rows=batch):
            await write('GEMMA_RENDER_NOTICE', {
                'kind': 'gemma_render_notice', 'reason': 'pony_hand_anatomy', 'model': MODEL, 'attempt': 1,
            })
        if words:
            await write('GEMMA_RENDER_NOTICE', {
                'kind': 'gemma_render_notice', 'reason': 'stray_semantic_english', 'model': MODEL,
                'attempt': 1, 'words': words[:8],
            })
            if is_group and is_chinese:
                remaining_repair = min(4.0, (timeout_seconds - (time.monotonic() - started)) if timeout_seconds is not None else 4.0)
                if remaining_repair > 0.6:
                    speaker_name = str(
                        (group_chat.get('current_speaker') or {}).get('name')
                        or _profile_character_name(context.get('character_profile'))
                        or ''
                    ).strip()
                    repaired_data, repaired_cnt = await _repair_fast_path_stray_english(
                        data,
                        allowed_words=_allowed_english_words(allowed_sources),
                        speaker_name=speaker_name,
                        mode=mode,
                        timeout_seconds=remaining_repair,
                    )
                    if repaired_cnt > 0:
                        repaired_raw = json.dumps(repaired_data, ensure_ascii=False)
                        delivery_metadata(repaired_raw)
                        envelope, count = reply_envelope(repaired_raw, preserve_text=True)
                        trace['stray_en_repaired'] = repaired_cnt
        trace['route_path'] = 'fast_path_12b'
        return FastPathResult(envelope, count, mode)
    except (httpx.HTTPError, asyncio.TimeoutError, ValueError, KeyError, TypeError, IndexError, AttributeError) as exc:
        trace.update(fallback_reason=type(exc).__name__)
        return None
    finally:
        trace['elapsed_ms'] = round((time.monotonic() - started) * 1000)
