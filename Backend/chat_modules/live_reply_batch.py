"""Durable normal input batches with a separate retrieval phase."""
from __future__ import annotations

import asyncio
import json
import time

from fastapi.responses import JSONResponse, StreamingResponse

from .live_turn import LiveTurn
from .slow_reply import FACT_RETRIEVAL_TOOLS, is_stop_command, persist_interim_reply, stop_reply


def clean_request(request):
    # Never clone runtime locks, staged memory or a previous speaker's caches.
    from ..utils import ChatRequest
    clean = ChatRequest(**{name: request.__dict__[name] for name in ChatRequest.model_fields}).model_copy(deep=True)
    clean._supports_web_image_receipts = bool(getattr(request, '_supports_web_image_receipts', False))
    return clean


class ReplyBatch(LiveTurn):
    def __init__(self, request, client_id):
        super().__init__(request, client_id)
        self.template = clean_request(request)
        self.template.messages = []
        self.known.clear()
        self.revision = 0
        self.delivered = False
        self.delivery_gate = asyncio.Lock()
        self.attempt = None
        self.wake = asyncio.Event()
        self.predecessor = None
        self.input_ids = set()
        self.retrieval_request = None
        self.retrieval_tool = None
        self.retrieval_cancelled = False
        # The batch is the transport owner even when speaker routing creates children.
        self.delivery_owner_only = True

    def current(self, revision):
        return revision == self.revision and not self.retrieval_cancelled

    @property
    def follows_same_conversation(self):
        previous = self.predecessor
        return (previous is not None
                and (not self.template.conversation_id
                     or self.template.conversation_id == previous.request.conversation_id))

    @property
    def follows_retrieval(self):
        return self.follows_same_conversation and self.predecessor.retrieval_request is not None

    async def begin_retrieval(self, request, tool, acknowledgement):
        async with self.delivery_gate:
            if not self.current(request._normal_reply_revision) or self.done.is_set():
                raise asyncio.CancelledError
            if self.delivered or self.retrieval_request is not None or not str(acknowledgement or '').strip():
                return
            event = await persist_interim_reply(request, acknowledgement)
            if event is None and tool in FACT_RETRIEVAL_TOOLS:
                raise RuntimeError('无法保存查证预告')
            self.retrieval_request = request
            self.retrieval_tool = tool
            request._normal_persist_append_only = True
            if event is not None:
                await self.publish('data: ' + json.dumps(event, ensure_ascii=False) + '\n\n')

    async def cancel_retrieval(self, request, row):
        from .service import _persist_android_normal_user_delta
        async with self.delivery_gate:
            if self.retrieval_cancelled and row.message_id in self.input_ids:
                return self.receipt([row])
            if self.retrieval_request is None or self.delivered or self.done.is_set() or self.retrieval_cancelled:
                return None
            saved = clean_request(request)
            saved.messages = [row]
            saved.conversation_id = self.template.conversation_id
            saved._normal_autonomous_harness_requested = True
            await _persist_android_normal_user_delta(saved, client_id=self.client_id)
            self.known.add(row.message_id)
            self.input_ids.add(row.message_id)
            # Cancel while holding the same gate used by first-result visibility.
            self.retrieval_cancelled = True
            self.defer_speaker_change()
            if self.attempt and not self.attempt.done() and not self.attempt.cancelling():
                self.attempt.cancel()
            event = await persist_interim_reply(self.retrieval_request, stop_reply(row, self.retrieval_tool))
            if event is not None:
                await self.publish('data: ' + json.dumps(event, ensure_ascii=False) + '\n\n')
                await self.publish('data: ' + json.dumps({'type': 'save_status', 'success': True,
                                   'assistant_message_id': event['id'], 'assistant_message_ids': [event['id']]}) + '\n\n')
            else:
                await self.publish('data: {"type":"error","message":"检索已停止，回复保存失败"}\n\n')
            return self.receipt([row])

    def receipt(self, rows):
        return {'type': 'accepted', 'job_id': self.job_id,
                'conversation_id': self.template.conversation_id,
                'client_message_id': rows[-1].message_id if rows else None,
                'accepted_at_ms': int(time.time() * 1000), 'supplemental': len(self.known) > 1}

    def close_failed_input(self):
        # A cancelled attempt is being replaced; its cleanup must not close the batch.
        if self.attempt is not None and self.attempt.cancelling():
            return
        super().close_failed_input()

    async def admit(self, request):
        from .service import _persist_android_normal_user_delta, _latest_visible_user_batch
        from fastapi import HTTPException
        rows = _latest_visible_user_batch(list(request.messages or []))
        if any(not row.message_id for row in rows):
            raise HTTPException(400, '消息缺少 message_id')
        async with self.delivery_gate:
            if self.delivered or self.done.is_set() or self.input_failed or self.retrieval_request is not None:
                return None
            fresh = [row for row in rows if row.message_id not in self.known]
            if fresh:
                saved = clean_request(request)
                if self.follows_retrieval:
                    saved.messages = fresh
                saved.conversation_id = self.template.conversation_id
                saved._normal_autonomous_harness_requested = True
                await _persist_android_normal_user_delta(saved, client_id=self.client_id)
                self.template.conversation_id = saved.conversation_id
                request.conversation_id = saved.conversation_id
                self.request.conversation_id = saved.conversation_id
                if not self.known:
                    self.template.messages = ([row.model_copy(deep=True) for row in fresh] if self.follows_retrieval
                                              else list(clean_request(request).messages))
                else:
                    self.template.messages.extend(row.model_copy(deep=True) for row in fresh)
                if request.reply_character_id or request.reply_character_ids:
                    self.template.reply_character_id = request.reply_character_id
                    self.template.reply_character_ids = request.reply_character_ids
                self.known.update(row.message_id for row in fresh)
                self.input_ids.update(row.message_id for row in fresh)
                self.revision += 1
                # Cancel only once: repeated cancellation would interrupt cleanup.
                if self.attempt and not self.attempt.done() and not self.attempt.cancelling():
                    self.attempt.cancel()
                self.wake.set()
            return self.receipt(rows)

    async def run(self, handler, auth, model):
        async def response():
            return StreamingResponse(self.generate(handler, auth, model), media_type='text/event-stream')
        await super().pump(response)

    async def generate(self, handler, auth, model):
        if self.predecessor is not None:
            if self.follows_retrieval:
                from .normal_delivery import DISPLAY_TYPES
                previous = await self.predecessor.subscribe()
                async for packet in previous.body_iterator:
                    for line in packet.splitlines():
                        if line.startswith('data: {') and json.loads(line[6:]).get('type') in DISPLAY_TYPES:
                            yield line + '\n\n'
            await self.predecessor.done.wait()
        while True:
            # Briefly collect a burst to avoid starting a model for each tap.
            # This is an optimization only; admission stays open until delivery.
            self.wake.clear()
            try:
                await asyncio.wait_for(self.wake.wait(), .15)
                continue
            except asyncio.TimeoutError:
                pass
            async with self.delivery_gate:
                revision = self.revision
                request = clean_request(self.template)
                request._normal_live_turn = self
                request._normal_reply_batch = self
                request._normal_reply_revision = revision
                request._normal_accepted_job_id = self.job_id
                request._normal_accepted_already_streamed = True
                if self.follows_retrieval:
                    request._normal_persist_append_only = True
                self.request = request
                self.input_failed = False
                self.accepting = True
                self.prepare_input = None
                self.input_ready.clear()
                self.pending.clear()
            queue = asyncio.Queue()

            async def attempt():
                try:
                    result = await handler(request, self.client_id, auth, model, use_json_protocol=False)
                    if isinstance(result, JSONResponse):
                        for event in json.loads(result.body).get('events', []):
                            queue.put_nowait('data: ' + json.dumps(event, ensure_ascii=False) + '\n\n')
                    else:
                        async for packet in result.body_iterator:
                            queue.put_nowait(packet.decode() if isinstance(packet, bytes) else str(packet))
                finally:
                    queue.put_nowait(None)

            self.attempt = asyncio.create_task(attempt())
            buffered = []
            try:
                while True:
                    packet = await queue.get()
                    if packet is None:
                        break
                    if not self.current(revision):
                        continue
                    if '"type": "accepted"' in packet:
                        continue
                    buffered.append(packet)
                    if self.delivered:
                        for value in buffered:
                            yield value
                        buffered.clear()
                await self.attempt
            except asyncio.CancelledError:
                if self.current(revision):
                    raise
            finally:
                if not self.attempt.done():
                    self.attempt.cancel()
                    await asyncio.gather(self.attempt, return_exceptions=True)
            if self.retrieval_cancelled:
                # Wait for the stop acknowledgement to be saved and published.
                async with self.delivery_gate:
                    pass
                yield 'data: [DONE]\n\n'
                return
            if not self.current(revision):
                continue
            for value in buffered:
                yield value
            yield 'data: [DONE]\n\n'
            return


