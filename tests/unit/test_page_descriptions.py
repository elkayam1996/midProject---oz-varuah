"""Check orientation statements against rendered facts, independently of model prose."""
import json
import unittest
from unittest.mock import AsyncMock, patch
from pydantic import ValidationError
from services.agent.page_descriptions import render_description, supported_claims
from services.common.screen_contracts import ScreenObservation, ScreenDescriptionDecision
from tests.unit.test_screen_contracts import observation_data
from tests.unit.test_screen_workflow import request
from services.agent.context_workflow import InspectionWorkflow


def decision(relation='above', subject='doc:e1', object='doc:e2', **updates):
    return ScreenDescriptionDecision.model_validate(dict(kind='description', view_id='view',
        claims=[dict(relation=relation, subject_id=subject, object_id=object)], **updates))


class PageDescriptionTests(unittest.TestCase):
    def test_rendered_order_supports_direction_not_dom_position(self):
        observed = ScreenObservation.model_validate(observation_data())
        self.assertIn('above', render_description(decision(), observed))
        observed.elements.reverse()
        self.assertIn('above', render_description(decision(), observed))
        self.assertEqual(supported_claims(decision('below'), observed), [])
        observed.elements[0].rects[0].y = 8
        self.assertEqual(supported_claims(decision(), observed), [])

    def test_unknown_covered_uncertain_and_cross_view_claims_are_rejected(self):
        for change in ['unknown', 'covered', 'uncertain', 'view']:
            observed = ScreenObservation.model_validate(observation_data())
            chosen = decision()
            if change == 'unknown': chosen.claims[0].subject_id = 'doc:invented'
            elif change == 'view': chosen.view_id = 'old'
            else: observed.elements[0].visibility = change
            with self.subTest(change=change):
                if change == 'view':
                    with self.assertRaises(ValueError): supported_claims(chosen, observed)
                else:
                    self.assertEqual(supported_claims(chosen, observed), [])

    def test_containment_requires_observed_group_and_enclosing_geometry(self):
        raw = observation_data()
        self.assertEqual(supported_claims(decision('contains'), ScreenObservation.model_validate(raw)), [])
        raw['elements'][0].update(kind='group', role='region', rects=[dict(x=0,y=0,width=80,height=45)])
        raw['elements'][1].pop('heading_id')
        raw['elements'][1]['group_id'] = 'doc:e1'
        observed = ScreenObservation.model_validate(raw)
        self.assertIn('contains', render_description(decision('contains'), observed))
        observed.elements[0].rects[0].height = 10
        self.assertEqual(supported_claims(decision('contains'), observed), [])

    def test_partial_screen_and_partial_label_are_explicit(self):
        raw = observation_data()
        raw['coverage'] = dict(complete=False, gaps=[dict(reason='Uninspectable frame',rect=dict(x=0,y=0,width=2,height=2))])
        raw['elements'][1].update(visibility='partial',label_complete=False)
        rendered = render_description(decision(), ScreenObservation.model_validate(raw))
        self.assertIn('part of the screen', rendered)
        self.assertIn('Uninspectable frame', rendered)
        self.assertIn('partial text', rendered)
        with self.assertRaises(ValidationError): decision('first_story')

    def test_hebrew_preserves_labels_and_physical_left_right(self):
        raw = observation_data()
        raw['elements'][0].update(label='חדשות',rects=[dict(x=1,y=4,width=20,height=12)])
        raw['elements'][1].update(label='תרבות',rects=[dict(x=40,y=4,width=20,height=12)])
        observed = ScreenObservation.model_validate(raw)
        text = render_description(decision('left_of',language='he'), observed)
        self.assertIn('חדשות', text); self.assertIn('תרבות', text); self.assertIn('משמאל', text)
        self.assertEqual(supported_claims(decision('right_of',language='he'), observed), [])

    def test_control_with_unknown_name_is_described_as_a_control_not_quoted_page_text(self):
        raw = observation_data()
        raw['elements'][0].update(kind='control',role='textbox',label='textbox',label_complete=False)
        raw['elements'][1].pop('heading_id')
        observed = ScreenObservation.model_validate(raw)
        text = render_description(decision('present', object=None), observed)
        self.assertIn('name unavailable', text)
        self.assertNotIn('“textbox”', text)
        self.assertNotIn('partial text', text)


