"""Test scoped adaptation outcomes through LangGraph and the Validation HTTP application."""

import asyncio
import json
from hashlib import sha256
from threading import Event
import unittest
from unittest.mock import patch
from uuid import uuid4

from httpx import ASGITransport, AsyncClient, Response

from services.agent.context_workflow import InspectionWorkflow, _text_scale_hint
from services.common.context_contracts import (
    Clarification, ClarificationTurn,
    CompleteReply, ContextReadyReply, ContextUnavailableReply, CssDeclaration, CssRule, ExcludedRegion, FindByRole, HeadingSummary, HtmlEvidence, InspectHtml, InspectStyles,
    ListRegions, NeedContextReply, NeedsClarificationReply, PreviewFeedback, RegionEvidence, RegionSummary, ResolveTarget,
    RoleMatchEvidence, SupportingLayout, TargetEvidence, TargetSummary, TextCandidate,
)
from services.common.contracts import code_version
from services.common.errors import ServiceError
from services.validation import validation_api
from test_context_workflow import ARTICLE, SIDEBAR, coverage, listing, markup, plan, respond, result, start, styles


CODE = "async function applyAdaptation(context) { /* scoped change */ }"
CORRECTION = "async function applyAdaptation(context) { /* revised change */ }"
FONT_SIZE = InspectStyles(operation="inspect_styles", element_id="heading", properties=["font-size"])
ARTICLE_TARGET = ResolveTarget(operation="resolve_target", selector="#article")
SIDEBAR_TARGET = ResolveTarget(operation="resolve_target", selector="#sidebar")
BUTTONS = ResolveTarget(operation="resolve_target", selector="button")
BUTTON_WRITES = {"selector": BUTTONS.selector, "area_id": "area-1", "cardinality": "nonempty_set"}
PASS = {"status": "pass"}


def proposal(code=CODE, selectors=(), *, write_targets=()):
    """Supply a model proposal with its preconditions and write declarations."""
    return {
        "status": "proposal", "code": code, "required_selectors": list(selectors),
        "write_targets": list(write_targets),
    }


def need(*operations):
    """Supply a model context request without a backend-issued continuation."""
    return {
        "status": "need_context",
        "context_requests": [operation.model_dump(mode="json", exclude_none=True) for operation in operations],
    }


def target(operation, elements, *, regions=("article",), owners=None, unavailable=(), status="complete", cursor=None, summaries=None):
    """Represent one exact selector query in the fixture observation."""
    evidence = None if status == "unavailable" else TargetEvidence(
        operation="resolve_target", element_ids=elements, owner_region_ids=owners, target_summaries=summaries,
    )
    return result(operation, evidence, coverage(regions, unavailable=unavailable), status=status, cursor=cursor)


def text_group(operation, elements, *, tag="p", owner="article", label="Article body"):
    """Return current measured text matches with complete semantic summary coverage."""
    return target(operation, elements, regions=[owner], owners=dict.fromkeys(elements, owner), summaries=[
        TargetSummary(owner_region_id=owner, tag=tag, count=len(elements), context_tag="article", context_label=label),
    ])


class RecordingValidationTransport(ASGITransport):
    """Record HTTP payloads while running the real Validation API and parser."""

    def __init__(self, records):
        super().__init__(app=validation_api.validation_api)
        self.records = records
        self.tamper = {}

    async def handle_async_request(self, request):
        """Send the HTTP body to the server and optionally corrupt its result identity."""
        response = await super().handle_async_request(request)
        self.records.append(json.loads(request.content))
        if self.tamper and response.status_code == 200:
            await response.aread()
            return Response(200, json={**response.json(), **self.tamper})
        return response


