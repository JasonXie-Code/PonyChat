"""Normal-chat prompt composition for the existing Agent, preserving its guards.

Call run_skill_turn(actual_turn, **kwargs) at the request boundary. Each call owns
its catalog, profile and loaded modules; nothing is shared between users/turns.
The production service uses this entry; the lower-level turn keeps its guards.
"""
from __future__ import annotations
from .Prompts import (AUTONOMOUS_PROMPT_SKILLS_TEXT, CHAT_SKILL_TEXTS, INTERACTION_MODES_TEXT,
                      COGNITION_CORE, RELATIONSHIP_MODE_TEXT, calculation, evidence,
                      narrative, SKILL_WHEN, SKILL_TITLES, EXPRESSION_FULL_REFERENCE_POLICY,
                      EXPRESSION_MATERIAL_SOURCE_NOTE, EXPRESSION_MATERIAL_ROUTING,
                      SEMANTIC_PLANNING_SKILLS, SEMANTIC_VOICE_UNAVAILABLE_NOTE)

import hashlib
import json
import os
import re
import time
from copy import deepcopy

from .expression_core_bootstrap import conditional_core_names
from .harness_runtime import HarnessTool
from .prompt_surface_rules import dash_allowed, dash_policy
from .autonomous_direct import direct_system, expression_manual
from .autonomous_wire_format import compact_task_data
from . import interaction_modes
from .autonomous_prompt_rules import (
    character_body, reply_language, followup, followup_summary, speech,
)





def character_card(home_profile, full_profile=""):
    """Keep the creator's short card and bounded behavior/voice sections resident."""
    card = home_profile.strip()
    if not card:
        return AUTONOMOUS_PROMPT_SKILLS_TEXT['character_card_1']
    sections = []
    for title in ("性格与行动", "语言风格"):
        heading = re.search(rf"(?m)^##[ \t]+{title}[ \t]*$", full_profile)
        if not heading:
            continue
        next_heading = re.search(r"(?m)^##[ \t]+", full_profile[heading.end():])
        end = heading.end() + next_heading.start() if next_heading else len(full_profile)
        excerpt = " ".join(full_profile[heading.end():end].split())[:420]
        if excerpt:
            sections.append(f"【{title}｜原设定】{excerpt}")
    return "\n".join((card, *sections))


def search_profile(profile, query, offset=None):
    """Rank exact source windows by multiple terms, retaining evidence offsets."""
    if offset is not None and (offset != 0 or not query):
        start = min(max(0, int(offset)), len(profile))
        end = min(len(profile), start + 4000)
        return {"mode": "page", "text": profile[start:end], "start": start,
                "next_offset": end if end < len(profile) else None}
    terms = list(dict.fromkeys(re.findall(r"[\w]+", query.lower())))[:16]
    if not terms:
        raise ValueError("Search requires at least one word keyword")
    hits = []
    lowered = profile.lower()
    for term in terms:
        for match in list(re.finditer(re.escape(term), lowered))[:80]:
            start = max(0, profile.rfind("\n", 0, max(0, match.start() - 220)) + 1)
            start = max(start, match.start() - 420)
            end = min(len(profile), match.end() + 500)
            newline = profile.find("\n", end)
            if 0 <= newline < end + 200:
                end = newline
            excerpt = lowered[start:end]
            score = sum(1 for t in terms if t in excerpt)
            hits.append((score, start, end))
    spans = []
    for score, start, end in sorted(hits, key=lambda h: (-h[0], h[1])):
        if any(start < other_end and end > other_start for other_start, other_end in spans):
            continue
        spans.append((start, end))
        if len(spans) == 4:
            break
    matched_terms = [term for term in terms if term in lowered]
    snippets = [{"start": a, "end": b, "text": profile[a:b]} for a, b in spans]
    return {"mode": "search", "query_terms": terms, "matched_terms": matched_terms,
            "unmatched_terms": [t for t in terms if t not in matched_terms], "matched": bool(snippets), "snippets": snippets,
            "text": "\n\n".join(item["text"] for item in snippets),
            "next_offset": None if snippets else 0,
            "hint": AUTONOMOUS_PROMPT_SKILLS_TEXT['search_profile_1']}


