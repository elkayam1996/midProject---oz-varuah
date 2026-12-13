"""Bound stalled work and correlate safe stage diagnostics across real graph resumes."""

import asyncio
import unittest
from unittest.mock import patch, Mock
from botocore.exceptions import ClientError

from services.agent.context_workflow import InspectionWorkflow
from services.common.errors import ServiceError
from test_context_workflow import ARTICLE, plan, start, markup, respond


class InspectionBudgetTests(unittest.IsolatedAsyncioTestCase):
    async def test_transient_provider_failure_retries_once_within_one_call_budget(self):
        from services.common.bedrock_client import complete
        transient = ClientError({'Error': {'Code': 'ServiceUnavailableException'},
                                 'ResponseMetadata': {'HTTPStatusCode': 503}}, 'Converse')
        reply = {'stopReason': 'end_turn', 'output': {'message': {'content': [{'text': 'recovered'}]}}}
        provider = Mock(side_effect=[transient, reply])
        with patch.dict('os.environ', {'AWS_BEARER_TOKEN_BEDROCK': 'test'}), \
             patch('services.common.bedrock_client._converse', provider):
            result = await complete('agent', 'prompt', '{}', output_schema='{}')
        self.assertEqual(result, 'recovered')
        self.assertEqual(provider.call_count, 2)

    async def test_stalled_planner_returns_a_timeout_not_an_expired_question(self):
        cancelled = asyncio.Event()
        async def planner(request):
            try:
                await asyncio.Event().wait()
            finally:
                cancelled.set()
        with patch('services.agent.context_workflow.REQUEST_TIMEOUT', 0.04):
            workflow = InspectionWorkflow(planner)
            before = asyncio.get_running_loop().time()
            with self.assertRaises(ServiceError) as failure:
                await workflow.start(start(ARTICLE))
        self.assertEqual(failure.exception.code, 'REQUEST_TIMEOUT')
        self.assertTrue(cancelled.is_set())
        self.assertLess(asyncio.get_running_loop().time() - before, 0.5)

    async def test_continuation_does_not_get_a_new_time_budget(self):
        async def planner(request):
            return plan()
        workflow = InspectionWorkflow(planner, complete_direct_requests=True)
        request = start(ARTICLE)
        pause = await workflow.start(request)
        run = workflow._get(request.request_id, request.session_id)
        deadline = run.expires_at
        await respond(workflow, pause, markup(pause.requests[0], 'heading'))
        self.assertEqual(run.expires_at, deadline)

    async def test_safe_stage_trace_contains_id_duration_outcome_but_no_content(self):
        async def planner(request):
            return plan()
        request = start(ARTICLE)
        request.text = 'PRIVATE_TASK_SENTINEL'
        with self.assertLogs('oz.telemetry', level='INFO') as capture:
            await InspectionWorkflow(planner).start(request)
        log = '\n'.join(capture.output)
        self.assertIn(str(request.request_id), log)
        self.assertIn('duration_ms', log)
        self.assertIn('planning', log)
        self.assertIn('need_context', log)
        self.assertNotIn('PRIVATE_TASK_SENTINEL', log)

    async def test_exchange_budget_stops_before_another_graph_call(self):
        calls = 0
        async def planner(request):
            nonlocal calls
            calls += 1
            return plan()
        workflow = InspectionWorkflow(planner)
        request = start(ARTICLE)
        pause = await workflow.start(request)
        with patch('services.agent.context_workflow.MAX_INSPECTION_EXCHANGES', 1):
            with self.assertRaises(ServiceError) as failure:
                await respond(workflow, pause, markup(pause.requests[0], 'heading'))
        self.assertEqual(failure.exception.code, 'INSPECTION_BUDGET_EXHAUSTED')
        self.assertEqual(calls, 1)

    async def test_closed_runs_are_released_after_their_original_deadline(self):
        async def planner(request):
            return plan()
        for mode in ["cancel", "failure"]:
            with self.subTest(mode=mode), patch('services.agent.context_workflow.REQUEST_TIMEOUT', 0.04):
                workflow = InspectionWorkflow(planner)
                request = start(ARTICLE)
                pause = await workflow.start(request)
                if mode == "cancel":
                    workflow.cancel(request.request_id, request.session_id)
                else:
                    with patch('services.agent.context_workflow.MAX_INSPECTION_EXCHANGES', 1), self.assertRaises(ServiceError):
                        await respond(workflow, pause, markup(pause.requests[0], 'heading'))
                await asyncio.sleep(0.07)
                self.assertNotIn((request.request_id, request.session_id), workflow._runs)
