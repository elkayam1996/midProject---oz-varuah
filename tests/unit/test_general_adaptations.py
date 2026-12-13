"""Exercise general selected-container scope, optional context and browser-compatible scale artifacts."""

import json
import subprocess
import unittest
from unittest.mock import AsyncMock, patch

from pydantic import ValidationError

from services.agent.context_workflow import (
    InspectionWorkflow, _key, _role_context, _scoped_page, _write_target_bindings, assess_role_context,
)
from services.common.context_contracts import (
    ClarificationAnswerRequest, EvidenceBundle, InspectionResult, InspectHtml, ScopedPageContext, ScopedValidationRequest,
    ScreenTargetsRequest, StartInspectionRequest, TargetEvidence, WriteTarget,
)
from services.common.contracts import Adaptation, TextScale, adaptation_version
from services.validation.checks import scoped_static_result
from tests.unit.test_screen_contracts import observation_data, selection
from tests.unit.test_screen_workflow import request, response


def validation_request(state, selector, *, factor=None):
    """Build the actual validation contract using the workflow's scope and write classifier."""
    area = state['verified_scope'].areas[0]
    state = {**state, 'write_targets': [WriteTarget(selector=selector, area_id=area.area_id, cardinality='one')]}
    scale = TextScale(factor=factor, selector=selector, element_ids=list(area.target_element_ids), wrap=False) if factor else None
    code = (f'async function applyAdaptation(context) {{ context.scaleText({factor}); }}' if scale else
            f'async function applyAdaptation(context) {{ const node = document.querySelector({json.dumps(selector)}); '
            'context.setStyle(node, "font-size", "28px"); context.setStyle(node, "color", "black"); }')
    page = _scoped_page(state, 'reviewer', selectors=[selector])
    adaptation = Adaptation(code=code, origin='https://public.test', required_selectors=[], text_scale=scale,
                            version=adaptation_version(code, 'https://public.test', [], scale))
    identity = {key: getattr(state['verified_scope'], key)
                for key in ('request_id', 'session_id', 'document_id', 'page_version')}
    return ScopedValidationRequest(**identity, page=page, adaptation=adaptation, attempt=1, checks=['static'],
                                   scoped_element_ids=[], outside_scope_element_ids=[],
                                   write_target_bindings=_write_target_bindings(state))


