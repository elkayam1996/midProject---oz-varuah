"""Check the shared context protocol at its JSON boundary."""

import json
import unittest
from pathlib import Path

from pydantic import TypeAdapter, ValidationError

from services.common.context_contracts import (
    ContinueInspectionRequest, InspectionReply, InspectionRequest, ProgrammerOutcome, ReviewerOutcome,
    ScopeOutcome, ScopedValidationRequest, StartInspectionRequest,
)
from services.common.contracts import code_version
from services.validation.checks import scoped_static_result

EXAMPLE_PATH = Path(__file__).resolve().parents[2] / "examples/context_exchange.json"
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
