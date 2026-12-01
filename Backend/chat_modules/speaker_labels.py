"""Recognize speaker metadata copied into generated replies."""
import re


_SPEAKER_KEY = r"(?:发言者|说话者|实际发言者|speaker)"
_SPEAKER_HEADER = rf"[ \t]*{_SPEAKER_KEY}[ \t]*[:：=][ \t]*"
_SPEAKER_PREFIX = re.compile(
    rf"(?im)^([ \t]*[（(])?[ \t]*(?:(?:\*\*)?(?:"
    rf"\[{_SPEAKER_HEADER}[^\]\r\n]{{1,80}}\]|"
    rf"［{_SPEAKER_HEADER}[^］\r\n]{{1,80}}］|"
    rf"【{_SPEAKER_HEADER}[^】\r\n]{{1,80}}】|"
    r"【临时群聊发言[｜|][^】\r\n]{1,140}】"
    r")(?:\*\*)?[ \t]*)+"
)


def strip_generated_speaker_labels(text: str) -> str:
    """Strip copied turn-attribution wrappers from generated paragraph heads."""
    return _SPEAKER_PREFIX.sub(lambda match: match[1] or "", text)
