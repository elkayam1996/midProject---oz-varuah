"""Keep unverified description picks and unusable references free of page-change recovery on the HTTP boundary."""

import unittest
from unittest.mock import AsyncMock, patch

from httpx import ASGITransport, AsyncClient

from services.agent import agent_api as api
from services.agent.context_workflow import InspectionWorkflow
from tests.unit.test_page_descriptions import decision
from tests.unit.test_screen_contracts import observation_data
from tests.unit.test_screen_workflow import request


class ScreenDescriptionReportingHttpTests(unittest.IsolatedAsyncioTestCase):
    async def test_unverified_picks_remain_description_failures_without_refresh_recovery(self):
        """Use actual pick validation and HTTP serialization for the existing unavailable display path."""
        for failure in ['unknown','offscreen','covered']:
            with self.subTest(failure=failure):
                body=request().model_dump(mode='json')
                body.update(text='Describe the headings and controls.',screen_observation=observation_data())
                chosen=decision(main_id='doc:unknown',detail_ids=[]) if failure=='unknown' else decision(detail_ids=[])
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

    async def test_wrong_screen_reference_is_reported_as_not_found_not_as_a_page_change(self):
        """A model naming another view is not a change of the page, so the person is not told that it changed."""
        body=request().model_dump(mode='json')
        body['screen_observation']=observation_data()
        chosen=decision();chosen.view_id='another-view'
        with patch.object(api,'inspection_workflow',InspectionWorkflow()), patch(
            'services.agent.screen_workflow.complete',new=AsyncMock(return_value=chosen.model_dump_json())):
            async with AsyncClient(transport=ASGITransport(app=api.agent_api),base_url='http://testserver') as client:
                response=await client.post('/inspection-requests',json=body)
        self.assertEqual(response.status_code,200,response.text)
        self.assertEqual(response.json()['recovery'],'not_found')


if __name__=='__main__':unittest.main()