class ScreenDescriptionWorkflowTests(unittest.IsolatedAsyncioTestCase):
    async def test_description_is_checked_without_second_model_and_releases_image(self):
        original = request(); workflow = InspectionWorkflow()
        with patch('services.agent.screen_workflow.complete', new=AsyncMock(return_value=decision().model_dump_json())) as provider:
            reply = await workflow.start(original)
        self.assertEqual(reply.status, 'complete')
        self.assertEqual(reply.kind, 'description')
        self.assertEqual(reply.screen_view_id, 'view')
        self.assertIn('above', reply.description)
        self.assertEqual(reply.description_claims,decision().claims)
        provider.assert_awaited_once()
        run = workflow._get(original.request_id,original.session_id)
        self.assertIsNone(run.screen_request); self.assertIsNone(run.request.screen_observation)
        with patch('services.agent.screen_workflow.complete', new=AsyncMock(return_value=decision('below').model_dump_json())):
            rejected = await InspectionWorkflow().start(request())
        self.assertEqual(rejected.status, 'context_unavailable')
        self.assertIn('relationship', rejected.missing[0])
        self.assertEqual(rejected.kind, 'description')
        self.assertIsNone(rejected.recovery)
        self.assertNotIn('recovery', rejected.model_dump(mode='json'))

    async def test_unverified_description_diagnostic_excludes_page_text_and_claim_values(self):
        original=request()
        original.screen_observation.elements[0].label='PRIVATE_PAGE_TEXT'
        chosen=decision(subject='PRIVATE_UNISSUED_TARGET')
        with patch('services.agent.screen_workflow.complete', new=AsyncMock(return_value=chosen.model_dump_json())), \
             self.assertLogs('oz.telemetry', level='INFO') as captured:
            reply=await InspectionWorkflow().start(original)
        events=[json.loads(event.getMessage()) for event in captured.records]
        diagnostic=next(event for event in events if event['stage']=='screen_description_validation')
        self.assertEqual(diagnostic['outcome'],'unverified_claims')
        self.assertEqual(diagnostic['claim_count'],1)
        self.assertEqual(reply.kind,'description')
        self.assertIsNone(reply.recovery)
        self.assertNotIn('PRIVATE_',json.dumps(events)+reply.model_dump_json())


class PartialClaimTests(unittest.IsolatedAsyncioTestCase):
    def mixed(self, count=2):
        """One supported claim (e1 above e2) followed by unsupported ones (e1 below e2)."""
        return ScreenDescriptionDecision.model_validate(dict(kind='description', view_id='view',
            claims=[dict(relation='above', subject_id='doc:e1', object_id='doc:e2')]
            + [dict(relation='below', subject_id='doc:e1', object_id='doc:e2')] * (count - 1)))

    async def test_unsupported_claim_is_dropped_and_only_kept_claims_are_reported(self):
        chosen = self.mixed()
        with patch('services.agent.screen_workflow.complete', new=AsyncMock(return_value=chosen.model_dump_json())), \
             self.assertLogs('oz.telemetry', level='INFO') as captured:
            reply = await InspectionWorkflow().start(request())
        self.assertEqual(reply.status, 'complete')
        self.assertEqual(reply.description_claims, chosen.claims[:1])
        self.assertEqual(reply.coverage.covered, ['doc:e1', 'doc:e2'])
        self.assertIn('above', reply.description)
        self.assertNotIn('below', reply.description)
        events = [json.loads(event.getMessage()) for event in captured.records]
        dropped = next(event for event in events if event['outcome'] == 'claims_dropped')
        self.assertEqual((dropped['claim_count'], dropped['dropped_count']), (2, 1))

    async def test_text_and_coverage_use_only_kept_claims(self):
        raw = observation_data()
        raw['elements'].append(dict(raw['elements'][1], element_id='doc:e3', label='Third', rects=[dict(x=4, y=40, width=10, height=5)]))
        raw['elements'][2].pop('heading_id')
        original = request()
        original.screen_observation = ScreenObservation.model_validate(raw)
        chosen = ScreenDescriptionDecision.model_validate(dict(kind='description', view_id='view', claims=[
            dict(relation='below', subject_id='doc:e1', object_id='doc:e3'),
            dict(relation='above', subject_id='doc:e1', object_id='doc:e2')]))
        with patch('services.agent.screen_workflow.complete', new=AsyncMock(return_value=chosen.model_dump_json())):
            reply = await InspectionWorkflow().start(original)
        self.assertEqual(reply.description_claims, chosen.claims[1:])
        self.assertEqual(reply.coverage.covered, ['doc:e1', 'doc:e2'])
        self.assertNotIn('Third', reply.description)

    async def test_no_supported_claim_is_still_unavailable(self):
        chosen = decision('below')
        with patch('services.agent.screen_workflow.complete', new=AsyncMock(return_value=chosen.model_dump_json())):
            reply = await InspectionWorkflow().start(request())
        self.assertEqual(reply.status, 'context_unavailable')
        self.assertIn('relationship', reply.missing[0])

    def test_more_than_twelve_claims_are_cut_and_none_is_invalid(self):
        many = [dict(relation='present', subject_id=f'doc:e{i}') for i in range(15)]
        cut = ScreenDescriptionDecision.model_validate(dict(kind='description', view_id='view', claims=many))
        self.assertEqual([claim.subject_id for claim in cut.claims], [f'doc:e{i}' for i in range(12)])
        with self.assertRaises(ValidationError):
            ScreenDescriptionDecision.model_validate(dict(kind='description', view_id='view', claims=[]))

    def test_wrong_view_rejects_everything(self):
        chosen = self.mixed()
        chosen.view_id = 'old'
        with self.assertRaises(ValueError):
            supported_claims(chosen, ScreenObservation.model_validate(observation_data()))