class ScopedOutcomeTests(unittest.IsolatedAsyncioTestCase):
    """Exercise proposal accounting, independent checks and scoped target verification."""

    def setUp(self):
        """Use deterministic model outputs at the Bedrock seams and record service exchanges."""
        self.programmer_outputs = [proposal()]
        self.reviewer_outputs = [PASS]
        self.programmer_calls = []
        self.reviewer_calls = []
        self.exchanges = []
        self.transport = RecordingValidationTransport(self.exchanges)

        async def complete_programmer(_role, _prompt, payload, *, output_schema):
            self.programmer_calls.append(json.loads(payload))
            return json.dumps(self.programmer_outputs.pop(0))

        async def complete_reviewer(_role, _prompt, payload, *, output_schema):
            self.reviewer_calls.append(json.loads(payload))
            return json.dumps(self.reviewer_outputs.pop(0))

        self.enterContext(patch("services.agent.agent_workflow.complete", complete_programmer))
        self.enterContext(patch("services.validation.validation_api.complete", complete_reviewer))
        self.enterContext(patch(
            "services.agent.validation_client.httpx.AsyncClient",
            side_effect=lambda **options: AsyncClient(transport=self.transport, **options),
        ))

    async def begin(self, decision=None, *, extra=(), regions=(ARTICLE, SIDEBAR)):
        """Start a scoped run and complete its initial article evidence phase."""
        async def planner(_request):
            return decision or plan()

        self.workflow = InspectionWorkflow(planner, generate_adaptations=True, validation_base_url="http://validation")
        pause = await self.workflow.start(start(*regions))
        self.assertIsInstance(pause, NeedContextReply)
        evidence = [*extra, markup(InspectHtml(operation="inspect_html", region_id="article"), "heading")]
        return await respond(self.workflow, pause, *evidence)

    async def begin_button_group(self):
        """Start a run with a frozen group of two visible matches and no requested styles."""
        async def planner(_request):
            return plan(scope="page_wide", regions=(), target_selector=BUTTONS.selector)

        self.workflow = InspectionWorkflow(planner, generate_adaptations=True, validation_base_url="http://validation")
        pause = await self.workflow.start(start(ARTICLE))
        self.assertEqual(pause.requests, [BUTTONS])
        matches = ["heading", "secondary"]
        return await respond(self.workflow, pause, target(BUTTONS, matches, owners=dict.fromkeys(matches, "article")))

    async def test_measured_homepage_article_question_precedes_generation(self):
        """Ask whether the user means lead text here or the body of the linked story."""
        async def planner(_request):
            self.fail("The ambiguous homepage request should be clarified before planning a change.")

        workflow = InspectionWorkflow(planner, generate_adaptations=True, validation_base_url="http://validation")
        request = start(ARTICLE)
        request.overview.url = "https://www.ynet.co.il/home/0,7340,L-8,00.html"
        request.text = "Make the main article text 2 times bigger."
        request.structured_clarifications = True
        reply = await workflow.start(request)
        self.assertIsInstance(reply, NeedsClarificationReply)
        self.assertIn("lead headline and summary", reply.question)
        self.assertIn("body text", reply.question)
        self.assertEqual(reply.topic, "homepage_article")
        self.assertEqual(reply.request_id, request.request_id)
        self.assertFalse(self.programmer_calls)

    async def test_measured_proposal_rejects_unapproved_code_and_binds_verified_targets(self):
        """Keep an explicit doubling request in the measured path even if the Planner omitted the factor."""
        paragraphs = ResolveTarget(operation="resolve_target", selector=".article-body p")
        declaration = {"selector": paragraphs.selector, "area_id": "area-1", "cardinality": "nonempty_set"}
        valid = "async function applyAdaptation(context) { context.scaleText(2); }"
        self.programmer_outputs = [
            proposal("async function applyAdaptation(context) {}", write_targets=[declaration]),
            proposal("async function applyAdaptation(context) { context.scaleText(2); context.allowTextWrap(); }",
                     write_targets=[declaration]),
            proposal(valid, write_targets=[declaration]),
        ]
        self.reviewer_outputs = [PASS, PASS, PASS]

        async def planner(_request):
            return plan(regions=(), target_selector=paragraphs.selector)

        workflow = InspectionWorkflow(planner, generate_adaptations=True, validation_base_url="http://validation")
        request = start(ARTICLE)
        request.text = "Make the article body text twice as large."
        pause = await workflow.start(request)
        self.assertEqual(pause.requests, [paragraphs])
        element_ids = ["פסקה-1", "paragraph-2"]
        reply = await respond(workflow, pause, text_group(paragraphs, element_ids))
        self.assertIsInstance(reply, CompleteReply)
        self.assertEqual(len(self.programmer_calls), 3)
        self.assertIn("context.scaleText(2)", self.programmer_calls[1]["findings"][0])
        self.assertIn("context.allowTextWrap()", self.programmer_calls[2]["findings"][0])
        self.assertEqual(reply.adaptation.text_scale.model_dump(), {
            "factor": 2, "selector": paragraphs.selector, "element_ids": element_ids, "wrap": False,
        })
        canonical = json.dumps([valid, "https://example.test", [], 2, paragraphs.selector, element_ids, False],
                               ensure_ascii=False, separators=(",", ":"))
        self.assertEqual(reply.adaptation.version, sha256(canonical.encode()).hexdigest())

    async def test_measured_layout_correction_carries_browser_feedback_to_both_roles(self):
        """Re-inspect the target and let the Programmer propose wrapping for measured clipping."""
        heading = ResolveTarget(operation="resolve_target", selector=".lead-story h1")
        code = "async function applyAdaptation(context) { context.scaleText(2); context.allowTextWrap(); }"
        write = {"selector": heading.selector, "area_id": "area-1", "cardinality": "one"}
        self.programmer_outputs = [{**proposal(code, write_targets=[write]), "wrap": True}]

        async def planner(_request):
            return plan(regions=(), target_selector=heading.selector)

        workflow = InspectionWorkflow(planner, generate_adaptations=True, validation_base_url="http://validation")
        request = start(ARTICLE)
        request.text = "Make the lead headline twice as large."
        feedback = PreviewFeedback(code="TEXT_CLIPPED", message="The text needs 153px of height in a 52px box.")
        request.preview_feedback = feedback
        pause = await workflow.start(request)
        self.assertEqual(pause.requests, [heading])
        reply = await respond(workflow, pause, text_group(heading, ["lead-heading"], tag="h1"))
        self.assertIsInstance(reply, CompleteReply)
        self.assertTrue(reply.adaptation.text_scale.wrap)
        self.assertEqual(self.programmer_calls[0]["page"]["preview_feedback"], feedback.model_dump())
        self.assertEqual(self.reviewer_calls[0]["page"]["preview_feedback"], feedback.model_dump())

    async def test_measured_article_scope_rejects_its_wrapper_before_programming(self):
        """Refine a resolved article selector to exact text without allowing the broad area to execute."""
        article = ResolveTarget(operation="resolve_target", selector="article")
        paragraphs = ResolveTarget(operation="resolve_target", selector="article p")
        self.programmer_outputs = [proposal("async function applyAdaptation(context) { context.scaleText(2); }",
                                            write_targets=[{"selector": paragraphs.selector, "area_id": "area-1",
                                                            "cardinality": "nonempty_set"}])]

        async def planner(_request):
            return plan(regions=(), target_selector=article.selector, text_scale=2)

        async def refine(_role, _prompt, payload, *, output_schema):
            self.assertIn("requested summary or body paragraph", json.loads(payload)["scope_issues"][0])
            return plan(regions=(), target_selector=paragraphs.selector).model_dump_json()

        workflow = InspectionWorkflow(planner, generate_adaptations=True, validation_base_url="http://validation")
        request = start(ARTICLE)
        request.text = "Double the article body text."
        pause = await workflow.start(request)
        with patch("services.agent.context_workflow.complete", refine):
            pause = await respond(workflow, pause, text_group(article, ["article-root"], tag="article"))
        self.assertEqual(pause.requests, [paragraphs])
        self.assertFalse(self.programmer_calls)
        reply = await respond(workflow, pause, text_group(paragraphs, ["paragraph"]))
        self.assertIsInstance(reply, CompleteReply)
        self.assertEqual(reply.adaptation.text_scale.element_ids, ["paragraph"])

    async def test_measured_lookup_narrows_sidebar_matches_before_programming(self):
        """Base scope refinement on actual matched groups instead of rejecting particular CSS forms."""
        broad = ResolveTarget(operation="resolve_target", selector="main p")
        narrow = ResolveTarget(operation="resolve_target", selector=".article-body p")
        self.programmer_outputs = [proposal(
            "async function applyAdaptation(context) { context.scaleText(2); }",
            write_targets=[{"selector": narrow.selector, "area_id": "area-1", "cardinality": "one"}],
        )]

        async def planner(_request):
            return plan(regions=(), target_selector=broad.selector)

        async def refine(_role, _prompt, payload, *, output_schema):
            observed = json.loads(payload)
            self.assertIn("surrounding page content", observed["scope_issues"][0])
            self.assertEqual(observed["evidence"][0]["evidence"]["target_summaries"][1]["context_tag"], "aside")
            return plan(regions=(), target_selector=narrow.selector).model_dump_json()

        article = ARTICLE.model_copy(update={"label": "News report"})
        body = RegionSummary(region_id="body-part", element_id="story-body", parent_id="article", tag="div",
                             label="Story paragraphs", element_count=2)
        matches = target(broad, ["body-text", "sidebar-text"], owners={"body-text": "body-part", "sidebar-text": "sidebar"},
                         regions=["body-part", "sidebar"], summaries=[
            TargetSummary(owner_region_id="body-part", tag="p", count=1, context_tag="article"),
            TargetSummary(owner_region_id="sidebar", tag="p", count=1, context_tag="aside"),
        ])
        workflow = InspectionWorkflow(planner, generate_adaptations=True, validation_base_url="http://validation")
        request = start(article, body, SIDEBAR)
        request.text = "Double the article body text."
        pause = await workflow.start(request)
        with patch("services.agent.context_workflow.complete", refine):
            pause = await respond(workflow, pause, matches)
        self.assertEqual(pause.requests, [narrow])
        self.assertFalse(self.programmer_calls)
        reply = await respond(workflow, pause, text_group(narrow, ["body-text"], owner="body-part", label="News report"))
        self.assertIsInstance(reply, CompleteReply)
        review = self.reviewer_calls[0]["page"]
        self.assertEqual([item["label"] for item in review["region_summaries"]], ["Story paragraphs", "News report"])
        self.assertEqual(review["evidence"]["results"][0]["evidence"]["target_summaries"][0]["tag"], "p")
        self.assertEqual(len(review["evidence"]["results"]), 1)

    async def test_font_size_information_does_not_enter_measured_adaptation(self):
        """Keep descriptive questions on their planned route even when text and a 2× ratio appear."""
        async def planner(_request):
            return plan(kind="description")

        workflow = InspectionWorkflow(planner, generate_adaptations=True, validation_base_url="http://validation")
        for question in ("What does 200% font size mean?", "Explain what setting the text to 200% does.",
                         "Describe the text under the heading Double Trouble."):
            with self.subTest(question=question):
                request = start(ARTICLE)
                request.text = question
                pause = await workflow.start(request)
                self.assertIsInstance(pause, NeedContextReply)
                reply = await respond(workflow, pause, markup(pause.requests[0], "heading"))
                self.assertIsInstance(reply, ContextReadyReply)
                self.assertEqual(reply.kind, "description")
        self.assertFalse(self.programmer_calls)

    async def test_ranked_homepage_hints_reach_planner_and_require_exact_text_lookup(self):
        """Resolve the confirmed homepage headline and summary without capturing homepage HTML."""
        candidates = [
            TextCandidate(selector=".lead-card h1", label="Lead headline", kind="heading"),
            TextCandidate(selector=".lead-card p", label="Lead summary", kind="summary"),
            TextCandidate(selector=".another-card h2", label="Another story", kind="heading"),
        ]
        selector = ", ".join(candidate.selector for candidate in candidates[:2])
        lookup = ResolveTarget(operation="resolve_target", selector=selector)
        request = start(ARTICLE)
        request.overview.url = "https://www.ynet.co.il/home/0,7340,L-8,00.html"
        request.overview.text_candidates = candidates
        request.text = "Make the main article text 2 times bigger."
        request.structured_clarifications = True

        async def complete_agent(_role, _prompt, payload, *, output_schema):
            data = json.loads(payload)
            observed = data["overview"]["text_candidates"]
            self.assertEqual(observed, [candidate.model_dump() for candidate in candidates])
            self.assertEqual(data["clarifications"][0]["answer"], "The first one.")
            self.assertIn("chose the lead headline and summary", data["text"])
            return plan(regions=(), target_selector=selector, text_scale=2).model_dump_json()

        with patch("services.agent.context_workflow.complete", complete_agent):
            workflow = InspectionWorkflow()
            question = await workflow.start(request)
            self.assertEqual(question.topic, "homepage_article")
            answered = request.model_copy(update={"request_id": uuid4(), "clarifications": [ClarificationTurn(
                question=question.question, answer="The first one.", topic=question.topic,
            )]})
            pause = await workflow.start(answered)
            self.assertEqual(pause.requests, [lookup])
            reply = await respond(workflow, pause, target(
                lookup, ["lead-headline", "lead-summary"], owners={"lead-headline": "article", "lead-summary": "article"},
                summaries=[TargetSummary(owner_region_id="article", tag=tag, count=1, context_tag="article")
                           for tag in ("h1", "p")],
            ))
        self.assertIsInstance(reply, ContextReadyReply)
        self.assertEqual(reply.resume_stage, "programmer")

    async def test_homepage_story_body_answer_explains_which_page_to_open(self):
        """Route the second choice to the story page without repeating the question or generating code."""
        async def planner(_request):
            self.fail("The story body choice cannot be applied to a homepage.")

        request = start(ARTICLE)
        request.overview.url = "https://www.ynet.co.il/home/0,7340,L-8,00.html"
        request.text = "Make the main article text bigger."
        request.structured_clarifications = True
        workflow = InspectionWorkflow(planner)
        question = await workflow.start(request)
        answered = request.model_copy(update={"request_id": uuid4(), "clarifications": [ClarificationTurn(
            question=question.question, answer="The second one.", topic=question.topic,
        )]})
        reply = await workflow.start(answered)
        self.assertIsInstance(reply, ContextUnavailableReply)
        self.assertIn("Open the story", reply.missing[0])

    async def test_homepage_answer_naming_a_paragraph_does_not_select_an_option(self):
        """A named paragraph stays a specific target, even if the answer contains an ordinal."""
        request = start(ARTICLE)
        request.overview.url = "https://example.test/home"
        request.text = "Make the main article text twice as large."
        request.structured_clarifications = True
        request.clarifications = [ClarificationTurn(
            question="The lead text or the body?", answer="The first paragraph, keep its color.", topic="homepage_article",
        )]
        target = ResolveTarget(operation="resolve_target", selector=".lead p")
        self.programmer_outputs = [proposal("async function applyAdaptation(context) { context.scaleText(2); }",
            write_targets=[{"selector": target.selector, "area_id": "area-1", "cardinality": "one"}])]

        async def planner(current):
            self.assertEqual(current.text, request.text)
            self.assertIn("first paragraph", current.clarifications[0].answer)
            return plan(regions=(), target_selector=target.selector, text_scale=1.25)

        workflow = InspectionWorkflow(planner, generate_adaptations=True, validation_base_url="http://validation")
        pause = await workflow.start(request)
        self.assertEqual(pause.requests, [target])
        reply = await respond(workflow, pause, text_group(target, ["lead-paragraph"]))
        self.assertIsInstance(reply, CompleteReply)
        self.assertEqual(reply.adaptation.text_scale.factor, 2)

    async def test_repeated_model_clarification_ends_with_a_recovery_message(self):
        """Accept a genuinely new question while blocking a repeated question with trivial formatting changes."""
        async def planner(_request):
            return Clarification(status="needs_clarification", question="Which   heading should I use?!")

        request = start(ARTICLE)
        request.text = "Make the text bigger."
        request.clarifications = [ClarificationTurn(question="Which heading should I use?", answer="The top one")]
        reply = await InspectionWorkflow(planner).start(request)
        self.assertIsInstance(reply, ContextUnavailableReply)
        self.assertIn("Try a new request", reply.missing[0])

    async def test_ordinary_text_enlargement_uses_measured_factor_without_asking_for_one(self):
        """Keep an ordinary small-text complaint on the measured path and reject a different code factor."""
        body = ResolveTarget(operation="resolve_target", selector=".article-body p")
        write = {"selector": body.selector, "area_id": "area-1", "cardinality": "one"}
        correct = "async function applyAdaptation(context) { context.scaleText(1.5); }"
        self.programmer_outputs = [
            proposal("async function applyAdaptation(context) { context.scaleText(2); }", write_targets=[write]),
            proposal(correct, write_targets=[write]),
        ]
        self.reviewer_outputs = [PASS, PASS]

        async def planner(_request):
            return plan(regions=(), target_selector=body.selector)

        request = start(ARTICLE)
        request.text = "The words in this article are too small."
        workflow = InspectionWorkflow(planner, generate_adaptations=True, validation_base_url="http://validation")
        pause = await workflow.start(request)
        self.assertEqual(pause.requests, [body])
        reply = await respond(workflow, pause, text_group(body, ["paragraph"]))
        self.assertIsInstance(reply, CompleteReply)
        self.assertEqual(reply.adaptation.text_scale.factor, 1.5)
        self.assertIn("context.scaleText(1.5)", self.programmer_calls[1]["findings"][0])
        canonical = json.dumps([correct, "https://example.test", [], 1.5, body.selector, ["paragraph"], False],
                               ensure_ascii=False, separators=(",", ":"))
        self.assertEqual(reply.adaptation.version, sha256(canonical.encode()).hexdigest())

    def test_text_scale_hints_use_degree_and_leave_other_intent_alone(self):
        """Infer common English and Hebrew enlargement requests without claiming other visual edits."""
        request = start(ARTICLE)
        for text, expected in (
            ("Make the headline a little bigger", (1.25, False)),
            ("Make the title much larger", (2, False)),
            ("Please make the font twice as large", (2, True)),
            ("הטקסט בכתבה קטן מדי", (1.5, False)),
            ("הגדל את הכותרת קצת", (1.25, False)),
            ("Increase the contrast of this text", (None, False)),
            ("Double the contrast of this text", (None, False)),
            ("Explain what setting the text to 200% does", (None, False)),
        ):
            with self.subTest(text=text):
                request.text = text
                self.assertEqual(_text_scale_hint(request), expected)

    async def test_named_lookup_informs_explicit_scope_before_css_and_selector_validation(self):
        """Discover an omitted control without granting permission to change another match."""
        lookup = FindByRole(operation="find_by_role", role="button", name="Search")
        selector = ResolveTarget(operation="resolve_target", selector="#search")
        style = InspectStyles(operation="inspect_styles", element_id="search", properties=["font-size"])
        fragment = InspectHtml(operation="inspect_html", region_id="search-form")
        declaration = {"selector": selector.selector, "area_id": "area-1", "cardinality": "one"}
        code = """async function applyAdaptation(context) {
          const search = document.querySelector("#search");
          if (search) context.setStyle(search, "font-size", "1.2em");
        }"""
        self.programmer_outputs = [need(style), proposal(code, selectors=[selector.selector], write_targets=[declaration])]
        self.reviewer_outputs = [PASS, PASS]

        async def planner(_request):
            return plan(regions=(), operations=[lookup])

        async def refine(_role, _prompt, payload, *, output_schema):
            matches = json.loads(payload)["evidence"][0]["evidence"]
            self.assertEqual(matches["element_ids"], ["search", "sidebar-search"])
            return plan(regions=(), element_ids=["search"], operations=[style]).model_dump_json()

        workflow = InspectionWorkflow(planner, generate_adaptations=True, validation_base_url="http://validation")
        pause = await workflow.start(start(ARTICLE, SIDEBAR))
        self.assertEqual(pause.requests, [lookup])
        matches = RoleMatchEvidence(operation="find_by_role", element_ids=["search", "sidebar-search"],
                                    owner_region_ids={"search": "search-form", "sidebar-search": "sidebar"})
        with patch("services.agent.context_workflow.complete", refine):
            pause = await respond(workflow, pause, result(lookup, matches, coverage(["search-form", "sidebar"])))
        self.assertCountEqual(pause.requests, [style, fragment])
        html = HtmlEvidence(operation="inspect_html", html='<form><button id="search">Search</button></form>',
                            element_ids=["form", "search"])
        observed_style = styles(style).model_copy(update={"coverage": coverage(["search-form"])})
        pause = await respond(workflow, pause, observed_style, result(fragment, html, coverage(["search-form"])))
        self.assertEqual(pause.requests, [selector])
        reply = await respond(workflow, pause, target(
            selector, ["search"], regions=["search-form"], owners={"search": "search-form"},
        ))
        self.assertIsInstance(reply, CompleteReply)
        self.assertEqual(self.exchanges[-1]["write_target_bindings"], [{**declaration, "matches": {"search": "inside"}}])
        areas = self.programmer_calls[0]["page"]["verified_scope"]["areas"]
        self.assertEqual([area["element_id"] for area in areas], ["search"])
        self.assertIn("already supplied", self.programmer_calls[1]["findings"][0])

    async def test_target_group_programmer_reuses_mixed_evidence_and_corrects_a_repeat(self):
        """Request only new browser evidence, then correct a reply that repeated the supplied data."""
        self.programmer_outputs = [
            need(BUTTONS, FONT_SIZE), need(FONT_SIZE), proposal(write_targets=[BUTTON_WRITES]),
        ]
        pause = await self.begin_button_group()
        self.assertEqual(pause.requests, [FONT_SIZE])
        self.assertEqual(pause.continuation.resume_stage, "programmer")
        reply = await respond(self.workflow, pause, styles(FONT_SIZE))
        self.assertIsInstance(reply, CompleteReply)
        self.assertEqual([call["attempt"] for call in self.exchanges], [2])
        self.assertEqual(self.programmer_calls[1]["findings"], [])
        self.assertIn("already supplied", self.programmer_calls[2]["findings"][0])
        self.assertEqual(
            [item["request"]["operation"] for item in self.programmer_calls[2]["page"]["evidence"]["results"]],
            ["resolve_target", "inspect_styles"],
        )

    async def test_target_group_reviewer_repeat_requests_a_bounded_correction(self):
        """Keep a duplicate-only review request within the existing correction budget."""
        self.programmer_outputs = [
            proposal(write_targets=[BUTTON_WRITES]), proposal(CORRECTION, write_targets=[BUTTON_WRITES]),
        ]
        self.reviewer_outputs = [need(BUTTONS), PASS]
        reply = await self.begin_button_group()
        self.assertIsInstance(reply, CompleteReply)
        self.assertEqual(reply.adaptation.code, CORRECTION)
        self.assertEqual([call["attempt"] for call in self.exchanges], [1, 2])
        self.assertIn("reviewer requested evidence that was already supplied", self.programmer_calls[1]["findings"][0])

    async def test_target_group_programmer_repeats_stop_after_the_existing_budget(self):
        """End repeated replies with their specific reason instead of requesting the same fact."""
        self.programmer_outputs = [need(BUTTONS)] * 5
        with self.assertRaises(ServiceError) as raised:
            await self.begin_button_group()
        self.assertEqual((raised.exception.status_code, raised.exception.code), (422, "ATTEMPT_LIMIT"))
        self.assertIn("already supplied", raised.exception.message)
        self.assertEqual(len(self.programmer_calls), 5)
        self.assertEqual(self.exchanges, [])

    async def test_page_wide_button_set_resolves_directly_then_validates_the_full_group(self):
        """Search across regions, read one sample and retain the original target proof in Validation."""
        buttons = ResolveTarget(operation="resolve_target", selector="button")
        writes = ResolveTarget(operation="resolve_target", selector="main button, aside button")
        declaration = {"selector": writes.selector, "area_id": "area-1", "cardinality": "nonempty_set"}
        self.programmer_outputs = [proposal(write_targets=[declaration])]
        self.reviewer_outputs = [PASS, PASS]

        async def planner(_request):
            return plan(scope="page_wide", regions=(), target_selector=buttons.selector, requires_layout=True)

        workflow = InspectionWorkflow(planner, generate_adaptations=True, validation_base_url="http://validation")
        pause = await workflow.start(start(ARTICLE, SIDEBAR))
        self.assertEqual(pause.requests, [buttons])
        matches = ["article-button", "sidebar-button"]
        owners = dict(zip(matches, ("article", "sidebar"), strict=True))
        pause = await respond(workflow, pause, target(
            buttons, matches, owners=owners, regions=list(owners.values()), status="partial",
            unavailable=[("page:shadow", "Shadow trees are outside this light-DOM map. Boundary detection depends on available browser APIs.")],
        ))
        sample, = pause.requests
        self.assertIsInstance(sample, InspectStyles)
        self.assertEqual(sample.element_id, "article-button")
        self.assertTrue(sample.include_layout)
        pause = await respond(workflow, pause, styles(sample))
        self.assertEqual(pause.requests, [writes])
        reply = await respond(workflow, pause, target(writes, matches, owners=owners, regions=list(owners.values())))
        self.assertIsInstance(reply, CompleteReply)
        self.assertEqual(reply.adaptation.code, CODE)
        self.assertEqual(reply.coverage.pending, [])
        self.assertEqual([gap.region_id for gap in reply.coverage.unavailable], ["page:shadow"])
        scope = self.programmer_calls[0]["page"]["verified_scope"]
        self.assertEqual(scope["areas"], [{
            "area_id": "area-1", "role": "primary", "target_selector": "button",
            "target_element_ids": matches, "preserved_interactions": [],
        }])
        self.assertEqual([item["request"]["operation"] for item in self.programmer_calls[0]["page"]["evidence"]["results"]],
                         ["resolve_target", "inspect_styles"])
        request = self.exchanges[-1]
        self.assertEqual(request["page"]["verified_scope"], scope)
        self.assertEqual(request["write_target_bindings"], [
            {**declaration, "matches": dict.fromkeys(matches, "inside")},
        ])
        self.assertIn(buttons.model_dump(exclude_none=True), [
            entry["request"] for entry in request["page"]["evidence"]["results"]
        ])

    async def test_target_first_reports_unusable_matches_before_reading_extra_details(self):
        """End a missing or contradictory group with one specific browser finding."""
        buttons = ResolveTarget(operation="resolve_target", selector="button")

        async def planner(_request):
            return plan(scope="page_wide", regions=(), target_selector=buttons.selector, operations=[FONT_SIZE])

        for elements, reason in (
            ([], "Chrome found no elements matching the requested target on this page."),
            (["heading", "heading"], "Chrome could not verify the requested elements on this page."),
        ):
            with self.subTest(elements=elements):
                workflow = InspectionWorkflow(planner, generate_adaptations=True)
                pause = await workflow.start(start(ARTICLE))
                self.assertEqual(pause.requests, [buttons])
                reply = await respond(workflow, pause, target(
                    buttons, elements, regions=["article"] if elements else [],
                    owners=dict.fromkeys(elements, "article"),
                ))
                self.assertIsInstance(reply, ContextUnavailableReply)
                self.assertEqual(reply.missing, [reason])
        self.assertFalse(self.programmer_calls)
        self.assertFalse(self.exchanges)

    async def test_unavailable_inferred_layout_sample_does_not_block_exact_targets(self):
        """Keep a safely redacted style sample as advice for the Programmer."""
        inputs = ResolveTarget(operation="resolve_target", selector="input")
        self.programmer_outputs = [proposal(write_targets=[
            {"selector": inputs.selector, "area_id": "area-1", "cardinality": "nonempty_set"},
        ])]

        async def planner(_request):
            return plan(scope="page_wide", regions=(), target_selector=inputs.selector, requires_layout=True)

        workflow = InspectionWorkflow(planner, generate_adaptations=True, validation_base_url="http://validation")
        pause = await workflow.start(start(ARTICLE))
        matches = ["password", "ordinary-input"]
        pause = await respond(workflow, pause, target(inputs, matches, owners=dict.fromkeys(matches, "article")))
        sample, = pause.requests
        example = styles(sample)
        reason = "Computed values were omitted for a protected input."
        protected = result(sample, example.evidence.model_copy(update={"computed": {}, "limitations": [reason]}),
                           coverage(unavailable=[("article", reason)]), status="partial")
        reply = await respond(workflow, pause, protected)
        self.assertIsInstance(reply, CompleteReply)
        observed = self.programmer_calls[0]["page"]["evidence"]["results"][-1]["evidence"]
        self.assertEqual(observed["computed"], {})
        self.assertEqual(observed["limitations"], [reason])

    async def test_context_resume_keeps_proposal_and_scope(self):
        """Resume the Reviewer with the same bindings, scope, hash and attempt."""
        declaration = {"selector": "#article", "area_id": "area-1", "cardinality": "one"}
        self.programmer_outputs = [proposal(selectors=["#article"], write_targets=[declaration])]
        self.reviewer_outputs = [need(FONT_SIZE), PASS]
        pause = await self.begin(plan(operations=[ARTICLE_TARGET]), extra=[target(ARTICLE_TARGET, ["heading"])])
        self.assertIsInstance(pause, NeedContextReply)
        self.assertEqual(pause.continuation.resume_stage, "reviewer")
        self.assertEqual(pause.requests, [FONT_SIZE])
        altered = FONT_SIZE.model_copy(update={"properties": ["color"]})
        with self.assertRaisesRegex(ServiceError, "issued inspection batch"):
            await respond(self.workflow, pause, styles(altered))
        reply = await respond(self.workflow, pause, styles(FONT_SIZE))
        self.assertIsInstance(reply, CompleteReply)
        self.assertEqual(reply.adaptation.code, CODE)
        self.assertEqual([call["checks"] for call in self.exchanges], [["static", "reviewer"], ["reviewer"]])
        self.assertEqual([call["attempt"] for call in self.exchanges], [1, 1])
        self.assertEqual([call["adaptation"]["version"] for call in self.exchanges], [code_version(CODE)] * 2)
        self.assertEqual(len(self.programmer_calls), 1)
        scope = self.programmer_calls[0]["page"]["verified_scope"]
        binding = {**declaration, "matches": {"heading": "inside"}}
        for call in [*self.exchanges, *self.reviewer_calls]:
            self.assertEqual(call["page"]["verified_scope"], scope)
            self.assertEqual(call["write_target_bindings"], [binding])
            self.assertEqual(call["adaptation"]["code"], CODE)
        final_evidence = self.reviewer_calls[-1]["page"]["evidence"]["results"]
        self.assertTrue(any(entry["request"]["operation"] == "inspect_styles" for entry in final_evidence))

    async def test_repeated_reviewer_evidence_does_not_block_a_new_static_request(self):
        """Collect only the new selector evidence and finish the same regional proposal."""
        self.programmer_outputs = [proposal(selectors=[ARTICLE_TARGET.selector])]
        self.reviewer_outputs = [need(FONT_SIZE), PASS]
        pause = await self.begin(plan(operations=[FONT_SIZE]), extra=[styles(FONT_SIZE)])
        self.assertIsInstance(pause, NeedContextReply)
        self.assertEqual(pause.continuation.resume_stage, "reviewer")
        self.assertEqual(pause.requests, [ARTICLE_TARGET])

        reply = await respond(self.workflow, pause, target(ARTICLE_TARGET, ["heading"]))
        self.assertIsInstance(reply, CompleteReply)
        self.assertEqual(reply.adaptation.code, CODE)
        self.assertEqual([call["checks"] for call in self.exchanges], [["static", "reviewer"]] * 2)
        self.assertEqual([call["attempt"] for call in self.exchanges], [1, 1])
        self.assertEqual([call["adaptation"]["version"] for call in self.exchanges], [code_version(CODE)] * 2)
        self.assertEqual(len(self.programmer_calls), 1)

    async def test_declared_set_checks_every_live_match(self):
        """Require a narrower proposal when a live match belongs to a sibling under an unlisted parent."""
        broad = ResolveTarget(operation="resolve_target", selector=".copy")
        narrow = ResolveTarget(operation="resolve_target", selector="#article .copy")
        declaration = {"selector": broad.selector, "area_id": "area-1", "cardinality": "nonempty_set"}
        correction = {**declaration, "selector": narrow.selector}
        code = """async function applyAdaptation(context) {
          for (const node of document.querySelectorAll(".copy")) {
            context.setStyle(node, "font-size", "20px");
          }
        }"""
        corrected_code = code.replace('".copy"', '"#article .copy"')
        self.programmer_outputs = [
            proposal(code, write_targets=[declaration]), proposal(corrected_code, write_targets=[correction]),
        ]
        self.reviewer_outputs = [PASS] * 4
        article = ARTICLE.model_copy(update={"parent_id": "unlisted-body"})
        sidebar = SIDEBAR.model_copy(update={"parent_id": "unlisted-body"})
        pause = await self.begin(regions=(article, sidebar))
        self.assertEqual(pause.requests, [broad])
        narrowed = await respond(self.workflow, pause, target(
            broad, ["copy-one", "copy-two", "aside-copy"], regions=["article", "sidebar"],
            owners={"copy-one": "article", "copy-two": "article", "aside-copy": "sidebar"},
        ))
        self.assertIsInstance(narrowed, NeedContextReply)
        self.assertEqual(narrowed.requests, [narrow])
        accepted = await respond(self.workflow, narrowed, target(
            narrow, ["copy-one", "copy-two"], owners={"copy-one": "article", "copy-two": "article"},
        ))
        self.assertIsInstance(accepted, CompleteReply)
        self.assertEqual(accepted.adaptation.code, corrected_code)
        self.assertIn("outside its declared area", self.programmer_calls[1]["findings"][0])
        self.assertEqual(self.programmer_calls[1]["latest_proposal"]["write_targets"], [declaration])
        self.assertEqual([call["attempt"] for call in self.exchanges], [1, 1, 2, 2])
        self.assertEqual(self.exchanges[1]["write_target_bindings"], [
            {**declaration, "matches": {"copy-one": "inside", "copy-two": "inside", "aside-copy": "outside"}},
        ])
        self.assertEqual(self.reviewer_calls[-1]["write_target_bindings"], [
            {**correction, "matches": {"copy-one": "inside", "copy-two": "inside"}},
        ])

    async def test_declared_area_cannot_be_replaced_by_another_allowed_area(self):
        """A live grid match passes only when its declaration names the supporting element area."""
        grid_lookup = ResolveTarget(operation="resolve_target", selector="#layout-grid")
        primary = {"selector": grid_lookup.selector, "area_id": "area-1", "cardinality": "one"}
        supporting = {**primary, "area_id": "area-2"}
        code = """async function applyAdaptation(context) {
          const grid = document.querySelector("#layout-grid");
          if (grid) context.setStyle(grid, "grid-template-columns", "minmax(0, 1fr) auto");
        }"""
        self.programmer_outputs = [proposal(code, write_targets=[primary]), proposal(code, write_targets=[supporting])]
        self.reviewer_outputs = [PASS] * 3
        purpose = "Reflow around the article."
        interactions = ["Keep the filters keyboard accessible."]
        grid = RegionSummary(region_id="layout", element_id="grid-root", tag="div", element_count=1, child_region_count=0)
        article = InspectHtml(operation="inspect_html", region_id="article")
        layout = InspectHtml(operation="inspect_html", region_id="layout")

        async def planner(_request):
            return plan(supporting_layout=[SupportingLayout(
                region_ids=[], element_ids=["grid-root"], purpose=purpose, preserved_interactions=interactions,
            )])

        self.workflow = InspectionWorkflow(planner, generate_adaptations=True)
        preparation = await self.workflow.start(start(ARTICLE, grid))
        self.assertEqual(preparation.requests[:2], [article, layout])
        grid_style, article_style = preparation.requests[2:]
        self.assertEqual((grid_style.element_id, article_style.element_id), ("grid-root", "heading"))
        pause = await respond(
            self.workflow, preparation, markup(article, "heading"), markup(layout, "grid-root"),
            styles(grid_style).model_copy(update={"coverage": coverage(["layout"])}), styles(article_style),
        )
        self.assertEqual(pause.requests, [grid_lookup])
        accepted = await respond(self.workflow, pause, target(
            grid_lookup, ["grid-root"], regions=["layout"], owners={"grid-root": "layout"},
        ))
        self.assertIsInstance(accepted, CompleteReply)
        self.assertIn("outside its declared area", self.programmer_calls[1]["findings"][0])
        self.assertEqual([call["attempt"] for call in self.exchanges], [1, 1, 2])
        self.assertEqual([call["adaptation"]["version"] for call in self.exchanges], [code_version(code)] * 3)
        self.assertEqual(self.exchanges[1]["write_target_bindings"], [{**primary, "matches": {"grid-root": "outside"}}])
        self.assertEqual(self.exchanges[2]["write_target_bindings"], [{**supporting, "matches": {"grid-root": "inside"}}])
        scope = self.reviewer_calls[-1]["page"]["verified_scope"]
        self.assertEqual(scope["areas"][1], {
            "area_id": "area-2", "role": "supporting_layout", "element_id": "grid-root",
            "purpose": purpose, "preserved_interactions": interactions,
        })

    async def test_declared_cardinality_rejects_empty_or_extra_matches(self):
        """Route both an empty declared set and multiple single-target matches into correction."""
        operation = ResolveTarget(operation="resolve_target", selector=".copy")
        for cardinality, matches, finding in (
            ("nonempty_set", [], "matched no element"),
            ("one", ["copy-one", "copy-two"], "matched more than one element"),
        ):
            with self.subTest(cardinality=cardinality):
                declaration = {"selector": operation.selector, "area_id": "area-1", "cardinality": cardinality}
                self.programmer_outputs = [proposal(write_targets=[declaration]), proposal(CORRECTION)]
                self.reviewer_outputs = [PASS] * 3
                pause = await self.begin()
                self.assertEqual(pause.requests, [operation])
                accepted = await respond(self.workflow, pause, target(
                    operation, matches, owners={element: "article" for element in matches},
                ))
                self.assertIsInstance(accepted, CompleteReply)
                self.assertEqual(accepted.adaptation.code, CORRECTION)
                self.assertIn(finding, self.programmer_calls[-1]["findings"][0])

    async def test_unverified_match_owner_cannot_pass_using_aggregate_coverage(self):
        """Treat one unowned match as unknown even when the selector covers the approved region."""
        operation = ResolveTarget(operation="resolve_target", selector=".copy")
        declaration = {"selector": operation.selector, "area_id": "area-1", "cardinality": "nonempty_set"}
        self.programmer_outputs = [proposal(write_targets=[declaration])]
        self.reviewer_outputs = [PASS] * 2
        pause = await self.begin()
        self.assertEqual(pause.requests, [operation])
        unavailable = await respond(self.workflow, pause, target(operation, ["heading", "unowned-copy"]))
        self.assertIsInstance(unavailable, ContextUnavailableReply)
        self.assertTrue(any("scope of every match" in reason for reason in unavailable.missing))
        self.assertEqual(len(self.programmer_calls), 1)
        self.assertEqual(self.reviewer_calls[-1]["write_target_bindings"], [
            {**declaration, "matches": {"heading": "inside", "unowned-copy": "unknown"}},
        ])

    async def test_unique_read_anchor_outside_scope_can_support_a_declared_write(self):
        """Keep a required sidebar read and a distinct article write on the same proposal."""
        declaration = {"selector": "#article", "area_id": "area-1", "cardinality": "one"}
        code = """async function applyAdaptation(context) {
          const article = document.querySelector("#article");
          const sidebar = document.querySelector("#sidebar");
          if (article && sidebar) context.setStyle(article, "font-size", sidebar.clientWidth < 300 ? "18px" : "20px");
        }"""
        self.programmer_outputs = [proposal(code, selectors=["#sidebar"], write_targets=[declaration])]
        self.reviewer_outputs = [PASS, PASS]
        pause = await self.begin()
        self.assertEqual(pause.requests, [SIDEBAR_TARGET, ARTICLE_TARGET])
        accepted = await respond(
            self.workflow, pause,
            target(SIDEBAR_TARGET, ["filters"], regions=["sidebar"], owners={"filters": "sidebar"}),
            target(ARTICLE_TARGET, ["heading"], owners={"heading": "article"}),
        )
        self.assertIsInstance(accepted, CompleteReply)
        self.assertEqual(accepted.adaptation.code, code)
        self.assertEqual(accepted.adaptation.required_selectors, ["#sidebar"])
        self.assertEqual([call["attempt"] for call in self.exchanges], [1, 1])
        self.assertEqual([area["region_id"] for area in self.reviewer_calls[-1]["page"]["verified_scope"]["areas"]], ["article"])
        self.assertEqual(self.reviewer_calls[-1]["write_target_bindings"], [
            {**declaration, "matches": {"heading": "inside"}},
        ])

    async def test_reviewer_can_request_detail_without_programmer_markup_dump(self):
        """Start without raw markup, reuse the captured article, and retrieve only the missing sidebar."""
        article = InspectHtml(operation="inspect_html", region_id="article")
        sidebar = InspectHtml(operation="inspect_html", region_id="sidebar")
        neighboring_style = InspectStyles(operation="inspect_styles", element_id="filters", properties=["width"])
        self.reviewer_outputs = [need(article), need(sidebar), PASS]
        pause = await self.begin(plan(operations=[neighboring_style]), extra=[styles(neighboring_style)])
        self.assertEqual(pause.continuation.resume_stage, "reviewer")
        self.assertEqual(pause.requests, [sidebar])
        self.assertEqual(len(self.reviewer_calls), 2)
        first = self.reviewer_calls[0]["page"]
        self.assertEqual([item["region_id"] for item in first["region_summaries"]], ["article", "sidebar"])
        self.assertEqual([item["request"]["operation"] for item in first["evidence"]["results"]], ["inspect_styles"])
        self.assertEqual(first["verified_scope"], self.programmer_calls[0]["page"]["verified_scope"])
        self.assertEqual(self.reviewer_calls[0]["adaptation"]["code"], CODE)
        self.assertEqual([item["request"]["region_id"] for item in self.reviewer_calls[1]["page"]["evidence"]["results"]
                          if item["request"]["operation"] == "inspect_html"], ["article"])

        reply = await respond(self.workflow, pause, markup(sidebar, "filters"))
        self.assertIsInstance(reply, CompleteReply)
        self.assertEqual([item["request"]["region_id"] for item in self.reviewer_calls[2]["page"]["evidence"]["results"]
                          if item["request"]["operation"] == "inspect_html"], ["article", "sidebar"])
        self.assertEqual([call["checks"] for call in self.exchanges], [["static", "reviewer"], ["reviewer"], ["reviewer"]])
        self.assertEqual([call["attempt"] for call in self.exchanges], [1, 1, 1])
        self.assertEqual([call["adaptation"]["version"] for call in self.exchanges], [code_version(CODE)] * 3)
        self.assertEqual(len(self.programmer_calls), 1)

    async def test_required_full_rule_is_checked_independently_of_optional_source_gaps(self):
        """Require full text for the issued ID and preserve usable values with the same inaccessible sheet."""
        exact = InspectStyles(operation="inspect_styles", element_id="heading", rule_ids=["preference"])
        projected = CssRule(
            rule_id="preference", stylesheet_id="inline-sheet", css_text="article { font-size: var(--text-size); }",
            source_order=1, enclosing_rules=[], projected=True,
            declarations=[CssDeclaration(property="font-size", value="var(--text-size)", important=False)],
        )
        for available in (False, True):
            with self.subTest(available=available):
                self.programmer_outputs = [need(exact), proposal()]
                self.reviewer_outputs = [PASS]
                initial = styles(FONT_SIZE, rule=projected, source_gap=True)
                pause = await self.begin(plan(operations=[FONT_SIZE]), extra=[initial])
                self.assertEqual(pause.continuation.resume_stage, "programmer")
                self.assertEqual(pause.requests, [exact])
                result_rule = projected.model_copy(update={"projected": False}) if available else projected
                reply = await respond(self.workflow, pause, styles(exact, rule=result_rule, source_gap=True))
                if available:
                    self.assertIsInstance(reply, CompleteReply)
                    evidence = self.programmer_calls[-1]["page"]["evidence"]["results"]
                    self.assertTrue(any(item["evidence"].get("computed", {}).get("font-size") for item in evidence))
                    self.assertTrue(any(not rule["projected"] for item in evidence for rule in item["evidence"].get("rules", [])))
                    self.assertTrue(any(item["evidence"].get("unavailable_sources") for item in evidence))
                else:
                    self.assertIsInstance(reply, ContextUnavailableReply)
                    self.assertEqual(reply.missing, ["Full CSS rule preference for element heading is unavailable."])

    async def test_live_selector_pause_refreshes_reviewer_and_accepts_light_dom_boundaries(self):
        """Give the Reviewer new live evidence and preserve the stated light-DOM boundary gaps."""
        self.programmer_outputs = [proposal(selectors=["#article"])]
        self.reviewer_outputs = [PASS, PASS]
        pause = await self.begin()
        self.assertEqual(pause.requests, [ARTICLE_TARGET])
        shadow = "Shadow trees are outside this light-DOM map. Boundary detection depends on available browser APIs."
        reply = await respond(self.workflow, pause, target(
            ARTICLE_TARGET, ["heading"], status="partial", unavailable=[("page:shadow", shadow)],
        ))
        self.assertIsInstance(reply, CompleteReply)
        self.assertEqual([call["checks"] for call in self.exchanges], [["static", "reviewer"], ["static", "reviewer"]])
        self.assertEqual(len(self.reviewer_calls), 2)
        self.assertIn("page:shadow", [gap.region_id for gap in reply.coverage.unavailable])

    async def test_static_and_reviewer_use_the_programmer_scope(self):
        """Carry one correlated scope through both checks and a live selector lookup."""
        self.programmer_outputs = [proposal(selectors=["#article"])]
        self.reviewer_outputs = [PASS, PASS]
        static_scopes = []
        real_static = validation_api.scoped_static_result

        def record_scope(check_request):
            """Record the static input before running the actual checker."""
            static_scopes.append(check_request.page.verified_scope.model_dump(mode="json", exclude_none=True))
            return real_static(check_request)

        with patch.object(validation_api, "scoped_static_result", record_scope), patch(
            "services.agent.context_workflow.complete", side_effect=AssertionError("Local plan already suffices."),
        ):
            pause = await self.begin()
            self.assertEqual(pause.requests, [ARTICLE_TARGET])
            reply = await respond(self.workflow, pause, target(ARTICLE_TARGET, ["heading"], owners={"heading": "article"}))

        self.assertIsInstance(reply, CompleteReply)
        scope = self.programmer_calls[0]["page"]["verified_scope"]
        self.assertEqual([area["region_id"] for area in scope["areas"]], ["article"])
        for field in ("request_id", "session_id", "document_id", "page_version"):
            self.assertEqual(scope[field], str(getattr(pause.continuation, field)))
        self.assertEqual(static_scopes, [scope, scope])
        self.assertEqual([call["page"]["verified_scope"] for call in self.exchanges], [scope, scope])
        self.assertEqual([call["page"]["verified_scope"] for call in self.reviewer_calls], [scope, scope])

    async def test_programmer_context_is_free_and_invalid_proposal_consumes_an_attempt(self):
        """Count generation failures, but do not count a successful Programmer context request."""
        self.programmer_outputs = [need(FONT_SIZE), {**proposal(), "attempt": 1}, proposal()]
        pause = await self.begin()
        self.assertEqual(pause.continuation.resume_stage, "programmer")
        self.assertEqual(self.exchanges, [])
        reply = await respond(self.workflow, pause, styles(FONT_SIZE))
        self.assertIsInstance(reply, CompleteReply)
        self.assertEqual([call["attempt"] for call in self.exchanges], [2])
        self.assertTrue(self.programmer_calls[2]["findings"])

    async def test_fifth_failed_proposal_ends_the_round(self):
        """Return the configured attempt-limit error after five rejected code proposals."""
        self.programmer_outputs = [proposal(code) for code in (CODE, CORRECTION, CODE, CORRECTION, CODE)]
        ref = "8ff9ee28-fe25-4459-8381-4fc5d4bf47a3:e5:region"
        reason = f"Keep article controls reachable in area-1 at {ref}.\nInternal details."
        revision = {"status": "needs_revision", "findings": [reason, "Another finding."]}
        self.reviewer_outputs = [revision] * 5
        with self.assertRaises(ServiceError) as raised:
            await self.begin()
        self.assertEqual((raised.exception.status_code, raised.exception.code), (422, "ATTEMPT_LIMIT"))
        self.assertIn("Keep article controls reachable", raised.exception.message)
        for details in (ref, "area-1", "Internal details.", "Another finding."):
            self.assertNotIn(details, raised.exception.message)
        self.assertEqual([call["attempt"] for call in self.exchanges], [1, 2, 3, 4, 5])
        self.assertIn('after 5 attempts', raised.exception.message)
        self.assertEqual(self.programmer_calls[1]["findings"], revision["findings"])
        self.assertEqual(self.programmer_calls[1]["latest_proposal"]["code"], CODE)

    async def test_failed_final_format_reports_the_latest_issue(self):
        """Put the final format error ahead of findings from reviewed proposals."""
        self.programmer_outputs = [proposal(CODE), proposal(CORRECTION), {"invalid": True}, {"invalid": True}, {"invalid": True}]
        revision = {"status": "needs_revision", "findings": ["Keep article controls reachable."]}
        self.reviewer_outputs = [revision, revision]
        with self.assertRaises(ServiceError) as raised:
            await self.begin()
        self.assertEqual(raised.exception.code, "ATTEMPT_LIMIT")
        self.assertIn("Return a valid JSON proposal", raised.exception.message)
        self.assertNotIn("Keep article controls reachable", raised.exception.message)

    async def test_confirmed_static_failure_takes_precedence_over_reviewer_context(self):
        """Carry parser findings into a correction immediately when Reviewer needs more evidence."""
        self.programmer_outputs = [proposal("async function applyAdaptation(context)"), proposal(CORRECTION)]
        self.reviewer_outputs = [need(FONT_SIZE), PASS]
        reply = await self.begin()
        self.assertIsInstance(reply, CompleteReply)
        self.assertEqual(reply.adaptation.code, CORRECTION)
        self.assertEqual([call["attempt"] for call in self.exchanges], [1, 2])
        self.assertTrue(any("JavaScript" in finding for finding in self.programmer_calls[1]["findings"]))

    async def test_pending_static_failure_takes_precedence_over_unavailable_reviewer_evidence(self):
        """Check the live match even when a different operation cannot obtain its required evidence."""
        self.programmer_outputs = [proposal(selectors=["#article"]), proposal(CORRECTION)]
        self.reviewer_outputs = [need(FONT_SIZE), PASS]
        pause = await self.begin()
        self.assertEqual(pause.requests, [ARTICLE_TARGET, FONT_SIZE])
        css_gap = result(FONT_SIZE, None, coverage(unavailable=[("article", "Styles were unavailable.")]),
                         status="unavailable")
        reply = await respond(self.workflow, pause, target(ARTICLE_TARGET, ["heading", "second"]), css_gap)
        self.assertIsInstance(reply, CompleteReply)
        self.assertEqual(reply.adaptation.code, CORRECTION)
        self.assertEqual([call["checks"] for call in self.exchanges], [["static", "reviewer"], ["static"], ["static", "reviewer"]])
        self.assertEqual([call["attempt"] for call in self.exchanges], [1, 1, 2])
        self.assertIn("matched more than one element", self.programmer_calls[1]["findings"][0])

    async def test_static_pass_does_not_erase_unavailable_reviewer_context(self):
        """End explicitly when only the static context can be verified."""
        self.programmer_outputs = [proposal(selectors=["#article"])]
        self.reviewer_outputs = [need(FONT_SIZE)]
        pause = await self.begin()
        css_gap = result(FONT_SIZE, None, coverage(unavailable=[("article", "Styles were unavailable.")]),
                         status="unavailable")
        reply = await respond(self.workflow, pause, target(ARTICLE_TARGET, ["heading"]), css_gap)
        self.assertIsInstance(reply, ContextUnavailableReply)
        self.assertIn("Computed CSS property font-size for element heading is unavailable.", reply.missing)
        self.assertEqual([call["checks"] for call in self.exchanges], [["static", "reviewer"], ["static"]])

    async def test_first_static_and_reviewer_checks_overlap(self):
        """Each first-phase check can observe the other starting before returning its own verdict."""
        static_started = Event()
        reviewer_started = Event()
        real_static = validation_api.scoped_static_result

        def synchronized_static(request):
            static_started.set()
            self.assertTrue(reviewer_started.wait(3), "Reviewer did not start alongside static")
            return real_static(request)

        async def synchronized_reviewer(_role, _prompt, _payload, *, output_schema):
            reviewer_started.set()
            self.assertTrue(await asyncio.to_thread(static_started.wait, 3), "Static did not start alongside Reviewer")
            return json.dumps(PASS)

        with patch.object(validation_api, "scoped_static_result", synchronized_static), patch.object(
            validation_api, "complete", synchronized_reviewer,
        ):
            self.assertIsInstance(await self.begin(), CompleteReply)

    async def test_unissued_and_already_inspected_context_requests_end_explicitly(self):
        """Do not ask Chrome for invented references or repeat already visible inspection work."""
        for refs, message in ((["invented"], "unissued"), (["article"], "already inspected"),
                              (["article", "sidebar", "invented"], "unissued")):
            with self.subTest(refs=refs):
                self.programmer_outputs = [need(*(InspectHtml(operation="inspect_html", region_id=ref) for ref in refs))]
                reply = await self.begin()
                self.assertIsInstance(reply, ContextUnavailableReply)
                self.assertIn(message, reply.missing[0])
        self.assertEqual(self.exchanges, [])

    async def test_paginated_role_evidence_that_stops_making_progress_is_unavailable(self):
        """Recognize repeated evidence even when the Browser issues different cursor strings."""
        operation = InspectHtml(operation="inspect_html", region_id="sidebar")
        self.reviewer_outputs = [need(operation)]
        pause = await self.begin()
        page = markup(operation, "filters")
        first = result(operation, page.evidence, page.coverage, status="partial", cursor="page-two")
        followup = await respond(self.workflow, pause, first)
        second = result(followup.requests[0], page.evidence, page.coverage, status="partial", cursor="page-three")
        reply = await respond(self.workflow, followup, second)
        self.assertIsInstance(reply, ContextUnavailableReply)
        self.assertTrue(any("stopped making progress" in reason for reason in reply.missing))
        self.assertEqual(len(self.exchanges), 1)

    async def test_partial_and_unavailable_required_selector_evidence_cannot_pass(self):
        """Reject a plausible fragment match when the live result has unresolved gaps."""
        for status, elements, regions in (("partial", ["heading"], ["article"]), ("unavailable", [], [])):
            with self.subTest(status=status):
                self.programmer_outputs = [proposal(selectors=["#article"])]
                self.reviewer_outputs = [PASS, PASS]
                pause = await self.begin()
                unavailable = target(ARTICLE_TARGET, elements, status=status, regions=regions,
                                     unavailable=[("article-gap", "Selector scan was interrupted.")])
                reply = await respond(self.workflow, pause, unavailable)
                self.assertIsInstance(reply, ContextUnavailableReply)
                self.assertTrue(any("could not be verified" in reason for reason in reply.missing))

    async def test_invalid_live_selector_produces_a_correction(self):
        """Distinguish browser-reported invalid syntax from an unavailable lookup."""
        operation = ResolveTarget(operation="resolve_target", selector="[")
        self.programmer_outputs = [proposal(selectors=["["]), proposal(CORRECTION)]
        self.reviewer_outputs = [PASS] * 3
        pause = await self.begin()
        reply = await respond(self.workflow, pause, target(
            operation, [], regions=[], status="unavailable", unavailable=[("page", "The target selector is invalid.")],
        ))
        self.assertIsInstance(reply, CompleteReply)
        self.assertIn("is invalid in the observed document", self.programmer_calls[1]["findings"][0])

    async def test_targets_inspected_for_context_do_not_extend_primary_and_supporting_scope(self):
        """A known outside target is rejected until the same region is explicitly part of the plan."""
        write = {"selector": "#sidebar", "area_id": "area-1", "cardinality": "one"}
        self.programmer_outputs = [proposal(write_targets=[write]), proposal(CORRECTION)]
        self.reviewer_outputs = [PASS, PASS]
        outside = target(SIDEBAR_TARGET, ["filters"], regions=["sidebar"], owners={"filters": "sidebar"})
        sidebar_markup = markup(InspectHtml(operation="inspect_html", region_id="sidebar"), "filters")
        rejected = await self.begin(plan(operations=[SIDEBAR_TARGET]), extra=[outside])
        if isinstance(rejected, NeedContextReply):
            rejected = await respond(self.workflow, rejected, sidebar_markup)
        self.assertIsInstance(rejected, CompleteReply)
        self.assertEqual(rejected.adaptation.code, CORRECTION)
        self.assertIn("outside its declared area", self.programmer_calls[1]["findings"][0])

        self.programmer_outputs = [proposal(write_targets=[{**write, "area_id": "area-2"}])]
        self.reviewer_outputs = [PASS]
        supporting = SupportingLayout(
            region_ids=["sidebar"], element_ids=[], purpose="Reflow the adjacent controls.",
            preserved_interactions=["Keep all sidebar controls usable."],
        )
        async def planner(_request):
            return plan(operations=[SIDEBAR_TARGET], supporting_layout=[supporting])

        self.workflow = InspectionWorkflow(planner, generate_adaptations=True)
        pause = await self.workflow.start(start(ARTICLE, SIDEBAR))
        captures = []
        for operation in pause.requests:
            if isinstance(operation, ResolveTarget):
                captures.append(outside)
            elif isinstance(operation, InspectHtml):
                captures.append(sidebar_markup if operation.region_id == "sidebar" else markup(operation, "heading"))
            else:
                captures.append(styles(operation))
        approved = await respond(self.workflow, pause, *captures)
        self.assertIsInstance(approved, CompleteReply)
        self.assertEqual(approved.adaptation.code, CODE)

    async def test_read_only_lookup_cannot_authorize_adaptation(self):
        """Leave the adaptation unavailable after evidence-only planning makes no progress."""
        sidebar = InspectHtml(operation="inspect_html", region_id="sidebar")
        decision = plan(regions=[], operations=[SIDEBAR_TARGET, sidebar])
        refinement_inputs = []

        async def planner(_request):
            return decision

        async def repeat_plan(_role, _prompt, payload, *, output_schema):
            refinement_inputs.append(json.loads(payload))
            return decision.model_dump_json(exclude_none=True)

        self.workflow = InspectionWorkflow(planner, generate_adaptations=True)
        pause = await self.workflow.start(start(ARTICLE, SIDEBAR))
        with patch("services.agent.context_workflow.complete", repeat_plan):
            reply = await respond(
                self.workflow, pause,
                target(SIDEBAR_TARGET, ["filters"], regions=["sidebar"], owners={"filters": "sidebar"}),
                markup(sidebar, "filters"),
            )

        self.assertIsInstance(reply, ContextUnavailableReply)
        self.assertTrue(any("explicit primary" in reason for reason in reply.missing))
        self.assertEqual(len(refinement_inputs), 1)
        self.assertEqual(self.programmer_calls, [])
        self.assertEqual(self.exchanges, [])

    async def test_refinement_explicitly_grants_a_discovered_primary_target(self):
        """Authorize the exact element issued by the browser in a separate planning call."""
        self.programmer_outputs = [proposal(selectors=["#article"])]
        sidebar = InspectHtml(operation="inspect_html", region_id="sidebar")
        discovered = "article-copy"
        supporting = SupportingLayout(
            region_ids=["sidebar"], element_ids=[], purpose="Reflow the adjacent controls.",
            preserved_interactions=["Keep all sidebar controls usable."],
        )
        operations = [ARTICLE_TARGET, sidebar]

        async def planner(_request):
            return plan(regions=[], operations=operations, supporting_layout=[supporting])

        async def refine(_role, _prompt, payload, *, output_schema):
            captures = json.loads(payload)["evidence"]
            live = next(entry for entry in captures if entry["request"]["operation"] == "resolve_target")
            self.assertEqual(live["evidence"]["element_ids"], [discovered])
            return plan(
                regions=[], element_ids=[discovered], operations=operations, supporting_layout=[supporting],
            ).model_dump_json(exclude_none=True)

        self.workflow = InspectionWorkflow(planner, generate_adaptations=True)
        pause = await self.workflow.start(start(ARTICLE, SIDEBAR))
        captures = [target(ARTICLE_TARGET, [discovered], owners={discovered: "article"}), markup(sidebar, "filters")]
        captures.extend(styles(operation) for operation in pause.requests if isinstance(operation, InspectStyles))
        followup = await respond(self.workflow, pause, *captures)
        self.assertEqual(followup.continuation.resume_stage, "agent")
        article = InspectHtml(operation="inspect_html", region_id="article")
        self.assertEqual(followup.requests, [article])
        fragment = HtmlEvidence(
            operation="inspect_html", html='<article><p id="article">Copy</p></article>', element_ids=["heading", discovered],
        )
        with patch("services.agent.context_workflow.complete", refine):
            layout = await respond(self.workflow, followup, result(article, fragment, coverage(["article"])))
            self.assertIsInstance(layout, NeedContextReply)
            self.assertTrue(all(isinstance(operation, InspectStyles) for operation in layout.requests))
            approved = await respond(self.workflow, layout, *(styles(operation) for operation in layout.requests))
        self.assertIsInstance(approved, CompleteReply)
        scope = self.programmer_calls[0]["page"]["verified_scope"]
        self.assertEqual([(area["role"], area.get("element_id"), area.get("region_id")) for area in scope["areas"]], [
            ("primary", discovered, None), ("supporting_layout", None, "sidebar"),
        ])

    async def test_page_wide_adaptation_requires_relevant_region_coverage(self):
        """Stop before generation when a listed region remains unverified for the whole-page request."""
        decision = plan(scope="page_wide", regions=["article"])
        refinements = []

        async def planner(_request):
            return decision

        async def refine(_role, _prompt, payload, *, output_schema):
            refinements.append(json.loads(payload))
            return decision.model_dump_json(exclude_none=True)

        self.workflow = InspectionWorkflow(planner, generate_adaptations=True)
        pause = await self.workflow.start(start(ARTICLE))
        self.assertEqual(pause.requests, [ListRegions(operation="list_regions")])
        pause = await respond(self.workflow, pause, listing(pause.requests[0], ARTICLE, cursor="sidebar-page"))
        self.assertEqual(pause.requests, [ListRegions(operation="list_regions", cursor="sidebar-page")])
        pause = await respond(self.workflow, pause, listing(pause.requests[0], SIDEBAR))
        self.assertEqual(pause.requests, [InspectHtml(operation="inspect_html", region_id="article")])
        with patch("services.agent.context_workflow.complete", refine):
            reply = await respond(self.workflow, pause, markup(pause.requests[0], "heading"))

        self.assertIsInstance(reply, ContextUnavailableReply)
        self.assertTrue(any("sidebar" in reason and "unverified" in reason for reason in reply.missing))
        self.assertEqual(len(refinements), 1)
        self.assertIn("sidebar", [region["region_id"] for region in refinements[0]["regions"]])
        self.assertEqual(self.programmer_calls, [])
        self.assertEqual(self.exchanges, [])

    async def test_page_wide_body_local_content_needs_classification(self):
        """Keep body-local content in classification when its child article is already covered."""
        body = RegionSummary(
            region_id="body", element_id="page-body", tag="body", region_kind="document",
            element_count=2, child_region_count=1,
            headings=[HeadingSummary(element_id="welcome", label="Welcome", hidden=False)],
        )
        article = ARTICLE.model_copy(update={"parent_id": body.region_id})
        decision = plan(scope="page_wide")

        async def planner(_request):
            return decision

        async def repeat_plan(_role, _prompt, _payload, *, output_schema):
            return decision.model_dump_json(exclude_none=True)

        self.workflow = InspectionWorkflow(planner, generate_adaptations=True)
        pause = await self.workflow.start(start(body, article))
        root_listing = result(
            pause.requests[0], RegionEvidence(operation="list_regions", regions=[body]),
            coverage(pending=["body"]), status="partial",
        )
        child_listing = await respond(self.workflow, pause, root_listing)
        self.assertEqual(child_listing.requests, [ListRegions(operation="list_regions", parent_id="body")])
        capture = await respond(self.workflow, child_listing, listing(child_listing.requests[0], article))
        with patch("services.agent.context_workflow.complete", repeat_plan):
            reply = await respond(self.workflow, capture, markup(capture.requests[0], "heading"))

        self.assertIsInstance(reply, ContextUnavailableReply)
        self.assertTrue(any("region body" in reason and "unverified" in reason for reason in reply.missing))
        self.assertEqual(self.programmer_calls, [])

    async def test_page_wide_excluded_wrapper_still_requires_child_enumeration(self):
        """Report the missing children even when the wrapper's local content is explicitly excluded."""
        body = RegionSummary(
            region_id="body", element_id="page-body", tag="body", region_kind="document",
            element_count=2, child_region_count=2,
        )
        article = ARTICLE.model_copy(update={"parent_id": "body"})
        decision = plan(scope="page_wide", excluded_regions=[
            ExcludedRegion(region_id="body", reason="The wrapper has no local prose."),
        ])

        async def planner(_request):
            return decision

        self.workflow = InspectionWorkflow(planner, generate_adaptations=True)
        pause = await self.workflow.start(start(body, article))
        self.assertEqual(pause.requests, [ListRegions(operation="list_regions")])
        pause = await respond(self.workflow, pause, listing(pause.requests[0], body))
        self.assertEqual(pause.requests, [ListRegions(operation="list_regions", parent_id="body")])
        pause = await respond(self.workflow, pause, listing(pause.requests[0], article))
        self.assertEqual(pause.requests, [InspectHtml(operation="inspect_html", region_id="article")])
        reply = await respond(self.workflow, pause, markup(pause.requests[0], "heading"))

        self.assertIsInstance(reply, ContextUnavailableReply)
        self.assertIn("The region listing did not cover all declared children of body.", reply.missing)
        self.assertEqual(self.programmer_calls, [])
        self.assertEqual(self.exchanges, [])

    async def test_page_wide_exact_target_preserves_the_rest_of_its_region(self):
        """Classify relevant exact work with local evidence and reject a different match in that region."""
        neighbor = ResolveTarget(operation="resolve_target", selector="#neighbor")
        write = {"selector": neighbor.selector, "area_id": "area-1", "cardinality": "one"}
        self.programmer_outputs = [
            proposal(write_targets=[write]),
            proposal(CORRECTION, write_targets=[{**write, "selector": ARTICLE_TARGET.selector}]),
        ]
        self.reviewer_outputs = [PASS] * 4

        async def planner(_request):
            return plan(scope="page_wide", regions=[], element_ids=["heading"], excluded_regions=[
                ExcludedRegion(region_id="sidebar", reason="There are no article headings in the sidebar."),
            ])

        self.workflow = InspectionWorkflow(planner, generate_adaptations=True)
        pause = await self.workflow.start(start(ARTICLE, SIDEBAR))
        capture = await respond(self.workflow, pause, listing(pause.requests[0], ARTICLE, SIDEBAR))
        operation = capture.requests[0]
        fragment = HtmlEvidence(
            operation="inspect_html", html='<article id="article"><p id="neighbor">Copy</p></article>',
            element_ids=["heading", "neighbor"],
        )
        with patch("services.agent.context_workflow.complete", side_effect=AssertionError("Local evidence is available.")):
            lookup = await respond(self.workflow, capture, result(operation, fragment, coverage(["article"])))
        self.assertEqual(lookup.requests, [neighbor])
        lookup = await respond(self.workflow, lookup, target(neighbor, ["neighbor"], owners={"neighbor": "article"}))
        self.assertEqual(lookup.requests, [ARTICLE_TARGET])
        reply = await respond(self.workflow, lookup, target(ARTICLE_TARGET, ["heading"], owners={"heading": "article"}))

        self.assertIsInstance(reply, CompleteReply)
        self.assertEqual(reply.adaptation.code, CORRECTION)
        self.assertIn("outside its declared area", self.programmer_calls[1]["findings"][0])
        areas = self.programmer_calls[0]["page"]["verified_scope"]["areas"]
        self.assertEqual([(area["role"], area.get("element_id"), area.get("region_id")) for area in areas], [
            ("primary", "heading", None),
        ])

    async def test_cross_role_regions_need_a_verified_relationship(self):
        """Recognize overlap from rooted markup and keep an unproven relationship in planning."""
        article = ARTICLE.model_copy(update={"parent_id": "unknown-article-parent"})
        sidebar = SIDEBAR.model_copy(update={"parent_id": "unknown-sidebar-parent"})
        decision = plan(supporting_layout=[SupportingLayout(
            region_ids=["sidebar"], element_ids=[], purpose="Reflow the layout.", preserved_interactions=[],
        )])

        async def planner(_request):
            return decision

        async def repeat_plan(_role, _prompt, _payload, *, output_schema):
            return decision.model_dump_json(exclude_none=True)

        for article_is_nested in (False, True):
            with self.subTest(article_is_nested=article_is_nested):
                self.workflow = InspectionWorkflow(planner, generate_adaptations=True)
                pause = await self.workflow.start(start(article, sidebar))
                observed = []
                for operation in pause.requests:
                    if isinstance(operation, InspectStyles):
                        observed.append(styles(operation))
                        continue
                    ref = operation.region_id
                    if ref == "article":
                        html, elements = "<article>Copy</article>", ["heading"]
                    else:
                        html, elements = "<aside>Sidebar</aside>", ["filters"]
                    if ref == "sidebar" and article_is_nested:
                        html = "<aside><article>Copy</article></aside>"
                        elements.append("heading")
                    observed.append(result(
                        operation, HtmlEvidence(operation="inspect_html", html=html, element_ids=elements),
                        coverage([ref], unavailable=[("page:shadow", "Shadow content was outside this light-DOM capture.")]),
                        status="partial",
                    ))

                with patch("services.agent.context_workflow.complete", repeat_plan):
                    reply = await respond(self.workflow, pause, *observed)

                self.assertIsInstance(reply, ContextUnavailableReply)
                reason = "overlapping permissions" if article_is_nested else "could not be verified"
                self.assertTrue(any("change boundaries" in item.lower() and reason in item for item in reply.missing))
        self.assertEqual(self.programmer_calls, [])

    async def test_selected_parent_markup_can_prove_scope_without_parent_overview_summary(self):
        """Credit rooted HTML returned for a region issued through a child's parent reference."""
        self.programmer_outputs = [proposal(selectors=["#container"])]
        self.reviewer_outputs = [PASS, PASS]
        article = ARTICLE.model_copy(update={"parent_id": "container"})

        async def planner(_request):
            return plan(regions=["container"])

        self.workflow = InspectionWorkflow(planner, generate_adaptations=True)
        pause = await self.workflow.start(start(article))
        self.assertEqual(pause.requests, [InspectHtml(operation="inspect_html", region_id="container")])
        live_lookup = await respond(self.workflow, pause, markup(pause.requests[0], "container-element"))
        self.assertEqual(live_lookup.requests, [ResolveTarget(operation="resolve_target", selector="#container")])
        approved = await respond(
            self.workflow, live_lookup, target(live_lookup.requests[0], ["container-element"], regions=["container"]),
        )
        self.assertIsInstance(approved, CompleteReply)

    async def test_large_scoped_messages_and_proposals_reach_validation(self):
        """Use the normal Programmer and Validation paths for large evidence and code."""
        code = f"async function applyAdaptation(context) {{ /* {'x' * (24 * 1024)} */ }}"
        self.programmer_outputs = [proposal(code)]

        async def planner(_request):
            return plan()

        self.workflow = InspectionWorkflow(planner, generate_adaptations=True, validation_base_url="http://validation")
        long_request = "Text request. " * 350_000
        pause = await self.workflow.start(start(ARTICLE, SIDEBAR).model_copy(update={"text": long_request}))
        html = f"<article>{'Article text. ' * 170_000}</article>"
        evidence = HtmlEvidence(operation="inspect_html", html=html, element_ids=["heading"])
        approved = await respond(self.workflow, pause, result(pause.requests[0], evidence, coverage(["article"])))

        self.assertIsInstance(approved, CompleteReply)
        self.assertEqual(approved.adaptation.code, code)
        self.assertEqual(self.exchanges[0]["adaptation"]["code"], code)
        self.assertEqual(self.exchanges[0]["page"]["text"], long_request)

    async def test_unmatched_http_report_is_rejected(self):
        """Reject wrong observation, request/session, proposal hash or attempt at the HTTP boundary."""
        mismatches = {
            "request_id": str(uuid4()), "session_id": str(uuid4()), "document_id": "other page",
            "page_version": "stale", "version": "a" * 64, "attempt": 2,
        }
        for field, value in mismatches.items():
            with self.subTest(field=field):
                self.programmer_outputs = [proposal()]
                self.reviewer_outputs = [PASS]
                self.transport.tamper = {field: value}
                with self.assertRaises(ServiceError) as raised:
                    await self.begin()
                self.assertEqual(raised.exception.code, "INVALID_VALIDATION_RESPONSE")

    async def test_reviewer_cannot_supply_attempt_or_turn_malformed_output_into_pass(self):
        """Reject unsolicited model metadata through the real Validation endpoint."""
        self.reviewer_outputs = [{**PASS, "attempt": 3}]
        with self.assertRaises(ServiceError) as raised:
            await self.begin()
        self.assertEqual(raised.exception.code, "INVALID_MODEL_OUTPUT")

    async def test_malformed_reviewer_does_not_discard_confirmed_static_findings(self):
        """Return syntax findings to the Programmer when its peer check cannot produce a verdict."""
        self.programmer_outputs = [proposal("async function applyAdaptation(context)"), proposal(CORRECTION)]
        self.reviewer_outputs = [{**PASS, "attempt": 3}, PASS]
        reply = await self.begin()
        self.assertIsInstance(reply, CompleteReply)
        self.assertEqual(reply.adaptation.code, CORRECTION)
        self.assertTrue(any("JavaScript" in finding for finding in self.programmer_calls[1]["findings"]))
