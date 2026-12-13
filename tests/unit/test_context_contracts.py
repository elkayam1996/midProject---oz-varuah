"""Check the shared context protocol at its JSON boundary."""

import json
import unittest
from pathlib import Path

from pydantic import TypeAdapter, ValidationError

from services.common.context_contracts import (
    ContinueInspectionRequest,
    InspectionReply,
    InspectionRequest,
    InspectionResult,
    PageOverview,
    ProgrammerOutcome,
    ReviewerOutcome,
    ScopeArea,
    ScopeOutcome,
    ScopedValidationRequest,
    StartInspectionRequest,
    TargetEvidence,
)
from services.common.contracts import AgentResponse, code_version
from services.validation.checks import scoped_static_result

EXAMPLE_PATH = Path(__file__).resolve().parents[2] / "examples/context_exchange.json"
REPLY = TypeAdapter(InspectionReply)


class ContextContractTests(unittest.TestCase):
    """Verify accepted exchanges and reject contradictory or unsafe shapes."""

    def setUp(self):
        """Read an independent copy of the documented example for each check."""
        self.exchange = json.loads(EXAMPLE_PATH.read_text(encoding="utf-8"))

    def test_screen_relationships_require_issued_group_and_heading_ids(self):
        from services.common.screen_contracts import ScreenObservation
        from tests.unit.test_screen_contracts import observation_data
        raw = observation_data()
        observed = ScreenObservation.model_validate(raw)
        self.assertEqual(observed.elements[1].heading_id, observed.elements[0].element_id)
        raw['elements'][1]['heading_id'] = 'doc:invented'
        with self.assertRaises(ValidationError):
            ScreenObservation.model_validate(raw)

    def test_valid_exchange(self):
        """Validate each message and check correlation and missing-source coverage."""
        schemas = {
            "start": StartInspectionRequest,
            "scope_outcome": ScopeOutcome,
            "need_context": InspectionReply,
            "continue": ContinueInspectionRequest,
            "programmer_outcome": ProgrammerOutcome,
            "reviewer_outcome": ReviewerOutcome,
            "complete": InspectionReply,
        }
        messages = {
            step: TypeAdapter(schema).validate_json(json.dumps(self.exchange[step]))
            for step, schema in schemas.items()
        }
        start = messages["start"]
        pause = messages["need_context"]
        returned = messages["continue"]
        final = messages["complete"]
        self.assertEqual(pause.continuation.request_id, start.request_id)
        self.assertEqual(pause.continuation.session_id, start.session_id)
        self.assertEqual(pause.continuation.document_id, start.overview.document_id)
        self.assertEqual(pause.continuation.page_version, start.overview.page_version)
        self.assertEqual(returned.continuation, pause.continuation)
        self.assertEqual(messages["scope_outcome"].context_requests, pause.requests)
        self.assertEqual([result.request for result in returned.evidence.results], pause.requests)
        style = returned.evidence.results[1]
        self.assertEqual(style.status, "partial")
        self.assertEqual(style.evidence.unavailable_sources[0].stylesheet_id, "S2")
        self.assertEqual(final.coverage.unavailable, style.coverage.unavailable)
        self.assertEqual(final.request_id, start.request_id)
        self.assertEqual(final.session_id, start.session_id)
        self.assertEqual(final.document_id, start.overview.document_id)
        self.assertEqual(final.page_version, start.overview.page_version)
        self.assertEqual(final.adaptation.code, messages["programmer_outcome"].code)
        self.assertEqual(final.adaptation.version, code_version(final.adaptation.code))

    def test_unknown_operation(self):
        """Reject operations outside the read-only set and their unknown fields."""
        adapter = TypeAdapter(InspectionRequest)
        for operation in (
            {"operation": "apply_code", "code": "void 0;"},
            {"operation": "inspect_html", "region_id": "R1", "include_code_execution": True},
        ):
            with self.subTest(operation=operation), self.assertRaises(ValidationError):
                adapter.validate_json(json.dumps(operation))

    def test_target_owners_match_evidence_and_coverage(self):
        """Accept legacy and mapped matches, and check the map against the result."""
        evidence = {"operation": "resolve_target", "element_ids": ["E1", "E2"]}
        coverage = {"covered": ["R1", "R2"], "pending": [], "unavailable": []}
        result = {
            "document_id": "doc-article",
            "page_version": "doc-article:1",
            "request": {"operation": "resolve_target", "selector": "h1, p"},
            "status": "complete",
            "coverage": coverage,
            "evidence": evidence,
        }
        legacy = InspectionResult.model_validate_json(json.dumps(result))
        self.assertEqual(legacy.evidence.element_ids, ["E1", "E2"])
        self.assertIsNone(legacy.evidence.owner_region_ids)

        owners = {"E1": "R1", "E2": "R2"}
        evidence["owner_region_ids"] = owners
        mapped = InspectionResult.model_validate_json(json.dumps(result))
        self.assertEqual(mapped.evidence.owner_region_ids, owners)

        for invalid_owners in ({**owners, "E3": "R2"}, {"E1": "R1"}):
            with self.subTest(owner_region_ids=invalid_owners), self.assertRaises(ValidationError):
                evidence["owner_region_ids"] = invalid_owners
                InspectionResult.model_validate_json(json.dumps(result))

        evidence["owner_region_ids"] = owners
        partial = {
            **result,
            "status": "partial",
            "coverage": {**coverage, "covered": ["R1"], "pending": ["R2"]},
        }
        with self.assertRaises(ValidationError):
            InspectionResult.model_validate_json(json.dumps(partial))

        empty = {
            **result,
            "request": {"operation": "resolve_target", "selector": "#nonexistent"},
            "coverage": {**coverage, "covered": []},
            "evidence": {"operation": "resolve_target", "element_ids": [], "owner_region_ids": {}},
        }
        self.assertEqual(InspectionResult.model_validate_json(json.dumps(empty)).evidence.owner_region_ids, {})

    def test_target_summary_groups_credit_only_reported_owner_counts(self):
        """Verify the compact target summary against exact match owners and report partial coverage."""
        reported = {
            "operation": "resolve_target", "element_ids": ["p1", "p2", "h1"],
            "owner_region_ids": {"p1": "story", "p2": "story", "h1": "lead"},
        }
        paragraph_group = {"owner_region_id": "story", "tag": "p", "count": 2}
        heading_group = {"owner_region_id": "lead", "tag": "h1", "count": 1, "owner_label": "Lead story"}
        self.assertFalse(TargetEvidence.model_validate({**reported, "target_summaries": [paragraph_group]}).summaries_cover_targets)
        self.assertTrue(TargetEvidence.model_validate({
            **reported, "target_summaries": [paragraph_group, heading_group],
        }).summaries_cover_targets)
        for bogus in ({**heading_group, "owner_region_id": "unseen"}, {**heading_group, "count": 2}, paragraph_group):
            with self.subTest(bogus=bogus), self.assertRaises(ValidationError):
                TargetEvidence.model_validate({**reported, "target_summaries": [paragraph_group, bogus]})

    def test_page_overview_bounds_ranked_text_hints(self):
        """Accept a compact text-hint list while keeping older overviews readable."""
        overview = self.exchange["start"]["overview"]
        candidate = {"selector": ".lead-story h1", "label": "Today's lead story", "kind": "heading"}
        self.assertEqual(PageOverview.model_validate(overview).text_candidates, [])
        observed = PageOverview.model_validate({**overview, "text_candidates": [candidate]})
        self.assertEqual(observed.text_candidates[0].model_dump(), candidate)
        for invalid in ([candidate] * 11, [{**candidate, "label": "x" * 121}],
                        [{**candidate, "selector": "x" * 501}], [{**candidate, "kind": "paragraph"}]):
            with self.subTest(invalid=invalid), self.assertRaises(ValidationError):
                PageOverview.model_validate({**overview, "text_candidates": invalid})

    def test_target_selector_is_the_only_primary_adaptation_boundary(self):
        """Accept selector-based adaptations and reject ambiguous boundaries in model replies."""
        plan = {
            **self.exchange["scope_outcome"], "scope": "page_wide",
            "region_ids": [], "element_ids": [], "target_selector": "button",
        }
        adapter = TypeAdapter(ScopeOutcome)
        self.assertEqual(adapter.validate_python(plan).target_selector, "button")
        for conflicting in (
            {"region_ids": ["R1"]}, {"element_ids": ["E1"]}, {"kind": "action"},
            {"excluded_regions": [{"region_id": "R2", "reason": "Unrelated"}]},
        ):
            with self.subTest(conflicting=conflicting), self.assertRaises(ValidationError):
                adapter.validate_python({**plan, **conflicting})
        with self.assertRaises(ValidationError):
            ScopeArea(area_id="A", role="primary", target_selector="button", target_element_ids=("E1", "E1"))

    def selector_proposal(self, writes):
        """Build a check request with a verified group and zero or more declared write selectors."""
        reply = self.exchange["complete"]
        identity = {key: reply[key] for key in ("request_id", "session_id", "document_id", "page_version")}
        observation = {key: identity[key] for key in ("document_id", "page_version")}
        coverage = {"covered": ["R1"], "pending": [], "unavailable": []}
        group = {"E1", "E2"}
        observed = {"button": ("E1", "E2")} | {selector: matches for selector, matches in writes if matches is not None}
        code = (
            "async function applyAdaptation(context) {"
            "for (const button of document.querySelectorAll('button')) context.setStyle(button, 'font-size', '20px');"
            "}"
        )
        return {
            **identity, "attempt": 1, "checks": ["static"],
            "adaptation": {**reply["adaptation"], "code": code, "version": code_version(code), "required_selectors": []},
            "scoped_element_ids": [], "outside_scope_element_ids": [],
            "write_target_bindings": [
                {
                    "selector": selector, "area_id": "A", "cardinality": "nonempty_set",
                    "matches": {element: "inside" if element in group else "outside" for element in matches or ()},
                }
                for selector, matches in writes
            ],
            "page": {
                "text": "Make all buttons bigger.", "instructions": [],
                "url": self.exchange["start"]["overview"]["url"], "viewport": {"width": 800, "height": 600},
                "plan": {
                    **self.exchange["scope_outcome"], "scope": "page_wide", "target_selector": "button",
                    "region_ids": [], "element_ids": [], "context_requests": [], "expected_outcomes": ["Larger buttons."],
                },
                "coverage": coverage,
                "verified_scope": {
                    **identity, "expected_outcomes": ["Larger buttons."],
                    "areas": [{"area_id": "A", "role": "primary",
                               "target_selector": "button", "target_element_ids": ["E1", "E2"]}],
                },
                "evidence": {
                    **observation,
                    "results": [
                        {**observation, "coverage": coverage, "status": "complete",
                         "request": {"operation": "resolve_target", "selector": selector},
                         "evidence": {"operation": "resolve_target", "element_ids": matches}}
                        for selector, matches in observed.items()
                    ],
                },
            },
        }

    def test_selector_area_writes_must_cover_its_observed_group(self):
        """Accept full coverage, request unknown matches, and revise incomplete or outside writes."""
        for declarations, status in (
            ([("button", ("E1", "E2"))], "pass"),
            ([("#first", ("E1",)), ("#second", ("E2",))], "pass"),
            ([("#first", ("E1",)), ("#second", None)], "need_context"),
            ([("#first", ("E1",))], "needs_revision"),
            ([("button, a", ("E1", "E2", "E3"))], "needs_revision"),
        ):
            with self.subTest(declarations=declarations):
                request = ScopedValidationRequest.model_validate_json(json.dumps(self.selector_proposal(declarations)))
                self.assertEqual(scoped_static_result(request).status, status)

    def test_selector_area_preserves_original_query_proof(self):
        """Verify separate scope and write queries and reject forged membership or incomplete scope evidence."""
        request = self.selector_proposal([("#first", ("E1",)), ("#second", ("E2",))])
        observed = request["page"]["evidence"]["results"]
        observed[0].update(
            status="partial", coverage={
                "covered": ["R1"], "pending": [], "unavailable": [{
                    "region_id": f"{request['document_id']}:shadow",
                    "reason": "Shadow trees are outside this light-DOM map. Boundary detection depends on available browser APIs.",
                }],
            },
        )
        ScopedValidationRequest.model_validate_json(json.dumps(request))
        request["write_target_bindings"][0]["matches"]["E1"] = "outside"
        with self.assertRaisesRegex(ValidationError, "verified element set"):
            ScopedValidationRequest.model_validate_json(json.dumps(request))
        request["write_target_bindings"][0]["matches"]["E1"] = "inside"
        observed[0]["evidence"]["element_ids"] = ["E1"]
        with self.assertRaisesRegex(ValidationError, "complete browser query"):
            ScopedValidationRequest.model_validate_json(json.dumps(request))
        observed.pop(0)
        with self.assertRaisesRegex(ValidationError, "complete browser query"):
            ScopedValidationRequest.model_validate_json(json.dumps(request))

    def test_relationship_name_outcomes_and_opt_in_are_strict(self):
        """Validate each opt-in outcome and reject contradictory evidence."""
        request = {"operation": "lookup_relationships", "element_id": "E1", "include_accessible_name": True}
        result = {
            "document_id": "doc-article",
            "page_version": "doc-article:1",
            "request": request,
            "status": "complete",
            "coverage": {"covered": ["R1"], "pending": [], "unavailable": []},
            "evidence": {"operation": "lookup_relationships", "relationships": []},
        }
        for outcome in (
            {"status": "named", "value": "Save image"},
            {"status": "unnamed"},
            {"status": "unknown", "reason": "Generated content"},
        ):
            with self.subTest(outcome=outcome):
                result["evidence"]["accessible_name"] = outcome
                parsed = InspectionResult.model_validate(result)
                self.assertEqual(parsed.evidence.accessible_name.model_dump(), outcome)

        for outcome in (
            {"status": "named", "value": " "},
            {"status": "unnamed", "value": "Select"},
            {"status": "unknown"},
            {"status": "unknown", "reason": "Generated content", "value": "Select"},
            None,
        ):
            with self.subTest(outcome=outcome), self.assertRaises(ValidationError):
                result["evidence"]["accessible_name"] = outcome
                InspectionResult.model_validate(result)
        request["include_accessible_name"] = False
        result["evidence"]["accessible_name"] = {"status": "unnamed"}
        with self.assertRaises(ValidationError):
            InspectionResult.model_validate(result)
        del result["evidence"]["accessible_name"]
        self.assertIsNone(InspectionResult.model_validate(result).evidence.accessible_name)
        request["include_accessible_name"] = "false"
        with self.assertRaises(ValidationError):
            InspectionResult.model_validate(result)

    def test_partial_requires_coverage(self):
        """Reject partial results with no pending or unavailable coverage."""
        style = self.exchange["continue"]["evidence"]["results"][1]
        style["coverage"]["unavailable"] = []
        with self.assertRaises(ValidationError):
            InspectionResult.model_validate_json(json.dumps(style))

    def test_incompatible_status_fields(self):
        """Reject a completion with context-request or execution fields."""
        for field, value in (("continuation", self.exchange["need_context"]["continuation"]), ("apply_code", True)):
            with self.subTest(field=field), self.assertRaises(ValidationError):
                REPLY.validate_json(json.dumps({**self.exchange["complete"], field: value}))

    def test_partial_paging_can_share_a_region_with_an_unavailable_source(self):
        """Continue a style inspection with unavailable and remaining evidence in one region."""
        style = self.exchange["continue"]["evidence"]["results"][1]
        style["next_cursor"] = "style-page-2"
        result = InspectionResult.model_validate_json(json.dumps(style))
        self.assertEqual(result.next_cursor, "style-page-2")
        self.assertEqual(result.coverage.pending, [])
        self.assertEqual(result.coverage.unavailable[0].region_id, "R1")

    def test_partial_cursor_requires_explicit_region_coverage(self):
        """Reject a partial result whose cursor is its only coverage information."""
        style = self.exchange["continue"]["evidence"]["results"][1]
        style["next_cursor"] = "style-page-2"
        style["coverage"] = {"covered": [], "pending": [], "unavailable": []}
        with self.assertRaises(ValidationError):
            InspectionResult.model_validate_json(json.dumps(style))

    def test_cursor_requires_partial_status(self):
        """Reject pagination on an inspection already reported as complete."""
        html = self.exchange["continue"]["evidence"]["results"][0]
        html["next_cursor"] = "html-page-2"
        with self.assertRaises(ValidationError):
            InspectionResult.model_validate_json(json.dumps(html))
        html["status"] = "partial"
        self.assertEqual(InspectionResult.model_validate_json(json.dumps(html)).next_cursor, "html-page-2")

    def test_complete_html_covers_the_requested_region(self):
        """Reject complete HTML coverage when the requested region is absent."""
        html = self.exchange["continue"]["evidence"]["results"][0]
        for covered in ([], ["R2"]):
            with self.subTest(covered=covered), self.assertRaises(ValidationError):
                html["coverage"]["covered"] = covered
                InspectionResult.model_validate_json(json.dumps(html))

    def test_style_source_provenance_and_import_ancestry(self):
        """Keep acquisition limitations and the imported source linked to their stylesheets."""
        style = self.exchange["continue"]["evidence"]["results"][1]
        evidence = InspectionResult.model_validate_json(json.dumps(style)).evidence
        source = evidence.stylesheets[0]
        self.assertEqual(source.stylesheet_id, "S1")
        self.assertEqual(source.acquisition, "fetched_text")
        self.assertTrue(source.limitations)
        self.assertEqual(evidence.unavailable_sources[0].parent_stylesheet_id, "S1")
        style["evidence"]["stylesheets"][0]["acquisition"] = "unknown"
        with self.assertRaises(ValidationError):
            InspectionResult.model_validate_json(json.dumps(style))

    def test_style_layout_measurements_are_typed(self):
        """Return CSS-pixel bounds for the requested element and ancestor."""
        style = self.exchange["continue"]["evidence"]["results"][1]
        result = InspectionResult.model_validate_json(json.dumps(style))
        self.assertTrue(result.request.include_layout)
        self.assertEqual(
            [(item.element_id, item.bounds.width) for item in result.evidence.elements],
            [("E1", 720.0), ("E0", 1280.0)],
        )
        style["evidence"]["elements"][0]["bounds"]["width"] = "720"
        with self.assertRaises(ValidationError):
            InspectionResult.model_validate_json(json.dumps(style))

    def test_style_projection_and_candidate_states_are_typed(self):
        """Preserve projected selector evidence, priority, dependencies and observed conditions."""
        style = self.exchange["continue"]["evidence"]["results"][1]
        evidence = style["evidence"]
        rule = evidence["rules"][0]
        condition = {"text": "@media (max-width: 500px)", "state": "inactive"}
        rule.update(
            selector="article",
            projected=True,
            variable_names=["--type-size"],
            condition_state="inactive",
            conditions=[condition],
        )
        rule["declarations"][0].update(important=True, variable_names=["--type-size"])
        evidence["elements"][0]["inactive_rule_ids"] = [rule["rule_id"]]
        evidence["rules"].append({
            "rule_id": "S1:R2", "stylesheet_id": "S1", "source_order": 1,
            "selector": "& > p", "css_text": "& > p { color: blue; }", "enclosing_rules": ["article"],
            "declarations": [{"property": "color", "value": "blue", "important": False}],
        })
        evidence["unresolved_selector_rule_ids"] = ["S1:R2"]
        evidence["stylesheets"][0].update(enclosing_rules=[condition["text"]], condition_state="inactive")

        typed = InspectionResult.model_validate_json(json.dumps(style)).evidence
        self.assertTrue(typed.rules[0].projected)
        self.assertEqual(typed.rules[0].selector, "article")
        self.assertEqual(typed.rules[0].conditions[0].state, "inactive")
        self.assertEqual(typed.rules[0].declarations[0].variable_names, ["--type-size"])
        self.assertTrue(typed.rules[0].declarations[0].important)
        self.assertEqual(typed.elements[0].inactive_rule_ids, [rule["rule_id"]])
        self.assertEqual(typed.unresolved_selector_rule_ids, ["S1:R2"])
        self.assertEqual(typed.stylesheets[0].enclosing_rules, [condition["text"]])
        condition["state"] = "maybe"
        with self.assertRaises(ValidationError):
            InspectionResult.model_validate_json(json.dumps(style))

    def test_coverage_regions_are_disjoint(self):
        """Reject a region reported as both covered and unavailable."""
        style = self.exchange["continue"]["evidence"]["results"][1]
        style["coverage"]["covered"] = ["R1"]
        with self.assertRaises(ValidationError):
            InspectionResult.model_validate_json(json.dumps(style))

    def test_evidence_matches_operation(self):
        """Reject style evidence for an HTML inspection."""
        html, style = self.exchange["continue"]["evidence"]["results"]
        html["evidence"] = style["evidence"]
        with self.assertRaises(ValidationError):
            InspectionResult.model_validate_json(json.dumps(html))

    def test_unavailable_cannot_claim_inspected_evidence(self):
        """Accept explicitly unavailable evidence without treating it as inspected."""
        style = self.exchange["continue"]["evidence"]["results"][1]
        style["status"] = "unavailable"
        with self.assertRaises(ValidationError):
            InspectionResult.model_validate_json(json.dumps(style))
        del style["evidence"]
        self.assertIsNone(InspectionResult.model_validate_json(json.dumps(style)).evidence)

    def test_continuation_and_results_match_observation(self):
        """Reject a mixed bundle or a bundle observed after its continuation."""
        returned = self.exchange["continue"]
        returned["evidence"]["results"][0]["page_version"] = "doc-article:1"
        with self.assertRaises(ValidationError):
            ContinueInspectionRequest.model_validate_json(json.dumps(returned))
        returned["evidence"]["results"][1]["page_version"] = "doc-article:1"
        returned["evidence"]["page_version"] = "doc-article:1"
        with self.assertRaises(ValidationError):
            ContinueInspectionRequest.model_validate_json(json.dumps(returned))

    def test_model_outcomes_cannot_set_transport_metadata(self):
        """Reject transport correlation, adaptation version, and attempt in model output."""
        for step, schema, field, value in (
            ("scope_outcome", ScopeOutcome, "request_id", self.exchange["start"]["request_id"]),
            ("programmer_outcome", ProgrammerOutcome, "version", self.exchange["complete"]["adaptation"]["version"]),
            ("reviewer_outcome", ReviewerOutcome, "attempt", 1),
        ):
            with self.subTest(step=step), self.assertRaises(ValidationError):
                TypeAdapter(schema).validate_json(json.dumps({**self.exchange[step], field: value}))

    def test_legacy_reply_does_not_require_context_fields(self):
        """Accept the pre-existing response shape through its original contract."""
        reply = self.exchange["complete"]
        for key in ("protocol_version", "status", "document_id", "coverage"):
            del reply[key]
        result = AgentResponse.model_validate_json(json.dumps(reply))
        self.assertEqual(result.kind, "adaptation")

    def test_protocol_version_is_explicit(self):
        """Reject implicit conversion of a boolean into a protocol version."""
        start = self.exchange["start"]
        start["protocol_version"] = True
        with self.assertRaises(ValidationError):
            StartInspectionRequest.model_validate_json(json.dumps(start))
