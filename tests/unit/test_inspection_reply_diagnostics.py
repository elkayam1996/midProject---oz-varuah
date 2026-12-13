"""Replay provider replies through the Bedrock adapter and the real inspection API."""

from collections import deque
import json
from pathlib import Path
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from httpx import ASGITransport, AsyncClient

from services.agent import agent_api, agent_workflow, context_workflow
from services.agent.context_workflow import InspectionWorkflow
from services.agent.prompts import (
    AGENT_PROMPT, PROGRAMMER_PROMPT, SCOPED_DESCRIPTION_PROMPT, SCOPED_PROGRAMMER_PROMPT, SCOPE_PROMPT,
    SCOPE_REFINEMENT_PROMPT,
)
from services.common.context_contracts import InspectHtml, InspectStyles, ListRegions
from services.common.settings import BEDROCK_MODELS
from services.validation import validation_api
from services.validation.prompts import REVIEWER_PROMPT
from test_context_workflow import ARTICLE, OBSERVATION, SIDEBAR, listing, markup, plan, start, styles


DIAGNOSTIC_LOGGER = "services.common.bedrock_client"
START_PATH = "/inspection-requests"
HAIKU = "us.anthropic.claude-haiku-5-5"
SONNET = "us.anthropic.claude-sonnet-5-5"
LEGACY_EXAMPLE = Path(__file__).resolve().parents[2] / "examples" / "adaptation_request.json"


class StructuredOutputSchemaTests(unittest.TestCase):
    """Check the eight provider schemas used by the current workflows."""

    def assert_closed_schema(self, schema):
        """Check each schema node and count the optional properties Bedrock must compile."""
        self.assertTrue(schema.keys().isdisjoint({"$defs", "$ref", "discriminator", "oneOf", "title"}))
        if schema.get("type") == "array":
            self.assertNotIn("maxItems", schema, "Bedrock rejects array upper bounds before inference")
        optional = sum(self.assert_closed_schema(branch) for branch in schema.get("anyOf", ()))
        if schema.get("type") == "object":
            self.assertIs(schema["additionalProperties"], False)
            properties = schema["properties"]
            required = set(schema["required"])
            self.assertLessEqual(required, properties.keys())
            self.assertTrue(properties.keys().isdisjoint({"cursor", "requires_complete_style_sources"}))
            optional += len(properties.keys() - required)
            optional += sum(self.assert_closed_schema(child) for child in properties.values())
        if "items" in schema:
            optional += self.assert_closed_schema(schema["items"])
        return optional

    def test_provider_schemas_keep_objects_closed_and_serialize_decisions_first(self):
        """Check the allowed decisions, their declaration order, and the optional-field limit."""
        cases = (
            (context_workflow._SCOPE_OUTPUT_SCHEMA, [("status", "plan"), ("status", "needs_clarification")]),
            (agent_workflow._PROGRAMMER_OUTPUT_SCHEMA, [("status", "proposal"), ("status", "need_context")]),
            (validation_api._REVIEWER_OUTPUT_SCHEMA,
             [("status", "pass"), ("status", "needs_revision"), ("status", "coverage_mismatch"), ("status", "need_context")]),
            (context_workflow._DIRECT_OUTPUT_SCHEMAS["action"], [("kind", "action"), ("status", "needs_clarification")]),
            (context_workflow._DIRECT_OUTPUT_SCHEMAS["description"],
             [("kind", "description"), ("status", "needs_clarification")]),
            (agent_workflow._ROUTE_OUTPUT_SCHEMA, [("kind", "adaptation"), ("kind", "action"), ("kind", "description")]),
        )
        for output_schema, expected_decisions in cases:
            with self.subTest(decisions=expected_decisions):
                schema = json.loads(output_schema)
                self.assertLessEqual(self.assert_closed_schema(schema), 12)
                decisions = []
                for branch in schema["anyOf"]:
                    key, field = next(iter(branch["properties"].items()))
                    decisions.append((key, field["const"]))
                self.assertEqual(decisions, expected_decisions)

        for output_schema, expected_fields in (
            (agent_workflow._GENERATED_CODE_OUTPUT_SCHEMA, ["code", "required_selectors"]),
            (validation_api._CHECK_OUTPUT_SCHEMA, ["passed", "findings"]),
        ):
            with self.subTest(fields=expected_fields):
                schema = json.loads(output_schema)
                self.assertEqual(self.assert_closed_schema(schema), 0)
                self.assertEqual(list(schema["properties"]), expected_fields)

    def test_scope_schema_includes_adaptation_target_selector(self):
        """Allow the Agent to issue a group selector in its structured plan."""
        plan = json.loads(context_workflow._SCOPE_OUTPUT_SCHEMA)["anyOf"][0]
        self.assertIn("target_selector", plan["properties"])
        self.assertNotIn("target_selector", plan["required"])


