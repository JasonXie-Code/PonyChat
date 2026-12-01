"""Prepare already trusted core manuals without a model round trip."""
from __future__ import annotations

import hashlib
import re

from .Prompts import CHAT_SKILL_TEXTS, EXPRESSION_PERSPECTIVE_ROUTING_SUFFIX


CORE_NAMES = ('evidence', 'reply_expression', 'reply_language', 'voice_reply', 'delivery', 'character_body')
_ROMANTIC_INTIMACY_STAGES = {'flirting', 'committed_partner', 'intimate_partner'}
_RELATIONSHIP_STAGES = _ROMANTIC_INTIMACY_STAGES | {'broken_up', 'in_conflict',
                        'mutual_dislike', 'hurtful_dynamic'}
_RELATIONSHIP_TEXT = re.compile(
    r'恋爱|交往|暧昧|约会|好感|伴侣|确定关系|分手|伤害|推倒|堵住|威胁|道歉|'
    r'亲吻|吻你|吻我|亲你|亲我|拥抱|抱抱|牵手|牵.{0,3}蹄|挨近|靠近|不只是.{0,8}朋友|喜欢你|喜欢我|'
    r'\b(?:date me|dating|partner|break up|not just friends|more than friends|kiss|hug|hold hands|flirt)\b',
    re.I,
)
_INTIMATE_CONTACT = re.compile(r'亲吻|深吻|吻(?:上|着|住|你|我)|亲(?:上|着|你|我)|拥吻|拥抱|搂(?:住|着)|贴(?:住|着)嘴|'
                              r'\b(?:kissing|kissed|embracing|hugging|hugged|lips pressed)\b', re.I)
_CONTACT_NOT_CURRENT = re.compile(r'如果|假如|想(?:要|亲|吻|抱)|能不能|可不可以|以前|过去|回忆|上次|曾经|'
                                  r'停下|松开|放开|不再|不要|别[亲吻抱]|'
                                  r'\b(?:if|would|want to|used to|remember when|stopped|let go|don.t)\b', re.I)
_SPEECH_TEXT = re.compile(r'嘴.{0,7}(?:堵|捂|封|占|受限)|闭不上嘴|张不开嘴|说不出话|不能说话|不能发声|'
                          r'嘴里.{0,8}(?:塞|含|咬|叼)|呜咽|闷哼|喘息|屏息|拟声|惊呼|哼声|抽噎|'
                          r'撒娇|叹气|发(?:出|个).{0,8}(?:声音|气音)|'
                          r'\b(?:gagged|mouth (?:covered|blocked|full)|can.t speak|out of breath|gasping|'
                          r'whimper|sobbing|sigh|imitate the sound)\b', re.I)
_FLIRTING_INTIMACY_CUE = re.compile(
    r'贴近|靠过来|靠在|抱紧|怀里|耳边|轻声|撒娇|撩|暧昧|亲密|蹭|舔|抚摸|轻抚|摸摸|吻|拥抱|'
    r'\b(?:cuddle|snuggle|caress|whisper|flirt|intimate|nuzzle|hold me|kiss)\b',
    re.I,
)


def relationship_skill_needed(text, state):
    return (isinstance(state, dict) and state.get('relationship_stage') in _RELATIONSHIP_STAGES
            or bool(_RELATIONSHIP_TEXT.search(text)))


def strict_expression_skills(data, text, *, mode):
    """Return expression skills that reflect active physical/speech constraints for fast-path gating."""
    fields = (data.get('current_scene') or {}).get('fields') or {}
    contact = (fields.get('contact') or {}).get('value')
    contact = contact if isinstance(contact, str) else ''
    voice = (fields.get('voice_state') or {}).get('value')
    voice = voice if isinstance(voice, str) else ''
    names = []
    if not _CONTACT_NOT_CURRENT.search(text) and (
            (_INTIMATE_CONTACT.search(contact) and not _CONTACT_NOT_CURRENT.search(contact))
            or (mode == 'virtual_roleplay' and _INTIMATE_CONTACT.search(text))):
        names.append('intimacy_expression')
    if _SPEECH_TEXT.search(text) or (mode == 'virtual_roleplay' and _SPEECH_TEXT.search(voice + ' ' + contact)):
        names.append('speech')
    return names


def conditional_core_names(data, text, *, mode):
    fields = (data.get('current_scene') or {}).get('fields') or {}
    contact = (fields.get('contact') or {}).get('value')
    contact = contact if isinstance(contact, str) else ''
    relationship = data.get('relationship_state') or data.get('relationship_context') or {}
    stage = relationship.get('relationship_stage') if isinstance(relationship, dict) else None
    semantic_plan = data.get('reply_composition') == 'semantic_packet'
    strict = strict_expression_skills(data, text, mode=mode)
    names = []
    if relationship_skill_needed(text, relationship):
        names.append('relationship')
    intimacy_needed = 'intimacy_expression' in strict or (
        stage in _ROMANTIC_INTIMACY_STAGES and (
            mode == 'virtual_roleplay'
            or bool(_INTIMATE_CONTACT.search(text))
            or bool(_FLIRTING_INTIMACY_CUE.search(text))
            or (bool(contact.strip()) and not _CONTACT_NOT_CURRENT.search(contact))
        )
    )
    if intimacy_needed:
        names.append('intimacy_expression')
    speech_needed = (
        'speech' in strict
        or semantic_plan
        or (mode == 'virtual_roleplay' and stage in _ROMANTIC_INTIMACY_STAGES)
    )
    if speech_needed:
        names.append('speech')
    if data.get('description_shortcut_contract') or data.get('story_shortcut_contract'):
        names.append('shortcut')
    return names


async def bootstrap_core(session, messages):
    names = list(CORE_NAMES)
    latest = next((str(m.get('content') or '') for m in reversed(messages or []) if m.get('role') == 'user'), '')
    if re.search(r'心理活动|详细.*描写|描写.*样子|写出.*(?:心理|状态)', latest):
        names.append('narrative')
    start = len(session.reads)
    loaded = await session.load({'names': names})
    for entry in session.reads[start:]:
        entry['executor'] = 'server_bootstrap'
    # Remove only the serial-path routing suffix; preserve the canonical POV rules.
    perspective = CHAT_SKILL_TEXTS['reply_perspective'].rsplit(EXPRESSION_PERSPECTIVE_ROUTING_SUFFIX, 1)[0]
    session.server_core_manuals = loaded['skills']
    session.server_core_bootstrapped = True
    session.server_perspective = perspective
    session.full_reference_supplied = bool(session.profile)
    return {'executor': 'server_bootstrap', 'model_calls': 0,
            'manuals': names, 'full_reference_supplied': session.full_reference_supplied,
            'profile_characters': len(session.profile),
            'profile_sha256': hashlib.sha256(session.profile.encode()).hexdigest()}
