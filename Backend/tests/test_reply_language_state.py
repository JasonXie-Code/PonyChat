"""Language decisions survive history reload without leaking internal raw text."""
import asyncio
import json
import sqlite3
from types import SimpleNamespace

import pytest

from Backend.chat_modules.autonomous_delivery import delivery_state, configure_delivery, keep_text_delivery
from Backend.chat_modules.autonomous_history import read_history
from Backend.chat_modules.reply_language_state import encode_language, decode_language


def state(rows):
    return delivery_state(rows, speaker='pony', main='pony')


def test_temporary_language_survives_database_roundtrip(tmp_path):
    db = tmp_path / 'chat.db'
    decision = {'language': 'English', 'continuation_language': 'Chinese', 'reason': 'this turn only'}
    request = SimpleNamespace(_normal_planner_result={})
    configure_delivery(request, {'envelope': json.dumps({'reply_language': decision, 'bubbles': [], 'voice_reply': {'enabled': False, 'continuation_enabled': True}})})
    raw = encode_language('Hello there', request._normal_reply_language, request._normal_reply_voice)
    with sqlite3.connect(db) as conn:
        conn.executescript('''CREATE TABLE users(id INTEGER, username TEXT);
        CREATE TABLE conversations(id TEXT,user_id INTEGER,character_id TEXT,is_hidden INTEGER);
        CREATE TABLE messages(id TEXT,message_id TEXT,conversation_id TEXT,role TEXT,content TEXT,raw_content TEXT,timestamp INTEGER,sequence_number INTEGER);
        INSERT INTO users VALUES(1,'tester');
        INSERT INTO conversations VALUES('chat',1,'pony',0);''')
        conn.execute('INSERT INTO messages VALUES(?,?,?,?,?,?,?,?)', ('a','a','chat','assistant','Hello there',raw,1,1))
    rows = asyncio.run(read_history(db, username='tester', character_id='pony', conversation_id='chat'))
    assert rows[0]['content'] == 'Hello there'
    assert 'raw_content' not in rows[0]
    assert state(rows)['previous_reply_language'] == 'Chinese'
    assert state(rows)['voice_reply'] is True
    assert rows[0]['voice_reply']['enabled'] is False
    assert asyncio.run(read_history(db, username='other', character_id='pony', conversation_id='chat')) == []


def test_saved_french_beats_recent_symbols_or_legacy_guess():
    rows = [{'role':'assistant','content':'Bonjour','reply_language':{'language':'French','continuation_language':'French'}},
            {'role':'assistant','content':'嗯～'}]
    assert state(rows)['previous_reply_language'] == 'French'


def test_short_sounds_do_not_reset_legacy_english():
    assert state([{'role':'assistant','content':'Hello there'}, {'role':'assistant','content':'唔……嗯～'}])['previous_reply_language'] == 'English'


def test_chinese_name_does_not_override_english_prose():
    assert state([{'role':'assistant','content':'Hello 紫悦, would you like to read this book?'}])['previous_reply_language'] == 'English'


def test_unknown_latin_language_is_not_claimed_to_be_english():
    assert not state([{'role':'assistant','content':'Bonjour mon ami'}])['has_language_history']


def test_other_speaker_does_not_change_language():
    rows=[{'role':'assistant','content':'Hello there','speaker_character_id':'pony'},
          {'role':'assistant','content':'你好','speaker_character_id':'other','reply_language':{'language':'Chinese'}}]
    assert state(rows)['previous_reply_language'] == 'English'


def test_raw_reasoning_is_never_parsed_as_visible_history():
    assert decode_language('{"reasoning":"secret", "reply_language":{"language":"English"}}') is None
    assert decode_language('not json') is None


def test_missing_scope_is_backward_compatible():
    assert decode_language(encode_language('Hola', {'language':'Spanish'}))['continuation_language'] == 'Spanish'


def test_voice_temporary_text_and_failure_preserve_enabled_setting():
    rows = [{'role': 'assistant', 'content': '今天先打字', 'voice_state': {'voice_status': 'failed'},
             'voice_reply': {'enabled': False, 'continuation_enabled': True}}]
    assert state(rows)['voice_reply'] is True


