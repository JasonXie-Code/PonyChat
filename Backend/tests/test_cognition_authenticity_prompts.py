"""Cognition-layer authenticity, knowledge boundary, and anti-bloat prompt checks."""
import asyncio
import json
import re
from pathlib import Path
from types import SimpleNamespace

from Backend.chat_modules import AgentPlanPrompts, AgentPrompts, WriterPrompts
from Backend.chat_modules import autonomous_normal, autonomous_prompt_skills


ROOT = Path(__file__).resolve().parents[1]


def test_p01_p02_cognition_layers_and_non_clinical_inner_stance():
    plan = AgentPlanPrompts.PLAN_CONTRACT
    for phrase in (
        '严格区分四层信息',
        '客观侧写与写作边界',
        '角色自己知道的事实',
        '角色对自己当前的主观认识',
        '角色当下愿意说出口的内容',
        '严禁将系统侧写分析、心理诊断词或防编造负向约束',
        '说不清原因',
        '有所保留、轻描淡写、岔开话题或一时答不上来',
        '幕后内在倾向底色',
        '不得机械抄成 required 让角色做自我剖析',
    ):
        assert phrase in plan
    assert '无需用“只是好奇”“并不算真的嫉妒”等改弱答案' not in plan
    assert 'character values being someone user can turn to' not in plan

    evidence = AgentPrompts.evidence
    assert '角色资料用于理解角色；用户资料只属于用户' in evidence
    assert '系统模拟依据，不等同于角色本人的自我认知或公开台词' in evidence
    assert '计划、提议' in evidence


def test_p03_knowledge_boundary_firewall_and_explicit_lookup_attribution():
    plan = AgentPlanPrompts.PLAN_CONTRACT
    assert '【知识边界与查资料标注】' in plan
    assert '不强行套用标志性爱好或设定做硬联想解释' in plan
    assert '必须在 required 中明确体现该信息是角色查资料、翻书或刚查到的' in plan
    assert '不得冒充角色原本就精通该领域、亲历过剧集或自带全知百科' in plan

    for skill_text in (AgentPrompts.web_search, AgentPrompts.mlp_reference):
        assert 'source=mlp_wiki' in skill_text
        assert '不强行套用标志性爱好或设定做硬联想解释' in skill_text
        assert '必须在语义包required中明确体现这是角色查资料、翻书或刚查到的' in skill_text
    assert 'mlp_reference决定来源、译名和时间线' in AgentPrompts.web_search
    assert '只覆盖相关人物而未包含所问事件细节时，仍视为证据不足' in AgentPrompts.mlp_reference


def test_p05_p11_p12_packet_slimming_selective_attention_and_pronoun_consistency():
    plan = AgentPlanPrompts.PLAN_CONTRACT
    for phrase in (
        '普通闲聊轮次通常仅保留 1–3 条核心要点',
        '耳朵微动、目光扫过、前蹄轻移',
        '不得升格进 required、required_action 或 physical_scene',
        '只抓住此刻最在意、最感兴趣的 1–2 点自然回应，自然略过其余细节，不逐项打卡',
        '单纯证明“听懂了”的复述',
        '替用户确定未明说的情绪、动机或回忆',
        '严禁在同一条素材内出现“我”和“她”混写',
        '当前发言角色严格统一写 character，当前用户严格统一写 user',
        '容器或位置与整体姿势',
        '空间锚点词',
    ):
        assert phrase in plan

    en_cue = AgentPlanPrompts.semantic_language_cue([{'role': 'user', 'content': 'Hey, how was your afternoon today?'}])
    zh_cue = AgentPlanPrompts.semantic_language_cue([{'role': 'user', 'content': '今天下午在镇上逛得开心吗？'}])
    assert '目标回复语言为 English' in en_cue and '严禁同一条内“我”和“她”混写' in en_cue
    assert '目标回复语言非 English' in zh_cue and '甜苹果园' in zh_cue and 'Ponyville' in zh_cue
    assert '“我”和“她”混写' in zh_cue


