"""Evidence-bound, per-conversation scene patches committed with delivered replies."""
from .Prompts import AUTONOMOUS_SCENE_STATE_TEXT

from contextlib import closing
import json
import logging
from pathlib import Path
import sqlite3

from ..agent_memory import evidence
from ..agent_memory.schema import connect
from .scene_location import (
    LOCATION_LEVELS, apply_location_changes, fill_location_ancestors,
    location_for_writer, location_transition_detected, reconcile_confirmed_location,
    visible_location,
)

log = logging.getLogger(__name__)

FIELDS = {'scene_time', 'location', 'user_position', 'character_position', 'contact', 'surroundings'}


def validate_patch(value, allowed_sources, *, initial=False, previous=None,
                   preserve_incomplete_positions=False):
    if not isinstance(value, dict) or set(value) != {'reset', 'changes'} or type(value['reset']) is not bool:
        raise ValueError(AUTONOMOUS_SCENE_STATE_TEXT['validate_patch_1'])
    changes = value['changes']
    if not isinstance(changes, dict) or len(changes) > 48 or value['reset'] and not changes:
        raise ValueError(AUTONOMOUS_SCENE_STATE_TEXT['validate_patch_2'])
    if initial and not FIELDS <= changes.keys():
        raise ValueError(AUTONOMOUS_SCENE_STATE_TEXT['validate_patch_3'] +
                         ','.join(sorted(FIELDS - changes.keys())))
    clean = {}
    for key, item in changes.items():
        if key not in FIELDS | set(LOCATION_LEVELS) | {'interaction_mode'} and not (key.startswith('item:') and 5 < len(key) <= 85):
            raise ValueError('未知场景字段：' + key)
        if not isinstance(item, dict) or set(item) != {'value', 'source_message_ids'}:
            raise ValueError(AUTONOMOUS_SCENE_STATE_TEXT['validate_patch_4'])
        text, refs = item['value'], item['source_message_ids']
        if key == 'interaction_mode' and text not in ('instant_messaging', 'virtual_roleplay'):
            raise ValueError(AUTONOMOUS_SCENE_STATE_TEXT['validate_patch_5'])
        if text is not None and (not isinstance(text, str) or not text.strip() or len(text) > 600):
            raise ValueError(AUTONOMOUS_SCENE_STATE_TEXT['validate_patch_6'])
        if (not isinstance(refs, list) or not 1 <= len(refs) <= 8 or
                any(not isinstance(ref, str) or ref not in allowed_sources | {'$reply'} for ref in refs)):
            raise ValueError(AUTONOMOUS_SCENE_STATE_TEXT['validate_patch_7'])
        clean[key] = {'value': text.strip() if text is not None else None,
                      'source_message_ids': list(dict.fromkeys(refs))}
    if not value['reset']:
        for moving, other, subject in [('character_position', 'user_position', '角色'),
                                       ('user_position', 'character_position', '用户')]:
            old = (previous or {}).get(moving, {}).get('value')
            old_position = str((previous or {}).get(other, {}).get('value') or '')
            if (moving in clean and clean[moving]['value'] != old and
                    other not in clean and subject in old_position):
                if not preserve_incomplete_positions:
                    raise ValueError(AUTONOMOUS_SCENE_STATE_TEXT['validate_patch_9'] + other +
                                     AUTONOMOUS_SCENE_STATE_TEXT['validate_patch_8'])
                # Preserve the last consistent pair when the model cannot update both.
                del clean[moving]
                log.warning('Scene position change skipped: %s requires %s', moving, other)
    return {'reset': value['reset'], 'changes': clean}


def _row(conn, store):
    return conn.execute('SELECT * FROM normal_agent_scene_cards WHERE username=? AND character_id=? '
                        'AND conversation_id=? AND epoch=?',
                        (store.username, store.character_id, store.conversation_id, store.epoch)).fetchone()


def _valid_fields(conn, store, fields):
    return {key: item for key, item in fields.items() if item.get('evidence') and all(
        evidence.matches(conn, store.username, store.character_id, ref, expected)
        for ref, expected in item['evidence'].items())}


