"""Mutually exclusive, Agent-selected conversation-world skills."""
from .Prompts import INTERACTION_MODES_TEXT

from .Prompts import (instant_messaging, virtual_roleplay)
from copy import deepcopy
import re

MODES = ('instant_messaging', 'virtual_roleplay')
FIELD = 'interaction_mode'
SELF_ACTION_PREFIX = re.compile(r'^\s*(?:（\s*(?:我|I\b)[^）\n]+）|\(\s*(?:我|I\b)[^)\n]+\))', re.IGNORECASE)

CATALOG = {
    'instant_messaging': (INTERACTION_MODES_TEXT['CATALOG_1'], instant_messaging),
    'virtual_roleplay': (INTERACTION_MODES_TEXT['CATALOG_2'], virtual_roleplay),
}


def previous_mode(data):
    value = ((data.get('current_scene') or {}).get('fields') or {}).get(FIELD, {}).get('value')
    return value if value in MODES else 'instant_messaging'


def scene_action_for_review(data):
    """Flag a possible continuation for the Agent to classify against the recent turns."""
    if (data.get('reply_constraints') or {}).get('system_instruction'):
        return None
    fields = (data.get('current_scene') or {}).get('fields') or {}
    if not fields.get('location', {}).get('value') or not any(
            fields.get(key, {}).get('value') for key in ('user_position', 'character_position', 'contact')):
        return None
    latest = data.get('latest_user_message') or {}
    content = latest.get('content') or ''
    if SELF_ACTION_PREFIX.match(content):
        return latest.get('message_id'), content
    return None


def attach_mode(result, mode):
    """Persist selection through the existing successful-reply transaction."""
    result['interaction_mode'] = mode
    if mode in MODES and result.get('scene_patch') is not None:
        result['scene_patch']['changes'][FIELD] = {'value': mode, 'source_message_ids': ['$reply']}


def scope_memory(arguments, mode):
    scoped = deepcopy(arguments)
    if mode == 'virtual_roleplay':
        scoped['kind'] = 'current_scene'
        scoped['category'] = 'current_scene'
    return scoped
