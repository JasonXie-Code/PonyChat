"""Shortcut-message contracts at the autonomous Agent entry."""
from .Prompts import AUTONOMOUS_SHORTCUTS_TEXT, shortcut
import json
import re

from .system_instructions import DESCRIPTION_TARGETS, current_system_instruction

def _character_species(profile):
    """Read the current profile only; shortcut handling has no old reply dependency."""
    text = str(profile or "")
    match = re.search(r"(?:profileSpecies|种族)['\"]?\s*[：:]\s*['\"]?([^'\"\n\r,，。；;}]+)", text, re.I)
    return match.group(1).strip() if match else ""


def _description_guidance(kind, species, target):
    if kind == "story":
        return (shortcut + AUTONOMOUS_SHORTCUTS_TEXT['dynamic_story']
                + '\n' + AUTONOMOUS_SHORTCUTS_TEXT['story_question_policy'])
    return (shortcut + AUTONOMOUS_SHORTCUTS_TEXT['dynamic_description']
            + AUTONOMOUS_SHORTCUTS_TEXT['dynamic_target'] + target + "。"
            + AUTONOMOUS_SHORTCUTS_TEXT['dynamic_species'] + (species or "未知") + "。")


def _description_error(text, species):
    text = str(text or "")
    if re.search(r"(系统提示|系统通知|后台通知|提示词|改写说明|模型身份|好友申请通知)", text):
        return AUTONOMOUS_SHORTCUTS_TEXT['description_error_1']
    return ""


class ShortcutContract:
    def __init__(self, messages, profile, *, speaker, main):
        from .autonomous_delivery import delivery_state
        self.history = messages
        self.scope = dict(current_speaker_character_id=speaker, main_character_id=main)
        instruction = current_system_instruction(messages)
        kind = instruction["kind"] if instruction else None
        self.description = kind in DESCRIPTION_TARGETS
        self.story = kind == "story"
        self.species = _character_species(profile)
        self.target = DESCRIPTION_TARGETS.get(kind)
        self.kind = kind
        state = delivery_state(messages, speaker=speaker, main=main)
        self.delivery = {
            "voice_reply": {"enabled": state["voice_reply"]},
            "reply_language": {"language": state["previous_reply_language"]},
        }
        self.guidance = ''
        if self.description or self.story:
            self.delivery['voice_reply'] = {'enabled': False, 'continuation_enabled': state['voice_reply']}
            self.guidance = _description_guidance(kind, self.species, self.target)
            self.guidance += '\n本轮承载和语言合同：' + json.dumps(self.delivery, ensure_ascii=False)

    @property
    def description_kind(self):
        return self.kind if self.description else None

    def enforce_text_delivery(self, raw):
        """Use text for this shortcut and keep the prior ordinary voice setting."""
        data = json.loads(raw)
        voice = data.get('voice_reply') if isinstance(data, dict) else None
        if not isinstance(voice, dict) or type(voice.get('enabled')) is not bool:
            return raw
        policy = self.delivery['voice_reply']
        if all(voice.get(key) is value for key, value in policy.items()):
            return raw
        voice.update(policy, reason='builtin_shortcut_text_only')
        return json.dumps(data, ensure_ascii=False)

    def error(self, envelope):
        if not (self.description or self.story):
            return ''
        from .expression_context import emoji_symbols
        if any(emoji_symbols(p['text']) for b in envelope.get('bubbles',[]) for p in b.get('parts',[])):
            return AUTONOMOUS_SHORTCUTS_TEXT['error_1']
        bubbles = envelope.get('bubbles', [])
        if not bubbles:
            return AUTONOMOUS_SHORTCUTS_TEXT['error_2']
        if self.description:
            if envelope.get('bubble_count') != 3 or len(bubbles) != 3:
                return AUTONOMOUS_SHORTCUTS_TEXT['error_4']
            if any(len(b['parts']) != 1 or b['parts'][0]['kind'].strip().lower()=='speech' for b in bubbles):
                return AUTONOMOUS_SHORTCUTS_TEXT['error_5']
            expected_kind = self.description_kind
            if any(b['parts'][0]['kind'].strip().lower() != expected_kind for b in bubbles):
                return AUTONOMOUS_SHORTCUTS_TEXT['target_kind_error'] + expected_kind
            text = '\n'.join(p['text'] for b in bubbles for p in b['parts'])
            error = _description_error(text, self.species)
            if error:
                return error
        expected_voice = self.delivery.get('voice_reply')
        if expected_voice and envelope.get('voice_reply',{}).get('enabled') != expected_voice.get('enabled'):
            return AUTONOMOUS_SHORTCUTS_TEXT['error_3']
        language = self.delivery.get('reply_language',{}).get('language')
        if language and envelope.get('reply_language',{}).get('language','').lower() != language.lower():
            return AUTONOMOUS_SHORTCUTS_TEXT['error_7'] + language
        return ''

    def delivery_error(self, data):
        """Only the explicitly requested shortcut has a fixed structural gate."""
        if not self.description:
            return ''
        return self.error(data)