def load_scene(store):
    with closing(connect(store.path)) as conn:
        conn.execute('BEGIN')
        state = conn.execute('SELECT epoch,enabled FROM agent_memory_state WHERE username=? AND character_id=?',
                             (store.username, store.character_id)).fetchone()
        if not state or state['epoch'] != store.epoch or not state['enabled']:
            return {'revision': 0, 'fields': {}}
        row = _row(conn, store)
        fields = _valid_fields(conn, store, json.loads(row['fields_json'])) if row else {}
        return {'revision': row['revision'] if row else 0,
                'fields': visible_location({key: {'value': item['value'], 'source_message_ids': list(item['evidence'])}
                                            for key, item in fields.items()})}


def read_scene_for_user(db_path, username, character_id, conversation_id):
    """Return visible scene values only for a conversation owned by this user."""
    path = Path(db_path).resolve()
    if not path.is_file():
        return None
    with closing(sqlite3.connect(path.as_uri() + '?mode=ro', uri=True)) as conn:
        owned = conn.execute('''SELECT 1 FROM conversations c JOIN users u ON u.id=c.user_id
            WHERE c.id=? AND c.character_id=? AND u.username=? AND COALESCE(c.is_hidden,0)=0''',
            (conversation_id, character_id, username)).fetchone()
    if not owned:
        return None
    from ..agent_memory.store import AgentMemoryStore
    store = AgentMemoryStore(path, username=username, character_id=character_id,
                             conversation_id=conversation_id)
    scene = load_scene(store)
    return {'revision': scene['revision'],
            'fields': {key: item['value'] for key, item in scene['fields'].items()}}


def commit_scene(conn, store, snapshot, patch, reply_ids, *, check_destination=True):
    """Called inside the reply transaction: rollback/cancellation also rolls back the card."""
    state = conn.execute('SELECT epoch,enabled FROM agent_memory_state WHERE username=? AND character_id=?',
                         (store.username, store.character_id)).fetchone()
    if not state or state['epoch'] != store.epoch or not state['enabled']:
        raise RuntimeError('Scene memory disabled or reset before commit')
    row = _row(conn, store)
    revision = row['revision'] if row else 0
    if revision != snapshot['revision']:
        raise RuntimeError('Scene changed during generation')
    old_fields = json.loads(row['fields_json']) if row else {}
    previous_evidence = {ref: expected for field in old_fields.values()
                         for ref, expected in field.get('evidence', {}).items()}
    fields = _valid_fields(conn, store, old_fields)
    if patch['reset']:
        # Interaction mode is a conversation setting, not an old scene fact.
        fields = {key: item for key, item in fields.items() if key == 'interaction_mode'}
    locations, location_sources = {}, {}
    for key, item in patch['changes'].items():
        if '$reply' in item['source_message_ids'] and not reply_ids:
            # No assistant bubble saved in this turn: drop $reply-dependent fields
            # without aborting the reply transaction; keep other fields.
            continue
        refs = []
        for ref in item['source_message_ids']:
            refs.extend(reply_ids if ref == '$reply' else [ref])
        manifest = {}
        source_text = []
        for ref in dict.fromkeys(refs):
            # Scene state must not borrow evidence from another private conversation.
            raw = conn.execute(evidence.RAW_SELECT + evidence.RAW_REF_FILTER + " AND m.conversation_id=?4",
                (store.username, store.character_id, ref, store.conversation_id)).fetchone()
            fingerprint = evidence.resolve(conn, store.username, store.character_id, ref) if raw else None
            if not fingerprint:
                raise RuntimeError('Scene evidence unavailable at commit')
            expected = store._allowed.get(ref) or previous_evidence.get(ref)
            if expected and not evidence.matches(conn, store.username, store.character_id, ref, expected):
                raise RuntimeError('Scene evidence changed during generation')
            manifest[ref] = fingerprint
            if key == 'location' or key in LOCATION_LEVELS:
                source_text.append(str(raw['content'] or ''))
        if key == 'location' or key in LOCATION_LEVELS:
            locations[key] = {'value': item['value'], 'evidence': manifest}
            location_sources[key] = source_text
            continue
        if key.startswith('item:') and item['value'] is None:
            fields.pop(key, None)
        else:
            fields[key] = {'value': item['value'], 'evidence': manifest}
    fields = apply_location_changes(fields, locations, location_sources, check_destination=check_destination)
    if len(fields) > 48:
        raise ValueError('Scene card exceeds 48 fields')
    conn.execute('''INSERT INTO normal_agent_scene_cards
        (username,character_id,conversation_id,epoch,revision,fields_json) VALUES(?,?,?,?,?,?)
        ON CONFLICT(username,character_id,conversation_id) DO UPDATE SET
        epoch=excluded.epoch,revision=excluded.revision,fields_json=excluded.fields_json''',
        (store.username, store.character_id, store.conversation_id, store.epoch, revision + 1,
         json.dumps(fields, ensure_ascii=False)))


