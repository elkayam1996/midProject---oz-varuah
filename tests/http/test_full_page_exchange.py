"""Verify post-Preview correction correlation through the public HTTP routes."""

import unittest
from unittest.mock import AsyncMock, patch

from httpx import ASGITransport, AsyncClient

from services.agent import agent_api as api
from services.agent.context_workflow import InspectionWorkflow
from services.common.context_contracts import CompleteReply, NeedScreenTargetsReply
from tests.unit.test_full_page_workflow import obligation, proposal, receipt_request, validate
from tests.unit.test_screen_contracts import observation_data, selection
from tests.unit.test_screen_workflow import request, response


class FullPageHttpTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.original=request()
        self.workflow=InspectionWorkflow(generate_adaptations=True)
        self.enterContext(patch.object(api,'inspection_workflow',self.workflow))
        self.enterContext(patch('services.agent.screen_workflow.complete',new=AsyncMock(
            return_value=selection(text_scale=None,obligations=[obligation()]).model_dump_json())))
        self.enterContext(patch('services.agent.context_workflow.generate_scoped',side_effect=proposal))
        self.enterContext(patch('services.agent.context_workflow.validate_scoped_adaptation',side_effect=validate))
        self.client=await self.enterAsyncContext(AsyncClient(
            transport=ASGITransport(app=api.agent_api),base_url='http://testserver'))
        self.path=f'/inspection-requests/{self.original.request_id}'

    async def ready(self):
        body=self.original.model_dump(mode='json')
        body['screen_observation']=observation_data()
        started=await self.client.post('/inspection-requests',json=body)
        self.assertEqual(started.status_code,200,started.text)
        pending=NeedScreenTargetsReply.model_validate_json(started.content)
        result=await self.client.post(self.path+'/screen-targets',json=response(pending).model_dump(mode='json'))
        self.assertEqual(result.status_code,200,result.text)
        return CompleteReply.model_validate_json(result.content)

    async def test_effect_receipt_endpoint_returns_one_replacement_and_rejects_replay(self):
        ready=await self.ready()
        body=receipt_request(self.original,ready).model_dump(mode='json')
        result=await self.client.post(self.path+'/effect-receipt',json=body)
        self.assertEqual(result.status_code,200,result.text)
        self.assertEqual(result.json()['status'],'complete')
        self.assertNotIn('effect_continuation',result.json())
        repeated=await self.client.post(self.path+'/effect-receipt',json=body)
        self.assertEqual(repeated.status_code,409)

    async def test_delete_while_waiting_for_preview_revokes_effect_resume(self):
        ready=await self.ready()
        body=receipt_request(self.original,ready).model_dump(mode='json')
        cancelled=await self.client.delete(self.path,params={'session_id':str(self.original.session_id)})
        self.assertEqual(cancelled.status_code,204)
        result=await self.client.post(self.path+'/effect-receipt',json=body)
        self.assertEqual(result.status_code,410)

    async def test_full_page_capabilities_extend_existing_verified_handshake(self):
        with patch.object(api,'validation_supports_inspection',new=AsyncMock(return_value=True)):
            result=await self.client.get('/inspection-capabilities',params={'verified_focus':'true'})
        self.assertTrue(result.json()['full_page_observation_v1'])
        self.assertTrue(result.json()['effect_coverage_v1'])


if __name__ == '__main__':unittest.main()
