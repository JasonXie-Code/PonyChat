"""Count spoken questions in visible story bubbles."""
from collections.abc import Sequence
import re


_ACTION_ENDS = {'(': ')', '（': '）'}
_QUESTION_PUNCTUATION = re.compile(r'[?？][?？!！]*')


def _speech_without_verbatim(text: str, verbatim: Sequence[str]) -> str:
    for literal in sorted(filter(None, verbatim), key=len, reverse=True):
        text = text.replace(literal, ' ' * len(literal))
    visible = list(text)
    opened: list[tuple[int, str]] = []
    for index, char in enumerate(text):
        if char in _ACTION_ENDS:
            opened.append((index, _ACTION_ENDS[char]))
        elif char in _ACTION_ENDS.values() and opened:
            if opened[-1][1] != char:
                opened.clear()
                continue
            start, _ = opened.pop()
            visible[start:index + 1] = ' ' * (index + 1 - start)
    return ''.join(visible)


def story_question_violations(bubbles: list[str], *, verbatim: Sequence[str] = ()) -> dict:
    """Report total questions, the longest run of question bubbles, and the limit flag."""
    total = consecutive = longest_run = 0
    for bubble in bubbles:
        count = len(_QUESTION_PUNCTUATION.findall(_speech_without_verbatim(bubble, verbatim)))
        total += count
        consecutive = consecutive + 1 if count else 0
        longest_run = max(longest_run, consecutive)
    return {
        'total_questions': total,
        'consecutive_question_bubbles': longest_run,
        'violation': total > 2 or longest_run >= 2,
    }