_FOREGROUND_SYNC_FIELDS = ('surroundings', 'character_position', 'user_position', 'contact')


def is_location_transition(old_scene, physical_scene) -> bool:
    """Return True when foreground physical_scene.location moves to a distinct room or place."""
    if not isinstance(old_scene, dict) or not isinstance(physical_scene, dict):
        return False
    old_fields = old_scene.get('fields')
    if not isinstance(old_fields, dict) or not old_fields:
        return False
    return location_transition_detected(old_fields, physical_scene.get('location'))


def build_foreground_transition_patch(old_scene, physical_scene, *, source_message_ids,
                                      interaction_mode='virtual_roleplay'):
    """Build a reset=True scene patch for an immediate foreground room/location transition."""
    if not is_location_transition(old_scene, physical_scene):
        return None
    refs = list(dict.fromkeys(str(mid) for mid in (source_message_ids or ()) if mid))[:8]
    if not refs:
        refs = ['$reply']
    raw_location = str(physical_scene.get('location') or '').strip()[:600]
    if not raw_location:
        return None
    known = location_for_writer(old_scene)
    filtered_known = reconcile_confirmed_location(raw_location, known)
    resolved_location = fill_location_ancestors(raw_location, filtered_known)[:600]
    changes = {
        'location': {'value': resolved_location, 'source_message_ids': refs},
    }
    if interaction_mode in ('instant_messaging', 'virtual_roleplay'):
        changes['interaction_mode'] = {'value': interaction_mode, 'source_message_ids': refs}
    for key in _FOREGROUND_SYNC_FIELDS:
        val = physical_scene.get(key)
        if isinstance(val, str) and val.strip():
            changes[key] = {'value': val.strip()[:600], 'source_message_ids': refs}
    return {'reset': True, 'changes': changes}


def commit_foreground_scene_transition(conn, scene_store, physical_scene, *, source_message_ids,
                                       reply_ids=(), interaction_mode='virtual_roleplay') -> bool:
    """Atomically commit a foreground room-transition reset against the live scene row."""
    if scene_store is None or not isinstance(physical_scene, dict):
        return False
    state = conn.execute('SELECT epoch,enabled FROM agent_memory_state WHERE username=? AND character_id=?',
                         (scene_store.username, scene_store.character_id)).fetchone()
    if not state or state['epoch'] != scene_store.epoch or not state['enabled']:
        return False
    row = _row(conn, scene_store)
    live_fields = _valid_fields(conn, scene_store, json.loads(row['fields_json'])) if row else {}
    live_scene = {
        'revision': row['revision'] if row else 0,
        'fields': visible_location({key: {'value': item['value'], 'source_message_ids': list(item['evidence'])}
                                    for key, item in live_fields.items()}),
    }
    patch = build_foreground_transition_patch(
        live_scene, physical_scene,
        source_message_ids=source_message_ids,
        interaction_mode=interaction_mode,
    )
    if patch is None:
        return False
    commit_scene(conn, scene_store, live_scene, patch, reply_ids, check_destination=False)
    return True
