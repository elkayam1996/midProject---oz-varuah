"""Keep unverified description claims distinct from stale-screen recovery on the HTTP boundary."""

import unittest
from unittest.mock import AsyncMock, patch

from httpx import ASGITransport, AsyncClient

from services.agent import agent_api as api
from services.agent.context_workflow import InspectionWorkflow
from tests.unit.test_page_descriptions import decision
from tests.unit.test_screen_contracts import observation_data
from tests.unit.test_screen_workflow import request


class ScreenDescriptionReportingHttpTests(unittest.IsolatedAsyncioTestCase):
    async def test_unverified_claims_remain_description_failures_without_refresh_recovery(self):
        """Use actual claim validation and HTTP serialization for the existing unavailable display path."""
        for failure in ['relationship','unknown','offscreen','covered']:
            with self.subTest(failure=failure):
                body=request().model_dump(mode='json')
                body.update(text='Describe the headings and controls.',screen_observation=observation_data())
                chosen=decision('below' if failure=='relationship' else 'above')
                if failure=='unknown':chosen.claims[0].subject_id='doc:unknown'
                if failure=='offscreen':body['screen_observation']['elements'][0]['in_viewport']=False
                if failure=='covered':body['screen_observation']['elements'][0]['visibility']='covered'
                with patch.object(api,'inspection_workflow',InspectionWorkflow()), patch(
                    'services.agent.screen_workflow.complete',new=AsyncMock(return_value=chosen.model_dump_json())):
                    async with AsyncClient(transport=ASGITransport(app=api.agent_api),base_url='http://testserver') as client:
                        response=await client.post('/inspection-requests',json=body)
                self.assertEqual(response.status_code,200,response.text)
                reply=response.json()
                self.assertEqual(reply['status'],'context_unavailable')
                self.assertEqual(reply['kind'],'description')
                self.assertEqual(reply['missing'],['The requested relationship could not be verified on this screen.'])
                self.assertNotIn('recovery',reply)
                self.assertNotIn('screen_view_id',reply)

    async def test_wrong_screen_reference_keeps_existing_refresh_recovery(self):
        """The reporting change must not downgrade an actual mismatched view into description evidence failure."""
        body=request().model_dump(mode='json')
        body['screen_observation']=observation_data()
        chosen=decision();chosen.view_id='another-view'
        with patch.object(api,'inspection_workflow',InspectionWorkflow()), patch(
            'services.agent.screen_workflow.complete',new=AsyncMock(return_value=chosen.model_dump_json())):
            async with AsyncClient(transport=ASGITransport(app=api.agent_api),base_url='http://testserver') as client:
                response=await client.post('/inspection-requests',json=body)
        self.assertEqual(response.status_code,200,response.text)
        self.assertEqual(response.json()['recovery'],'refresh_page')


if __name__=='__main__':unittest.main()
