"""Scoped business decisions owned by the replying Agent."""
from .Prompts import AUTONOMOUS_BUSINESS_TEXT, schedule, lifecycle, handoff
import json
import re
from .harness_runtime import HarnessToolValidationError
from .autonomous_contracts import user_batch
from .system_instructions import current_system_instruction


class BusinessTools:
    def __init__(self, request, history, shortcut, settings, candidates):
        self.request, self.history, self.shortcut = request, history, shortcut
        self.settings, self.candidates = settings, candidates
        self.schedules = []
        self.lifecycle = None
        self.followup_decision = None
        batch = user_batch(history)
        instruction = current_system_instruction(history)
        self.text = instruction['content'] if instruction else '\n'.join(m.get('content', '') for m in batch)
        self.reminder_expected = bool(settings.enabled
            and not getattr(request, '_normal_internal_proactive_trigger', False)
            and re.search(r'(?:\d+|[零一二两三四五六七八九十百半]+)(?:秒|分钟|小时)后(?:请|记得|帮我)?提醒我', self.text)
            and not re.search(r'如果|假如|假设|不要|不用|取消|不需要', self.text))
        from .normal_lifecycle import is_explicit_character_death_action
        name = getattr(request, '_normal_speaker_character_name', '') or ''
        targets_current_character = (
            '你' in self.text
            or bool(re.search(r'\b(?:you|your|yourself)\b', self.text, re.I))
            or bool(name and name in self.text)
        )
        self.death_expected = (is_explicit_character_death_action(self.text,character_name=name)
            and targets_current_character
            and not getattr(request, '_normal_dead_spirit_reply',False))
        self.schedule_guidance = schedule + str(settings.enabled)
        self.lifecycle_guidance = lifecycle
        if getattr(request, '_normal_dead_spirit_reply', False):
            from .Prompts import lifecycle_spirit_rules
            from .normal_spirit import SPIRIT_TEXT_LIMIT
            self.lifecycle_guidance += ('\n' + lifecycle_spirit_rules
                + f'\n显形描写与短台词的片段文字合计不得超过{SPIRIT_TEXT_LIMIT}个字符；用户要求详细描述或多个气泡时，仍遵守本轮灵魂短回应规则。')
        self.handoff_guidance = handoff + json.dumps(candidates, ensure_ascii=False)

    def register(self, capability):
        from .autonomous_schedule import SCHEDULE_SCHEMA
        from copy import deepcopy
        schema = deepcopy(SCHEDULE_SCHEMA)
        if getattr(self.request, '_defer_reply_state', False):
            schema['properties']['kind']['enum'] = ['agreed']
        capability('stage_schedule', AUTONOMOUS_BUSINESS_TEXT['register_1'], schema, self.schedule)
        capability('stage_character_death', AUTONOMOUS_BUSINESS_TEXT['register_2'], {
            'type':'object','properties':{'source_message_id':{'type':'string','maxLength':256},
            'reason':{'type':'string','minLength':1,'maxLength':300}},
            'required':['source_message_id','reason'],'additionalProperties':False}, self.death)
        temp_group_suppress_handoff = bool(
            getattr(self.request, '_temp_group_active_for_turn', False)
            or getattr(self.request, '_normal_temp_group_auto_continue', False)
        )
        if self.candidates and getattr(self.request, '_normal_enable_stage3_handoff_events', False) and not temp_group_suppress_handoff:
            capability('handoff_reply', AUTONOMOUS_BUSINESS_TEXT['register_3'], {
                'type':'object','properties':{'reply_character_id':{'type':'string','enum':[r['reply_character_id'] for r in self.candidates]},
                'reason':{'type':'string','minLength':1,'maxLength':300}},
                'required':['reply_character_id','reason'],'additionalProperties':False}, self.handoff)

    async def schedule(self, arguments):
        from .autonomous_schedule import validate_schedule
        if self.lifecycle or getattr(self.request, '_normal_dead_spirit_reply', False):
            raise HarnessToolValidationError(AUTONOMOUS_BUSINESS_TEXT['schedule_2'])
        if not self.settings.enabled:
            raise HarnessToolValidationError(AUTONOMOUS_BUSINESS_TEXT['schedule_3'])
        if arguments['kind'] == 'followup':
            from .autonomous_followup import eligibility
            if eligibility(self):
                raise HarnessToolValidationError('当前不安排追发：' + eligibility(self))
        plan = validate_schedule(arguments, self.request, self.history)
        def identity(item):
            value = item['plan']
            return (item['kind'], item['source_message_id'],
                    re.sub(r'[\s，。,.!?！？]', '', value.get('summary', value.get('seed', ''))),
                    value.get('schedule_type'), value.get('target_delay_seconds'),
                    value.get('interval_seconds'), value.get('time_of_day'), tuple(sorted(value.get('days', []))))
        existing = next((item for item in self.schedules if identity(item) == identity(plan)), None)
        if existing:
            return {'staged': True, 'id': existing['id'], 'kind': existing['kind'], 'already_staged': True,
                    'note': AUTONOMOUS_BUSINESS_TEXT['schedule_4']}
        if len(self.schedules)>=4:
            raise HarnessToolValidationError('每轮最多4个调度草案')
        self.schedules.append(plan)
        return {'staged':True,'id':plan['id'],'kind':plan['kind'],'summary':plan['plan'].get('summary',plan['plan'].get('seed')),
                'note':AUTONOMOUS_BUSINESS_TEXT['schedule_1']}

    def finalize_delivery(self, data):
        from .autonomous_followup import finalize_followup
        spirit = bool(getattr(self.request, '_normal_dead_spirit_reply', False))
        error = self.shortcut.delivery_error(data) if self.shortcut.description and not spirit else ''
        if error:
            raise ValueError(error)
        dead = bool(self.lifecycle or getattr(self.request, '_normal_dead_spirit_reply', False))
        if dead:
            self.schedules.clear()
        if spirit:
            from .normal_spirit import validate_spirit_reply
            validate_spirit_reply(data)
        if self.reminder_expected and not dead and not any(p['kind'] == 'agreed' for p in self.schedules):
            raise ValueError(AUTONOMOUS_BUSINESS_TEXT['finalize_delivery_1'])
        decision = (None if getattr(self.request, "_defer_reply_state", False)
                    else finalize_followup(self, data))
        # Execution receipts are independent of style and semantic prose review.
        # Internal scheduler instructions are never a fresh user death event.
        if not getattr(self.request, '_normal_internal_proactive_trigger', False):
            if self.death_expected and self.lifecycle is None:
                raise ValueError(AUTONOMOUS_BUSINESS_TEXT['finalize_delivery_2'])
        return decision

    async def death(self, arguments):
        mid = arguments['source_message_id']
        row = next((m for m in user_batch(self.history) if m.get('message_id')==mid), None)
        if row is None or getattr(self.request, '_normal_dead_spirit_reply', False):
            raise HarnessToolValidationError(AUTONOMOUS_BUSINESS_TEXT['death_2'])
        # The model judges actual outcome from original context. A prompt command
        # alone is not evidence; semantic instructions prohibit jokes/hypotheticals.
        if re.search(r'如果|假如|假设|梦到|开玩笑|假死|装死|what if', row.get('content',''), re.I):
            raise HarnessToolValidationError(AUTONOMOUS_BUSINESS_TEXT['death_3'])
        from .normal_lifecycle import death_action_evidence, is_explicit_character_death_action
        content = row.get('content', '')
        name = getattr(self.request, '_normal_speaker_character_name', '') or ''
        if not (re.search(r'死|斩首|爆头|心脏|喉咙|脖子|death|died|dead|kill|murder|slay|slain|headshot|decapitat',
                          death_action_evidence(content), re.I)
                or is_explicit_character_death_action(content, character_name=name)):
            raise HarnessToolValidationError(AUTONOMOUS_BUSINESS_TEXT['death_4'])
        self.lifecycle = dict(arguments)
        cancelled = [item['id'] for item in self.schedules]
        self.schedules.clear()
        return {'staged':True,'state':'dead','cancelled_schedule_ids':cancelled,
                'note':AUTONOMOUS_BUSINESS_TEXT['death_1']}

    async def handoff(self, arguments):
        from .service import _normal_handoff_target_allowed
        from .normal_speaker import effective_speaker_character_id
        if arguments['reply_character_id'] not in {c['reply_character_id'] for c in self.candidates} or not await _normal_handoff_target_allowed(
                self.request, arguments['reply_character_id'], current_reply_id=effective_speaker_character_id(self.request)):
            raise HarnessToolValidationError(AUTONOMOUS_BUSINESS_TEXT['handoff_1'])
        self.request._normal_handoff_router_result = dict(arguments)
        return {'staged':True,**arguments}
