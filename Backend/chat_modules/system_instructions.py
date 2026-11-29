"""Per-turn instructions explicitly marked by the user-facing chat client."""

import re

DESCRIPTION_TARGETS = {
    "thought": "心理活动",
    "body_state": "身体状态",
    "visual": "看到的画面",
}
BUILT_IN_INSTRUCTIONS = frozenset((*DESCRIPTION_TARGETS, "story"))
SYSTEM_INSTRUCTION_KINDS = BUILT_IN_INSTRUCTIONS | {"custom", "random_event"}

RANDOM_EVENT_USER_AGENCY = (
    "骰点只决定角色自身或环境的变化及其程度。用户自行决定其动作、台词、选择和回应。"
    "保留用户的身体状态、感受、位置和姿势。环境变化可以提供机会，避免借角色或环境强加新接触或共同动作。"
    "不要把提议写成用户已经答应或配合。"
)

RANDOM_EVENT_CONTINUATION = (
    RANDOM_EVENT_USER_AGENCY
    + "把事件卡当作场景旁白。只承接归属明确的角色或环境变化，以及用户在普通对话中已经亲自确认的事实。"
    "遇到写给用户的变化或主体含混的动作，跳过这部分。角色可以表达自己的反应或提出下一步，把回应留给用户。"
    "更新场景卡时也遵守这条边界。"
)

SYSTEM_INSTRUCTION_POLICY = (
    "reply_constraints.system_instruction 是用户主动发送的本轮系统指令。"
    "同一轮遇到冲突时优先执行它。系统指令出现时，latest_user_message 和 current_user_batch 指向本轮要执行的指令。"
    "same_turn_dialogue_context 只提供相容的背景信息，其中的普通对话请求不能覆盖系统指令。"
    "它服从应用规则、权限及输出合同，只适用于本轮。历史消息中的系统指令只是对话记录。"
    "kind 为 random_event 时，content 是本轮刚发生的虚构事件。"
    + RANDOM_EVENT_CONTINUATION
    + "让角色自然接续，避免复述事件卡、再加一个随机事件或提及掷骰。"
)


_DESCRIPTION_NAME = r'(?:[“"「『‘]([\w· -]{1,24})[”"」』’]|([我你他她](?!们)))'
_UNQUOTED_NAME = r'([A-Za-z][\w·-]{0,23}|[\u4e00-\u9fff]{2,8}?)'
_DIRECT_REFERENCE = rf'(?:{_DESCRIPTION_NAME}|{_UNQUOTED_NAME}(?=\s*(?:$|[，,。！？；;])))'


def _reference_pattern(subject, extra=''):
    return re.compile(
        rf'(?:用|以|改成|写成|写作)\s*(?:{_DESCRIPTION_NAME}|{_UNQUOTED_NAME})\s*(?:来)?\s*(?:指代|代指|代称|称呼|表示|称|写)\s*{subject}'
        rf'|{subject}[^，,。；;\n]{{0,18}}(?:用|称为|称作|写成|写作|改成|叫作)\s*{_DIRECT_REFERENCE}'
        rf'|(?:称呼|称|叫)\s*{subject}\s*(?:为|作|做)?\s*{_DIRECT_REFERENCE}' + extra,
    )


_DESCRIPTION_USER = _reference_pattern(r'(?:当前用户|用户|我(?:本人|自己)?)')
_DESCRIPTION_SELF = _reference_pattern(r'(?:当前角色|角色(?:本人|自己)?|你(?:自己)?)',
                                       rf'|(?:你|角色)\s*自称\s*{_DIRECT_REFERENCE}')
_USE_PROFILE_NAME = re.compile(r'(?:用|使用)\s*(?:我|当前用户|用户)的(?:名字|姓名|昵称)(?=$|[，,。！？；;]|\s*(?:来)?(?:指代|称呼))')
_NEGATED_REFERENCE = re.compile(r'(?:不|别)(?:用|称|写|改|叫)|(?:不要|禁止|不许|不能|避免)[^，,。；;\n]{0,30}(?:用|称|写|改|叫)')
_DESCRIPTION_CONTEXT = re.compile(r'括号|描写|叙述|思考|心理|内心|心里')
_SPEECH_CONTEXT = re.compile(r'(?:台词|对白)[中里]')