class InspectionReplyDiagnosticsTests(unittest.IsolatedAsyncioTestCase):
    """Check exact provider calls, issued browser operations, and safe error reporting."""

    async def asyncSetUp(self):
        """Run an isolated inspection graph and replace the SDK client's Converse method."""
        self.script = deque()
        self.model_inputs = []
        self.model_schemas = []
        self.enterContext(patch.dict("os.environ", {"AWS_BEARER_TOKEN_BEDROCK": "fixture-key"}))
        self.enterContext(patch.dict(BEDROCK_MODELS, {"agent": HAIKU, "programmer": SONNET, "reviewer": SONNET}))
        self.enterContext(patch(f"{DIAGNOSTIC_LOGGER}._runtime", return_value=SimpleNamespace(converse=self.converse)))
        self.enterContext(patch.object(agent_api, "inspection_workflow", InspectionWorkflow(
            generate_adaptations=True, complete_direct_requests=True,
        )))
        self.client = await self.enterAsyncContext(AsyncClient(
            transport=ASGITransport(app=agent_api.agent_api), base_url="http://testserver",
        ))

    def converse(self, *, modelId, system, messages, outputConfig, additionalModelRequestFields):
        """Require structured output and default inference in each scripted SDK request."""
        self.assertTrue(self.script, f"Unexpected {modelId} call")
        expected_role, expected_prompt, expected_reasoning, output, stop = self.script.popleft()
        self.assertEqual(modelId, BEDROCK_MODELS[expected_role])
        expected_thinking = (
            {"thinking": {"type": "adaptive"}, "output_config": {"effort": "low"}} if expected_reasoning
            else {"thinking": {"type": "disabled" if modelId == HAIKU else "between_tools"}}
        )
        self.assertEqual(additionalModelRequestFields, expected_thinking)
        self.assertEqual(outputConfig["textFormat"]["type"], "json_schema")
        self.model_schemas.append(outputConfig["textFormat"]["structure"]["jsonSchema"]["schema"])
        prompt = system[0]["text"]
        if callable(expected_prompt):
            expected_prompt(prompt)
        else:
            self.assertEqual(prompt, expected_prompt)
        self.model_inputs.append(messages[0]["content"][0]["text"])
        return {"stopReason": stop, "output": {"message": {"content": [{"text": output}]}}}

    def recovery_prompt(self, original, reason, *, path=None, rejected=()):
        """Check the original instructions and safe recovery details in a corrective prompt."""
        def check(prompt):
            self.assertTrue(prompt.startswith(original + "\n\n"))
            location = f" at {path}" if path else ""
            self.assertIn(f"({reason}{location})", prompt)
            self.assertIn("matching the configured output schema.", prompt)
            for private in rejected:
                self.assertNotIn(private, prompt)

        return check

    def assert_output_error(self, response, request):
        """Check that internal diagnostic details stay outside the correlated HTTP error."""
        self.assertEqual(response.status_code, 502, response.text)
        self.assertEqual(response.json(), {"error": {
            "code": "INVALID_MODEL_OUTPUT",
            "message": "Bedrock returned an unusable agent response.",
            "request_id": str(request.request_id),
            "next_action": "Retry or revise the request.",
        }})

    def continuation_body(self, response, request, captured):
        """Check the issued batch and carry its exact continuation into the scripted browser reply."""
        self.assertEqual(response.status_code, 200, response.text)
        pause = response.json()
        self.assertEqual(pause["status"], "need_context")
        continuation = pause["continuation"]
        identity = {"request_id": str(request.request_id), "session_id": str(request.session_id), **OBSERVATION}
        self.assertEqual({key: continuation[key] for key in identity}, identity)
        self.assertEqual(pause["requests"], [item.request.model_dump(mode="json", exclude_none=True) for item in captured])
        return {
            "protocol_version": "context-v1", "continuation": continuation,
            "evidence": {**OBSERVATION, "results": [item.model_dump(mode="json", exclude_none=True) for item in captured]},
        }

    async def test_replay_distinguishes_provider_and_contract_failures(self):
        """Keep stopped, malformed, wrong-typed, and unissued replies distinct in safe local logs."""
        private_value = "private-page-value"
        wire_plan = plan().model_dump(mode="json", exclude_none=True)
        cases = (
            ("max_tokens", json.dumps(wire_plan | {"expected_outcomes": [private_value]}),
             "output_limit", "completion", "None", "max_tokens"),
            ("unrecognized-provider-value", json.dumps(wire_plan), "provider_stop", "completion", "None", "unknown"),
            ("end_turn", f'{{"status":"plan","{private_value}":', "invalid_json", "planning", "None", "None"),
            ("end_turn", json.dumps(wire_plan | {"region_ids": private_value}),
             "invalid_shape", "planning", "plan.region_ids", "None"),
            ("end_turn", json.dumps(wire_plan | {"region_ids": [private_value]}),
             "invalid_reference", "planning", "region_ids", "None"),
            ("end_turn", json.dumps(wire_plan | {"private-input-field": private_value}),
             "invalid_shape", "planning", "plan", "None"),
        )
        for stop, output, reason, stage, path, provider_stop in cases:
            with self.subTest(reason=reason, path=path, stop=stop):
                request = start(ARTICLE)
                wire_request = request.model_dump(mode="json", exclude_none=True)
                self.script.append(("agent", SCOPE_PROMPT, True, output, stop))
                if stage == "planning" and reason in {"invalid_json", "invalid_shape"}:
                    retry = self.recovery_prompt(
                        SCOPE_PROMPT, reason, path=None if path == "None" else path,
                        rejected=(private_value, "private-input-field", output),
                    )
                    self.script.append(("agent", retry, True, output, stop))
                expected_calls = len(self.script)
                with self.assertLogs(DIAGNOSTIC_LOGGER, level="WARNING") as logs:
                    response = await self.client.post(START_PATH, json=wire_request)
                self.assert_output_error(response, request)
                self.assertEqual(len(logs.records), expected_calls)
                for record in logs.records:
                    self.assertIn(f"role=agent stage={stage} reason={reason} path={path} provider_stop_reason={provider_stop}",
                                  record.getMessage())
                for hidden in (private_value, "private-input-field", "unrecognized-provider-value", output):
                    self.assertNotIn(hidden, "\n".join(logs.output))
                    self.assertNotIn(hidden, response.text)
                self.assertEqual(self.model_inputs, [request.model_dump_json(exclude_none=True)] * expected_calls)
                self.model_inputs.clear()
                self.assertFalse(self.script)

    async def test_recovered_initial_plan_issues_only_the_validated_inspection(self):
        """Recover extra fields or blank text with the original overview and current output schema."""
        operation = InspectHtml(operation="inspect_html", region_id="article")
        decision = plan().model_dump(mode="json", exclude_none=True)
        extra_field, private_value = "private-invented-plan-field", "private-plan-value"
        rejected = json.dumps(decision | {extra_field: private_value})
        cases = ((rejected, "planning", "plan", (extra_field, private_value, rejected)), ("  ", "completion", None, ()))
        for output, stage, path, private_details in cases:
            with self.subTest(stage=stage, path=path):
                request = start(ARTICLE)
                retry = self.recovery_prompt(SCOPE_PROMPT, "invalid_shape", path=path, rejected=private_details)
                self.script.extend([
                    ("agent", SCOPE_PROMPT, True, output, "end_turn"),
                    ("agent", retry, True, json.dumps(decision), "end_turn"),
                ])
                with self.assertLogs(DIAGNOSTIC_LOGGER, level="WARNING") as logs:
                    response = await self.client.post(START_PATH, json=request.model_dump(mode="json", exclude_none=True))
                self.continuation_body(response, request, [markup(operation, "heading")])
                self.assertEqual(len(logs.records), 1)
                self.assertIn(f"stage={stage} reason=invalid_shape path={path}", logs.output[0])
                for private in private_details:
                    self.assertNotIn(private, logs.output[0])
                    self.assertNotIn(private, response.text)
                self.assertEqual(self.model_inputs, [request.model_dump_json(exclude_none=True)] * 2)
                self.assertEqual(self.model_schemas[-2:], [context_workflow._SCOPE_OUTPUT_SCHEMA] * 2)
                self.model_inputs.clear()
                self.assertFalse(self.script)

    async def test_completed_typed_description_uses_the_observed_page_outline(self):
        """Replay paginated evidence and check a typed description with the Sonnet Agent override."""
        self.enterContext(patch.dict(BEDROCK_MODELS, {"agent": SONNET}))
        request = start(ARTICLE)
        decision = plan(scope="page_wide", regions=[], kind="description")
        description = "The article opens the page, followed by supporting links."
        self.script.extend([
            ("agent", SCOPE_PROMPT, True, decision.model_dump_json(exclude_none=True), "end_turn"),
            ("agent", SCOPED_DESCRIPTION_PROMPT, False,
             json.dumps({"kind": "description", "description": description}), "end_turn"),
        ])
        wire_request = request.model_dump(mode="json", exclude_none=True)
        response = await self.client.post(START_PATH, json=wire_request)
        path = f"{START_PATH}/{request.request_id}/context"
        listing_results = [listing(ListRegions(operation="list_regions"), ARTICLE, cursor="next-region")]
        later_results = [listing(ListRegions(operation="list_regions", cursor="next-region"), SIDEBAR)]
        with self.assertNoLogs(DIAGNOSTIC_LOGGER, level="WARNING"):
            listing_body = self.continuation_body(response, request, listing_results)
            response = await self.client.post(path, json=listing_body)
            later_body = self.continuation_body(response, request, later_results)
            self.assertNotEqual(listing_body["continuation"]["continuation_id"],
                                later_body["continuation"]["continuation_id"])
            replay = await self.client.post(path, json=listing_body)
            self.assertEqual(replay.status_code, 409, replay.text)
            self.assertEqual(replay.json()["error"]["code"], "INVALID_CONTINUATION")
            self.assertEqual(replay.json()["error"]["request_id"], str(request.request_id))
            response = await self.client.post(path, json=later_body)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json(), {
            "protocol_version": "context-v1", "status": "complete", "kind": "description",
            "request_id": str(request.request_id), "session_id": str(request.session_id), **OBSERVATION,
            "coverage": {"covered": ["article", "sidebar"], "pending": [], "unavailable": []},
            "description": description,
        })
        self.assertFalse(self.script)
        initial_input, description_input = map(json.loads, self.model_inputs)
        self.assertEqual(initial_input, wire_request)
        self.assertEqual([(region["region_id"], region["tag"]) for region in description_input["region_outline"]],
                         [("article", "article"), ("sidebar", "aside")])
        self.assertEqual(description_input["coverage"], response.json()["coverage"])
        self.assertEqual(self.model_schemas, [
            context_workflow._SCOPE_OUTPUT_SCHEMA, context_workflow._DIRECT_OUTPUT_SCHEMAS["description"],
        ])

    async def test_scope_refinement_reports_shape_and_reference_errors_without_private_details(self):
        """Distinguish refinement JSON shape errors from unknown browser references."""
        private_value = "private-refinement-value"
        operation = InspectHtml(operation="inspect_html", region_id="article")
        decision = plan(regions=[], operations=[operation])
        wire_plan = decision.model_dump(mode="json", exclude_none=True)
        cases = ((private_value, "invalid_shape", "plan.region_ids"), ([private_value], "invalid_reference", "region_ids"))
        for regions, reason, path in cases:
            with self.subTest(reason=reason):
                request = start(ARTICLE)
                output = json.dumps(wire_plan | {"region_ids": regions})
                self.script.extend([
                    ("agent", SCOPE_PROMPT, True, json.dumps(wire_plan), "end_turn"),
                    ("agent", SCOPE_REFINEMENT_PROMPT, True, output, "end_turn"),
                ])
                if reason == "invalid_shape":
                    retry = self.recovery_prompt(SCOPE_REFINEMENT_PROMPT, reason, path=path, rejected=(private_value, output))
                    self.script.append(("agent", retry, True, output, "end_turn"))
                expected_calls = len(self.script)
                response = await self.client.post(START_PATH, json=request.model_dump(mode="json", exclude_none=True))
                body = self.continuation_body(response, request, [markup(operation, "heading")])
                with self.assertLogs(DIAGNOSTIC_LOGGER, level="WARNING") as logs:
                    final = await self.client.post(f"{START_PATH}/{request.request_id}/context", json=body)
                self.assert_output_error(final, request)
                self.assertEqual(len(logs.records), expected_calls - 1)
                for message in logs.output:
                    self.assertIn(f"stage=refinement reason={reason} path={path}", message)
                    self.assertNotIn(private_value, message)
                self.assertNotIn(private_value, final.text)
                self.assertEqual(len(self.model_inputs), expected_calls)
                if reason == "invalid_shape":
                    self.assertEqual(self.model_inputs[1], self.model_inputs[2])
                self.model_inputs.clear()
                self.assertFalse(self.script)

    async def test_recovered_refinement_reuses_the_accepted_evidence(self):
        """Recover malformed refinement JSON before issuing its additional inspection."""
        request = start(ARTICLE)
        operation = InspectHtml(operation="inspect_html", region_id="article")
        style_read = InspectStyles(operation="inspect_styles", element_id="heading", properties=["font-size"])
        initial = plan(regions=[], operations=[operation])
        refined = plan(operations=[style_read])
        private_value = "private-refinement-text"
        rejected = f'{{"status":"plan","{private_value}":'
        retry = self.recovery_prompt(SCOPE_REFINEMENT_PROMPT, "invalid_json", rejected=(private_value, rejected))
        self.script.extend([
            ("agent", SCOPE_PROMPT, True, initial.model_dump_json(exclude_none=True), "end_turn"),
            ("agent", SCOPE_REFINEMENT_PROMPT, True, rejected, "end_turn"),
            ("agent", retry, True, refined.model_dump_json(exclude_none=True), "end_turn"),
        ])
        response = await self.client.post(START_PATH, json=request.model_dump(mode="json", exclude_none=True))
        captured = markup(operation, "heading")
        body = self.continuation_body(response, request, [captured])
        with self.assertLogs(DIAGNOSTIC_LOGGER, level="WARNING") as logs:
            response = await self.client.post(f"{START_PATH}/{request.request_id}/context", json=body)
        self.continuation_body(response, request, [styles(style_read)])
        self.assertEqual(len(logs.records), 1)
        self.assertIn("stage=refinement reason=invalid_json path=None", logs.output[0])
        self.assertNotIn(private_value, logs.output[0])
        self.assertNotIn(private_value, response.text)
        _, refinement_input, recovery_input = self.model_inputs
        self.assertEqual(refinement_input, recovery_input)
        self.assertEqual(self.model_schemas[1], self.model_schemas[2])
        self.assertEqual(json.loads(recovery_input)["evidence"], [captured.model_dump(mode="json", exclude_none=True)])
        self.assertFalse(self.script)

    async def test_programmer_unissued_context_diagnostic_preserves_correlated_reply(self):
        """Log an unissued follow-up reference and finish without requesting browser evidence for it."""
        request = start(ARTICLE)
        operation = InspectHtml(operation="inspect_html", region_id="article")
        private_reference = "private-unissued-element"
        follow_up = {"status": "need_context", "context_requests": [
            {"operation": "inspect_styles", "element_id": private_reference},
        ]}
        self.script.extend([
            ("agent", SCOPE_PROMPT, True, plan().model_dump_json(exclude_none=True), "end_turn"),
            ("programmer", SCOPED_PROGRAMMER_PROMPT, True, json.dumps(follow_up), "end_turn"),
        ])
        response = await self.client.post(START_PATH, json=request.model_dump(mode="json", exclude_none=True))
        body = self.continuation_body(response, request, [markup(operation, "heading")])
        with self.assertLogs(DIAGNOSTIC_LOGGER, level="WARNING") as logs:
            final = await self.client.post(f"{START_PATH}/{request.request_id}/context", json=body)
        self.assertEqual(final.status_code, 200, final.text)
        self.assertEqual(final.json(), {
            "protocol_version": "context-v1", "status": "context_unavailable", "kind": "adaptation",
            "request_id": str(request.request_id), "session_id": str(request.session_id), **OBSERVATION,
            "coverage": {"covered": ["article"], "pending": [], "unavailable": []},
            "missing": ["The programmer requested context using an unissued inspection reference."],
        })
        self.assertEqual(len(logs.records), 1)
        self.assertIn("role=programmer stage=generation reason=invalid_reference path=context_requests[].element_id",
                      logs.output[0])
        self.assertNotIn(private_reference, logs.output[0])
        self.assertNotIn(private_reference, final.text)
        self.assertEqual(self.model_schemas, [context_workflow._SCOPE_OUTPUT_SCHEMA, agent_workflow._PROGRAMMER_OUTPUT_SCHEMA])
        self.assertFalse(self.script)

    async def test_legacy_adaptation_constrains_the_route_generation_and_review(self):
        """Run both legacy HTTP endpoints with three distinct SDK output schemas."""
        request = json.loads(LEGACY_EXAMPLE.read_text())
        code = "async function applyAdaptation(context) { context.setStyle(document.querySelector('#hours'), 'fontSize', '28px'); }"
        self.script.extend([
            ("agent", AGENT_PROMPT, True, '{"kind":"adaptation"}', "end_turn"),
            ("programmer", PROGRAMMER_PROMPT, True,
             json.dumps({"code": code, "required_selectors": ["#hours"]}), "end_turn"),
            ("reviewer", REVIEWER_PROMPT, True, '{"passed":true,"findings":[]}', "end_turn"),
        ])
        transport = ASGITransport(app=validation_api.validation_api)
        with patch("services.agent.validation_client.httpx.AsyncClient",
                   side_effect=lambda **options: AsyncClient(transport=transport, **options)):
            response = await self.client.post("/requests", json=request)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["adaptation"]["code"], code)
        self.assertEqual(self.model_schemas, [
            agent_workflow._ROUTE_OUTPUT_SCHEMA, agent_workflow._GENERATED_CODE_OUTPUT_SCHEMA,
            validation_api._CHECK_OUTPUT_SCHEMA,
        ])
        self.assertFalse(self.script)

    async def test_direct_description_stopped_at_output_limit_is_rejected(self):
        """Reject even a valid typed description when Bedrock reports it reached the token limit."""
        request = start(ARTICLE)
        operation = InspectHtml(operation="inspect_html", region_id="article")
        description = "The article describes private fixture notes."
        self.script.extend([
            ("agent", SCOPE_PROMPT, True, plan(kind="description").model_dump_json(exclude_none=True), "end_turn"),
            ("agent", SCOPED_DESCRIPTION_PROMPT, False,
             json.dumps({"kind": "description", "description": description}), "max_tokens"),
        ])
        response = await self.client.post(START_PATH, json=request.model_dump(mode="json", exclude_none=True))
        body = self.continuation_body(response, request, [markup(operation, "heading")])
        with self.assertLogs(DIAGNOSTIC_LOGGER, level="WARNING") as logs:
            final = await self.client.post(f"{START_PATH}/{request.request_id}/context", json=body)
        self.assert_output_error(final, request)
        self.assertEqual(len(logs.records), 1)
        self.assertIn("stage=completion reason=output_limit path=None provider_stop_reason=max_tokens", logs.output[0])
        self.assertNotIn(description, logs.output[0])
        self.assertNotIn(description, final.text)
        self.assertFalse(self.script)
