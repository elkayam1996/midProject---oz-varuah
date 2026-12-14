"""Check styling instructions at the model boundary using scripted Bedrock replies."""

import json
from pathlib import Path
import unittest
from unittest.mock import Mock, patch

from httpx import ASGITransport, AsyncClient

from services.agent.agent_workflow import generate_scoped, workflow as legacy_workflow
from services.agent.context_workflow import InspectionWorkflow
from services.common.context_contracts import InspectHtml, TargetEvidence
from services.common.contracts import AgentRequest, code_version
from services.validation.validation_api import review_scoped, validation_api
from tests.unit.test_context_workflow import ARTICLE, coverage, markup, plan, respond, result, start
from tests.unit.test_general_adaptations import validation_request
from tests.unit.test_screen_contracts import selection
from tests.unit.test_screen_workflow import request as screen_request, response as screen_response


GUIDE_HEADING = "Styling guidance for adaptations only"
LEGACY_REQUEST = Path(__file__).resolve().parents[2] / "examples" / "adaptation_request.json"


class StylingGuidanceTests(unittest.IsolatedAsyncioTestCase):
    """Run real workflows and capture the system instructions sent to the SDK."""

    def scripted_provider(self, *replies):
        """Replace SDK transport with a sequence of completed model replies."""
        provider = Mock(side_effect=[{
            "stopReason": "end_turn",
            "output": {"message": {"content": [{"text": json.dumps(reply)}]}},
        } for reply in replies])
        self.enterContext(patch.dict("os.environ", {"AWS_BEARER_TOKEN_BEDROCK": "fixture-key"}))
        self.enterContext(patch("services.common.bedrock_client._runtime", return_value=Mock(converse=provider)))
        return provider

    def assert_guide_delivery(self, provider, *expected_counts):
        """Check each SDK call received the guide exactly where the workflow uses it."""
        self.assertEqual(provider.call_count, len(expected_counts))
        for call, count in zip(provider.call_args_list, expected_counts, strict=True):
            self.assertEqual(call.kwargs["system"][0]["text"].count(GUIDE_HEADING), count)

    async def test_legacy_adaptation_dispatches_guide_to_all_three_roles(self):
        """Exercise legacy routing, generation and the Validation HTTP handoff."""
        code = "async function applyAdaptation(context) { context.setStyle('#hours', 'font-size', '28px'); }"
        provider = self.scripted_provider(
            {"kind": "adaptation"}, {"code": code, "required_selectors": ["#hours"]},
            {"passed": True, "findings": []},
        )
        request = AgentRequest.model_validate_json(LEGACY_REQUEST.read_text())
        transport = ASGITransport(app=validation_api)
        with patch("services.agent.validation_client.httpx.AsyncClient",
                   side_effect=lambda **options: AsyncClient(transport=transport, **options)):
            state = await legacy_workflow.ainvoke({"request": request})
        self.assertEqual(state["response"].adaptation.code, code)
        self.assert_guide_delivery(provider, 1, 1, 1)

    async def test_scope_refinement_receives_one_copy_after_inspection(self):
        """Let inspected markup expose an unassigned region and trigger refinement."""
        read = InspectHtml(operation="inspect_html", region_id="article")
        provider = self.scripted_provider(
            plan(regions=[], operations=[read]).model_dump(mode="json", exclude_none=True),
            plan().model_dump(mode="json", exclude_none=True),
        )
        workflow = InspectionWorkflow()
        pause = await workflow.start(start(ARTICLE))
        outcome = await respond(workflow, pause, markup(read, "heading"))
        self.assertEqual(outcome.status, "context_ready")
        self.assert_guide_delivery(provider, 1, 1)

    async def test_screen_general_adaptation_keeps_the_guide_through_correction_and_review(self):
        """Keep general styling and its correction on the scoped workflow."""
        decision = selection(text_scale=None, outcome="Emphasize the visible sentence")
        corrected_code = (
            "async function applyAdaptation(context) { context.setStyle('#sentence', 'font-weight', 'bold'); }"
        )
        provider = self.scripted_provider(
            decision.model_dump(mode="json", exclude_none=True),
            {"status": "proposal", "code": corrected_code, "required_selectors": [],
             "write_targets": [{"selector": "#sentence", "area_id": "area-1", "cardinality": "one"}]},
            {"status": "pass"},
        )
        original = screen_request().model_copy(update={"text": "Emphasize the visible sentence."})
        workflow = InspectionWorkflow()
        pause = await workflow.start(original)
        outcome = await workflow.bind_screen_targets(original.request_id, screen_response(pause))
        self.assertEqual(outcome.status, "context_ready")
        run = workflow._get(original.request_id, original.session_id)
        proposal = validation_request(workflow.graph.get_state(run.config).values, "#sentence")
        correction = await generate_scoped(proposal.page, proposal.adaptation, ["Preserve the sentence's size and color."],
                                           write_targets=proposal.write_target_bindings)
        self.assertEqual(correction.code, corrected_code)
        self.assertIsNone(proposal.page.plan.text_scale)
        revised = proposal.model_copy(update={"adaptation": proposal.adaptation.model_copy(update={
            "code": correction.code, "version": code_version(correction.code),
        })})
        self.assertEqual((await review_scoped(revised)).status, "pass")
        self.assert_guide_delivery(provider, 1, 1, 1)

    async def test_screen_binding_keeps_an_explicit_factor_outside_the_defaults(self):
        """Pass a scripted custom factor through the real browser binding workflow."""
        original = screen_request().model_copy(update={"text": "Make the visible sentence 1.8 times as large."})
        decision = selection(text_scale=1.8)
        provider = self.scripted_provider(decision.model_dump(mode="json", exclude_none=True))
        workflow = InspectionWorkflow()
        pause = await workflow.start(original)
        outcome = await workflow.bind_screen_targets(original.request_id, screen_response(pause))
        self.assertEqual(outcome.status, "context_ready")
        run = workflow._get(original.request_id, original.session_id)
        self.assertEqual(workflow.graph.get_state(run.config).values["plan"].text_scale, 1.8)
        self.assert_guide_delivery(provider, 1)

    async def test_scoped_description_and_action_finish_without_styling_instructions(self):
        """Send the guide to mixed routing only and complete both direct requests normally."""
        cases = (
            ("Describe the article.", {"kind": "description", "description": "The page contains an article."}),
            ("Focus the article heading.", {"kind": "action", "action": {"type": "focus", "selector": "#heading"}}),
        )
        for text, direct_reply in cases:
            kind = direct_reply["kind"]
            with self.subTest(kind=kind):
                read = InspectHtml(operation="inspect_html", region_id="article")
                decision = plan(kind=kind, operations=[read]).model_dump(mode="json", exclude_none=True)
                provider = self.scripted_provider(decision, direct_reply)
                workflow = InspectionWorkflow(complete_direct_requests=True)
                pause = await workflow.start(start(ARTICLE).model_copy(update={"text": text}))
                self.assertEqual(pause.status, "need_context")
                ready = await respond(workflow, pause, markup(read, "heading"))
                if kind == "action":
                    lookup = ready.requests[0]
                    match = TargetEvidence(operation="resolve_target", element_ids=["heading"])
                    ready = await respond(workflow, ready, result(lookup, match, coverage(["article"])))
                self.assertEqual((ready.status, ready.kind), ("complete", kind))
                self.assert_guide_delivery(provider, 1, 0)