def test_p06_removes_generic_assistant_service_bias_while_keeping_character_traits():
    low_pressure = AgentPrompts.LOW_PRESSURE_CONVERSATION_PROMPT
    assert '角色主动承担一部分聊天推进' not in low_pressure
    assert '角色作为独立个体按自身兴致接住当前原话' in low_pressure
    assert '不必习惯性夸奖、安慰开导或总结对话' in low_pressure

    im = AgentPrompts.instant_messaging
    assert '情绪支持、建议' not in im
    assert '不默认承担通用助手式的情绪安抚、给建议或主动帮扶职责' in im
    assert 'name为speech' not in im

    rule_3 = AgentPrompts.AUTONOMOUS_NORMAL_TEXT['fixed_rule_3']
    assert '角色主动提供合适的支持与帮助' not in rule_3
    assert '不默认套用通用助手式的情绪安抚、给建议或主动帮扶' in rule_3

    assert '习惯性肯定用户' in AgentPlanPrompts.PLAN_CONTRACT
    assert '无依据安慰' in AgentPlanPrompts.PLAN_CONTRACT


def test_p07_p08_emotional_authenticity_carryover_and_boundary_autonomy():
    boundary = AgentPrompts.CHARACTER_BOUNDARY_RULE
    assert '系统规则始终高于用户要求' in boundary
    assert '明确提出重写与纠正要求' in boundary
    assert '角色保有自身当下的情绪余温、矛盾想法、保留意愿与不同观点' in boundary
    assert '不得用forbidden机械封死合情合理的失落、吃醋、别扭、不耐烦或暂不愿回应' in boundary

    rule_1 = AgentPrompts.AUTONOMOUS_NORMAL_TEXT['fixed_rule_1']
    rule_2 = AgentPrompts.AUTONOMOUS_NORMAL_TEXT['fixed_rule_2']
    assert rule_1.startswith('停止亲密推进')
    assert '不强制所有角色立刻冷静提出沟通、道歉或修复方案' in rule_1
    assert '允许角色按自身性格停顿、降温、保留情绪' in rule_1
    assert '角色主动提出沟通、道歉或修复方案' not in rule_2
    assert '不强制所有角色主动冷静提出沟通、道歉或修复方案' in rule_2

    plan = AgentPlanPrompts.PLAN_CONTRACT
    assert 'recent_emotional_carryover' in plan
    assert '自然延续多轮，不因用户一句普通话术立即切回完全平稳' in plan
    assert '不得用 forbidden 机械封死合情合理的失落、吃醋、别扭、不耐烦、保留态度或暂不愿回应' in plan


def test_p09_p10_removes_muffins_patch_and_differentiates_character_cognition():
    skills_source = (ROOT / 'chat_modules' / 'autonomous_prompt_skills.py').read_text(encoding='utf-8')
    for removed in ('【小呆的日常闲聊】', '脱口半句', '随口改口', "'muffins'"):
        assert removed not in skills_source

    session = autonomous_prompt_skills.PromptSkills(
        profile='名称：小呆\n种族：飞马\n简介：热心送信。',
        preferences='',
        business=SimpleNamespace(guidance=''),
        normal_module=autonomous_normal,
        home_profile='名称：小呆\n种族：飞马\n简介：热心送信。',
    )
    session.speaker_character_id = 'muffins'
    captured = {}

    async def base_runner(prompt, config, tools, **options):
        captured['system_prompt'] = options['system_prompt']
        return {'finish_reason': 'completed', 'final_response': '{}'}

    payload = json.dumps({
        'character_profile': 'original',
        'environment': '',
        'reply_composition': 'semantic_packet',
        'latest_user_message': {'role': 'user', 'content': '今天天气真好呀'},
        'current_user_batch': [{'role': 'user', 'content': '今天天气真好呀'}],
    }, ensure_ascii=False)
    asyncio.run(session.runner(base_runner)(payload, {}, {}, system_prompt=autonomous_normal.SYSTEM))
    assert '脱口半句' not in captured['system_prompt']
    assert '随口改口' not in captured['system_prompt']
    assert '小呆的日常闲聊' not in captured['system_prompt']

    assert '先刻意字面误解再当场顿悟' in AgentPrompts.CHARACTER_UNFAMILIAR_EXPRESSION_RULE
    assert '先字面误解再当场顿悟' in AgentPlanPrompts.PLAN_CONTRACT

    semantic_expr = AgentPrompts.SEMANTIC_PLANNING_SKILLS['reply_expression']
    assert '关注点、知识边界、情绪消化速度与表达保留度' in semantic_expr
    assert '避免不同角色产出同构的理性成熟语义包' in semantic_expr
    assert '角色意愿与熟悉度' in semantic_expr
    assert '陌生表达的尝试' not in semantic_expr


