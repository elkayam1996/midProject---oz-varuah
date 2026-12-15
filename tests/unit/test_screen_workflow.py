"""Exercise visual selection and the real continuation/scope graph with provider output substituted."""
import asyncio
import json
import unittest
from unittest.mock import AsyncMock,patch

from pydantic import ValidationError

from services.agent.context_workflow import InspectionWorkflow,_scoped_page
from services.agent.prompts import RECENT_PROMPT,SCREEN_SELECTION_PROMPT
from services.agent.screen_workflow import select_screen_targets,confirm_located
from services.common.context_contracts import (
    StartInspectionRequest,ScreenTargetsRequest,ClarificationAnswerRequest,
)
from services.common.errors import ServiceError
from tests.unit.test_screen_contracts import observation_data,selection,binding_data


def request():
    screen=observation_data()
    return StartInspectionRequest.model_validate({
        'protocol_version':'context-v1','text':'Make the visible sentence larger.','instructions':[],
        'verified_focus':True,'resumable_clarifications':True,'screen_observation':screen,
        'overview':{'document_id':'doc','page_version':'inspection','url':'https://public.test/news',
                    'viewport':{'width':80,'height':50},'regions':[],'stylesheets':[],
                    'coverage':{'covered':[],'pending':[],'unavailable':[]}},
    })


def response(pending):
    """Return browser-derived exact selector/owner, rooted markup and measured target styles."""
    identity={'document_id':'doc','page_version':'inspection'}
    coverage={'covered':['doc:region'],'pending':[],'unavailable':[]}
    def item(operation,evidence):
        return {**identity,'request':operation,'status':'complete','evidence':evidence,'coverage':coverage}
    results=[
        item({'operation':'resolve_target','selector':'#sentence'},
             {'operation':'resolve_target','element_ids':['doc:e2'],'owner_region_ids':{'doc:e2':'doc:region'},
              'target_summaries':[{'owner_region_id':'doc:region','tag':'p','count':1}]}),
        item({'operation':'inspect_styles','element_id':'doc:e2','include_layout':True},
             {'operation':'inspect_styles','computed':{'font-size':'16px'},
              'elements':[{'element_id':'doc:e2','candidate_rule_ids':[],'inline':[],
                           'bounds':{'x':4,'y':20,'width':70,'height':12}}],
              'rules':[],'dependency_rule_ids':[],'stylesheets':[],'unavailable_sources':[],'limitations':[]}),
        item({'operation':'inspect_html','region_id':'doc:region'},
             {'operation':'inspect_html','html':'<section><p id="sentence">Visible sentence</p></section>',
              'element_ids':['doc:e0','doc:e2']}),
    ]
    return ScreenTargetsRequest.model_validate({
        'protocol_version':'context-v1','continuation':pending.continuation.model_dump(),
        'binding':binding_data(),'evidence':{**identity,'results':results},
        'regions':[{'region_id':'doc:region','element_id':'doc:e0','tag':'section',
                    'region_kind':'semantic','element_count':2,'child_region_count':0}],
    })


def locate_response(pending):
    """Return only the exact selector lookup, which is all a locate binding sends."""
    full = response(pending).model_dump(mode='json')
    full['evidence']['results'] = full['evidence']['results'][:1]
    return ScreenTargetsRequest.model_validate_json(json.dumps(full))


