"""Check selection failures are distinguishable without logging model values or page text."""

import json
import unittest
from unittest.mock import AsyncMock, patch

from services.agent.context_workflow import InspectionWorkflow
from services.agent.screen_workflow import select_screen_targets
from tests.unit.test_screen_contracts import selection
from tests.unit.test_screen_workflow import request


class ScreenSelectionDiagnosticTests(unittest.IsolatedAsyncioTestCase):
    """Exercise actual schema/reference validation with substituted model output."""

    async def rejected(self, original, output):
        """Capture the existing safe warning and correlated numeric telemetry for one refusal."""
        with patch('services.agent.screen_workflow.complete', new=AsyncMock(return_value=output)), \
             self.assertLogs('services.common.bedrock_client', level='WARNING') as warnings, \
             self.assertLogs('oz.telemetry', level='INFO') as events, self.assertRaises(ValueError):
            await select_screen_targets(original)
        return '\n'.join(warnings.output), [json.loads(item.getMessage()) for item in events.records]

    async def test_reference_failures_distinguish_unissued_unavailable_media_and_wrong_view(self):
        for condition, detail in [
            ('unknown', 'unissued_target'), ('covered action', 'unavailable_target'),
            ('offscreen action', 'unavailable_target'), ('covered media resize', 'media_target'),
            ('wrong view', 'view_mismatch'),
        ]:
            with self.subTest(condition=condition):
                original = request()
                decision = selection().model_dump()
                if detail == 'unissued_target':
                    decision['target_ids'] = ['PRIVATE_UNISSUED_TARGET']
                elif detail == 'unavailable_target':
                    decision.update(route='action', action_type='focus', text_scale=None)
                    if condition == 'covered action':
                        original.screen_observation.elements[1].visibility = 'covered'
                    else:
                        original.screen_observation.elements[1].in_viewport = False
                elif detail == 'media_target':
                    original.screen_observation.elements[1].kind = 'media'
                    original.screen_observation.elements[1].visibility = 'covered'
                else:
                    decision['view_id'] = 'PRIVATE_WRONG_VIEW'
                warning, events = await self.rejected(original, json.dumps(decision))
                self.assertIn(f'stage=screen_selection_{detail}', warning)
                self.assertIn('reason=invalid_reference', warning)
                self.assertIn('path=view_id' if detail == 'view_mismatch' else 'path=target_ids', warning)
                self.assertEqual(events[0]['stage'], 'screen_selection_validation_selection')
                self.assertEqual(events[0]['outcome'], detail)
                self.assertEqual(events[0]['target_count'], 1)
                self.assertNotIn('PRIVATE_', warning + json.dumps(events))

    async def test_schema_failure_logs_known_field_and_count_without_invalid_value(self):
        decision = selection().model_dump()
        decision.update(text_scale='PRIVATE_INVALID_FACTOR', outcome='PRIVATE_PAGE_TEXT')
        warning, events = await self.rejected(request(), json.dumps(decision))
        self.assertIn('reason=invalid_shape', warning)
        self.assertIn('path=selection.text_scale', warning)
        self.assertEqual(events[0]['target_count'], 1)
        self.assertNotIn('PRIVATE_', warning + json.dumps(events))

    async def test_malformed_output_and_unknown_category_do_not_become_log_content(self):
        for output, reason in [('PRIVATE_MALFORMED_OUTPUT', 'invalid_json'),
                               ('{"kind":"PRIVATE_CATEGORY"}', 'invalid_shape')]:
            with self.subTest(reason=reason):
                warning, events = await self.rejected(request(), output)
                self.assertIn(f'reason={reason}', warning)
                self.assertEqual(events[0]['stage'], 'screen_selection_validation_unknown')
                self.assertNotIn('PRIVATE_', warning + json.dumps(events))

    async def test_diagnostics_preserve_the_existing_public_refusal(self):
        output = selection(target_ids=['PRIVATE_TARGET']).model_dump_json()
        with patch('services.agent.screen_workflow.complete', new=AsyncMock(return_value=output)), \
             self.assertLogs('services.common.bedrock_client', level='WARNING'):
            reply = await InspectionWorkflow().start(request())
        self.assertEqual(reply.status, 'context_unavailable')
        self.assertEqual(reply.recovery, 'refresh_page')
        self.assertEqual(reply.missing, [
            'The response did not identify a supported target in the observed screen. Refresh or clarify the visible target.'])
        self.assertNotIn('PRIVATE_TARGET', reply.model_dump_json())