class GeneralAdaptationWorkflowTests(unittest.IsolatedAsyncioTestCase):
    """Use the real screen binding graph before checking generated adaptation scope."""

    async def ready(self, decision, browser_change=None):
        """Select the original screen target and return the resulting frozen context."""
        original = request()
        original.screen_observation.elements[1].kind = 'group'
        workflow = InspectionWorkflow()
        with patch('services.agent.screen_workflow.complete', new=AsyncMock(return_value=decision.model_dump_json())):
            pending = await workflow.start(original)
        browser = response(pending).model_dump(mode='json')
        if browser_change:
            browser_change(browser)
        reply = await workflow.bind_screen_targets(original.request_id, ScreenTargetsRequest.model_validate_json(json.dumps(browser)))
        self.assertEqual(reply.status, 'context_ready', reply.model_dump())
        run = workflow._get(original.request_id, original.session_id)
        return workflow.graph.get_state(run.config).values

    async def test_selected_article_section_and_html_allow_measured_custom_factor(self):
        for tag in ['article', 'section', 'html']:
            with self.subTest(tag=tag):
                def container(browser):
                    browser['regions'][0].update(element_id='doc:e2', tag=tag,
                                                  region_kind='document' if tag == 'html' else 'semantic')
                    browser['evidence']['results'] = browser['evidence']['results'][:1]
                    browser['evidence']['results'][0]['evidence']['target_summaries'][0]['tag'] = tag
                state = await self.ready(selection(text_scale=1.75), container)
                proposal = validation_request(state, '#sentence', factor=1.75)
                self.assertEqual(proposal.page.plan.text_scale, 1.75)
                self.assertEqual(proposal.page.verified_scope.areas[0].target_element_ids, ('doc:e2',))
                self.assertEqual(scoped_static_result(proposal).status, 'pass')

    async def test_optional_unavailable_initial_styles_and_relationships_allow_context_ready(self):
        def unavailable_details(browser):
            results = browser['evidence']['results']
            template = {key: results[0][key] for key in ('document_id', 'page_version')}
            browser['evidence']['results'] = [results[0], *[
                {**template, 'request': operation, 'status': 'unavailable', 'evidence': None,
                 'coverage': {'covered': [], 'pending': [], 'unavailable': [
                     {'region_id': 'doc:region', 'reason': 'Optional initial details unavailable.'}]}}
                for operation in [
                    {'operation': 'inspect_styles', 'element_id': 'doc:e2', 'include_layout': True},
                    {'operation': 'lookup_relationships', 'element_id': 'doc:e2', 'include_accessible_name': True},
                ]]]
        for factor in [None, 1.75]:
            with self.subTest(factor=factor):
                state = await self.ready(selection(text_scale=factor), unavailable_details)
                self.assertFalse(state['plan'].requires_layout)
                self.assertEqual([item.operation for item in state['plan'].context_requests], ['resolve_target'])
                self.assertEqual(validation_request(state, '#sentence', factor=factor).page.screen_binding.binding_id, 'binding')

    async def test_descendant_writes_require_browser_ancestry_inside_original_selected_root(self):
        state = await self.ready(selection(text_scale=None))
        for ancestors, membership, expected in [
            (['doc:inner', 'doc:e2', 'doc:e0'], 'inside', 'pass'),
            (['doc:other', 'doc:e0'], 'outside', 'needs_revision'),
            (None, 'unknown', 'context_unavailable'),
        ]:
            with self.subTest(ancestors=ancestors):
                evidence = {'operation': 'resolve_target', 'element_ids': ['doc:child'],
                            'owner_region_ids': {'doc:child': 'doc:region'}}
                if ancestors is not None:
                    evidence['ancestor_element_ids'] = {'doc:child': ancestors}
                result = InspectionResult.model_validate({
                    'document_id': 'doc', 'page_version': 'inspection', 'status': 'complete',
                    'request': {'operation': 'resolve_target', 'selector': '#child'}, 'evidence': evidence,
                    'coverage': {'covered': ['doc:region'], 'pending': [], 'unavailable': []},
                })
                current = {**state, 'evidence': {**state['evidence'], _key(result.request): result}}
                proposal = validation_request(current, '#child')
                self.assertEqual(proposal.write_target_bindings[0].matches, {'doc:child': membership})
                self.assertEqual(scoped_static_result(proposal).status, expected)
                if membership != 'inside':
                    forged = proposal.model_dump(mode='json')
                    forged['write_target_bindings'][0]['matches']['doc:child'] = 'inside'
                    with self.assertRaisesRegex(ValidationError, 'browser-observed ancestry'):
                        ScopedValidationRequest.model_validate_json(json.dumps(forged))

    async def test_optional_partial_html_can_be_completed_when_programmer_requests_it(self):
        """Promote optional markup and follow its saved cursor chain without charging a correction."""
        def partial_markup(browser):
            browser['evidence']['results'][2].update(status='partial', next_cursor='second-html-page')

        state = await self.ready(selection(text_scale=None), partial_markup)
        operation = InspectHtml(operation='inspect_html', region_id='doc:region')
        initial = [result for result in _scoped_page(state, 'programmer').evidence.results
                   if isinstance(result.request, InspectHtml)]
        self.assertEqual(initial[0].next_cursor, 'second-html-page')

        update = _role_context(state, 'programmer', [operation])
        self.assertEqual(update['reply'].status, 'need_context')
        self.assertEqual(update['reply'].requests, [operation.model_copy(update={'cursor': 'second-html-page'})])
        self.assertNotIn('findings', update)
        state = {**state, **update}

        for cursor, next_cursor, element in [('second-html-page', 'last-html-page', 'doc:e3'),
                                              ('last-html-page', None, 'doc:e4')]:
            page = InspectionResult.model_validate({
                'document_id': 'doc', 'page_version': 'inspection',
                'request': {**operation.model_dump(), 'cursor': cursor},
                'status': 'partial' if next_cursor else 'complete', 'next_cursor': next_cursor,
                'evidence': {'operation': 'inspect_html', 'html': '<p>More selected content</p>',
                             'element_ids': [element]},
                'coverage': {'covered': ['doc:region'], 'pending': [], 'unavailable': []},
            })
            update = assess_role_context({**state, 'received': EvidenceBundle(
                document_id='doc', page_version='inspection', results=[page])})
            state = {**state, **update}
            if next_cursor:
                self.assertEqual(update['reply'].status, 'need_context')
                self.assertEqual(update['reply'].requests,
                                 [operation.model_copy(update={'cursor': next_cursor})])
            else:
                self.assertEqual(update['next_generation'], 'generate_scoped')
                self.assertNotIn('reply', update)

        complete = [result for result in _scoped_page(state, 'programmer').evidence.results
                    if isinstance(result.request, InspectHtml)]
        self.assertEqual([result.request.cursor for result in complete],
                         [None, 'second-html-page', 'last-html-page'])
        self.assertEqual(state.get('attempt', 0), 0)

    async def test_three_distinct_clarification_answers_keep_the_original_request_and_scope(self):
        original = request()
        workflow = InspectionWorkflow()
        questions = ['Which section?', 'Which part of that section?', 'Which words in that part?']
        decisions = [json.dumps({'kind': 'clarification', 'view_id': 'view', 'question': question,
                                  'choice_ids': ['doc:e1', 'doc:e2']}) for question in questions]
        decisions.append(selection(text_scale=1.75).model_dump_json())
        with patch('services.agent.screen_workflow.complete', new=AsyncMock(side_effect=decisions)) as provider:
            reply = await workflow.start(original)
            for index, question in enumerate(questions):
                self.assertEqual(reply.status, 'needs_clarification')
                self.assertEqual(reply.question, question)
                reply = await workflow.answer(original.request_id, ClarificationAnswerRequest(
                    session_id=original.session_id, document_id='doc', page_version='inspection',
                    question_id=reply.question_id, answer=f'Clarified detail {index + 1}'))
        self.assertEqual(reply.status, 'need_screen_targets')
        self.assertEqual(provider.await_count, 4)
        payload = json.loads(provider.await_args.args[2])
        self.assertEqual(payload['text'], original.text)
        self.assertEqual([turn['question'] for turn in payload['clarifications']], questions)
        # Check both persisted request and role-context contracts; model_copy alone bypasses validation.
        request_data = original.model_dump(mode='json')
        request_data.update(screen_observation=observation_data(), clarifications=payload['clarifications'])
        self.assertEqual(len(StartInspectionRequest.model_validate_json(json.dumps(request_data)).clarifications), 3)
        ready = await workflow.bind_screen_targets(original.request_id, response(reply))
        self.assertEqual(ready.status, 'context_ready')
        run = workflow._get(original.request_id, original.session_id)
        page = _scoped_page(workflow.graph.get_state(run.config).values, 'programmer')
        self.assertEqual(len(ScopedPageContext.model_validate_json(page.model_dump_json()).clarifications), 3)

    async def test_repeated_identical_clarification_stops_without_another_question(self):
        original = request()
        workflow = InspectionWorkflow()
        first = {'kind': 'clarification', 'view_id': 'view', 'question': 'Which text?', 'choice_ids': ['doc:e2']}
        repeat = {**first, 'question': '  WHICH TEXT?  '}
        with patch('services.agent.screen_workflow.complete', new=AsyncMock(side_effect=[json.dumps(first), json.dumps(repeat)])) as provider:
            question = await workflow.start(original)
            reply = await workflow.answer(original.request_id, ClarificationAnswerRequest(
                session_id=original.session_id, document_id='doc', page_version='inspection',
                question_id=question.question_id, answer='The visible sentence'))
        self.assertEqual(reply.status, 'context_unavailable')
        self.assertIn('same question', ' '.join(reply.missing))
        self.assertEqual(provider.await_count, 2)