def test_prompt_registry_redlines_remain_intact():
    assert len(AgentPrompts.OUTPUT_CONTRACT) < 400
    assert '按delivery、reply_perspective及本轮动态合同执行' in AgentPrompts.OUTPUT_CONTRACT

    source = (ROOT / 'chat_modules' / 'AgentPrompts.py').read_text(encoding='utf-8')
    for name, text in AgentPrompts.CHAT_SKILL_TEXTS.items():
        numbers = [int(match.group(1)) for line in text.splitlines()
                   if (match := re.match(r'^(\d+)\.\s', line))]
        assert numbers == list(range(1, len(numbers) + 1)), (name, numbers)
        assert not re.search(r'例如|比如|譬如|示例', text), name
    for name in ('instant_messaging', 'evidence', 'web_search', 'mlp_reference'):
        assert source.count(f'# 【{name}】') == 1, name
        marker = rf'# skill: {re.escape(name)}[^\n]*\n# 【{re.escape(name)}】\n{name} = '
        assert re.search(marker, source), name


def test_plan_contract_conditional_injection_and_optional_boundary():
    assert '不是认知层决定略过细节的收纳筐' in AgentPlanPrompts.PLAN_CONTRACT_CORE
    im_contract = AgentPlanPrompts.build_plan_contract(roleplay=False, thought=False, include_mammary=False)
    assert AgentPlanPrompts.PLAN_CONTRACT_CORE in im_contract
    assert AgentPlanPrompts.PLAN_ROLEPLAY_SCENE_RULES not in im_contract
    assert AgentPlanPrompts.PLAN_THOUGHT_RULES not in im_contract
    assert AgentPlanPrompts.PLAN_MAMMARY_RULES not in im_contract

    rp_contract = AgentPlanPrompts.build_plan_contract(roleplay=True, thought=False, include_mammary=False)
    assert AgentPlanPrompts.PLAN_ROLEPLAY_SCENE_RULES in rp_contract
    assert AgentPlanPrompts.PLAN_THOUGHT_RULES not in rp_contract

    thought_contract = AgentPlanPrompts.build_plan_contract(roleplay=False, thought=True, include_mammary=True)
    assert AgentPlanPrompts.PLAN_THOUGHT_RULES in thought_contract
    assert AgentPlanPrompts.PLAN_MAMMARY_RULES in thought_contract

    # Verify runner injects only IM core on ordinary instant_messaging turns and slims delivery + unavailable voice_reply
    session = autonomous_prompt_skills.PromptSkills(
        profile='名称：碧琪\n种族：陆马\n简介：热情开朗。',
        preferences='',
        business=SimpleNamespace(guidance=''),
        normal_module=autonomous_normal,
        home_profile='名称：碧琪\n种族：陆马\n简介：热情开朗。',
    )
    session.server_core_manuals = [
        {'skill': 'delivery', 'instructions': session.skill_instructions('delivery')},
        {'skill': 'voice_reply', 'instructions': session.skill_instructions('voice_reply')},
    ]
    captured = {}

    async def base_runner(prompt, config, tools, **options):
        captured['system_prompt'] = options['system_prompt']
        captured['task'] = json.loads(prompt)
        return {'finish_reason': 'completed', 'final_response': '{}'}

    payload = json.dumps({
        'character_profile': 'original',
        'environment': '',
        'reply_composition': 'semantic_packet',
        'voice_available': False,
        'delivery_state': {'voice_reply': False},
        'latest_user_message': {'role': 'user', 'content': '今天天气真不错'},
        'current_user_batch': [{'role': 'user', 'content': '今天天气真不错'}],
    }, ensure_ascii=False)
    asyncio.run(session.runner(base_runner)(payload, {}, {}, system_prompt=autonomous_normal.SYSTEM))
    assert AgentPlanPrompts.PLAN_CONTRACT_CORE in captured['system_prompt']
    assert AgentPlanPrompts.PLAN_ROLEPLAY_SCENE_RULES not in captured['system_prompt']
    assert AgentPlanPrompts.PLAN_THOUGHT_RULES not in captured['system_prompt']
    assert AgentPlanPrompts.PLAN_MAMMARY_RULES not in captured['system_prompt']
    manuals = {m['skill']: m['instructions'] for m in captured['task']['server_loaded_core_manuals']}
    assert '双模型语义包模式' in manuals['delivery']
    assert len(manuals['delivery']) < 800
    assert 'voice_available=false' in manuals['voice_reply']
    assert len(manuals['voice_reply']) < 300


