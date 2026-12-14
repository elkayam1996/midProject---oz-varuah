"""Exercise the checkpointed context loop without making model or browser calls."""

import asyncio
import unittest
from unittest.mock import patch

from services.agent.context_workflow import InspectionWorkflow
from services.common.context_contracts import (
    ContextUnavailableReply, ContinueInspectionRequest, Coverage, ElementStyles, EvidenceBundle, HtmlEvidence,
    InspectionResult, InspectHtml, InspectStyles, LayoutBounds, NeedContextReply, PageOverview, RegionEvidence,
    RegionSummary, ResolveTarget, ScopePlan, StartInspectionRequest, StyleEvidence, SupportingLayout,
    TargetEvidence, UnavailableRegion, UnavailableStylesheet, Viewport,
)
from services.common.errors import ServiceError

OBSERVATION = {"document_id": "page", "page_version": "page:0"}
ARTICLE = RegionSummary(region_id="article", element_id="heading", tag="article", element_count=2, child_region_count=0)
SIDEBAR = RegionSummary(region_id="sidebar", element_id="filters", tag="aside", element_count=2, child_region_count=0)


def coverage(covered=(), pending=(), unavailable=()):
    """Build coverage from fixture region IDs and (region, reason) pairs."""
    return Coverage(covered=list(covered), pending=list(pending), unavailable=[
        UnavailableRegion(region_id=region, reason=reason) for region, reason in unavailable
    ])


def start(*regions):
    """Create an independent request carrying the given browser-owned region summaries."""
    return StartInspectionRequest(
        protocol_version="context-v1", text="Make the article easier to read.", instructions=[],
        overview=PageOverview(
            **OBSERVATION, url="https://example.test/article", viewport=Viewport(width=320, height=780),
            regions=list(regions), stylesheets=[], coverage=coverage(pending=[r.region_id for r in regions]),
            next_cursor="overview-only",
        ),
    )


def plan(*, scope="selected_regions", regions=("article",), kind="adaptation", operations=(), element_ids=(), **fields):
    """Create a typed Agent plan anchored to the fixture."""
    return ScopePlan(
        status="plan", kind=kind, scope=scope, region_ids=list(regions), element_ids=list(element_ids),
        expected_outcomes=["Text remains readable."], context_requests=list(operations), **fields,
    )


def result(operation, evidence, gathered, *, status="complete", cursor=None):
    """Return browser evidence for one exact request in the fixture observation."""
    return InspectionResult(
        **OBSERVATION, request=operation, status=status, evidence=evidence, coverage=gathered, next_cursor=cursor,
    )


def markup(operation, element_id, *, absent=False):
    """Return selected markup or an explicitly unavailable required region."""
    if absent:
        return result(operation, None, coverage(unavailable=[(operation.region_id, "Markup was inaccessible.")]), status="unavailable")
    html = HtmlEvidence(operation="inspect_html", html=f"<section>{element_id}</section>", element_ids=[element_id])
    return result(operation, html, coverage([operation.region_id]))


def styles(operation, *, layout=True, source_gap=False, rule=None):
    """Return requested computed values, capture-time geometry, and an optional stylesheet gap."""
    gap = [UnavailableStylesheet(
        stylesheet_id="unavailable-css", source_kind="external", unavailable_reason="Stylesheet was inaccessible.",
    )] if source_gap else []
    bounds = LayoutBounds(x=0.0, y=0.0, width=270.0, height=100.0) if layout else None
    evidence = StyleEvidence(
        operation="inspect_styles", computed={name: "observed" for name in operation.properties},
        elements=[ElementStyles(
            element_id=operation.element_id, candidate_rule_ids=[rule.rule_id] if rule else [], inline=[], bounds=bounds,
        )],
        rules=[rule] if rule else [], dependency_rule_ids=[], stylesheets=[], unavailable_sources=gap, limitations=[],
    )
    return result(
        operation, evidence,
        coverage(unavailable=[("article", "Some style sources are unavailable.")]) if source_gap else coverage(["article"]),
        status="partial" if source_gap else "complete",
    )


def listing(operation, *regions, cursor=None):
    """Return one listing page for its parent, with an optional browser cursor."""
    return result(
        operation, RegionEvidence(operation="list_regions", regions=list(regions)),
        coverage([r.region_id for r in regions]), status="partial" if cursor else "complete", cursor=cursor,
    )


async def respond(workflow, pause, *results):
    """Resume the real graph with evidence for the pause's exact browser operations."""
    return await workflow.resume(pause.continuation.request_id, ContinueInspectionRequest(
        protocol_version="context-v1", continuation=pause.continuation,
        evidence=EvidenceBundle(**OBSERVATION, results=list(results)),
    ))


class ContextWorkflowTests(unittest.IsolatedAsyncioTestCase):
    """Check real graph interruptions, progressive evidence, and retained handoff state."""

    def workflow(self, decision):
        """Substitute just the Bedrock result and count how many times planning is reached."""
        calls = []

        async def planner(request):
            calls.append(request.request_id)
            return decision

        return InspectionWorkflow(planner), calls

    def state(self, workflow, request):
        """Read the retained graph values through the checkpointer's normal snapshot API."""
        run = workflow._runs[(request.request_id, request.session_id)]
        return workflow.graph.get_state(run.config).values

    async def test_idle_expiry_releases_checkpoint_and_no_longer_resumes(self):
        """An elapsed lifecycle clears raw checkpoints even without another inspection request."""
        workflow, _ = self.workflow(plan())
        request = start(ARTICLE)
        with patch("services.agent.context_workflow.REQUEST_TIMEOUT", 0.2):
            pause = await workflow.start(request)
        run = workflow._runs[(request.request_id, request.session_id)]
        self.assertTrue(workflow.graph.get_state(run.config).next)
        async with asyncio.timeout(2):
            while workflow.checkpointer.get_tuple(run.config) is not None:
                await asyncio.sleep(0.01)
        with self.assertRaises(ServiceError) as expired:
            await respond(workflow, pause, markup(pause.requests[0], "heading"))
        self.assertEqual(expired.exception.code, "INSPECTION_EXPIRED")

    async def test_deadline_is_checked_before_publishing_a_reply(self):
        """Suppress a ready reply if graph execution finishes after the monotonic deadline."""
        workflow, _ = self.workflow(plan())
        request = start(ARTICLE)
        pause = await workflow.start(request)
        run = workflow._runs[(request.request_id, request.session_id)]
        invoke = workflow.graph.ainvoke

        async def finish_after_deadline(*args, **kwargs):
            state = await invoke(*args, **kwargs)
            run.expires_at = asyncio.get_running_loop().time() - 1
            return state

        with patch.object(workflow.graph, "ainvoke", finish_after_deadline), self.assertRaises(ServiceError) as expired:
            await respond(workflow, pause, markup(pause.requests[0], "heading"))
        self.assertEqual(expired.exception.code, "INSPECTION_EXPIRED")
        self.assertIsNone(workflow.checkpointer.get_tuple(run.config))