class ScreenWorkflowTests(unittest.IsolatedAsyncioTestCase):
    async def test_an_item_that_is_not_on_the_page_is_reported_as_not_found_and_never_located(self):
        """When the model finds nothing that leads to the item, no element is offered for highlighting."""
        original=request().model_copy(update={'text':'Where is the pizza menu?'})
        answer=json.dumps({'kind':'not_found','view_id':original.screen_observation.view_id})
        with patch('services.agent.screen_workflow.complete',new=AsyncMock(return_value=answer)):
            reply=await InspectionWorkflow().start(original)
        self.assertEqual((reply.status,reply.recovery),('context_unavailable','not_found'))

    async def test_recent_turns_reach_the_model_and_a_seventh_is_refused(self):
        """A follow-up is read with its earlier turns; a first request reads exactly the words it read before."""
        turns=[{'kind':'request','asked':'Where is the sentence?','item_name':'Visible sentence'},
               {'kind':'page','page_title':'News'}]
        def with_turns(recent):
            """Input: the earlier turns. Output: the validated request that carries them."""
            return StartInspectionRequest.model_validate({**request().model_dump(exclude={'screen_observation'}),
                'screen_observation':observation_data(),'recent':recent})
        for recent in (turns,[]):
            with patch('services.agent.screen_workflow.complete',new=AsyncMock(return_value=selection().model_dump_json())) as provider:
                await select_screen_targets(with_turns(recent))
            _,prompt,payload=provider.await_args.args
            self.assertEqual(prompt,SCREEN_SELECTION_PROMPT+RECENT_PROMPT if recent else SCREEN_SELECTION_PROMPT)
            self.assertEqual(json.loads(payload).get('recent'),recent or None)
        with self.assertRaises(ValidationError):
            with_turns([turns[0]]*7)

    async def test_initial_selection_sends_image_and_visible_map_in_one_call(self):
        original=request()
        with patch('services.agent.screen_workflow.complete',new=AsyncMock(return_value=selection().model_dump_json())) as provider:
            result=await select_screen_targets(original)
        self.assertEqual(result.target_ids,['doc:e2'])
        provider.assert_awaited_once()
        args=provider.await_args
        self.assertIs(args.kwargs['image'],original.screen_observation.image)
        payload=json.loads(args.args[2])
        self.assertEqual(payload['text'],original.text)
        self.assertIn('Visible sentence',args.args[2])
        self.assertNotIn(original.screen_observation.image.data,args.args[2])
        self.assertNotIn('stylesheets',args.args[2])

    async def test_binding_resumes_without_second_planner_and_preserves_scope_and_original_goal(self):
        planner=AsyncMock(side_effect=AssertionError('Visual selection must replace the old planning call'))
        workflow=InspectionWorkflow(planner)
        original=request()
        with patch('services.agent.screen_workflow.complete',new=AsyncMock(return_value=selection().model_dump_json())) as provider:
            pending=await workflow.start(original)
            self.assertEqual(pending.status,'need_screen_targets')
            self.assertEqual(pending.target_ids,['doc:e2'])
            ready=await workflow.bind_screen_targets(original.request_id,response(pending))
        self.assertEqual(ready.status,'context_ready')
        provider.assert_awaited_once();planner.assert_not_awaited()
        run=workflow._get(original.request_id,original.session_id)
        state=workflow.graph.get_state(run.config).values
        self.assertIsNone(state['request'].screen_observation)
        self.assertEqual(state['verified_scope'].areas[0].target_element_ids,('doc:e2',))
        for role in ['programmer','reviewer']:
            page=_scoped_page(state,role)
            self.assertEqual(page.text,original.text)
            self.assertEqual(page.screen_binding.binding_id,'binding')
            self.assertEqual(page.plan.expected_outcomes,[selection().outcome])
        with self.assertRaises(ServiceError) as caught:
            await workflow.bind_screen_targets(original.request_id,response(pending))
        self.assertEqual(caught.exception.code,'INVALID_CONTINUATION')

    async def test_unissued_selection_never_requests_browser_binding(self):
        with patch('services.agent.screen_workflow.complete',new=AsyncMock(return_value=selection(target_ids=['invented']).model_dump_json())):
            reply=await InspectionWorkflow().start(request())
        self.assertEqual(reply.status,'context_unavailable')

    async def test_covered_adaptation_requests_exact_browser_binding(self):
        original = request()
        original.screen_observation.elements[1].visibility = 'covered'
        workflow = InspectionWorkflow()
        with patch('services.agent.screen_workflow.complete', new=AsyncMock(return_value=selection().model_dump_json())):
            pending = await workflow.start(original)
            self.assertEqual(pending.status, 'need_screen_targets')
            self.assertEqual(pending.intent, 'adaptation')
            self.assertEqual(pending.target_ids, ['doc:e2'])
            ready = await workflow.bind_screen_targets(original.request_id, response(pending))
        self.assertEqual(ready.status, 'context_ready')

    async def test_wrong_view_or_target_evidence_cannot_consume_pending_binding(self):
        original=request();workflow=InspectionWorkflow()
        with patch('services.agent.screen_workflow.complete',new=AsyncMock(return_value=selection().model_dump_json())):
            pending=await workflow.start(original)
        changed=response(pending);changed.binding.view_id='another-view'
        with self.assertRaises(ServiceError):await workflow.bind_screen_targets(original.request_id,changed)
        changed=response(pending);changed.evidence.results[0].evidence.element_ids=['doc:replacement']
        with self.assertRaises(ServiceError):await workflow.bind_screen_targets(original.request_id,changed)
        self.assertEqual((await workflow.bind_screen_targets(original.request_id,response(pending))).status,'context_ready')

    async def test_cancellation_and_simultaneous_delivery_cannot_resume_twice(self):
        original=request();workflow=InspectionWorkflow()
        with patch('services.agent.screen_workflow.complete',new=AsyncMock(return_value=selection().model_dump_json())):
            pending=await workflow.start(original)
        results=await asyncio.gather(*(workflow.bind_screen_targets(original.request_id,response(pending)) for _ in range(2)),return_exceptions=True)
        self.assertEqual(sum(isinstance(r,ServiceError) for r in results),1)
        other=request();other.screen_observation.view_id='new-view'
        with patch('services.agent.screen_workflow.complete',new=AsyncMock(return_value=selection(view_id='new-view').model_dump_json())):
            new_pending=await workflow.start(other)
        reused=response(new_pending)
        with self.assertRaises(ServiceError):await workflow.bind_screen_targets(other.request_id,reused)
        workflow.cancel(other.request_id,other.session_id)
        with self.assertRaises(ServiceError) as error:await workflow.bind_screen_targets(other.request_id,reused)
        self.assertEqual(error.exception.code,'INSPECTION_EXPIRED')

    async def test_clarification_keeps_original_observation_and_offered_ids(self):
        original=request();workflow=InspectionWorkflow()
        clarification={'kind':'clarification','view_id':'view','question':'Which text?', 'choice_ids':['doc:e1','doc:e2']}
        with patch('services.agent.screen_workflow.complete',new=AsyncMock(side_effect=[json.dumps(clarification),selection().model_dump_json()])) as provider:
            question=await workflow.start(original)
            self.assertEqual([c.element_id for c in question.screen_choices],['doc:e1','doc:e2'])
            answer=ClarificationAnswerRequest(session_id=original.session_id,document_id='doc',page_version='inspection',
                question_id=question.question_id,answer='The sentence',choice_id='doc:e2')
            pending=await workflow.answer(original.request_id,answer)
        self.assertEqual(pending.target_ids,['doc:e2'])
        self.assertEqual(pending.view_id,'view')
        self.assertEqual(provider.await_count,2)
        self.assertEqual(json.loads(provider.await_args.args[2])['text'],original.text)

    async def test_duplicate_screen_choices_include_distinct_observed_locations(self):
        original=request();workflow=InspectionWorkflow()
        for item in original.screen_observation.elements:item.label='Read more'
        clarification={'kind':'clarification','view_id':'view','question':'Which one?', 'choice_ids':['doc:e1','doc:e2']}
        with patch('services.agent.screen_workflow.complete',new=AsyncMock(return_value=json.dumps(clarification))):
            reply=await workflow.start(original)
        locations=[choice.model_dump().get('location') for choice in reply.screen_choices]
        self.assertTrue(all(locations))
        self.assertNotEqual(locations[0],locations[1])


    async def test_explicit_discovery_only_requests_read_only_evidence_and_keeps_the_same_image(self):
        from services.common.context_contracts import ContinueInspectionRequest,EvidenceBundle,InspectionResult
        original=request();workflow=InspectionWorkflow()
        discovery={'kind':'discovery','view_id':'view','scope':'page','query':'Find the section containing this sentence'}
        with patch('services.agent.screen_workflow.complete',new=AsyncMock(side_effect=[json.dumps(discovery),selection().model_dump_json()])) as provider:
            pending=await workflow.start(original)
            self.assertEqual(pending.status,'need_context')
            self.assertEqual([op.operation for op in pending.requests],['list_regions'])
            self.assertEqual(pending.discovery_scope,'page')
            operation=pending.requests[0]
            evidence=EvidenceBundle(document_id='doc',page_version='inspection',results=[InspectionResult.model_validate({
                'document_id':'doc','page_version':'inspection','request':operation.model_dump(), 'status':'unavailable',
                'evidence':None,'coverage':{'covered':[],'pending':[],'unavailable':[{'region_id':'doc','reason':'Unavailable'}]},
            })])
            reply=await workflow.resume(original.request_id,ContinueInspectionRequest(protocol_version='context-v1',continuation=pending.continuation,evidence=evidence))
        self.assertEqual(reply.status,'need_screen_targets')
        self.assertEqual(reply.view_id,'view')
        self.assertEqual(provider.await_args_list[0].kwargs['image'],provider.await_args_list[1].kwargs['image'])
        self.assertIn('additional_read_only_evidence',json.loads(provider.await_args.args[2]))

    async def test_scope_handoff_rejects_a_binding_for_another_observation(self):
        from pydantic import ValidationError
        from services.common.context_contracts import ScopedPageContext
        original=request();workflow=InspectionWorkflow()
        with patch('services.agent.screen_workflow.complete',new=AsyncMock(return_value=selection().model_dump_json())):
            pending=await workflow.start(original)
        await workflow.bind_screen_targets(original.request_id,response(pending))
        run=workflow._get(original.request_id,original.session_id)
        page=_scoped_page(workflow.graph.get_state(run.config).values,'reviewer').model_dump()
        page['screen_binding']['view_id']='other-view'
        page['screen_binding']['document_id']='other-document'
        with self.assertRaises(ValidationError):ScopedPageContext.model_validate(page)

    async def test_locate_completes_after_binding_without_programmer_or_reviewer(self):
        planner = AsyncMock(side_effect=AssertionError('Locate must not plan from the DOM'))
        workflow = InspectionWorkflow(planner, generate_adaptations=True, complete_direct_requests=True)
        original = request()
        found = selection(route='locate', text_scale=None, outcome='Show the visible sentence')
        refused = AsyncMock(side_effect=AssertionError('Locate needs no Programmer or Reviewer'))
        with patch('services.agent.screen_workflow.complete', new=AsyncMock(return_value=found.model_dump_json())) as provider, \
             patch('services.agent.context_workflow.generate_scoped', new=refused), \
             patch('services.agent.context_workflow.validate_scoped_adaptation', new=refused):
            pending = await workflow.start(original)
            self.assertEqual((pending.status, pending.intent, pending.target_ids), ('need_screen_targets', 'locate', ['doc:e2']))
            reply = await workflow.bind_screen_targets(original.request_id, locate_response(pending))
            with self.assertRaises(ServiceError) as replay:
                await workflow.bind_screen_targets(original.request_id, locate_response(pending))
        provider.assert_awaited_once()
        self.assertEqual((reply.status, reply.kind), ('complete', 'locate'))
        # The name comes from the observed, already masked map, not from the model.
        self.assertEqual(reply.locate.model_dump(exclude_none=True),
                         {'element_id': 'doc:e2', 'label': 'Visible sentence', 'kind': 'text'})
        self.assertEqual(reply.screen_binding.binding_id, 'binding')
        self.assertIsNone(reply.adaptation)
        self.assertIsNone(reply.action)
        self.assertEqual(replay.exception.code, 'INVALID_CONTINUATION')
        # An item without a real name is never called by its tag or role.
        for kind, label in [('group', 'fieldset'), ('control', 'button')]:
            for text, shown in [('Where is it?', 'Item without a name'), ('איפה זה?', 'פריט ללא שם')]:
                unnamed = request()
                unnamed.text = text
                item = unnamed.screen_observation.elements[1]
                item.kind, item.label, item.label_complete = kind, label, False
                self.assertEqual(confirm_located(unnamed, found, locate_response(pending)).label, shown)
        # A box without its own name takes a heading inside it, else the names of the items inside it.
        boxed = request()
        heading, box = boxed.screen_observation.elements
        box.kind, box.label, box.label_complete, heading.group_id = 'group', 'div', False, box.element_id
        link, words = [heading.model_copy(update={'element_id': ref, 'kind': kind, 'label': label, 'label_complete': named})
                       for ref, kind, label, named in [('doc:e3', 'control', 'link', False), ('doc:e4', 'text', '15°', True)]]
        boxed.screen_observation.elements[:0] = [link, words]
        self.assertEqual(confirm_located(boxed, found, locate_response(pending)).label, 'Visible heading')
        heading.kind = 'text'
        self.assertEqual(confirm_located(boxed, found, locate_response(pending)).label, '15° Visible heading')

    async def test_locate_rejects_a_binding_for_a_different_element(self):
        workflow = InspectionWorkflow()
        original = request()
        found = selection(route='locate', text_scale=None)
        with patch('services.agent.screen_workflow.complete', new=AsyncMock(return_value=found.model_dump_json())):
            pending = await workflow.start(original)
            changed = locate_response(pending).model_dump(mode='json')
            changed['binding']['targets'][0]['element_id'] = 'doc:e1'
            with self.assertRaises(ServiceError) as caught:
                await workflow.bind_screen_targets(original.request_id, ScreenTargetsRequest.model_validate_json(json.dumps(changed)))
        self.assertEqual(caught.exception.code, 'INVALID_SCREEN_BINDING')
