"""Regression coverage for copied speaker markers and location continuity."""
import asyncio
import json
import sqlite3

import pytest

from Backend.chat_modules.autonomous_reply import reply_envelope, render_envelope
from Backend.chat_modules.scene_location import LOCATION_LEVELS
from Backend.chat_modules.semantic_reply_renderer import SemanticRenderError, _with_model_text
from test_autonomous_scene_state import put, scene, value
from test_unified_agent_memory import db


def envelope(text, *, purpose='answer_user'):
    return json.dumps({'bubble_count': 1, 'bubbles': [{
        'index': 1, 'type': 'text', 'purpose': purpose, 'parts': [{'kind': 'speech', 'text': text}],
    }]}, ensure_ascii=False)


@pytest.mark.parametrize('label', [
    '[发言者：紫悦]', '［发言者：紫悦］', '【说话者：紫悦】',
    '**[Speaker: Twilight]**', '【临时群聊发言｜实际发言者=紫悦｜主聊天角色=碧琪】',
])
@pytest.mark.parametrize('preserve', [True, False])
def test_generated_speaker_metadata_is_removed_before_delivery(label, preserve):
    clean, count = reply_envelope(envelope(label + ' 我刚才一直在读你们的对话。'), preserve_text=preserve)
    assert count == 1
    assert render_envelope(json.loads(clean)).rstrip('。') == '我刚才一直在读你们的对话'


def test_verbatim_source_and_inline_label_are_preserved():
    source = '[发言者：紫悦] 原文第一行。\n下一行。'
    clean, _ = reply_envelope(envelope('生成候选', purpose='source_verbatim'),
                              preserve_text=True, source_quote=source)
    assert render_envelope(json.loads(clean)) == source
    inline = '标签写的是“[发言者：紫悦]”。'
    clean, _ = reply_envelope(envelope(inline), preserve_text=True)
    assert render_envelope(json.loads(clean)) == inline


def test_gemma_bubbles_keep_dialogue_and_drop_label_only_fragment():
    composed, _ = _with_model_text({}, '[发言者：紫悦]\n\n[发言者：紫悦] 这里是小马镇。\n\n明天去看碧琪吧。',
                                   kind='speech', expected_count=None, ascii_action_suffixes=(), verbatim=())
    assert [b['parts'][0]['text'] for b in composed['bubbles']] == ['这里是小马镇。', '明天去看碧琪吧。']
    with pytest.raises(SemanticRenderError):
        _with_model_text({}, '[发言者：紫悦]', kind='speech', expected_count=None,
                         ascii_action_suffixes=(), verbatim=())


def field_values(result):
    return {key: item['value'] for key, item in result['fields'].items()}


def test_existing_scene_retains_ancestors_when_room_and_spot_change(db):
    put(db, {'location': value('小马利亚，小马镇，Jason家的卧室，床上。')})
    original = scene.read_scene_for_user(db, 'alice', 'twilight', 'c1')['fields']
    assert [original[key] for key in LOCATION_LEVELS] == ['小马利亚', '小马镇', 'Jason家', '卧室', '床上']
    assert original['location'] == '小马利亚 · 小马镇 · Jason家 · 卧室 · 床上'
    moved = field_values(put(db, {'location': value('厨房')}))
    assert moved['location'] == '小马利亚 · 小马镇 · Jason家 · 厨房'
    assert 'location_spot' not in moved
    moved = field_values(put(db, {'location_spot': value('窗边')}))
    assert moved['location'] == '小马利亚 · 小马镇 · Jason家 · 厨房 · 窗边'
    assert scene.read_scene_for_user(db, 'alice', 'twilight', 'c1')['fields']['location'] == moved['location']


def test_adding_previously_missing_city_keeps_the_room(db):
    put(db, {'location': value('Jason家的卧室，床上。')})
    with sqlite3.connect(db) as conn:
        conn.execute("INSERT INTO messages(id,message_id,conversation_id,role,content) "
                     "VALUES('m2','m2','c1','user','我家就在小马镇。')")
    fields = field_values(put(db, {'location_town': value('小马镇', 'm2')}))
    assert fields['location'] == '小马镇 · Jason家 · 卧室 · 床上'


@pytest.mark.parametrize('destination', ['明天我想去坎特洛特。', '我们还没到坎特洛特。'])
def test_future_destination_does_not_replace_current_town(db, destination):
    put(db, {'location': value('小马镇，Jason家的卧室，床上。')})
    with sqlite3.connect(db) as conn:
        conn.execute("INSERT INTO messages(id,message_id,conversation_id,role,content) "
                     "VALUES('m2','m2','c1','assistant',?)", (destination,))
    fields = field_values(put(db, {'location_town': value('坎特洛特', 'm2')}))
    assert fields['location_town'] == '小马镇'
    assert fields['location_room'] == '卧室'


def test_arrival_clears_unconfirmed_descendants_from_old_town(db):
    put(db, {'location': value('小马利亚，小马镇，Jason家的卧室，床上。')})
    with sqlite3.connect(db) as conn:
        conn.execute("INSERT INTO messages(id,message_id,conversation_id,role,content) "
                     "VALUES('m2','m2','c1','user','我们已经到了坎特洛特，走进了图书馆。')")
    fields = field_values(put(db, {'location_town': value('坎特洛特', 'm2'),
                                  'location_building': value('图书馆', 'm2')}))
    assert fields['location'] == '小马利亚 · 坎特洛特 · 图书馆'
    assert 'location_room' not in fields and 'location_spot' not in fields


def test_semantic_writer_receives_scene_geography_independently_of_planner_packet(db, monkeypatch):
    from Backend.chat_modules import semantic_reply_renderer as renderer
    from test_semantic_reply_renderer import agent_plan

    snapshot = put(db, {'location': value('小马镇，Jason家的卧室，床上。')})
    captured = []

    async def complete(request, timeout):
        captured.append(request)
        return {'choices': [{'finish_reason': 'stop', 'message': {'content': '[发言者：紫悦] 明天去看碧琪吧。'}}]}

    monkeypatch.setattr(renderer, '_complete', complete)
    plan = agent_plan()
    plan['semantic_packet']['verbatim'] = []
    plan['semantic_packet']['physical_scene'] = {'location': 'Jason家的卧室，床上'}
    final, _ = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan, ensure_ascii=False),
        {'interaction_mode': 'virtual_roleplay', 'current_scene': snapshot}, timeout_seconds=2))
    assert '发言者' not in final
    material = captured[0]['messages'][-1]['content']
    assert '"location": "小马镇 · Jason家 · 卧室 · 床上"' in material
    assert '"location_town": "小马镇"' in material
    assert '"location_building": "Jason家"' in material
    assert '"location_room": "卧室"' in material
    assert '"location_spot": "床上"' in material