class PromptSkills:
    def __init__(self, *, profile, preferences, business, normal_module, home_profile="",
                 reference_guidance="", preference_guidance="",
                 user_background=None, realtime_environment=""):
        from .autonomous_scene_facts import participant_context
        self.participants = participant_context(user_background)
        self.profile = profile
        self.realtime_environment = realtime_environment
        self.tool_call_limit = normal_module.NORMAL_TOOL_CALL_LIMIT
        self.turn_task_policy = normal_module.TURN_TASK_POLICY
        self.card = character_card(home_profile, profile)
        self.has_intro = bool(re.search(r"(?m)^简介：[ \t]*\S", home_profile))
        self.reference_searched = False
        self.reference_evidence = []
        self.reference_queries = set()
        self.keyword_retry_required = False
        self.gate_rejections = 0
        self.allow_dash = False
        self.server_core_manuals = []
        self.server_core_bootstrapped = False
        self.server_perspective = ''
        self.semantic_planning = False
        self.voice_unavailable_compact = False
        self.full_reference_supplied = False
        self.current_text = ""
        self.preferences = preferences
        self.reference_guidance = reference_guidance
        self.preference_guidance = preference_guidance
        self.business = business
        self.loaded = set()
        self.interaction_mode = None
        self.mode_review_message = None
        self.mode_reviewed_message = None
        self.reads = []
        self.attempts = []
        self.input_channel = None
        self.task_snapshot = {}
        self.catalog = {
            "evidence": (SKILL_WHEN["evidence"], evidence),
            "calculation": (SKILL_WHEN["calculation"], calculation),
            "character_body": (SKILL_WHEN["character_body"], character_body + "\n" + reference_guidance),
            "relationship": (SKILL_WHEN["relationship"], CHAT_SKILL_TEXTS['relationship']),
            "intimacy_expression": (SKILL_WHEN["intimacy_expression"], CHAT_SKILL_TEXTS['intimacy_expression']),
            "delivery": (SKILL_WHEN["delivery"], CHAT_SKILL_TEXTS['delivery']),
            "web_search": (SKILL_WHEN["web_search"], CHAT_SKILL_TEXTS['web_search']),
            "mlp_reference": (SKILL_WHEN["mlp_reference"], CHAT_SKILL_TEXTS['mlp_reference']),
            "memory": (SKILL_WHEN["memory"], CHAT_SKILL_TEXTS['memory']),
            "media_expression": (SKILL_WHEN["media_expression"], CHAT_SKILL_TEXTS['media_expression']),
            "media_handling": (SKILL_WHEN["media_handling"], CHAT_SKILL_TEXTS['media_handling']),
            "media_response": (SKILL_WHEN["media_response"], CHAT_SKILL_TEXTS['media_response']),
            "narrative": (SKILL_WHEN["narrative"], narrative),
            "schedule": (SKILL_WHEN["schedule"], getattr(self.business, "schedule_guidance", "")),
            "lifecycle": (SKILL_WHEN["lifecycle"], getattr(self.business, "lifecycle_guidance", "")),
            "handoff": (SKILL_WHEN["handoff"], getattr(self.business, "handoff_guidance", "")),
        }
        # Saved preferences travel in the task, so the skill only adds distinct guidance.
        preferences_body = CHAT_SKILL_TEXTS['preferences']
        if preference_guidance.strip() and preference_guidance.strip() != self.preferences.strip():
            preferences_body += "\n" + preference_guidance
        self.catalog["preferences"] = (SKILL_WHEN["preferences"], preferences_body)
        from .autonomous_behavior_policy import continuity
        self.catalog["continuity"] = (SKILL_WHEN["continuity"], continuity)
        self.catalog["speech"] = (SKILL_WHEN["speech"], speech)
        self.catalog["followup"] = (SKILL_WHEN["followup"], followup)
        self.catalog.update(interaction_modes.CATALOG)
        self.catalog['reply_expression'] = (SKILL_WHEN['reply_expression'], expression_manual())
        self.catalog['reply_language'] = (SKILL_WHEN['reply_language'], reply_language)
        self.catalog['voice_reply'] = (SKILL_WHEN['voice_reply'], CHAT_SKILL_TEXTS['voice_reply'])

    def _discard_conditional_skill(self, name):
        self.loaded.discard(name)
        self.server_core_manuals = [item for item in self.server_core_manuals if item['skill'] != name]

    def _preload_conditional_skills(self, data, names):
        if not self.server_core_bootstrapped:
            return []
        added = []
        for name in names:
            if name not in self.loaded:
                self.loaded.add(name)
                self.reads.append({'type': 'skill', 'name': name, 'executor': 'server_preload'})
                added.append({'skill': name, 'instructions': self.skill_instructions(name),
                              'scope': 'current_turn_only'})
        self.server_core_manuals.extend(added)
        for key in ('description_shortcut_contract', 'story_shortcut_contract'):
            if data.get(key) and 'shortcut' in self.loaded:
                data[key] = 'server_loaded_core_manuals:shortcut'
        return added

    def prepare_task_manuals(self, data):
        """Keep live contracts discoverable, without repeating their full manuals."""
        if not data.get("task_update") or "reply_composition" in data:
            self.semantic_planning = data.get("reply_composition") == "semantic_packet"
        delivery_state = data.get("delivery_state")
        prior_voice = bool(isinstance(delivery_state, dict) and delivery_state.get("voice_reply"))
        self.voice_unavailable_compact = (
            self.semantic_planning
            and data.get("voice_available") is False
            and not prior_voice
        )
        if getattr(getattr(self.business, 'request', None), '_normal_dead_spirit_reply', False):
            data.pop('description_shortcut_contract', None)
            data.pop('story_shortcut_contract', None)
            self.catalog.pop('shortcut', None)
            self._discard_conditional_skill('shortcut')
        relationship_context = data.get('relationship_context', self.task_snapshot.get('relationship_context')) or {}
        mode = relationship_context.get('relationship_mode') if isinstance(relationship_context, dict) else None
        mode = 'manual' if mode == 'manual' else 'auto'
        relationship_manual = CHAT_SKILL_TEXTS['relationship'] + '\n' + RELATIONSHIP_MODE_TEXT[mode]
        if self.catalog['relationship'][1] != relationship_manual:
            self._discard_conditional_skill('relationship')
            self.catalog['relationship'] = (SKILL_WHEN['relationship'], relationship_manual)
        if data.get('followup_contract'):
            data['followup_contract'] = followup_summary
        shortcut_manual = data.get('description_shortcut_contract') or data.get('story_shortcut_contract')
        if shortcut_manual:
            manual = shortcut_manual
            if manual not in {'load_chat_skill:shortcut', 'server_loaded_core_manuals:shortcut'}:
                if self.catalog.get('shortcut', ('', None))[1] != manual:
                    self._discard_conditional_skill('shortcut')
                self.catalog['shortcut'] = (SKILL_WHEN['shortcut'], manual)
            key = 'description_shortcut_contract' if data.get('description_shortcut_contract') else 'story_shortcut_contract'
            data[key] = 'load_chat_skill:shortcut'
        elif 'description_shortcut_contract' in data or 'story_shortcut_contract' in data:
            self.catalog.pop('shortcut', None)
            self._discard_conditional_skill('shortcut')
        data['available_skills'] = [{'name': name, 'when': pair[0]} for name, pair in self.catalog.items()]

    def _apply_lifecycle_context(self, data, *, live_update=False):
        spirit = bool(getattr(getattr(self.business, 'request', None), '_normal_dead_spirit_reply', False))
        terminal = bool(getattr(self.business, 'death_expected', False))
        switched_to_direct = data.get('reply_composition') == 'direct'
        if switched_to_direct:
            self.semantic_planning = False
            self.task_snapshot.pop('reply_composition', None)
            data.pop('reply_composition', None)
        if spirit:
            data['character_lifecycle'] = {'state': 'dead', 'reply_kind': 'spirit',
                                          'resurrection_allowed': False}
            data.setdefault('reply_constraints', {})['required_bubble_count'] = 1
        elif terminal:
            instruction = (
                '本轮原始用户消息包含当前角色的明确终局动作；在工具阶段先核对原文并调用stage_character_death暂存，'
                '再提交本轮终局回应。暂存不等于已提交，死亡随成功交付生效。'
            )
            if switched_to_direct:
                instruction += '本轮已切换为直接交付模式：请直接按原有parts[].text JSON协议交付终局回复，不再使用semantic_packet。'
            data['character_lifecycle'] = {'state': 'alive', 'terminal_receipt_required': True,
                                           'instruction': instruction}
            if live_update and getattr(self.business, 'lifecycle', None) is None:
                pending = list(data.get('required_tools_before_reply') or [])
                if 'stage_character_death' not in pending:
                    pending.append('stage_character_death')
                data['required_tools_before_reply'] = pending
        if spirit or terminal:
            guidance = getattr(self.business, 'lifecycle_guidance', '')
            if guidance:
                self.catalog['lifecycle'] = (SKILL_WHEN['lifecycle'], guidance)
            if 'lifecycle' not in self.loaded:
                self.loaded.add('lifecycle')
                self.reads.append({'type': 'skill', 'name': 'lifecycle', 'executor': 'server_material'})
                manual = {'skill': 'lifecycle', 'instructions': self.skill_instructions('lifecycle')}
                self.server_core_manuals.append(manual)
                if live_update:
                    data.setdefault('server_loaded_core_manuals', []).append(manual)
        if live_update and switched_to_direct:
            data.setdefault('server_loaded_core_manuals', []).append(
                {'skill': 'delivery', 'instructions': self.skill_instructions('delivery')}
            )

    def bind_live_input(self, channel):
        if channel is None or channel is self.input_channel:
            return
        self.input_channel = channel
        prepare = channel.prepare_input

        async def compact_update(rows):
            blocks = await prepare(rows)
            blocks = deepcopy(blocks)
            for block in blocks:
                if block.get('type') == 'text':
                    data = json.loads(block['text'])
                    self.prepare_task_manuals(data)
                    self._apply_lifecycle_context(data, live_update=True)
                    evidence = {**self.task_snapshot, **data}
                    batch = data.get('current_user_batch', [])
                    self.current_text = "\n".join(str(row.get('content') or '') for row in batch if isinstance(row, dict))
                    names = conditional_core_names(evidence, self.current_text, mode=self.interaction_mode)
                    if 'shortcut' in names:
                        names.append('continuity')
                    added = self._preload_conditional_skills(data, names)
                    if added:
                        data.setdefault('server_loaded_core_manuals', []).extend(added)
                        data['loaded_skills'] = sorted(self.loaded)
                    self.set_interaction_context(data, evidence, allow_tools=True)
                    if self.semantic_planning:
                        data['server_turn_guidance'] = self._semantic_turn_guidance(evidence)
                    for meta in (data.get('source_message_times') or {}).values():
                        if isinstance(meta, dict):
                            meta.pop('meaning', None)
                    compact_task_data(data)
                    self.task_snapshot.update(deepcopy(data))
                    block['text'] = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
                    break
            return blocks
        channel.prepare_input = compact_update

    @property
    def mode_review_pending(self):
        return (self.interaction_mode == 'instant_messaging'
                and self.mode_review_message is not None
                and self.mode_review_message != self.mode_reviewed_message)

    def set_interaction_context(self, data, evidence, *, allow_tools):
        self.mode_review_message = interaction_modes.scene_action_for_review(evidence)
        context = {'previous_mode': interaction_modes.previous_mode(evidence),
                   'selected_this_turn': self.interaction_mode}
        if allow_tools and self.mode_review_pending:
            context['selected_this_turn'] = None
            context['selection_required'] = INTERACTION_MODES_TEXT['REVIEW']
        data['interaction_context'] = context

    async def load(self, args):
        """Read one or more skill manuals in a single round trip.

        Fixed manuals are re-read every turn, so the single-name form made the
        Agent spend one model round trip per manual before it could start
        answering. `names` lets it read the whole fixed set at once; the
        single-name form and its result shape are unchanged.
        """
        batch = args.get("names")
        if batch is None:
            requested = [args["name"]] if args.get("name") else []
        else:
            requested = list(batch) if isinstance(batch, list) else []
        names = list(dict.fromkeys(str(name) for name in requested))
        if not names:
            raise ValueError("Provide a skill name or a names list")
        if len(names) > len(self.catalog):
            raise ValueError("Too many chat skills requested at once")
        loaded = []
        for name in names:
            if name not in self.catalog:
                raise ValueError("Unknown chat skill")
            if name in interaction_modes.MODES:
                self.loaded.difference_update(interaction_modes.MODES)
                self.server_core_manuals = [item for item in self.server_core_manuals
                                            if item['skill'] not in interaction_modes.MODES]
                self.interaction_mode = name
                self.mode_reviewed_message = self.mode_review_message
            self.loaded.add(name)
            self.reads.append({"type": "skill", "name": name})
            item = {"skill": name, "instructions": self.skill_instructions(name),
                    "scope": "current_turn_only"}
            if name == 'instant_messaging':
                from datetime import datetime, timezone
                item['realtime_context'] = {
                    'server_time': datetime.now(timezone.utc).isoformat(),
                    'environment': self.realtime_environment,
                }
            loaded.append(item)
        if len(loaded) == 1 and batch is None:
            return loaded[0]
        return {"skills": loaded}

    def skill_instructions(self, name):
        """Use the registered name as the main title, retaining all body text."""
        title = SKILL_TITLES[name]
        body = self.catalog[name][1]
        if self.semantic_planning:
            if name == 'voice_reply' and self.voice_unavailable_compact:
                body = SEMANTIC_VOICE_UNAVAILABLE_NOTE
            else:
                body = SEMANTIC_PLANNING_SKILLS.get(name, body)
        return body if body.startswith(title + '\n') else title + '\n' + body

    async def reference(self, args):
        query = str(args.get("query") or "").strip()
        if not query and "offset" not in args:
            raise ValueError("Provide query keywords or an explicit page offset")
        result = search_profile(self.profile, query, args.get("offset"))
        if result["mode"] == "search":
            self.reference_searched = True
            self.reference_queries.add(tuple(sorted(result["query_terms"])))
            self.keyword_retry_required = len(self.reference_queries) == 1 and len(result["matched_terms"]) < min(2, len(result["query_terms"]))
        result["keyword_retry_required"] = self.keyword_retry_required
        if self.keyword_retry_required:
            result["next_action"] = AUTONOMOUS_PROMPT_SKILLS_TEXT['result_next_action_1']
        self.reference_evidence.append(result)
        self.reference_evidence = self.reference_evidence[-4:]
        self.reads.append({"type": "character_reference", "query": query, "offset": args.get("offset"),
                           "query_terms": result.get("query_terms", []),
                           "matched_terms": result.get("matched_terms", []),
                           "unmatched_terms": result.get("unmatched_terms", []),
                           "keyword_retry_required": self.keyword_retry_required,
                           "matched": result.get("matched"), "source_spans":
                           [{"start": x["start"], "end": x["end"]} for x in result.get("snippets", [])]})
        return {**result, "total_characters": len(self.profile),
                "note": AUTONOMOUS_PROMPT_SKILLS_TEXT['reference_1']}

    def transform(self, prompt, system, *, allow_tools=True):
        blocks = deepcopy(prompt) if isinstance(prompt, list) else None
        if blocks is not None:
            index = next(i for i, b in enumerate(blocks) if b.get("type") == "text")
            data = json.loads(blocks[index]["text"])
        else:
            data = json.loads(prompt)
        batch = data.get("current_user_batch") or [data.get("latest_user_message") or {}]
        if not isinstance(batch, list):
            batch = [batch]
        self.current_text = "\n".join(str(m.get("content", "")) if isinstance(m, dict) else str(m) for m in batch)
        self.allow_dash = dash_allowed(data, self.preferences)
        # Character material stays in task data. Keep the complete source so
        # conditional traits and relationships are not lost to a short card.
        data["character_profile"] = self.profile or self.card
        request = getattr(self.business, 'request', None)
        username = getattr(request, 'username', None)
        character_id = getattr(self, 'speaker_character_id', None) or getattr(request, 'character_id', None)
        if username and character_id:
            from ..certified_voice_policy import character_supports_voice, VOICE_UNAVAILABLE_GUIDANCE
            if not character_supports_voice(username, character_id):
                data['character_voice_capability'] = VOICE_UNAVAILABLE_GUIDANCE
                self.catalog['voice_reply'] = (SKILL_WHEN['voice_reply'], VOICE_UNAVAILABLE_GUIDANCE)
                if isinstance(data.get('delivery_state'), dict):
                    data['delivery_state']['voice_reply'] = False
        # Verbatim evidence selection, not a generated persona or inferred mood.
        profile_lines = (self.profile or self.card).splitlines()
        data['foreground_source_evidence'] = {
            'character_profile_quotes': [line.strip() for line in profile_lines
                if any(term in line for term in ('陆马', '独角兽', '飞马', '天角兽', '保持未知', '资料不足'))],
            'body_manual_quotes': [line.strip() for line in CHAT_SKILL_TEXTS['character_body'].splitlines()
                if '蹄' in line and any(term in line for term in ('手', '指', '抓握'))],
            'source_note': EXPRESSION_MATERIAL_SOURCE_NOTE}
        data["participants"] = deepcopy(self.participants)
        if self.reference_evidence:
            data["character_reference_evidence"] = deepcopy(self.reference_evidence)
        # Trusted task material is supplied once; the Agent can still change mode.
        if self.interaction_mode is None:
            mode = interaction_modes.previous_mode(data)
            self.interaction_mode = mode
            self.loaded.add(mode)
            self.reads.append({'type': 'skill', 'name': mode, 'executor': 'server_material'})
            self.server_core_manuals.append({'skill': mode, 'instructions': self.skill_instructions(mode)})
        environment = str(data.get("environment") or "")
        if self.preferences:
            environment = environment.replace(self.preferences, "")
            data["saved_custom_preferences"] = self.preferences
        if self.preference_guidance:
            environment = environment.replace(self.preference_guidance, "")
        data["environment"] = environment.strip()
        # Until this turn selects a mode, use the real-time context by default.
        if self.interaction_mode != 'virtual_roleplay':
            if self.realtime_environment:
                data["environment"] = '\n'.join(filter(None, (data["environment"], self.realtime_environment)))
        else:
            data.pop("server_time", None)
        self.prepare_task_manuals(data)
        self._apply_lifecycle_context(data)
        shortcut_needs_continuity = self.server_core_bootstrapped and (
            data.get('description_shortcut_contract') or data.get('story_shortcut_contract'))
        for name, needed in (
            ('continuity', data.get('current_scene') is not None or shortcut_needs_continuity),
            ('followup', data.get('followup_contract')),
        ):
            if needed and name not in self.loaded:
                self.loaded.add(name)
                self.reads.append({'type': 'skill', 'name': name, 'executor': 'server_material'})
                self.server_core_manuals.append({'skill': name, 'instructions': self.skill_instructions(name)})
        # Keep available calendar summaries intact; compact only explicit missing placeholders.
        calendar = data.get("calendar_memory")
        if isinstance(calendar, dict):
            for kind in ("daily", "weekly", "monthly", "annual"):
                if isinstance(calendar.get(kind), list):
                    entries = calendar[kind]
                    calendar[kind] = [e for e in entries if e.get("status") != "missing"]
                    calendar[kind + "_missing_periods"] = [e.get("period") for e in entries if e.get("status") == "missing"]
        # The tool returns manuals in this session. Never inject them again into
        # system on retries; this keeps the task prompt stable and avoids copies.
        from .AgentPrompts import AGENT_LANGUAGE_STYLE_POLICY, EMOJI_REPLY_POLICY
        from .system_instructions import SYSTEM_INSTRUCTION_POLICY
        new_system = "\n".join((direct_system(COGNITION_CORE), SYSTEM_INSTRUCTION_POLICY, EMOJI_REPLY_POLICY,
                                self.turn_task_policy, EXPRESSION_MATERIAL_ROUTING, AGENT_LANGUAGE_STYLE_POLICY))
        if data.get("defer_reply_state"):
            from .Prompts import FOREGROUND_REPLY_STATE_PROMPT
            new_system += "\n\n" + FOREGROUND_REPLY_STATE_PROMPT
        conditional = conditional_core_names(data, self.current_text, mode=self.interaction_mode)
        self._preload_conditional_skills(data, conditional)
        required_skills = ['evidence']
        if 'relationship' in conditional:
            required_skills.append('relationship')
        required_skills.extend(['reply_expression', 'reply_language',
                                'voice_reply', 'delivery', 'character_body'])
        # State-dependent rules are read as skills, never appended to system.
        scene_fields = (data.get('current_scene') or {}).get('fields') or {}
        if any(key.startswith('item:') and isinstance(item, dict) and item.get('value')
               for key, item in scene_fields.items()):
            required_skills.append('continuity')
        self.set_interaction_context(data, data, allow_tools=allow_tools)
        if data.get('web_images_available'):
            self.catalog['image_style'] = (SKILL_WHEN['image_style'], CHAT_SKILL_TEXTS['image_style'])
            data['available_skills'].append({'name': 'image_style', 'when': self.catalog['image_style'][0]})
            # The catalog exposes image-style selection to the Agent.
        if data.get('current_scene') is not None:
            required_skills.append('continuity')
        if data.get('followup_contract'):
            required_skills.append('followup')
        if data.get('description_shortcut_contract') or data.get('story_shortcut_contract'):
            required_skills.append('shortcut')
            required_skills.extend(('character_body', 'continuity'))
        required_skills = list(dict.fromkeys(required_skills))
        # Invariant: one copy of each manual per prompt. A manual already handed
        # over in finalization_skills is never repeated in verified_observations,
        # and a skill the Agent read twice is still injected once.
        injected: set[str] = {item['skill'] for item in self.server_core_manuals}
        if not allow_tools:
            # Finalization can exhaust tools before every manual was read. Supply
            # the missing skill documents as explicit context, not system rules.
            finalization = [
                {'skill': name, 'instructions': self.skill_instructions(name)}
                for name in required_skills if name not in self.loaded]
            injected.update(item['skill'] for item in finalization)
            data['finalization_skills'] = finalization
        if self.loaded:
            data["loaded_skills"] = sorted(self.loaded)
            if data.get("previous_attempt"):
                observations = data.setdefault("verified_observations", [])
                carried = {item["result"]["skill"] for item in observations
                           if item.get('tool') == 'load_chat_skill'
                           and isinstance(item.get('result'), dict)}
                pending = [
                    {"tool": "load_chat_skill",
                     "result": {"skill": name, "instructions": self.skill_instructions(name)}}
                    for name in sorted(self.loaded)
                    if name not in injected and name not in carried]
                observations.extend(pending)
        data['required_skills_before_reply'] = [name for name in required_skills if name not in self.loaded]
        pending = list(data.get("required_tools_before_reply") or [])
        if allow_tools and (self.interaction_mode is None or self.mode_review_pending or data['required_skills_before_reply']):
            if 'load_chat_skill' not in pending:
                pending.append('load_chat_skill')
        if allow_tools and ((not self.reference_searched and not self.full_reference_supplied) or self.keyword_retry_required):
            pending.append("read_character_reference")
        data["required_tools_before_reply"] = pending
        data["character_reference_policy"] = {"has_homepage_intro": self.has_intro,
            "searched_this_turn": self.reference_searched,
            "rule": AUTONOMOUS_PROMPT_SKILLS_TEXT['data_character_reference_policy_1']}
        if self.full_reference_supplied:
            data['character_reference_policy'].update(
                full_reference_supplied=True,
                rule=EXPRESSION_FULL_REFERENCE_POLICY)
        if self.server_core_manuals:
            data['server_loaded_core_manuals'] = [
                {**item, 'instructions': self.skill_instructions(item['skill'])}
                if (item['skill'] in SEMANTIC_PLANNING_SKILLS
                    or (item['skill'] == 'voice_reply' and self.voice_unavailable_compact))
                else item
                for item in self.server_core_manuals
            ]
            data['non_speech_perspective_contract'] = (
                SEMANTIC_PLANNING_SKILLS['reply_perspective'] if self.semantic_planning else self.server_perspective
            )
        guidance = []
        if data.get("completion_feedback"):
            guidance.append(AUTONOMOUS_PROMPT_SKILLS_TEXT['transform_2'].strip())
        if self.semantic_planning:
            from .AgentPlanPrompts import PLAN_CONTRACT_CORE
            new_system += '\n' + PLAN_CONTRACT_CORE
            guidance.extend(self._semantic_turn_guidance(data))
        if guidance:
            data['server_turn_guidance'] = guidance
        data["visible_punctuation_policy"] = dash_policy(data, self.preferences)
        for meta in (data.get("source_message_times") or {}).values():
            if isinstance(meta, dict):
                meta.pop("meaning", None)
        compact_task_data(data)
        # Keep stable rule/profile bytes before changing state for prefix caching.
        # Reorder only: never cache a response or omit fresh per-turn data.
        stable = ('server_loaded_core_manuals', 'non_speech_perspective_contract', 'character_profile')
        data = {**{key: data[key] for key in stable if key in data},
                **{key: value for key, value in data.items() if key not in stable}}
        # Finish with the actual conversation and current request. Background
        # projections/tool catalogs must not displace the newest user turn.
        # Reorder only: preserve every source message and batch boundary.
        for key in ("recent_raw_messages", "current_user_batch", "latest_user_message"):
            if key in data:
                data[key] = data.pop(key)
        self.task_snapshot = deepcopy(data)
        encoded = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        if blocks is not None:
            blocks[index]["text"] = encoded
        self.attempts.append({"before_system_characters": len(system), "after_system_characters": len(new_system),
                              "interaction_previous_mode": interaction_modes.previous_mode(data),
                              "before_input_characters": len(json.dumps(prompt, ensure_ascii=False)),
                              "after_input_characters": len(json.dumps(blocks or encoded, ensure_ascii=False)),
                              "loaded_skills": sorted(self.loaded)})
        return blocks if blocks is not None else encoded, new_system

    def _semantic_turn_guidance(self, data):
        from .AgentPlanPrompts import (
            PLAN_GROUP_CHAT_RULES, PLAN_MAMMARY_RULES, PLAN_ROLEPLAY_SCENE_RULES,
            PLAN_STALE_RELATIONSHIP_PAGE_RULE, PLAN_THOUGHT_RULES,
            attribution_prompt, has_mammary_topic, semantic_language_cue,
        )
        history = data.get('recent_raw_messages') or []
        batch = data.get('current_user_batch') or []
        instruction = (data.get('reply_constraints') or {}).get('system_instruction') or {}
        thought = instruction.get('kind') == 'thought'
        roleplay = self.interaction_mode == 'virtual_roleplay'
        scene = data.get('current_scene')
        guidance = []
        distinct_speakers = {
            str(row.get('speaker_character_id') or row.get('speaker_name') or '').strip()
            for row in history[-12:]
            if isinstance(row, dict) and row.get('role') == 'assistant'
            and (row.get('speaker_character_id') or row.get('speaker_name'))
        }
        env_text = str(data.get('environment') or '')
        is_group_turn = bool(data.get('group_chat')) or ('【当前临时群聊】' in env_text) or len(distinct_speakers) >= 2
        if is_group_turn:
            guidance.append(PLAN_GROUP_CHAT_RULES)
        rel_ctx = data.get('relationship_context')
        if isinstance(rel_ctx, dict) and isinstance(rel_ctx.get('relationship_page'), dict) and rel_ctx['relationship_page']:
            guidance.append(PLAN_STALE_RELATIONSHIP_PAGE_RULE)
        if roleplay or scene is not None:
            guidance.append(PLAN_ROLEPLAY_SCENE_RULES)
        if thought:
            guidance.append(PLAN_THOUGHT_RULES)
        mammary_parts = [self.current_text,
            *(str(row.get('content') or '') for row in history[-8:] if isinstance(row, dict)),
            json.dumps(scene, ensure_ascii=False) if scene is not None else '']
        if has_mammary_topic('\n'.join(mammary_parts)):
            guidance.append(PLAN_MAMMARY_RULES)
        if cue := attribution_prompt(history, batch, thought=thought, roleplay=roleplay and not instruction):
            guidance.append(cue)
        guidance.append(semantic_language_cue(batch, history))
        return guidance

    def runner(self, base_runner):
        async def call(prompt, config, tools, **options):
            force_no_tools = bool(options.pop('force_no_tools', False))
            delivery_only = bool(options.get('delivery_only'))
            prompt, options["system_prompt"] = self.transform(
                prompt, options["system_prompt"], allow_tools=not force_no_tools and not delivery_only)
            channel = options.get('input_channel')
            self.bind_live_input(channel)
            if channel is not None:
                from .harness_live_input import LIVE_INPUT_RULE
                options['system_prompt'] += '\n' + LIVE_INPUT_RULE
            extra = {
                "load_chat_skill": HarnessTool(self.load, AUTONOMOUS_PROMPT_SKILLS_TEXT['extra_1'], {
                    "type": "object", "properties": {
                        "name": {"type": "string"},
                        "names": {"type": "array", "items": {"type": "string"}, "maxItems": 24}},
                    "additionalProperties": False}),
                "read_character_reference": HarnessTool(self.reference, AUTONOMOUS_PROMPT_SKILLS_TEXT['extra_2'], {
                    "type": "object", "properties": {"query": {"type": "string", "maxLength": 100},
                    "offset": {"type": "integer", "minimum": 0}}, "additionalProperties": False}),
            }
            guidance = []
            if delivery_only:
                tools = {k: v for k, v in tools.items() if k in options.get('delivery_tool_names', ())}
                extra = {}
                guidance.append(AUTONOMOUS_PROMPT_SKILLS_TEXT['call_1'].strip())
            if options.get('max_tool_calls') == 0 and not force_no_tools and not delivery_only and (
                    self.mode_review_pending or self.interaction_mode is None or
                    (not self.reference_searched and not self.full_reference_supplied) or self.keyword_retry_required):
                # Mode and reference requirements are added by this prompt adapter;
                # the outer format-repair loop cannot see them yet.
                options['max_tool_calls'] = self.tool_call_limit
            if options.get('max_tool_calls') == 0:
                tools, extra = {}, {}
                guidance.append(AUTONOMOUS_PROMPT_SKILLS_TEXT['call_2'].strip())
            if guidance:
                self.task_snapshot.setdefault('server_turn_guidance', []).extend(guidance)
                encoded = json.dumps(self.task_snapshot, ensure_ascii=False, separators=(',', ':'))
                if isinstance(prompt, list):
                    next(block for block in prompt if block.get('type') == 'text')['text'] = encoded
                else:
                    prompt = encoded
            tools = dict(tools)
            if 'calculate_math' in tools:
                original_calculator = tools['calculate_math']

                async def scoped_calculation(arguments):
                    if 'calculation' not in self.loaded:
                        raise ValueError(AUTONOMOUS_PROMPT_SKILLS_TEXT['calc_gate_1'])
                    return await original_calculator.callback(arguments)

                tools['calculate_math'] = HarnessTool(
                    scoped_calculation, original_calculator.description, original_calculator.parameters)
            if 'stage_memory' in tools:
                original = tools['stage_memory']

                async def scoped_memory(arguments):
                    if self.interaction_mode is None:
                        raise ValueError(AUTONOMOUS_PROMPT_SKILLS_TEXT['scoped_memory_1'])
                    return await original.callback(interaction_modes.scope_memory(arguments, self.interaction_mode))

                tools['stage_memory'] = HarnessTool(scoped_memory, original.description, original.parameters)
            result = await base_runner(prompt, config, {**tools, **extra}, **options)
            if result.get('finish_reason') == 'completed' and (
                    self.interaction_mode is None or ('load_chat_skill' in extra and self.mode_review_pending)):
                result['mode_selection_required'] = True
            if (self.task_snapshot or {}).get('reply_composition') == 'semantic_packet':
                result['reply_renderer_context'] = {
                    'interaction_mode': self.interaction_mode,
                    'visible_punctuation_policy': self.task_snapshot['visible_punctuation_policy'],
                    'user_profile': self.participants['user']['profile'],
                }
            return result
        return call