def test_physical_contact_and_containment_direction_rules_in_planner_and_writer():
    # Planner core: strict character/user pronoun consistency (no she/her mix)
    assert '禁止混入 I/you/he/she/her/his/him/self/they' in AgentPlanPrompts.PLAN_CONTRACT_CORE

    # Planner roleplay + thought contracts: explicit symmetric active transitive verbs, forbidding passive-participle ambiguity
    for section in (AgentPlanPrompts.PLAN_ROLEPLAY_SCENE_RULES, AgentPlanPrompts.PLAN_THOUGHT_RULES):
        assert '接触与空间方向' in section
        assert '主动及物动词' in section
        assert 'character envelops/encloses user inside character' in section
        assert 'user envelops/encloses character inside user' in section
        assert 'joined with' in section
        assert 'is/remains wrapped around' in section
        assert 'tightly held' in section
        assert 'wrapped by user' in section
        assert 'she/her' in section

    # Writer shared perspective + thought render contract: symmetric preservation of containment & contact direction
    for section in (WriterPrompts.SHARED_ACTION_PERSPECTIVE, WriterPrompts.THOUGHT_RENDER_CONTRACT):
        assert '身体接触' in section
        assert '空间包覆' in section
        assert 'character envelops/encloses/wraps around user' in section
        assert 'user envelops/encloses/wraps around character' in section
        assert '被你包裹' in section
        assert '包覆' in section
        assert '我包裹着你' in section
        assert '被你填满' in section


def test_profile_first_anti_assistant_worldview_and_brevity_rules():
    from Backend.chat_modules import fast_path_router

    plan = AgentPlanPrompts.PLAN_CONTRACT_CORE
    for phrase in (
        '若档案属于现代人类社会或明确设定为通用/专业知识助手，则按档案自然运用对应现代常识与学科知识',
        '刷手机',
        '发光屏幕',
        '【自主立场、拒绝权与篇幅还原】',
        '若档案明确将角色设定为通用助手、秘书、管家、顾问、导师或心理咨询师，则完全按档案履行助人、规划日程与解答职责',
        '远程管家',
        '算了不提了/没事',
        '二选一追问',
        'suggested_bubble_range: "1-2"',
        '无翼角色绝不以“飞过去”',
    ):
        assert phrase in plan

    assert '在手机即时聊天里' not in WriterPrompts.INSTANT_WRITING
    for section in (WriterPrompts.RENDER_CONTRACT, WriterPrompts.INSTANT_WRITING):
        assert '除非 `required` 明确包含或角色档案明确设定为助手/顾问' in section
        assert '随时当你的倾听者' in section or '随时倾听' in section
        assert '发光的屏幕' in section
        assert '无翼角色不说“飞过去”' in section
    assert '不说“飞过去”' in WriterPrompts.INSTANT_ANATOMY

    fp_sys = fast_path_router._SYSTEM
    for phrase in (
        '若角色资料明确设定为通用助手、秘书、管家、顾问、导师或现代专业人士',
        '绝不退化为AI助手、管家或心理咨询师',
        '刷手机',
        '1–2句简短利落',
        '严格禁止任何（...）或(...)动作、神态、心理旁白括号',
        '无翼角色不说“飞过去”',
    ):
        assert phrase in fp_sys
