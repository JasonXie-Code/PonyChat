from Backend.chat_modules.Prompts import AUTONOMOUS_SHORTCUTS_TEXT
from Backend.chat_modules.autonomous_shortcuts import ShortcutContract
from Backend.chat_modules.normal_nonstream import _story_progression_shortcut_guidance


def test_story_question_policy_reaches_legacy_and_autonomous_cognition():
    rows = [{'role': 'user', 'content': '推进剧情发展', 'system_instruction': 'story'}]
    story = ShortcutContract(rows, '种族：独角兽', speaker='twilight', main='twilight')
    policy = AUTONOMOUS_SHORTCUTS_TEXT['story_question_policy']
    for guidance in (_story_progression_shortcut_guidance(), story.guidance):
        assert policy in guidance
        for phrase in ('陈述句、感叹句和具体动作', '0–1 个问句', '最多 2 个',
                       '相邻气泡不得连续发问', '依赖用户作决定'):
            assert phrase in guidance
    description = ShortcutContract(
        [{'role': 'user', 'content': '描述心理活动', 'system_instruction': 'thought'}],
        '种族：独角兽', speaker='twilight', main='twilight',
    )
    assert policy not in description.guidance
