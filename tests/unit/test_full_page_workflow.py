"""Exercise full-page intent, ephemeral images and the one-use Preview correction handoff."""

import asyncio
import json
import unittest
from unittest.mock import AsyncMock, patch

from pydantic import ValidationError

from services.agent.context_workflow import InspectionWorkflow, _scoped_page
from services.agent.page_descriptions import render_description
from services.agent.screen_workflow import select_screen_targets
from services.common.context_contracts import (
    ClarificationAnswerRequest, ContinueInspectionRequest, EffectReceiptRequest, EvidenceBundle, ProgrammerProposal,
    ReviewerCoverageMismatch, ReviewerPass, ScopedCheckReport,
)
from services.common.errors import ServiceError
from services.common.settings import MAX_COVERAGE_CORRECTIONS
from services.common.screen_contracts import (
    EffectSample, RequestedObligation, ScreenDescriptionDecision, ScreenObservation, validate_selection,
)
from tests.unit.test_screen_contracts import observation_data, selection
from tests.unit.test_screen_workflow import request, response


def obligation():
    """Describe one broad effect independently of a generated CSS selector."""
    return RequestedObligation(obligation_id='card-text', target_ids=['doc:e2'],
        source_phrase='all the text yellow', extent='subtree', subject='text',
        effects=[{'property':'color', 'value':'yellow', 'mode':'set'}])


async def proposal(page, *_args, **_kwargs):
    """Produce deterministic tracked code while retaining actual workflow scope validation."""
    return ProgrammerProposal(status='proposal',
        code='async function applyAdaptation(context) { context.setTextStyle("#sentence", "color", "yellow"); }',
        required_selectors=['#sentence'], write_targets=[{'selector':'#sentence',
            'area_id':page.verified_scope.areas[0].area_id, 'cardinality':'one'}])


def report(validation, reviewer=None):
    """Return correlated check outcomes for every requested validation check."""
    return ScopedCheckReport(**{key:getattr(validation,key) for key in
        ('request_id','session_id','document_id','page_version','attempt')},
        version=validation.adaptation.version,
        **{name:reviewer if name == 'reviewer' and reviewer else ReviewerPass(status='pass')
           for name in validation.checks})


async def validate(_url, validation):
    """Substitute only the remote validation call, leaving the workflow real."""
    return report(validation)


def receipt_request(original, ready, *, unsatisfied=1, unknown=0, method='effective-text-color'):
    """Build a correlated receipt with original owner counts and no page text."""
    return EffectReceiptRequest(protocol_version='context-v1', continuation=ready.effect_continuation,
        artifact_version=ready.adaptation.version, receipt={
            'request_id':str(original.request_id), 'document_id':'doc', 'page_version':'inspection',
            'view_id':'view', 'binding_id':'binding', 'artifact_version':ready.adaptation.version,
            'complete':not (unsatisfied or unknown), 'has_gaps':bool(unsatisfied or unknown),
            'obligations':[{'obligation_id':'card-text', 'target_ids':['doc:e2'], 'effects':[
                {'property':'color','value':'yellow','mode':'set','expected':2,
                 'satisfied':2-unsatisfied-unknown,'unsatisfied':unsatisfied,'unavailable':0,
                 'unknown':unknown,'method':method,'samples':[]}]}]})


class FullPageContractTests(unittest.TestCase):
    def test_diagnostic_samples_accept_legacy_and_css_values_but_not_form_data_or_invalid_locators(self):
        legacy={'owner_id':'owner-3','target_ids':['doc:e2'],'reason':'requested_value_not_reached'}
        self.assertIsNone(EffectSample.model_validate(legacy).target_id)
        located={**legacy,'target_id':'doc:e2','relative_selector':':scope > :nth-child(2)',
            'tag':'a','actual':[237,255,206,1],'expected':[255,255,255,1]}
        self.assertEqual(EffectSample.model_validate(located).actual,[237,255,206,1])
        for changes in ({'target_id':'doc:other'}, {'relative_selector':None},
            {'actual':[1,2,3,float('nan')]}, {'actual':{'value':'PRIVATE_FIELD_VALUE'}},
            {'form_value':'PRIVATE_FIELD_VALUE'}):
            with self.subTest(changes=tuple(changes)),self.assertRaises(ValidationError):
                EffectSample.model_validate({**located,**changes})
        for actual in (16.5,'underline',None):
            self.assertEqual(EffectSample.model_validate({**located,'actual':actual}).actual,actual)

    def test_legacy_defaults_and_offscreen_adaptation_keep_viewport_action_rules(self):
        observed=ScreenObservation.model_validate(observation_data())
        self.assertTrue(observed.elements[1].in_viewport)
        observed.elements[1].in_viewport=False
        observed.elements[1].geometry_source='descendants'
        validate_selection(selection(), observed)
        with self.assertRaises(ValueError):
            validate_selection(selection(route='action',text_scale=None,action_type='focus'), observed)
        with self.assertRaises(ValueError):
            render_description(ScreenDescriptionDecision(kind='description', view_id='view',
                claims=[{'relation':'present','subject_id':'doc:e2'}]), observed)

    def test_obligation_rejects_roots_outside_selection(self):
        changed=obligation();changed.target_ids=['doc:e1']
        with self.assertRaises(ValidationError):selection(obligations=[changed])


class FullPageWorkflowTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.original=request();self.original.text='Make all the text yellow.'
        self.decision=selection(text_scale=None, obligations=[obligation()])
        self.flow=InspectionWorkflow(generate_adaptations=True)
        self.selector=self.enterContext(patch('services.agent.screen_workflow.complete',
            new=AsyncMock(return_value=self.decision.model_dump_json())))
        self.generator=self.enterContext(patch('services.agent.context_workflow.generate_scoped',
            new=AsyncMock(side_effect=proposal)))
        self.validator=self.enterContext(patch('services.agent.context_workflow.validate_scoped_adaptation',
            new=AsyncMock(side_effect=validate)))

    async def ready(self):
        """Complete initial Agent/binding/Programmer/Reviewer flow using real graph contracts."""
        pending=await self.flow.start(self.original)
        self.assertEqual(pending.obligations,[obligation()])
        self.assertEqual(pending.intent,'adaptation')
        return await self.flow.bind_screen_targets(self.original.request_id,response(pending))

    async def test_images_are_provider_only_and_obligations_reach_each_role(self):
        self.original.screen_observation.page_image=self.original.screen_observation.image.model_copy(deep=True)
        ready=await self.ready()
        call=self.selector.await_args
        self.assertEqual(len(call.kwargs['images']),1)
        self.assertNotIn(self.original.screen_observation.image.data,call.args[2])
        run=self.flow._get(self.original.request_id,self.original.session_id)
        self.assertIsNone(run.request.screen_observation)
        self.assertNotIn(self.original.screen_observation.image.data,json.dumps(run.screen_map))
        self.assertEqual(ready.obligations,[obligation()])
        self.assertEqual(run.repair_state['verified_scope'].obligations,(obligation(),))
        for role in ('programmer','reviewer'):
            page=_scoped_page(run.repair_state,role)
            self.assertEqual(page.text,self.original.text)
            self.assertEqual(page.plan.obligations,[obligation()])
            self.assertEqual(len(page.screen_candidates),len(self.original.screen_observation.elements))

    async def test_receipt_correction_preserves_intent_consumes_once_and_excludes_preview_wait(self):
        ready=await self.ready();run=self.flow._get(self.original.request_id,self.original.session_id)
        remaining=run.processing_remaining
        self.assertGreater(run.expires_at-asyncio.get_running_loop().time(),800)
        body=receipt_request(self.original,ready)
        corrected=await self.flow.receive_effect_receipt(self.original.request_id,body)
        self.assertEqual(corrected.status,'complete')
        self.assertEqual(corrected.obligations,ready.obligations)
        self.assertIsNone(corrected.effect_continuation)
        self.assertEqual(self.generator.await_count,2)
        self.assertEqual(self.generator.await_args.args[0].effect_receipt,body.receipt)
        self.assertLessEqual(run.expires_at-asyncio.get_running_loop().time(),remaining)
        with self.assertRaises(ServiceError):await self.flow.receive_effect_receipt(self.original.request_id,body)

    async def test_mismatched_receipt_cannot_consume_valid_handoff(self):
        ready=await self.ready();body=receipt_request(self.original,ready)
        body.receipt.binding_id='wrong-binding'
        with self.assertRaises(ServiceError) as caught:
            await self.flow.receive_effect_receipt(self.original.request_id,body)
        self.assertEqual(caught.exception.code,'INVALID_EFFECT_RECEIPT')
        body.receipt.binding_id='binding'
        self.assertEqual((await self.flow.receive_effect_receipt(self.original.request_id,body)).status,'complete')

    async def test_owner_diagnostics_reach_both_roles_without_extending_original_write_scope(self):
        ready=await self.ready();body=receipt_request(self.original,ready)
        sample=EffectSample(owner_id='owner-3',target_ids=['doc:e2'],reason='requested_value_not_reached',
            target_id='doc:e2',relative_selector=':scope > :nth-child(2)',tag='a',
            actual=[237,255,206,1],expected=[255,255,255,1])
        body.receipt.obligations[0].effects[0].samples=[sample]
        corrected=await self.flow.receive_effect_receipt(self.original.request_id,body)
        page=self.generator.await_args.args[0]
        self.assertEqual(page.effect_receipt.obligations[0].effects[0].samples,[sample])
        self.assertEqual(page.verified_scope.areas[0].target_element_ids,('doc:e2',))
        self.assertEqual(corrected.screen_binding,ready.screen_binding)
        validation=self.validator.await_args.args[1]
        reviewer=json.loads(validation.reviewer_input())
        diagnostic=reviewer['page']['effect_receipt']['obligations'][0]['effects'][0]['samples'][0]
        self.assertEqual(diagnostic['relative_selector'],':scope > :nth-child(2)')
        self.assertEqual(diagnostic['actual'],[237,255,206,1])
        self.assertEqual(diagnostic['expected'],[255,255,255,1])
        self.assertEqual(validation.write_target_bindings[0].selector,'#sentence')

    async def test_foreign_sample_root_is_rejected_before_consuming_correction(self):
        ready=await self.ready();body=receipt_request(self.original,ready)
        foreign=EffectSample(owner_id='owner-3',target_ids=['doc:unrelated'],reason='requested_value_not_reached',
            target_id='doc:unrelated',relative_selector=':scope',tag='article',actual=12,expected=15)
        body.receipt.obligations[0].effects[0].samples=[foreign]
        with self.assertRaises(ServiceError) as caught:
            await self.flow.receive_effect_receipt(self.original.request_id,body)
        self.assertEqual(caught.exception.code,'INVALID_EFFECT_RECEIPT')
        self.assertEqual(self.generator.await_count,1)
        body.receipt.obligations[0].effects[0].samples=[]
        self.assertEqual((await self.flow.receive_effect_receipt(self.original.request_id,body)).status,'complete')

    async def test_property_aliases_and_missing_original_roots_keep_a_valid_receipt(self):
        self.decision.obligations[0].effects[0].property='text-color'
        self.selector.return_value=self.decision.model_dump_json()
        pending=await self.flow.start(self.original)
        ready=await self.flow.bind_screen_targets(self.original.request_id,response(pending))
        body=receipt_request(self.original,ready,unsatisfied=0)
        body.receipt.obligations[0].missing_target_ids=['doc:e2']
        result=await self.flow.receive_effect_receipt(self.original.request_id,body)
        self.assertEqual(result.status,'complete')
        self.assertEqual(result.obligations[0].effects[0].property,'text-color')
        self.assertEqual(self.generator.await_count,2)

    async def test_unknown_measurement_is_advisory_and_legacy_has_no_fake_score(self):
        ready=await self.ready()
        result=await self.flow.receive_effect_receipt(self.original.request_id,
            receipt_request(self.original,ready,unsatisfied=0,unknown=2,method='unmeasured'))
        self.assertEqual(result.adaptation,ready.adaptation)
        self.assertIsNone(result.effect_continuation)
        self.assertEqual(self.generator.await_count,1)
        other=request();other.request_id=self.original.request_id.__class__(int=self.original.request_id.int+1)
        self.selector.return_value=selection(text_scale=None).model_dump_json()
        pending=await self.flow.start(other)
        legacy=await self.flow.bind_screen_targets(other.request_id,response(pending))
        self.assertEqual(legacy.obligations,[])
        self.assertIsNone(legacy.effect_continuation)

    async def test_cancel_revokes_pending_and_inflight_replacement(self):
        ready=await self.ready();body=receipt_request(self.original,ready)
        started=asyncio.Event()
        async def waiting(*args,**kwargs):
            started.set();await asyncio.Future()
        self.generator.side_effect=waiting
        task=asyncio.create_task(self.flow.receive_effect_receipt(self.original.request_id,body))
        await started.wait()
        self.flow.cancel(self.original.request_id,self.original.session_id)
        with self.assertRaises(ServiceError) as caught:await task
        self.assertEqual(caught.exception.code,'INSPECTION_EXPIRED')

    async def test_reviewer_selection_omission_rebinds_and_shares_effect_allowance(self):
        calls=0
        async def missing_once(url,validation):
            nonlocal calls
            calls+=1
            return report(validation,ReviewerCoverageMismatch(status='coverage_mismatch',
                findings=['The request covers all card text; the current target is only a kicker.']))
        self.validator.side_effect=missing_once
        pending=await self.flow.start(self.original)
        rebound=await self.flow.bind_screen_targets(self.original.request_id,response(pending))
        self.assertEqual(rebound.status,'need_screen_targets')
        self.assertNotEqual(rebound.continuation,pending.continuation)
        self.assertEqual(self.selector.await_count,2)
        self.assertNotIn('image',self.selector.await_args.kwargs)
        payload=json.loads(self.selector.await_args.args[2])
        self.assertEqual(payload['text'],self.original.text)
        self.assertIn('selection_coverage_correction',payload)
        for _ in range(MAX_COVERAGE_CORRECTIONS-1):
            rebound=await self.flow.bind_screen_targets(self.original.request_id,response(rebound))
            self.assertEqual(rebound.status,'need_screen_targets')
        final=await self.flow.bind_screen_targets(self.original.request_id,response(rebound))
        self.assertEqual(final.status,'complete')
        self.assertIsNone(final.effect_continuation)
        self.assertTrue(final.effect_warnings)
        self.assertEqual(calls,MAX_COVERAGE_CORRECTIONS+1)

    async def test_five_changed_replacements_use_fresh_tokens_and_a_cumulative_active_deadline(self):
        generation=0
        async def changed(page,*args,**kwargs):
            nonlocal generation
            generation+=1
            await asyncio.sleep(.01)
            item=await proposal(page,*args,**kwargs)
            return item.model_copy(update={'code':item.code+'\n// revision '+str(generation)})
        self.generator.side_effect=changed
        ready=await self.ready();run=self.flow._get(self.original.request_id,self.original.session_id)
        # Simulate the initial planning work having used most of the same 240-second budget.
        run.processing_remaining=.8
        remaining=run.processing_remaining;previous_tokens=set();previous_receipt=None
        await asyncio.sleep(.02)
        self.assertEqual(run.processing_remaining,remaining)
        self.assertGreater(run.expires_at-asyncio.get_running_loop().time(),800)
        for count in range(1,MAX_COVERAGE_CORRECTIONS+1):
            token=ready.effect_continuation.continuation_id
            self.assertNotIn(token,previous_tokens);previous_tokens.add(token)
            body=receipt_request(self.original,ready)
            if previous_receipt is not None:
                with self.assertRaises(ServiceError):
                    await self.flow.receive_effect_receipt(self.original.request_id,previous_receipt)
                stale=body.model_copy(deep=True)
                stale.artifact_version=previous_receipt.artifact_version
                stale.receipt.artifact_version=previous_receipt.artifact_version
                with self.assertRaises(ServiceError):
                    await self.flow.receive_effect_receipt(self.original.request_id,stale)
            ready=await self.flow.receive_effect_receipt(self.original.request_id,body)
            self.assertEqual(run.coverage_repairs,count)
            self.assertEqual(ready.obligations,[obligation()])
            self.assertEqual(ready.screen_binding.binding_id,'binding')
            self.assertEqual(self.generator.await_args.args[0].effect_receipt,body.receipt)
            if count<MAX_COVERAGE_CORRECTIONS:
                self.assertIsNotNone(ready.effect_continuation)
                self.assertLess(run.processing_remaining,remaining)
                self.assertGreater(run.processing_remaining,0)
                remaining=run.processing_remaining
                self.assertGreater(run.expires_at-asyncio.get_running_loop().time(),800)
            else:
                self.assertIsNone(ready.effect_continuation)
            previous_receipt=body
        self.assertEqual(self.generator.await_count,MAX_COVERAGE_CORRECTIONS+1)
        with self.assertRaises(ServiceError):
            await self.flow.receive_effect_receipt(self.original.request_id,previous_receipt)

    async def test_selection_and_effect_repairs_share_five_total_corrections(self):
        generated=0;reviewed=0
        async def changed(page,*args,**kwargs):
            nonlocal generated
            generated+=1;item=await proposal(page,*args,**kwargs)
            return item.model_copy(update={'code':item.code+'\n// revision '+str(generated)})
        async def selection_then_pass(url,validation):
            nonlocal reviewed
            reviewed+=1
            return report(validation,ReviewerCoverageMismatch(status='coverage_mismatch',
                findings=['The complete article title needs inclusion.']) if reviewed==1 else None)
        self.generator.side_effect=changed;self.validator.side_effect=selection_then_pass
        pending=await self.flow.start(self.original)
        pending=await self.flow.bind_screen_targets(self.original.request_id,response(pending))
        self.assertEqual(pending.status,'need_screen_targets')
        ready=await self.flow.bind_screen_targets(self.original.request_id,response(pending))
        run=self.flow._get(self.original.request_id,self.original.session_id)
        self.assertEqual(run.coverage_repairs,1)
        for count in range(2,MAX_COVERAGE_CORRECTIONS+1):
            self.assertIsNotNone(ready.effect_continuation)
            ready=await self.flow.receive_effect_receipt(self.original.request_id,receipt_request(self.original,ready))
            self.assertEqual(run.coverage_repairs,count)
        self.assertIsNone(ready.effect_continuation)
        self.assertEqual(self.selector.await_count,2)
        self.assertEqual(generated,MAX_COVERAGE_CORRECTIONS+1)

    async def test_returning_to_an_earlier_artifact_stops_automatic_correction(self):
        generated=0
        async def cycling(page,*args,**kwargs):
            nonlocal generated
            generated+=1;item=await proposal(page,*args,**kwargs)
            return item.model_copy(update={'code':item.code+('\n// alternate' if generated==2 else '')})
        self.generator.side_effect=cycling
        original=await self.ready()
        second=await self.flow.receive_effect_receipt(self.original.request_id,receipt_request(self.original,original))
        self.assertIsNotNone(second.effect_continuation)
        third=await self.flow.receive_effect_receipt(self.original.request_id,receipt_request(self.original,second))
        self.assertEqual(third.adaptation.version,original.adaptation.version)
        self.assertIsNone(third.effect_continuation)
        self.assertTrue(third.effect_warnings)
        self.assertEqual(self.generator.await_count,3)

    async def test_human_clarification_wait_does_not_reset_the_active_processing_budget(self):
        self.selector.side_effect=[json.dumps({'kind':'clarification','view_id':'view',
            'question':'Which text?','choice_ids':['doc:e2']}),self.decision.model_dump_json()]
        question=await self.flow.start(self.original)
        run=self.flow._get(self.original.request_id,self.original.session_id)
        run.processing_remaining=.8
        await asyncio.sleep(.02)
        self.assertEqual(run.processing_remaining,.8)
        reply=await self.flow.answer(self.original.request_id,ClarificationAnswerRequest(
            session_id=self.original.session_id,document_id='doc',page_version='inspection',
            question_id=question.question_id,answer='The sentence',choice_id='doc:e2'))
        self.assertEqual(reply.status,'need_screen_targets')
        self.assertLess(run.expires_at-asyncio.get_running_loop().time(),.8)

    async def test_readable_detail_is_forwarded_once_and_not_serialized(self):
        discovery={'kind':'discovery','view_id':'view','scope':'page','query':'Read the lower card',
            'area':{'x':0,'y':100,'width':80,'height':50}}
        self.selector.side_effect=[json.dumps(discovery),self.decision.model_dump_json()]
        pending=await self.flow.start(self.original)
        self.assertEqual(pending.screen_detail.bounds.y,100)
        # Exercise the image-only contract independently of any optional semantic listing.
        run=self.flow._get(self.original.request_id,self.original.session_id)
        run.pending=pending.model_copy(update={'requests':[]})
        evidence=EvidenceBundle(document_id='doc',page_version='inspection',results=[],
            screen_images=[self.original.screen_observation.image])
        self.assertNotIn('screen_images',evidence.model_dump())
        result=await self.flow.resume(self.original.request_id,ContinueInspectionRequest(
            protocol_version='context-v1',continuation=pending.continuation,evidence=evidence))
        self.assertEqual(result.status,'need_screen_targets')
        self.assertEqual(self.selector.await_args.kwargs['images'],evidence.screen_images)
        payload=json.loads(self.selector.await_args.args[2])
        self.assertEqual(payload['detail_images'][0]['width'],evidence.screen_images[0].width)
        self.assertNotIn('data',payload['detail_images'][0])
        self.assertIsNone(run.screen_images)


if __name__ == '__main__':unittest.main()