def description_user_reference(evidence, batch, instruction=None, *, display_name=None):
    original = _current_reference_evidence(evidence, batch, instruction)
    use_profile_name = _USE_PROFILE_NAME.search(original) if original else _explicit_profile_name(batch, instruction)
    if (use_profile_name and isinstance(display_name, str)
            and re.fullmatch(r'[\w· -]{1,24}', display_name.strip())):
        return display_name.strip()
    return _description_reference(original, _DESCRIPTION_USER, '你')


def description_self_reference(evidence, batch, instruction=None):
    return _description_reference(_current_reference_evidence(evidence, batch, instruction), _DESCRIPTION_SELF, '我')


def _explicit_profile_name(batch, instruction):
    def requested(text, *, description):
        for clause in re.split(r'[。！？!?；;\n]', text):
            if ((description or _DESCRIPTION_CONTEXT.search(clause)) and _USE_PROFILE_NAME.search(clause)
                    and not _NEGATED_REFERENCE.search(clause) and not _SPEECH_CONTEXT.search(clause)):
                return True
        return False

    if isinstance(instruction, dict) and requested(str(instruction.get('content') or ''),
                                                    description=instruction.get('kind') in DESCRIPTION_TARGETS):
        return True
    return any(requested(str(row.get('content') or ''), description=False)
               for row in batch if isinstance(row, dict) and row.get('role') == 'user' and not row.get('system_instruction'))


def _current_reference_evidence(evidence, batch, instruction):
    """Use an explicit reference from the current user text, never from history."""
    if not isinstance(evidence, str) or len(evidence) > 240:
        return None
    evidence = evidence.strip(' 。！？!?；;\n\r')
    if not evidence or _NEGATED_REFERENCE.search(evidence):
        return None

    def matches(text):
        return any(evidence in clause and not _NEGATED_REFERENCE.search(clause)
                   and not _SPEECH_CONTEXT.search(clause)
                   for clause in re.split(r'[。！？!?；;\n]', text))

    selected_text = instruction.get('content') if isinstance(instruction, dict) else None
    if isinstance(selected_text, str) and matches(selected_text):
        return evidence
    if any(matches(str(row.get('content') or '')) for row in batch
           if isinstance(row, dict) and row.get('role') == 'user' and not row.get('system_instruction')):
        return evidence
    return None


def _description_reference(evidence, pattern, default):
    match = pattern.search(evidence) if evidence else None
    if match is None:
        return default
    reference = next((value.strip() for value in match.groups() if value and value.strip()), default)
    return default if reference in {'谁', '什么', '什么名字', '什么称呼', '我的名字'} else reference


def current_system_instruction(messages):
    """Use the most recent explicit instruction in the unreplied user batch."""
    for message in reversed(messages or []):
        get = message.get if isinstance(message, dict) else lambda key: getattr(message, key, None)
        if get("isHidden") or get("is_hidden") or get("deleted_at") is not None:
            continue
        role = get("role")
        if role == "assistant":
            break
        kind = get("system_instruction")
        content = str(get("content") or "").strip()
        if role == "user" and isinstance(kind, str) and kind in SYSTEM_INSTRUCTION_KINDS and content:
            return {"kind": kind, "content": content}
    return None


def system_instruction_model_task(task):
    """Project the selected instruction as the active task without changing stored message order."""
    instruction = (task.get("reply_constraints") or {}).get("system_instruction")
    if instruction is None:
        return task
    batch = task.get("current_user_batch") or []
    primary = next((row for row in reversed(batch)
                    if row.get("system_instruction") == instruction["kind"]
                    and str(row.get("content") or "").strip() == instruction["content"]), None)
    if primary is None:
        return task
    return {
        **task,
        "latest_user_message": primary,
        "current_user_batch": [primary],
        "same_turn_dialogue_context": [row for row in batch if not row.get("system_instruction")],
    }
