
import asyncio
import json

import httpx
import pytest

from test_autonomous_web_search import PACKAGE, web

source = __import__(PACKAGE + '.source_verbatim', fromlist=['SourceCopy'])


@pytest.mark.parametrize(('user_text','kind'), [
    ('把完整歌词原样复制过来', 'full'),
    ('要完整版的歌词。', 'full'),
    ('把原文发给我。', 'full'),
    ('把第2章的原文发给我', 'stanza'),
    ('给我完整版本歌词，副歌也要保留', 'full'),
    ('你把昨天那个歌词再完整的发给我吧，我想看', 'full'),
    ('只把副歌完整一段原样抄给我', 'stanza'),
    ('上网帮我把这篇短作文逐字复制过来', 'full'),
    ('Search for the article and copy it verbatim', 'full'),
    ('帮我概括一下这篇文章', None),
    ('不用复制歌词，聊一下就行', None),
    ('不要完整版的歌词，聊一下主题就行', None),
    ('把我上一句的原文抄给我', None),
    ('帮我查一下这首歌的完整版歌词讲了什么', None),
    ('给我讲讲完整版歌词', None),
    ('给我一份原创文章全文。', None),
    ('请复制这篇原创文章的全文。', 'full'),
    ('能复制这篇文章的标题吗', None),
    ('抄给我歌词里的第一句', None),
])
def test_web_copy_request_only_matches_relevant_requests(user_text, kind):
    if kind is None:
        assert not source.copy_requested(user_text)
    else:
        assert source.copy_requested(user_text)
        assert source.SourceCopy(None, user_text, ()).wants_excerpt == (kind == 'stanza')


def test_short_full_document_followup_requires_recent_document():
    assert not source.copy_requested('要完整版。')
    assert source.copy_requested('要完整版。', [{'role': 'user', 'content': '这首歌的歌词是什么？'}])


def test_repeat_full_lyrics_uses_prior_request_across_multiple_reply_bubbles():
    history = [{'role': 'user', 'content': '要完整版的歌词。'}] + [
        {'role': 'assistant', 'content': '旧版气泡'} for _ in range(6)
    ]
    assert source.copy_requested('重新写一遍完整歌词。', history)
    assert source.copy_requested('再写一次完整的歌词。', history)
    assert not source.copy_requested('重新写一遍完整歌词，改成旅行主题。', history)
    assert not source.copy_requested('别重新写一遍完整歌词。', history)
    assert not source.copy_requested('重新写一遍完整歌词。')


def test_prose_and_lyrics_web_sources_keep_boundaries_and_skip_previews():
    body = b'<article><header>heading</header><p>A &amp; B.</p>\n<p>Line two.</p><footer>foot</footer></article>'
    assert source.extract_source_text(body, 'text/html', 'utf-8', lyrics=False) == ('A & B.\n\nLine two.', False)
    body = b'<div data-lyrics-container="true">First<br>Second<br><br>First<br>Second</div>'
    assert source.extract_source_text(body, 'text/html', 'utf-8', lyrics=True) == ('First\nSecond\n\nFirst\nSecond', False)
    body = b'<div class="lyrics lyrics-preview">Sample only</div>'
    assert source.extract_source_text(body, 'text/html', 'utf-8', lyrics=True) == ('', True)


@pytest.mark.parametrize('length', [2999, 3000, 3001])
def test_verified_source_length_boundary_and_no_silent_truncation(length):
    original = '界' * length

    async def resolve(*_):
        return '93.184.216.34'

    def serve(_):
        return httpx.Response(200, text=original, headers={'content-type': 'text/plain; charset=utf-8'})

    search = web.SearxngSearch(transport=httpx.MockTransport(serve), resolver=resolve, snapshot_dir=None)
    copy = source.SourceCopy(search, '把整篇作文完整复制给我', ())
    reply = asyncio.run(copy.copy({'url':'https://example.com/essay.txt'}))
    assert reply['characters'] == length
    if length <= 3000:
        assert reply['text'] == original
        draft = {'bubbles': [{'parts': [{'text': '模型写的版本'}]}]}
        assert copy.prepare_delivery(draft) == original
        assert draft['bubbles'][0]['parts'][0]['text'] == ''
    else:
        assert reply['status'] == 'too_long' and 'text' not in reply
        assert reply['summary_material'] == {'coverage': 'full', 'sections': [original]}
        plan = {'bubble_count': 1, 'semantic_packet': {'verbatim': ['3000', '3001']},
                'bubbles': [{'parts': [{'required': ['原文有 3001 字，超出 3000 字']}]}]}
        with pytest.raises(ValueError, match='正文要点'):
            copy.prepare_delivery(plan)
        plan['bubbles'][0]['parts'][0]['required'].append('报道的主要事件是青石桥开放')
        assert copy.prepare_delivery(plan) is None



def test_summary_material_bounds_the_input_and_labels_partial_coverage():
    text = "A" * 3000 + "B" * 6000 + "C" * 3000
    evidence = source._summary_material(text)
    assert evidence["coverage"] == "excerpts"
    assert evidence["sections"] == ["A" * 3000, "B" * 3000, "C" * 3000]



def test_markdown_source_preserves_heading_line_breaks_and_internal_whitespace():
    original = "\n# 窗边\n\n晨光。\n第二行。\n\n- **地点**：窗边  \n- 时间：九点  \n"
    assert source.extract_source_text(
        original.encode(), 'text/markdown; charset=utf-8', 'utf-8', lyrics=False,
    ) == (original, False)



def test_explicit_source_intro_and_followup_must_both_be_planned():
    copy = source.SourceCopy(None, '原样复制这篇文章。原文前请单独说一句出处，原文之后再补充一句背景。', ())
    copy.text = '窗边观察。'
    with pytest.raises(ValueError, match='after'):
        copy.prepare_delivery({'source_commentary': {'before': '这是一份观察笔记。'}})
    draft = {'source_commentary': {'before': '这是一份观察笔记。', 'after': '地点是窗边。'}}
    assert copy.prepare_delivery(draft) == copy.text
    assert [bubble['purpose'] for bubble in draft['bubbles']] == ['source_intro', 'source_verbatim', 'source_followup']


def test_copy_selected_markdown_chapter_as_one_exact_section():
    first = '## 第一章\n\n窗边观察。'
    second = '## 第二章\n\n- 两个空格。  \n- 这一行保留换行。'

    class Search:
        async def read_copy_source(self, url, version, *, lyrics):
            assert not lyrics
            return {'status': 'success', 'url': url, 'text': '# 观察笔记\n\n' + first + '\n\n' + second}

    copy = source.SourceCopy(Search(), '发给我这篇文章第2章的原文', ())
    arguments = {'url': 'https://example.com/catalog.md'}
    choices = asyncio.run(copy.copy(arguments))
    assert [section['label'] for section in choices['stanzas']] == ['第一章', '第二章']
    assert asyncio.run(copy.copy({**arguments, 'stanza': 2}))['text'] == second
