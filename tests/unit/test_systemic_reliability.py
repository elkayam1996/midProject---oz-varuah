"""Reproduce dropped provider connections and multiple screen gaps through their real service paths."""

import json
import os
import unittest
from unittest.mock import Mock, patch

from botocore.exceptions import ConnectionClosedError

from services.common.bedrock_client import complete
from services.common.errors import ServiceError
from services.common.screen_contracts import ScreenImage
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
