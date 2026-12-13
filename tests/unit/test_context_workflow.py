"""Exercise the checkpointed context loop without making model or browser calls."""

import asyncio
import unittest
from unittest.mock import patch

from services.agent.context_workflow import InspectionWorkflow, select_role_evidence
from services.common.context_contracts import (
    ContextReadyReply, ContextUnavailableReply, ContinueInspectionRequest, Coverage, CssDeclaration, CssRule,
    ElementStyles, EvidenceBundle, HeadingSummary, HtmlEvidence, InspectionResult, InspectHtml, InspectStyles,
    LayoutBounds, ListRegions, LookupRelationships, NeedContextReply, PageOverview, RegionEvidence, RegionSummary, RelationshipEvidence,
    ResolveTarget, ScopePlan, StartInspectionRequest, StyleEvidence, SupportingLayout, TargetEvidence,
    UnavailableRegion, UnavailableStylesheet, Viewport,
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

    async def test_markup_cannot_credit_an_outside_region_or_a_missing_root(self):
        """Require rooted selected markup and prove overlap using the observed region tree."""
        child = RegionSummary(region_id="child", parent_id="article", element_id="child-root", element_count=1)
        cases = (
            (['filters'], ['article', 'sidebar']),
            (['heading', 'filters'], ['article']),
            (['heading'], ['article', 'child']),
        )
        for elements, regions in cases:
            with self.subTest(elements=elements, regions=regions):
                workflow, _ = self.workflow(plan())
                pause = await workflow.start(start(ARTICLE, SIDEBAR, child))
                fragment = HtmlEvidence(operation="inspect_html", html="<article>Text</article>", element_ids=elements)
                outcome = await respond(workflow, pause, result(pause.requests[0], fragment, coverage(regions)))
                self.assertIsInstance(outcome, ContextUnavailableReply)
                self.assertEqual(outcome.coverage.covered, [])

    async def test_markup_keeps_new_element_ids_but_credits_only_proven_regions(self):
        """Retain nested markup containing new IDs without using unknown regions as coverage proof."""
        child = RegionSummary(region_id="child", parent_id="unknown-parent", element_id="child-root", element_count=1)
        workflow, _ = self.workflow(plan())
        request = start(ARTICLE, child)
        pause = await workflow.start(request)
        fragment = HtmlEvidence(operation="inspect_html", html="<article>Text</article>", element_ids=["heading", "child-root", "new-element"])
        outcome = await respond(workflow, pause, result(pause.requests[0], fragment, coverage(["article", "child", "unlisted"])))
        self.assertIsInstance(outcome, ContextReadyReply)
        self.assertEqual(outcome.coverage.covered, ["article"])
        selected = select_role_evidence(self.state(workflow, request), "programmer")
        self.assertEqual(selected.results[0].evidence.element_ids, ["heading", "child-root", "new-element"])
        self.assertEqual(selected.results[0].coverage.covered, ["article"])

    async def test_contradictory_markup_for_one_observation_is_not_counted_as_covered(self):
        """A later contradictory read invalidates only the implicated scope's coverage claim."""
        child = RegionSummary(region_id="child", parent_id="article", element_id="child-root", element_count=2,
                              headings=[HeadingSummary(element_id="child-title", label="Subsection", hidden=False)])
        workflow, _ = self.workflow(plan(regions=("article", "child"), element_ids=["child-title"]))
        pause = await workflow.start(start(ARTICLE, child))
        fragment = HtmlEvidence(operation="inspect_html", html="<article>Text</article>", element_ids=["heading", "child-root"])
        narrow = await respond(workflow, pause, result(pause.requests[0], fragment, coverage(["article", "child"])))
        self.assertEqual(narrow.requests, [InspectHtml(operation="inspect_html", region_id="child")])
        outcome = await respond(workflow, narrow, markup(narrow.requests[0], "child-root", absent=True))
        self.assertIsInstance(outcome, ContextUnavailableReply)
        self.assertEqual(outcome.coverage.covered, ["article"])
        self.assertEqual([gap.region_id for gap in outcome.coverage.unavailable], ["child"])

    async def test_child_html_reuses_only_proven_parent_coverage(self):
        """Wait for a required ancestor and read the child only for a missing region or element."""
        child = RegionSummary(region_id="child", parent_id="article", element_id="child-root", element_count=2,
                              headings=[HeadingSummary(element_id="child-title", label="Subsection", hidden=False)])
        ancestor = InspectHtml(operation="inspect_html", region_id="article")
        descendant = InspectHtml(operation="inspect_html", region_id="child")
        for missing in (None, "element", "region", "unavailable", "cursor"):
            with self.subTest(missing=missing):
                workflow, _ = self.workflow(plan(regions=("child", "article"), element_ids=["child-title"]))
                request = start(ARTICLE, child)
                pause = await workflow.start(request)
                self.assertEqual(pause.requests, [ancestor])
                ids = ["heading", "child-root"] if missing == "element" else ["heading", "child-root", "child-title"]
                fragment = HtmlEvidence(operation="inspect_html", html="<article>Text</article>", element_ids=ids)
                if missing == "region":
                    captured = coverage(["article"], ["child"])
                elif missing == "unavailable":
                    captured = coverage(["article"], unavailable=[("child", "The parent omitted this region.")])
                else:
                    captured = coverage(["article", "child"])
                cursor = "next-parent" if missing == "cursor" else None
                reply = await respond(workflow, pause, result(
                    ancestor, fragment, captured,
                    status="partial" if missing in {"cursor", "region", "unavailable"} else "complete",
                    cursor=cursor,
                ))
                inspected = [ancestor]
                if missing == "cursor":
                    continued = ancestor.model_copy(update={"cursor": cursor})
                    self.assertEqual(reply.requests, [continued])
                    tail = HtmlEvidence(operation="inspect_html", html="<p>More text</p>", element_ids=["more-text"])
                    reply = await respond(workflow, reply, result(continued, tail, coverage(["article"], ["child"]), status="partial"))
                    inspected.append(continued)
                if missing:
                    self.assertEqual(reply.requests, [descendant])
                    detail = HtmlEvidence(operation="inspect_html", html="<section>Text</section>",
                                          element_ids=["child-root", "child-title"])
                    reply = await respond(workflow, reply, result(descendant, detail, coverage(["child"])))
                    inspected.append(descendant)
                self.assertIsInstance(reply, ContextReadyReply)
                self.assertEqual(reply.coverage.covered, ["article", "child"])
                projected = select_role_evidence(self.state(workflow, request), "programmer")
                self.assertEqual([page.request for page in projected.results], inspected)

        narrow_only, _ = self.workflow(plan(regions=("child",)))
        pause = await narrow_only.start(start(ARTICLE, child))
        self.assertEqual(pause.requests, [descendant])

    async def test_narrower_html_repairs_ancestor_omissions_within_the_light_dom(self):
        """Accept one narrow read for nested omissions and preserve explicit boundary gaps."""
        child = RegionSummary(region_id="child", parent_id="article", element_id="child-root", element_count=1)
        for region_id in ("grandchild", "frame-element:boundary"):
            with self.subTest(region_id=region_id):
                deepest = RegionSummary(region_id=region_id, parent_id="child", element_id="nested-root", element_count=1)
                workflow, _ = self.workflow(plan(regions=("article", "child", region_id)))
                pause = await workflow.start(start(ARTICLE, child, deepest))
                ancestor = InspectHtml(operation="inspect_html", region_id="article")
                descendant = InspectHtml(operation="inspect_html", region_id="child")
                self.assertEqual(pause.requests, [ancestor])
                partial = HtmlEvidence(operation="inspect_html", html="<article></article>", element_ids=["heading"])
                reason = ("Frame contents are outside this top-document map."
                          if region_id.endswith(":boundary") else "The parent omitted this nested region.")
                observed = coverage(["article"], unavailable=[("child", "The parent omitted this region."), (region_id, reason)])
                pause = await respond(workflow, pause, result(ancestor, partial, observed, status="partial"))
                self.assertEqual(pause.requests, [descendant])
                narrow = HtmlEvidence(operation="inspect_html", html="<section><section></section></section>",
                                      element_ids=["child-root", "nested-root"])
                reply = await respond(workflow, pause, result(descendant, narrow, coverage(["child", region_id])))
                if region_id == "grandchild":
                    self.assertIsInstance(reply, ContextReadyReply)
                    self.assertEqual(reply.coverage.covered, ["article", "child", "grandchild"])
                    self.assertEqual(reply.coverage.unavailable, [])
                else:
                    self.assertIsInstance(reply, ContextUnavailableReply)
                    self.assertTrue(any("conflicts with the same observation" in item for item in reply.missing))
                    self.assertNotIn(region_id, reply.coverage.covered)

    async def test_markup_cursor_can_credit_a_root_observed_on_a_middle_page(self):
        """Validate cumulative coverage using previously accepted pages of the same inspection."""
        child = RegionSummary(region_id="child", parent_id="article", element_id="child-root", element_count=1)
        workflow, _ = self.workflow(plan())
        first = await workflow.start(start(ARTICLE, child))
        page = HtmlEvidence(operation="inspect_html", html="<article>", element_ids=["heading"])
        middle = await respond(workflow, first,
            result(first.requests[0], page, coverage(["article"], ["child"]), status="partial", cursor="middle"),
        )
        page = HtmlEvidence(operation="inspect_html", html="<section>", element_ids=["child-root"])
        last = await respond(workflow, middle,
            result(middle.requests[0], page, coverage(pending=["child"]), status="partial", cursor="last"),
        )
        page = HtmlEvidence(operation="inspect_html", html="<p>Text</p></section></article>", element_ids=["text"])
        outcome = await respond(workflow, last, result(last.requests[0], page, coverage(["article", "child"])))
        self.assertIsInstance(outcome, ContextReadyReply)
        self.assertEqual(outcome.coverage.covered, ["article", "child"])

    async def test_layout_focused_element_requires_markup_from_its_observed_ancestor(self):
        """An issued focused element needs markup as well as geometry, even outside the compact map."""
        wrapper = RegionSummary(region_id="wrapper", element_id="body", element_count=1, tag="body", region_kind="document")
        for ancestor in (None, "body", "heading"):
            with self.subTest(ancestor=ancestor):
                workflow, _ = self.workflow(plan(regions=(), element_ids=["focused"], requires_layout=True))
                request = start(ARTICLE, SIDEBAR, wrapper)
                request.overview.focused_element_id = "focused"
                pause = await workflow.start(request)
                self.assertEqual([item.operation for item in pause.requests], ["inspect_styles"])
                observed = styles(pause.requests[0])
                if ancestor:
                    observed.evidence.elements.append(ElementStyles(element_id=ancestor, candidate_rule_ids=[], inline=[]))
                outcome = await respond(workflow, pause, observed)
                if ancestor != "heading":
                    self.assertIsInstance(outcome, ContextUnavailableReply)
                    self.assertTrue(any("Markup" in item for item in outcome.missing))
                    continue
                self.assertEqual(outcome.requests, [InspectHtml(operation="inspect_html", region_id="article")])
                fragment = HtmlEvidence(operation="inspect_html", html="<article>Target</article>", element_ids=["heading", "focused"])
                final = await respond(workflow, outcome, result(outcome.requests[0], fragment, coverage(["article"])))
                self.assertIsInstance(final, ContextReadyReply)
                bundle = select_role_evidence(self.state(workflow, request), "programmer")
                self.assertEqual([entry.request.operation for entry in bundle.results], ["inspect_styles", "inspect_html"])

    async def test_layout_region_issued_as_parent_gets_geometry_for_observed_markup_root(self):
        """The HTML root can identify the missing geometry target for a parent region reference."""
        child = ARTICLE.model_copy(update={"parent_id": "wrapper"})
        workflow, _ = self.workflow(plan(regions=("wrapper",), requires_layout=True))
        request = start(child)
        pause = await workflow.start(request)
        self.assertEqual(pause.requests, [InspectHtml(operation="inspect_html", region_id="wrapper")])
        followup = await respond(workflow, pause, markup(pause.requests[0], "wrapper-root"))
        self.assertEqual([item.operation for item in followup.requests], ["inspect_styles"])
        self.assertEqual(followup.requests[0].element_id, "wrapper-root")
        self.assertTrue(followup.requests[0].include_layout)
        ready = await respond(workflow, followup, styles(followup.requests[0]))
        self.assertIsInstance(ready, ContextReadyReply)

    async def test_page_wide_preserves_and_checks_previously_declared_child_count(self):
        """Reject changed counts and keep traversing a count omitted from a region listing."""
        parent = ARTICLE.model_copy(update={"child_region_count": 2})
        for returned_count in (0, None):
            with self.subTest(returned_count=returned_count):
                workflow, _ = self.workflow(plan(scope="page_wide", kind="description", regions=()))
                root = await workflow.start(start(parent))
                returned = parent.model_copy(update={"child_region_count": returned_count})
                next_reply = await respond(workflow, root, listing(root.requests[0], returned))
                if returned_count is None:
                    self.assertEqual(next_reply.requests, [ListRegions(operation="list_regions", parent_id="article")])
                    first_child = SIDEBAR.model_copy(update={"parent_id": "article"})
                    one = await respond(workflow, next_reply, listing(next_reply.requests[0], first_child, cursor="child-two"))
                    self.assertEqual(one.requests[0].cursor, "child-two")
                    second_child = RegionSummary(region_id="child-two", parent_id="article", element_id="control", element_count=1, child_region_count=0)
                    ready = await respond(workflow, one, listing(one.requests[0], second_child))
                    self.assertIsInstance(ready, ContextReadyReply)
                    self.assertEqual(ready.coverage.covered, ["article", "child-two", "sidebar"])
                else:
                    self.assertIsInstance(next_reply, ContextUnavailableReply)
                    self.assertTrue(any("child" in item for item in next_reply.missing))

    async def test_listing_cannot_replace_a_summary_twice_in_one_page(self):
        """A repeated region in one batch cannot hide newly declared children."""
        workflow, _ = self.workflow(plan(scope="page_wide", kind="description", regions=()))
        pause = await workflow.start(start())
        first = ARTICLE.model_copy(update={"child_region_count": 2})
        duplicate = RegionEvidence(operation="list_regions", regions=[first, ARTICLE])
        outcome = await respond(workflow, pause, result(pause.requests[0], duplicate, coverage(["article"])))
        self.assertIsInstance(outcome, ContextUnavailableReply)
        self.assertTrue(any("more than once" in reason for reason in outcome.missing))

    async def test_responsive_support_preserves_sidebar_controls_only_when_needed(self):
        """A plain article plan stays local and an explicit reflow plan inspects both targets."""
        for use_sidebar in (False, True):
            with self.subTest(use_sidebar=use_sidebar):
                supporting = [SupportingLayout(
                    region_ids=["sidebar"], element_ids=[], purpose="Allow filters to wrap beside wider article text.",
                    preserved_interactions=["Filter toggles remain usable with the keyboard."],
                )] if use_sidebar else []
                request = start(ARTICLE, SIDEBAR)
                article_style = InspectStyles(
                    operation="inspect_styles", element_id="heading", properties=["font-size"], include_layout=True,
                )
                workflow, calls = self.workflow(plan(
                    requires_layout=True, supporting_layout=supporting, operations=[article_style],
                ))
                pause = await workflow.start(request)
                self.assertIsInstance(pause, NeedContextReply)
                html_refs = {item.region_id for item in pause.requests if isinstance(item, InspectHtml)}
                style_refs = {item.element_id for item in pause.requests if isinstance(item, InspectStyles)}
                self.assertEqual(html_refs, {"article", "sidebar"} if use_sidebar else {"article"})
                self.assertEqual(style_refs, {"heading", "filters"} if use_sidebar else {"heading"})
                observed = [
                    markup(item, "heading" if item.region_id == "article" else "filters")
                    if isinstance(item, InspectHtml) else styles(item) for item in pause.requests
                ]
                ready = await respond(workflow, pause, *observed)
                self.assertIsInstance(ready, ContextReadyReply)
                self.assertEqual(ready.resume_stage, "programmer")
                state = self.state(workflow, request)
                self.assertEqual(state["plan"].region_ids, ["article"])
                self.assertEqual(state["plan"].supporting_layout, supporting)
                self.assertEqual(calls, [request.request_id])
                self.assertNotIn("attempt", state)

    async def test_incomplete_candidate_rule_is_kept_without_an_unrequested_source_read(self):
        """Use available layout properties and keep a projected candidate separately."""
        requested = InspectStyles(operation="inspect_styles", element_id="heading", properties=["width"], include_layout=True)
        workflow, calls = self.workflow(plan(operations=[requested], requires_layout=True))
        request = start(ARTICLE)
        pause = await workflow.start(request)
        html = next(item for item in pause.requests if isinstance(item, InspectHtml))
        rule = CssRule(
            rule_id="width-rule", stylesheet_id="inline-sheet", css_text="article { width: ; }",
            source_order=1, enclosing_rules=["@media (min-width: 40em)"], projected=True,
            declarations=[CssDeclaration(property="width", value="", important=False)],
        )
        ready = await respond(workflow, pause, styles(requested, rule=rule), markup(html, "heading"))
        self.assertIsInstance(ready, ContextReadyReply)
        self.assertEqual(calls, [request.request_id])
        context = select_role_evidence(self.state(workflow, request), "programmer")
        self.assertEqual([entry.request for entry in context.results], [requested, html])
        self.assertEqual(context.results[0].evidence.rules, [rule])

    async def test_focused_responsive_rules_do_not_refetch_full_source_by_default(self):
        """Usable projected CSS is enough to hand off ordinary layout context."""
        requested = InspectStyles(operation="inspect_styles", element_id="heading", properties=["width"], include_layout=True)
        workflow, _ = self.workflow(plan(operations=[requested], requires_layout=True))
        request = start(ARTICLE)
        pause = await workflow.start(request)
        html = next(item for item in pause.requests if isinstance(item, InspectHtml))
        projected = CssRule(
            rule_id="width-rule", stylesheet_id="inline-sheet", css_text="article { width: 50%; }", source_order=1,
            enclosing_rules=[], projected=True, declarations=[CssDeclaration(property="width", value="50%", important=False)],
        )
        ready = await respond(workflow, pause, styles(requested, rule=projected), markup(html, "heading"))
        self.assertIsInstance(ready, ContextReadyReply)
        bundle = select_role_evidence(self.state(workflow, request), "programmer")
        self.assertEqual(bundle.results[0].evidence.rules, [projected])

    async def test_required_css_fact_controls_readiness(self):
        """The same source gap leaves observed values usable and missing bounds unavailable."""
        operation = InspectStyles(operation="inspect_styles", element_id="heading", properties=["width"], include_layout=True)
        for require_source, have_layout in ((False, True), (True, True), (False, False)):
            with self.subTest(require_source=require_source, have_layout=have_layout):
                workflow, _ = self.workflow(plan(operations=[operation], requires_complete_style_sources=require_source))
                pause = await workflow.start(start(ARTICLE))
                html = next(item for item in pause.requests if isinstance(item, InspectHtml))
                outcome = await respond(workflow, pause, styles(operation, layout=have_layout, source_gap=True), markup(html, "heading"))
                self.assertEqual(outcome.coverage.covered, ["article"])
                self.assertEqual(outcome.coverage.unavailable, [])
                if have_layout:
                    self.assertIsInstance(outcome, ContextReadyReply)
                    self.assertEqual(outcome.limitations, ["Stylesheet was inaccessible."])
                else:
                    self.assertIsInstance(outcome, ContextUnavailableReply)
                    self.assertIn("Layout bounds for element heading are unavailable.", outcome.missing)

    async def test_cached_style_projection_includes_only_requested_fact_contributors(self):
        """Reuse cached values, bounds and source rules while preserving a contributing source gap."""
        font = InspectStyles(operation="inspect_styles", element_id="heading", properties=["font-size"])
        typography = font.model_copy(update={"properties": ["font-size", "line-height"]})
        margin = font.model_copy(update={"properties": ["margin"]})
        geometry = font.model_copy(update={"properties": ["width"], "include_layout": True})
        sources = font.model_copy(update={"properties": []})
        focus = CssRule(
            rule_id="focus-rule", stylesheet_id="inline-sheet", css_text="article:focus { outline-color: blue; }",
            source_order=0, enclosing_rules=[], declarations=[CssDeclaration(property="outline-color", value="blue", important=False)],
        )
        workflow, _ = self.workflow(plan(operations=[typography, margin, geometry, sources]))
        request = start(ARTICLE)
        pause = await workflow.start(request)
        html = InspectHtml(operation="inspect_html", region_id="article")
        ready = await respond(workflow, pause, styles(typography, layout=False, source_gap=True),
                              styles(margin, layout=False), styles(geometry), styles(sources, layout=False, rule=focus),
                              markup(html, "heading"))
        self.assertIsInstance(ready, ContextReadyReply)
        state = self.state(workflow, request)

        font_view = select_role_evidence(state, "reviewer", requests=[font])
        self.assertEqual([item.request for item in font_view.results], [typography])
        self.assertEqual(font_view.results[0].evidence.computed["font-size"], "observed")
        self.assertEqual(font_view.results[0].evidence.unavailable_sources[0].unavailable_reason,
                         "Stylesheet was inaccessible.")

        combined = font.model_copy(update={"include_layout": True, "rule_ids": [focus.rule_id]})
        combined_view = select_role_evidence(state, "reviewer", requests=[combined])
        self.assertEqual([item.request for item in combined_view.results], [typography, geometry, sources])
        exact_view = select_role_evidence(state, "reviewer", requests=[geometry])
        self.assertEqual([item.request for item in exact_view.results], [geometry])

    async def test_style_computed_values_require_the_requested_element(self):
        """Computed values from a different element do not fulfill an issued style request."""
        operation = InspectStyles(operation="inspect_styles", element_id="heading", properties=["font-size"])
        for buried in (False, True):
            with self.subTest(buried=buried):
                workflow, _ = self.workflow(plan(operations=[operation]))
                pause = await workflow.start(start(ARTICLE, SIDEBAR))
                html = next(item for item in pause.requests if isinstance(item, InspectHtml))
                invalid = styles(operation, layout=False)
                invalid.evidence.elements[0].element_id = "filters"
                if buried:
                    invalid.evidence.elements.append(ElementStyles(element_id="heading", candidate_rule_ids=[], inline=[]))
                outcome = await respond(workflow, pause, invalid, markup(html, "heading"))
                self.assertIsInstance(outcome, ContextUnavailableReply)
                self.assertTrue(any("requested element" in item for item in outcome.missing))

    async def test_blank_computed_values_are_not_proven_by_candidate_rules(self):
        """A candidate declaration leaves the actual current value unresolved."""
        operation = InspectStyles(operation="inspect_styles", element_id="heading", properties=["border"])
        for with_rule in (False, True):
            with self.subTest(with_rule=with_rule):
                workflow, _ = self.workflow(plan(operations=[operation]))
                pause = await workflow.start(start(ARTICLE))
                html = next(item for item in pause.requests if isinstance(item, InspectHtml))
                observed = styles(operation, layout=False)
                observed.evidence.computed = {"border": ""}
                if with_rule:
                    observed.evidence.rules = [CssRule(
                        rule_id="border", stylesheet_id="inline-sheet", css_text="article { border-style: none; }", source_order=1,
                        enclosing_rules=[], declarations=[CssDeclaration(property="border-style", value="none", important=False)],
                    )]
                outcome = await respond(workflow, pause, observed, markup(html, "heading"))
                self.assertIsInstance(outcome, ContextUnavailableReply)
                self.assertIn("Computed CSS property border for element heading is unavailable.", outcome.missing)

    async def test_targeted_evidence_cannot_cover_unrelated_or_unissued_regions(self):
        """Coverage follows observed element ownership even when a claimed region is already known."""
        operations = (
            InspectStyles(operation="inspect_styles", element_id="heading", properties=["font-size"]),
            LookupRelationships(operation="lookup_relationships", element_id="heading"),
            ResolveTarget(operation="resolve_target", selector="#heading"),
        )
        inflated = coverage(["article", "sidebar", "unissued"])
        for operation in operations:
            with self.subTest(operation=operation.operation):
                workflow, _ = self.workflow(plan(kind="action", regions=(), operations=[operation]))
                pause = await workflow.start(start(ARTICLE, SIDEBAR))
                if isinstance(operation, InspectStyles):
                    reply = styles(operation, layout=False).model_copy(update={"coverage": inflated})
                elif isinstance(operation, LookupRelationships):
                    reply = result(operation, RelationshipEvidence(operation="lookup_relationships", relationships=[]), inflated)
                else:
                    reply = result(operation, TargetEvidence(operation="resolve_target", element_ids=["heading"]), inflated)
                outcome = await respond(workflow, pause, reply)
                if isinstance(operation, ResolveTarget):
                    evidence = RelationshipEvidence(operation="lookup_relationships", relationships=[])
                    outcome = await respond(workflow, outcome, result(outcome.requests[0], evidence, coverage(["article"])))
                self.assertIsInstance(outcome, ContextReadyReply)
                self.assertEqual(outcome.coverage.covered, ["article"])

    async def test_page_wide_lists_more_than_overview_without_fetching_unrequested_markup(self):
        """Credit both listed roots and read only the detail requested with the outline."""
        request = start(ARTICLE)
        article = InspectHtml(operation="inspect_html", region_id="article")
        workflow, calls = self.workflow(plan(scope="page_wide", kind="description", regions=(), operations=[article]))
        first = await workflow.start(request)
        self.assertEqual(first.requests, [ListRegions(operation="list_regions")])
        second = await respond(workflow, first, listing(first.requests[0], ARTICLE, cursor="issued-regions"))
        self.assertEqual(second.requests, [ListRegions(operation="list_regions", cursor="issued-regions")])
        detail = await respond(workflow, second, listing(second.requests[0], SIDEBAR))
        self.assertEqual(detail.requests, [article])
        ready = await respond(workflow, detail, markup(article, "heading"))
        self.assertIsInstance(ready, ContextReadyReply)
        self.assertEqual(ready.coverage.covered, ["article", "sidebar"])
        self.assertEqual(calls, [request.request_id])
        state = self.state(workflow, request)
        default = select_role_evidence(state, "agent")
        self.assertEqual([entry.evidence.element_ids for entry in default.results], [["heading"]])
        self.assertEqual(len(state["handoff_evidence"]), 1)
        self.assertIsNone(select_role_evidence(state, "reviewer"))

    async def test_page_wide_detects_declared_children_missing_from_listing(self):
        """A positive child count cannot disappear into an empty successful listing."""
        parent = ARTICLE.model_copy(update={"child_region_count": 1})
        workflow, _ = self.workflow(plan(scope="page_wide", kind="description"))
        root = await workflow.start(start(parent))
        child = await respond(workflow, root, listing(root.requests[0], parent))
        self.assertEqual(child.requests, [ListRegions(operation="list_regions", parent_id="article")])
        outcome = await respond(workflow, child, listing(child.requests[0]))
        if isinstance(outcome, NeedContextReply):
            outcome = await respond(workflow, outcome, markup(outcome.requests[0], "heading"))
        self.assertIsInstance(outcome, ContextUnavailableReply)
        self.assertTrue(any("child" in reason for reason in outcome.missing))

    async def test_fresh_cursor_without_new_evidence_stops_the_loop(self):
        """Treat a new cursor with the same region as no progress."""
        workflow, calls = self.workflow(plan(scope="page_wide", kind="description"))
        request = start(ARTICLE)
        first = await workflow.start(request)
        second = await respond(workflow, first, listing(first.requests[0], ARTICLE, cursor="first-cursor"))
        outcome = await respond(workflow, second, listing(second.requests[0], ARTICLE, cursor="new-but-empty"))
        self.assertIsInstance(outcome, ContextUnavailableReply)
        self.assertTrue(any("progress" in reason for reason in outcome.missing))
        self.assertEqual(calls, [request.request_id])

    async def test_required_unavailable_markup_ends_gathering(self):
        """Missing selected markup produces a reason instead of an adaptation handoff."""
        workflow, _ = self.workflow(plan())
        pause = await workflow.start(start(ARTICLE))
        outcome = await respond(workflow, pause, markup(pause.requests[0], "heading", absent=True))
        self.assertIsInstance(outcome, ContextUnavailableReply)
        self.assertEqual(outcome.missing, ["Markup for region article is missing.", "Markup was inaccessible."])

    async def test_adaptation_cannot_handoff_a_region_listing_without_target_context(self):
        """A region list alone does not provide any selected evidence for the Programmer."""
        operation = ListRegions(operation="list_regions")
        workflow, _ = self.workflow(plan(regions=(), operations=[operation]))
        pause = await workflow.start(start(ARTICLE))
        outcome = await respond(workflow, pause, listing(operation, ARTICLE))
        self.assertIsInstance(outcome, ContextUnavailableReply)
        self.assertTrue(outcome.missing)

    async def test_target_lookup_uses_element_reference_issued_by_the_browser(self):
        """Use a unique lookup result to collect its control context without rerouting the Agent."""
        operation = ResolveTarget(operation="resolve_target", selector="#search")
        workflow, calls = self.workflow(plan(kind="action", regions=(), operations=[operation]))
        request = start(ARTICLE)
        pause = await workflow.start(request)
        found = result(operation, TargetEvidence(operation="resolve_target", element_ids=["search-control"]), coverage(["article"]))
        more = await respond(workflow, pause, found)
        self.assertIsInstance(more, NeedContextReply)
        self.assertEqual(more.requests[0].element_id, "search-control")
        relationships = RelationshipEvidence(operation="lookup_relationships", relationships=[])
        ready = await respond(workflow, more, result(more.requests[0], relationships, coverage(["article"])))
        self.assertEqual(ready.resume_stage, "agent")
        self.assertEqual(calls, [request.request_id])

    async def test_unissued_scope_ref_is_rejected_before_browser_requests(self):
        """Don't forward hallucinated DOM, rule or cursor references to the browser."""
        for operation in (
            InspectHtml(operation="inspect_html", region_id="not-in-overview"),
            InspectStyles(operation="inspect_styles", element_id="heading", rule_ids=["not-issued"]),
            ListRegions(operation="list_regions", cursor="overview-only"),
        ):
            with self.subTest(operation=operation):
                workflow, _ = self.workflow(plan(operations=[operation]))
                with self.assertRaises(ServiceError) as rejected:
                    await workflow.start(start(ARTICLE))
                self.assertEqual(rejected.exception.code, "INVALID_MODEL_OUTPUT")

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