async def batch_intake(request, client_id, auth, model, *, use_json, handler):
    from .live_turn import registry, completed_turns
    from .service import _latest_visible_user_batch
    from ..background_jobs import create_tracked_task
    rows = _latest_visible_user_batch(list(request.messages or []))
    if not rows:
        return None
    key = (request.username, request.character_id)
    ids = {row.message_id for row in rows}
    stopping = is_stop_command(rows[-1])
    while True:
        cached = completed_turns().get(key)
        if cached and None not in ids and ids <= cached[1].known:
            previous = cached[1]
            if not request.conversation_id or request.conversation_id == previous.request.conversation_id:
                return await previous.subscribe(accepted=previous.receipt(rows) if isinstance(previous, ReplyBatch) else None,
                                                use_json=use_json)
        batch = registry().get(key)
        if batch is not None and getattr(batch, 'is_temp_group_continue', False):
            batch.supersede_for_user_interjection()
            try:
                await asyncio.wait_for(batch.done.wait(), timeout=2.0)
            except asyncio.TimeoutError:
                pass
            continue
        if batch is None:
            batch = ReplyBatch(request, client_id)
            registry()[key] = batch
        if not isinstance(batch, ReplyBatch):
            # Older in-process owners retain their existing cleanup contract.
            from .live_turn import _normal_authenticated_intake
            return await _normal_authenticated_intake(request, client_id, auth, model,
                                                       use_json=use_json, handler=handler)
        if request.conversation_id and batch.request.conversation_id and request.conversation_id != batch.request.conversation_id:
            successor = ReplyBatch(request, client_id)
            successor.predecessor = batch
            registry()[key] = successor
            continue
        if ids <= batch.known:
            return await batch.subscribe(accepted=batch.receipt(rows), use_json=use_json)
        previous = batch
        previous_ids = set()
        while previous is not None:
            if request.conversation_id and previous.request.conversation_id != request.conversation_id:
                break
            if ids <= previous.input_ids:
                return await previous.subscribe(accepted=previous.receipt(rows), use_json=use_json)
            if stopping and rows[-1].message_id not in previous.input_ids:
                accepted = await previous.cancel_retrieval(request, rows[-1])
                if accepted is not None:
                    already_admitted = batch.input_ids | previous_ids | previous.input_ids
                    pending = [row for row in rows[:-1] if row.message_id not in already_admitted]
                    if pending:
                        # A reconnect may send several previously unsent inputs together.
                        if registry().get(key) in (None, previous):
                            successor = ReplyBatch(request, client_id)
                            successor.predecessor = previous
                            registry()[key] = successor
                        followup = clean_request(request)
                        followup.messages = pending
                        await batch_intake(followup, client_id, auth, model, use_json=False, handler=handler)
                    return await previous.subscribe(accepted=accepted, use_json=use_json)
            if previous is not batch:
                previous_ids.update(previous.input_ids)
            previous = previous.predecessor
        if previous_ids & ids:
            pending = [row for row in rows if row.message_id not in previous_ids]
            if not pending:
                return await batch.subscribe(accepted=batch.receipt(rows), use_json=use_json)
            request = clean_request(request)
            request.messages = pending
            rows = pending
            ids = {row.message_id for row in rows}
            if ids <= batch.known:
                return await batch.subscribe(accepted=batch.receipt(rows), use_json=use_json)
        try:
            accepted = await batch.admit(request)
        except BaseException:
            if batch.task is None:
                if registry().get(key) is batch:
                    registry().pop(key, None)
                batch.done.set()
            raise
        if accepted is None:
            if registry().get(key) is not batch:
                continue
            if not batch.done.is_set():
                # A new round is acknowledged now, while the previous reply is
                # still being delivered. Later inputs join this queued batch.
                successor = ReplyBatch(request, client_id)
                successor.predecessor = batch
                batch.defer_speaker_change()
                registry()[key] = successor
            else:
                await batch.done.wait()
            continue
        if batch.task is None:
            batch.task = create_tracked_task(batch.run(handler, auth, model),
                                            job_id=batch.job_id + ':owner', kind='normal_chat')
        return await batch.subscribe(accepted=accepted, use_json=use_json)
