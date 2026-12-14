"""Test scoped adaptation outcomes through LangGraph and the Validation HTTP application."""

import json
from hashlib import sha256
import unittest
from unittest.mock import patch
from uuid import uuid4

from httpx import ASGITransport, AsyncClient, Response

from services.agent.context_workflow import InspectionWorkflow
from services.common.context_contracts import (
    CompleteReply, ContextUnavailableReply, InspectHtml, InspectStyles, NeedContextReply, ResolveTarget,
    SupportingLayout, TargetEvidence, TargetSummary,
)
from services.common.errors import ServiceError
from services.validation import validation_api
from test_context_workflow import ARTICLE, SIDEBAR, coverage, markup, plan, respond, result, start, styles


CODE = "async function applyAdaptation(context) { /* scoped change */ }"
CORRECTION = "async function applyAdaptation(context) { /* revised change */ }"
FONT_SIZE = InspectStyles(operation="inspect_styles", element_id="heading", properties=["font-size"])
ARTICLE_TARGET = ResolveTarget(operation="resolve_target", selector="#article")
SIDEBAR_TARGET = ResolveTarget(operation="resolve_target", selector="#sidebar")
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

    async def test_confirmed_static_failure_takes_precedence_over_reviewer_context(self):
        """Carry parser findings into a correction immediately when Reviewer needs more evidence."""
        self.programmer_outputs = [proposal("async function applyAdaptation(context)"), proposal(CORRECTION)]
        self.reviewer_outputs = [need(FONT_SIZE), PASS]
        reply = await self.begin()
        self.assertIsInstance(reply, CompleteReply)
        self.assertEqual(reply.adaptation.code, CORRECTION)
        self.assertEqual([call["attempt"] for call in self.exchanges], [1, 2])
        self.assertTrue(any("JavaScript" in finding for finding in self.programmer_calls[1]["findings"]))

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
