"""Exercise image transport through the real provider adapter, replacing only AWS I/O."""
import os
import unittest
from unittest.mock import patch
from botocore.exceptions import ClientError

from services.common.bedrock_client import complete
from services.common.screen_contracts import ScreenImage
from test_screen_contracts import observation_data


class ScreenProviderTests(unittest.IsolatedAsyncioTestCase):
    async def test_viewport_overview_and_details_are_separate_ephemeral_image_blocks(self):
        sent=[]
        class Runtime:
            def converse(self, **kwargs):
                sent.append(kwargs)
                return {'stopReason':'end_turn','output':{'message':{'content':[{'text':'{}'}]}}}
        image=ScreenImage.model_validate(observation_data()['image'])
        with patch.dict(os.environ, {'AWS_BEARER_TOKEN_BEDROCK':'test'}), patch(
            'services.common.bedrock_client._runtime',return_value=Runtime()):
            await complete('agent','Select.','{"text":"all article text"}',output_schema='{}',
                image=image,images=[image.model_copy(),image.model_copy()])
        blocks=sent[0]['messages'][0]['content']
        self.assertEqual([list(block)[0] for block in blocks],['image','image','image','text'])
        self.assertNotIn(image.data,blocks[-1]['text'])
        self.assertNotIn('data',image.model_dump())

    async def test_transient_retry_keeps_the_same_image_and_payload(self):
        sent = []
        class Runtime:
            def converse(self, **kwargs):
                sent.append(kwargs)
                if len(sent) == 1:
                    raise ClientError({'Error': {'Code': 'ServiceUnavailableException'}}, 'Converse')
                return {'stopReason': 'end_turn', 'output': {'message': {'content': [{'text': '{}'}]}}}
        with patch.dict(os.environ, {'AWS_BEARER_TOKEN_BEDROCK': 'test'}), patch('services.common.bedrock_client._runtime', return_value=Runtime()):
            await complete('agent', 'Select.', '{}', output_schema='{}', image=ScreenImage.model_validate(observation_data()['image']))
        self.assertEqual(len(sent), 2)
        self.assertEqual(sent[0]['messages'], sent[1]['messages'])