class GeneralAdaptationArtifactTests(unittest.TestCase):
    """Check cross-language hashes and complete summary groups without model calls."""

    def test_scale_artifact_hash_matches_json_stringify_at_numeric_format_boundaries(self):
        for factor in [2, 1.75, 0.0000001, 0.000001, 1e20, 1e21]:
            with self.subTest(factor=factor):
                code = f'async function applyAdaptation(context) {{ context.scaleText({factor}); }}'
                scale = TextScale(factor=factor, selector='#sentence', element_ids=['doc:e2'], wrap=False)
                artifact = [code, 'https://public.test', [], scale.factor, scale.selector, scale.element_ids, scale.wrap]
                result = subprocess.run(['node', '-e',
                    'const fs=require("node:fs"),crypto=require("node:crypto");'
                    'const artifact=JSON.parse(fs.readFileSync(0,"utf8"));'
                    'process.stdout.write(crypto.createHash("sha256").update(JSON.stringify(artifact)).digest("hex"));'],
                    input=json.dumps(artifact), text=True, capture_output=True, check=True, timeout=5)
                self.assertEqual(adaptation_version(code, 'https://public.test', [], scale), result.stdout)

    def test_more_than_twenty_four_target_summary_groups_are_preserved(self):
        ids = [f'doc:e{index}' for index in range(30)]
        evidence = TargetEvidence(operation='resolve_target', element_ids=ids,
            owner_region_ids={ref: 'doc:region' for ref in ids},
            target_summaries=[{'owner_region_id': 'doc:region', 'tag': f'custom-{index}', 'count': 1}
                              for index in range(30)])
        self.assertEqual(len(evidence.target_summaries), 30)
        self.assertTrue(evidence.summaries_cover_targets)