def test_voice_history_records_audio_result_and_exact_transcript(tmp_path):
    db = tmp_path / 'chat.db'
    plan = {'enabled': True, 'continuation_enabled': True}
    with sqlite3.connect(db) as conn:
        conn.executescript('''CREATE TABLE users(id INTEGER, username TEXT);
        CREATE TABLE conversations(id TEXT,user_id INTEGER,character_id TEXT,is_hidden INTEGER);
        CREATE TABLE messages(id TEXT,message_id TEXT,conversation_id TEXT,role TEXT,content TEXT,raw_content TEXT,timestamp INTEGER,sequence_number INTEGER);
        CREATE TABLE message_voice_states(conversation_id TEXT,message_id TEXT,voice_status TEXT,tts_text TEXT,transcript TEXT);
        INSERT INTO users VALUES(1,'tester');
        INSERT INTO conversations VALUES('chat',1,'pony',0);''')
        content = '（她笑了）你好呀。'
        for index, mid in enumerate(('sent', 'failed', 'pending', 'text')):
            conn.execute('INSERT INTO messages VALUES(?,?,?,?,?,?,?,?)',
                         (mid, mid, 'chat', 'assistant', content, encode_language(content, None, plan), index, index))
        conn.executemany('INSERT INTO message_voice_states VALUES(?,?,?,?,?)', [
            ('chat', 'sent', 'ready', '你好', '你好呀。'),
            ('chat', 'failed', 'failed', '你好呀。', '你好呀。'),
            ('chat', 'pending', 'pending', '你好呀。', '你好呀。'),
        ])
    rows = asyncio.run(read_history(db, username='tester', character_id='pony', conversation_id='chat'))
    assert [row['voice_delivery'] for row in rows] == [
        {'status': 'sent', 'transcript': '你好呀。'}, {'status': 'failed'},
        {'status': 'pending'}, {'status': 'not_sent'},
    ]
    assert rows[1]['content'] == content
    assert state(rows)['voice_reply'] is True
    from Backend.chat_modules.normal_delivery import NormalDeliverySession
    delivery = NormalDeliverySession()
    try:
        request = SimpleNamespace(username='tester', character_id='pony', conversation_id='chat')
        delivery.register(request, ['sent'], str(db))
        rows = asyncio.run(read_history(db, username='tester', character_id='pony', conversation_id='chat'))
        assert rows[0]['voice_delivery'] == {'status': 'pending'}
        assert 'voice_state' not in rows[0]
    finally:
        delivery.clear()


def test_unavailable_voice_delivers_text_and_keeps_continuation(monkeypatch):
    from Backend import certified_voice_policy

    def unexpected_voice_lookup(*args):
        raise AssertionError('delivery must use the completed preflight')

    monkeypatch.setattr(certified_voice_policy, 'character_supports_voice', unexpected_voice_lookup)
    request = SimpleNamespace(username='tester', character_id='pony', _normal_voice_available=False,
                              _normal_planner_result={})
    configure_delivery(request, {'envelope': json.dumps({
        'reply_language': {'language': 'Chinese'}, 'bubbles': [],
        'voice_reply': {'enabled': True, 'continuation_enabled': True},
    })})
    assert request._normal_planner_result['voice_reply'] == {
        'enabled': False, 'reason': 'voice_service_unavailable',
    }
    assert request._normal_reply_voice == {'enabled': False, 'continuation_enabled': True}


def test_text_delivery_needs_no_voice_schema(monkeypatch):
    from Backend import certified_voice_policy

    def unexpected_voice_lookup(*args):
        raise AssertionError('text delivery must not inspect voice configuration')

    monkeypatch.setattr(certified_voice_policy, 'character_supports_voice', unexpected_voice_lookup)
    request = SimpleNamespace(username='tester', character_id='pony', _normal_planner_result={})
    configure_delivery(request, {'envelope': json.dumps({'bubbles': [],
        'voice_reply': {'enabled': False, 'continuation_enabled': False}})})
    assert request._normal_planner_result['voice_reply']['enabled'] is False


def test_voice_capability_failure_does_not_block_text_chat(monkeypatch):
    from Backend.chat_modules import voice_messages
    from Backend.chat_modules.autonomous_delivery import voice_delivery_capability

    def unavailable_profile(*args):
        raise sqlite3.OperationalError('database is locked')

    monkeypatch.setattr(voice_messages, 'chat_voice_service_enabled', lambda: True)
    monkeypatch.setattr(voice_messages, '_character_voice_config', unavailable_profile)
    assert voice_delivery_capability('tester', 'pony') is False
    monkeypatch.setattr(voice_messages, '_character_voice_config', lambda *args: {'enabled': True})
    assert voice_delivery_capability('tester', 'pony') is True