async def run_skill_turn(actual_turn, *, home_profile="", reference_guidance="",
                         preference_guidance="", user_background=None,
                         realtime_environment="", **kwargs):
    from . import autonomous_normal as normal
    from .harness_runtime import run_harness_turn
    session = PromptSkills(profile=kwargs["character_profile"], preferences=kwargs.get("personal_preferences", ""),
                           business=kwargs.get("business_tools"), normal_module=normal, home_profile=home_profile,
                           reference_guidance=reference_guidance, preference_guidance=preference_guidance,
                            user_background=user_background,
                            realtime_environment=realtime_environment)
    session.speaker_character_id = kwargs.get('speaker_character_id')
    bootstrap = None
    if os.environ.get('PONYCHAT_EXPRESSION_CORE_BOOTSTRAP', '1') == '1':
        from .expression_core_bootstrap import bootstrap_core
        bootstrap = await bootstrap_core(session, kwargs.get('messages'))
    args = dict(kwargs)
    args["harness_runner"] = session.runner(kwargs.get("harness_runner") or run_harness_turn)
    result = await actual_turn(**args)
    expression_review = {'status': 'disabled', 'executor': 'main_agent',
                         'independent_review_calls': 0}
    interaction_modes.attach_mode(result, session.interaction_mode or result.get("interaction_mode"))
    renderer = result.get('reply_renderer') or {}
    composer = renderer['model'] if renderer.get('status') == 'rendered' else 'agent'
    result["prompt_skills"] = {"version": "agent-scoped-skills-v4-role-led", "reply_composer": composer, "expression_review": expression_review, "dash_allowed": session.allow_dash, "has_homepage_intro": session.has_intro, "searched_this_turn": session.reference_searched, "gate_rejections": session.gate_rejections, "attempts": session.attempts, "reads": session.reads,
                               "interaction_mode": result.get("interaction_mode"),
                               "profile_before": len(session.profile), "profile_after": len(session.profile or session.card),
                               "profile_sha256": hashlib.sha256(session.profile.encode()).hexdigest()}
    if bootstrap is not None:
        bootstrap['manuals'].extend(item['name'] for item in session.reads if item.get('executor') == 'server_preload'
                                    and item['name'] not in bootstrap['manuals'])
    result['prompt_skills']['core_bootstrap'] = bootstrap
    return result
