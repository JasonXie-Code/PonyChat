"""Content rules shared by normal chat and its background memory workers."""
import re

_EXPRESSION_DIRECTIVE = re.compile(
    r'(?:重写|重来|改写|重生成|重新(?:生成|写|回复))(?:同一|刚才|上|这|那|个|一|完)?'
    r'(?:那|这|一|个|刚才)?(?:段|条|回合|次回复|消息)|重写回合|别写进戏里|不要写进戏里|'
    r'(?:回复|气泡|台词|描写|心理活动|旁白).{0,16}(?:别|不要|不用|不加|去掉|只留|只用|更短|短些|短一点|'
    r'分成|改成|保持|限制|用中文|用英文|用第一人称|用第三人称)|'
    r'(?:别|不要|不用|不加|去掉|去除|只留|限制|才可以用|才能用|只用).{0,5}'
    r'(?:引号|括号|[\d一二三四五六七八九十]+个?气泡|emoji\b|表情符号|英文单词)|'
    r'(?:use|avoid|remove|drop|no)\s+(?:the\s+)?(?:quotation marks|parentheses|emojis?)\b|'
    r'(?:rewrite|regenerate)\s+(?:that|this|the (?:last|previous))\s+(?:reply|paragraph|message|turn)\b|'
    r'(?:keep|make)\s+(?:your|the|this)\s+(?:reply|responses?)\s+(?:short|shorter)\b',
    re.IGNORECASE,
)
MEMORY_EXPRESSION_RULE = (
    '回复重写、气泡数、标点/引号、语言、Emoji、台词或心理描写格式等输出指令及执行过程属于表达偏好 '
    'personal_preferences。跳过这些内容及围绕写作过程展开的交谈，即使用户说以后都这样或要求记住；'
    '同一条里有独立的生活事实或关系事件时，仅保存有依据的生活事实或关系事件。'
)


def contains_expression_directive(content):
    return bool(_EXPRESSION_DIRECTIVE.search(content))


def only_expression_directive(content):
    # Mixed requests can still contain an independently rememberable fact.
    clauses = re.split(r'[,，。！？!?；;\n]+', content)
    clauses = [re.sub(r'^(?:请)?(?:记住|记下来|记一下)[：: ]*', '', clause.strip()) for clause in clauses]
    return any(clauses) and all(contains_expression_directive(clause) for clause in clauses if clause)


def is_character_memory(content):
    unquoted = re.sub(r'“[^”]*”|「[^」]*」|『[^』]*』|"[^"]*"', '', content)
    if re.search(r'(?:用户|角色)(?:说|让|问|想|希望|认为|表示|喜欢|决定|感到|正在|在|已|的)|'
                 r'\b(?:the\s+)?(?:user|character)\s+(?:said|asked|wanted|likes?|felt|has|expects?)\b',
                 unquoted, re.IGNORECASE):
        return False
    return bool(re.search(r'(?<!自)我|\b(?:I|me|my|mine|myself)\b', unquoted))
