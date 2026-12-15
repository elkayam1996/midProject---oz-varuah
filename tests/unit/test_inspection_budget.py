"""Bound stalled work and correlate safe stage diagnostics across real graph resumes."""

import asyncio
import unittest
from unittest.mock import patch

from services.agent.context_workflow import InspectionWorkflow
from services.common.errors import ServiceError
from test_context_workflow import ARTICLE, plan, start


class InspectionBudgetTests(unittest.IsolatedAsyncioTestCase):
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