def test_one_off_voice_does_not_enable_future_voice():
    rows = [{'role': 'assistant', 'content': 'Hello', 'voice_status': 'ready',
             'voice_reply': {'enabled': True, 'continuation_enabled': False}}]
    assert state(rows)['voice_reply'] is False


def test_voice_decision_roundtrip_without_language(tmp_path):
    from Backend.chat_modules.reply_language_state import decode_voice
    raw = encode_language('仅这次文字', None, {'enabled': False, 'continuation_enabled': True})
    assert decode_voice(raw) == {'enabled': False, 'continuation_enabled': True}
    assert decode_language(raw) is None
    assert decode_voice('plain legacy text') is None


def test_legacy_client_voice_flag_does_not_rewrite_delivery_or_continuation():
    request = SimpleNamespace(_normal_planner_result={}, voice_enabled=False)
    configure_delivery(request, {'envelope': json.dumps({'reply_language': {'language': 'Chinese'},
        'voice_reply': {'enabled': True, 'continuation_enabled': True}, 'bubbles': []})})
    assert request._normal_planner_result['voice_reply']['enabled'] is True
    assert request._normal_reply_voice['continuation_enabled'] is True


def legacy_rewrite(instruction):
    return [
        {'role': 'user', 'content': '以后用英语语音回答。'},
        {'role': 'assistant', 'content': 'Hello there.', 'voice_reply': {'enabled': True, 'continuation_enabled': True},
         'reply_language': {'language': 'English'}},
        {'role': 'user', 'content': instruction},
        {'role': 'assistant', 'content': '嘿，是你呀！', 'voice_reply': {'enabled': False, 'continuation_enabled': True},
         'reply_language': {'language': 'Chinese', 'continuation_language': 'English'}},
    ]


def test_explicit_chinese_text_rewrite_supersedes_stale_english_voice():
    rows = legacy_rewrite('请用中文文字重新回答。')
    rows.extend([{'role': 'user', 'content': '最好的事情就是你还在呀。'},
                 {'role': 'assistant', 'content': 'Wait, me?', 'voice_reply': {'enabled': True},
                  'reply_language': {'language': 'English'}}])
    assert state(rows)['voice_reply'] is False
    assert state(rows)['previous_reply_language'] == 'Chinese'


@pytest.mark.parametrize('instruction', ('仅这一次请用中文文字重新回答。', '我用文本编辑器看到了。'))
def test_text_history_requires_an_explicit_non_temporary_switch(instruction):
    result = state(legacy_rewrite(instruction))
    assert result['voice_reply'] is True
    assert result['previous_reply_language'] == 'English'


def test_new_explicit_voice_switch_takes_precedence_over_text_history():
    rows = legacy_rewrite('请用中文文字重新回答。')
    rows.extend([{'role': 'user', 'content': '以后用英语语音回复吧。'},
                 {'role': 'assistant', 'content': 'Hello again.', 'voice_reply': {'enabled': True},
                  'reply_language': {'language': 'English'}}])
    assert state(rows)['voice_reply'] is True
    assert state(rows)['previous_reply_language'] == 'English'


def test_delivery_keeps_text_with_an_explicit_one_off_voice_exception():
    rows = legacy_rewrite('请用中文文字重新回答。')
    reply = {'voice_reply': {'enabled': True, 'continuation_enabled': True},
             'reply_language': {'language': 'Chinese', 'continuation_language': 'English'}}
    raw = json.dumps(reply)
    def apply(content, value=raw):
        return json.loads(keep_text_delivery(value, rows, [{'role': 'user', 'content': content}],
                                            speaker='pony', main='pony'))
    result = apply('最好的事情就是你还在呀。')
    assert result['voice_reply']['enabled'] is False
    assert result['voice_reply']['continuation_enabled'] is False
    assert result['reply_language']['continuation_language'] == 'Chinese'
    assert apply('这一次请用中文语音告诉我。') == reply
    with pytest.raises(ValueError, match='中文文字'):
        apply('最好的事情就是你还在呀。', json.dumps({**reply, 'reply_language': {'language': 'English'}}))
