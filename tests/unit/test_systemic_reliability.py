"""Reproduce dropped provider connections and multiple screen gaps through their real service paths."""

import json
import os
import unittest
from unittest.mock import AsyncMock, Mock, patch

from botocore.exceptions import ClientError, ConnectionClosedError

from services.agent.context_workflow import InspectionWorkflow
from services.common.bedrock_client import complete
from services.common.errors import ServiceError
from services.common.screen_contracts import ScreenImage, ScreenObservation
from tests.unit.test_screen_contracts import observation_data
from tests.unit.test_screen_workflow import request


class DroppedConnectionTests(unittest.IsolatedAsyncioTestCase):
    """Replace AWS I/O while retaining the production retry loop and overall deadline."""

    def setUp(self):
        self.runtime = Mock()
        self.enterContext(patch.dict(os.environ, {'AWS_BEARER_TOKEN_BEDROCK': 'test'}))
        self.enterContext(patch('services.common.bedrock_client._runtime', return_value=self.runtime))

    async def test_one_dropped_connection_retries_the_identical_image_and_structured_request(self):
        self.runtime.converse.side_effect = [ConnectionClosedError(endpoint_url='https://example.invalid'),
            {'stopReason': 'end_turn', 'output': {'message': {'content': [{'text': '{"ok":true}'}]}}}]
        image = ScreenImage.model_validate(observation_data()['image'])
        result = await complete('agent', 'Select.', '{"request":"read"}', output_schema='{}', image=image)
        self.assertEqual(json.loads(result), {'ok': True})
        self.assertEqual(self.runtime.converse.call_count, 2)
        self.assertEqual(self.runtime.converse.call_args_list[0], self.runtime.converse.call_args_list[1])

    async def test_persistent_closed_connection_stops_after_one_retry(self):
        self.runtime.converse.side_effect = ConnectionClosedError(endpoint_url='https://example.invalid')
        with self.assertRaises(ServiceError) as caught:
            await complete('agent', 'Select.', '{}', output_schema='{}')
        self.assertEqual(self.runtime.converse.call_count, 2)
        self.assertEqual(caught.exception.code, 'DEPENDENCY_UNAVAILABLE')

    async def test_retry_wait_stays_inside_the_original_model_deadline(self):
        self.runtime.converse.side_effect = ConnectionClosedError(endpoint_url='https://example.invalid')
        with patch('services.common.bedrock_client.MODEL_TIMEOUT', 0.01), self.assertRaises(ServiceError) as caught:
            await complete('agent', 'Select.', '{}', output_schema='{}')
        self.assertEqual(caught.exception.code, 'REQUEST_TIMEOUT')
        self.assertEqual(self.runtime.converse.call_count, 1)

    async def test_configuration_rejection_is_not_retried(self):
        self.runtime.converse.side_effect = ClientError(
            {'Error': {'Code': 'AccessDeniedException'}, 'ResponseMetadata': {'HTTPStatusCode': 403}}, 'Converse')
        with self.assertRaises(ServiceError) as caught:
            await complete('agent', 'Select.', '{}', output_schema='{}')
        self.assertEqual(caught.exception.code, 'DEPENDENCY_UNAVAILABLE')
        self.assertEqual(self.runtime.converse.call_count, 1)


class DescriptionCoverageTests(unittest.IsolatedAsyncioTestCase):
    """Keep all distinct gap reasons in a valid description coverage response."""

    async def test_multiple_gaps_share_one_document_entry_without_losing_reasons(self):
        original = request()
        observed = observation_data()
        reasons = ['The control name is unavailable.', 'The image is partly covered.', 'The control name is unavailable.']
        observed['coverage'] = {'complete': False, 'gaps': [
            {'reason': reason, 'rect': {'x': index, 'y': 0, 'width': 1, 'height': 1}}
            for index, reason in enumerate(reasons)]}
        original.screen_observation = ScreenObservation.model_validate(observed)
        decision = {'kind': 'description', 'view_id': 'view',
                    'claims': [{'relation': 'present', 'subject_id': 'doc:e2'}]}
        with patch('services.agent.screen_workflow.complete', new=AsyncMock(return_value=json.dumps(decision))):
            reply = await InspectionWorkflow().start(original)
        self.assertEqual(reply.status, 'complete')
        self.assertEqual(reply.kind, 'description')
        self.assertEqual(reply.coverage.covered, ['doc:e2'])
        self.assertEqual(len(reply.coverage.unavailable), 1)
        self.assertEqual(reply.coverage.unavailable[0].region_id, 'doc')
        self.assertEqual(reply.coverage.unavailable[0].reason, ' '.join(dict.fromkeys(reasons)))

    async def test_complete_screen_description_does_not_invent_a_gap(self):
        decision = {'kind': 'description', 'view_id': 'view',
                    'claims': [{'relation': 'present', 'subject_id': 'doc:e2'}]}
        with patch('services.agent.screen_workflow.complete', new=AsyncMock(return_value=json.dumps(decision))):
            reply = await InspectionWorkflow().start(request())
        self.assertEqual(reply.status, 'complete')
        self.assertEqual(reply.coverage.unavailable, [])
