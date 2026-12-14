"""Replay provider replies through the Bedrock adapter and the real inspection API."""

import json
import unittest


from services.agent import agent_workflow, context_workflow
from services.validation import validation_api
from test_context_workflow import plan


class StructuredOutputSchemaTests(unittest.TestCase):
    """Check five provider schemas used by the current workflows."""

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
