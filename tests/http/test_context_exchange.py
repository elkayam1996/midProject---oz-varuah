"""Check the Agent's versioned inspection routes over the ASGI application."""

import asyncio
from copy import deepcopy
import json
from pathlib import Path
import unittest
from unittest.mock import patch
from uuid import UUID, uuid4

from httpx import ASGITransport, AsyncClient

from services.agent import agent_api as api
from services.agent import validation_client
from services.agent.context_workflow import InspectionWorkflow
from services.agent.prompts import SCOPED_DESCRIPTION_PROMPT, SCOPED_DIRECT_PROMPT
from services.common.contracts import code_version, page_origin
from services.validation.validation_api import validation_api

EXAMPLE = Path(__file__).resolve().parents[2] / "examples/context_exchange.json"


class ContextExchangeHttpTests(unittest.IsolatedAsyncioTestCase):
    """Exercise real HTTP parsing and correlation with a deterministic Bedrock response."""

    async def asyncSetUp(self):
        """Install the test's independent registry and substitute only the external model call."""
        example = json.loads(EXAMPLE.read_text(encoding="utf-8"))
        self.request = example["start"]
        self.model_output = example["scope_outcome"]
        self.model_output["context_requests"] = [{"operation": "inspect_html", "region_id": "R1"}]
        self.calls = []

        async def complete(role, prompt, payload, *, output_schema):
            self.calls.append((role, prompt, json.loads(payload)))
            return json.dumps(self.model_output)

        self.workflow = InspectionWorkflow()
        self.enterContext(patch.object(api, "inspection_workflow", self.workflow))
        self.enterContext(patch("services.agent.context_workflow.complete", complete))
        self.client = await self.enterAsyncContext(AsyncClient(
            transport=ASGITransport(app=api.agent_api), base_url="http://testserver",
        ))
        self.start_path = "/inspection-requests"
        self.request_path = f"{self.start_path}/{self.request['request_id']}"
        self.context_path = f"{self.request_path}/context"

    async def pause(self):
        """Start the real graph and return its one issued operation and continuation."""
        response = await self.client.post(self.start_path, json=self.request)
        self.assertEqual(response.status_code, 200, response.text)
        pause = response.json()
        self.assertEqual(pause["status"], "need_context")
        self.assertEqual(pause["requests"], [{"operation": "inspect_html", "region_id": "R1"}])
        return pause

    async def test_inspection_capabilities_require_the_live_validation_contract(self):
        """Expose compatible features only after checking the actual Validation API."""
        transport = ASGITransport(app=validation_api)
        with patch.object(validation_client.httpx, "AsyncClient", side_effect=lambda **options:
                AsyncClient(transport=transport, **options)):
            response = await self.client.get("/inspection-capabilities")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {
            "protocol_version": "context-v1", "measured_text_scale": True, "structured_clarifications": True,
        })
        async def old_validator(_scope, _receive, send):
            await send({"type": "http.response.start", "status": 200, "headers": [(b"content-type", b"application/json")]})
            await send({"type": "http.response.body", "body": b'{"protocol_version":"context-v1","measured_text_scale":true}'})

        with patch.object(validation_client.httpx, "AsyncClient", side_effect=lambda **options:
                AsyncClient(transport=ASGITransport(app=old_validator), **options)):
            response = await self.client.get("/inspection-capabilities")
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json()["error"]["code"], "INCOMPATIBLE_VALIDATION")
        self.assertEqual(self.calls, [])

    async def test_current_panel_capability_advertises_the_complete_screen_route_without_prototype(self):
        transport = ASGITransport(app=validation_api)
        with patch.object(validation_client.httpx, "AsyncClient", side_effect=lambda **options:
                AsyncClient(transport=transport, **options)):
            response = await self.client.get('/inspection-capabilities?verified_focus=true')
        self.assertTrue(response.json().get('screen_observation_v1'))
        self.assertNotIn('grounded_page', response.json())

    async def test_answer_endpoint_retains_and_consumes_exact_question(self):
        """Exercise question identity and typed answer replay through the real HTTP routes."""
        self.request.update(verified_focus=True, resumable_clarifications=True)
        self.request["overview"]["control_candidates"] = [
            {"element_id": "quick", "selector": "#quick", "label": "Elevator status", "role": "link", "location": "Quick links"},
            {"element_id": "footer", "selector": "#footer", "label": "Elevator status", "role": "link", "location": "Footer"},
        ]
        self.model_output = {"status": "needs_clarification", "question": "Which location?",
                             "choice_element_ids": ["quick", "footer"]}
        response = await self.client.post(self.start_path, json=self.request)
        self.assertEqual(response.status_code, 200, response.text)
        question = response.json()
        self.assertEqual(question["choices"][0]["location"], "Quick links")
        answer = {key: question[key] for key in ("session_id", "question_id", "document_id", "page_version")}
        answer.update(answer="The one in Quick links")
        response = await self.client.post(f"{self.request_path}/answer", json=answer)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["requests"], [{"operation": "resolve_target", "selector": "#quick"}])
        repeated = await self.client.post(f"{self.request_path}/answer", json=answer)
        self.assertEqual(repeated.status_code, 409)
        self.assertEqual(repeated.json()["error"]["code"], "INVALID_QUESTION")
        self.assertEqual(len(self.calls), 1)

    def evidence(self, pause):
        """Shape a browser reply for the exact issued markup operation."""
        observation = {key: pause["continuation"][key] for key in ("document_id", "page_version")}
        return {
            "protocol_version": "context-v1",
            "continuation": pause["continuation"],
            "evidence": {**observation, "results": [{
                **observation,
                "request": pause["requests"][0],
                "status": "complete",
                "coverage": {"covered": ["R1"], "pending": [], "unavailable": []},
                "evidence": {"operation": "inspect_html", "html": "<article>Article text</article>", "element_ids": ["E1"]},
            }]},
        }

    async def test_continue_returns_correlated_handoff_and_rejects_replay(self):
        """A successful continuation produces a context handoff, and the token only works once."""
        pause = await self.pause()
        evidence = self.evidence(pause)
        response = await self.client.post(self.context_path, json=evidence)
        self.assertEqual(response.status_code, 200, response.text)
        ready = response.json()
        identity = {key: ready[key] for key in ("request_id", "session_id", "document_id", "page_version")}
        self.assertEqual(identity, {key: pause["continuation"][key] for key in identity})
        self.assertEqual(ready["status"], "context_ready")
        self.assertEqual(ready["resume_stage"], "programmer")
        self.assertEqual(ready["coverage"]["covered"], ["R1"])
        self.assertNotIn("adaptation", ready)
        replay = await self.client.post(self.context_path, json=evidence)
        self.assertEqual(replay.status_code, 409)
        self.assertEqual(replay.json()["error"]["code"], "INVALID_CONTINUATION")
        self.assertEqual(len(self.calls), 1)
        role, _prompt, model_input = self.calls[0]
        self.assertEqual(role, "agent")
        self.assertEqual(model_input["text"], self.request["text"])
        self.assertEqual(model_input["overview"]["regions"][0]["region_id"], "R1")
        self.assertNotIn("evidence", model_input)

    async def test_stale_and_mismatched_continuations_do_not_consume_the_legitimate_one(self):
        """Bind the continuation to backend request, session, document, version, stage and pause."""
        pause = await self.pause()
        evidence = self.evidence(pause)
        forgery = {
            "request_id": str(uuid4()), "session_id": str(uuid4()), "document_id": "other-document",
            "page_version": "new-version", "resume_stage": "reviewer", "continuation_id": str(uuid4()),
        }
        for key, value in forgery.items():
            with self.subTest(key=key):
                invalid = deepcopy(evidence)
                invalid["continuation"][key] = value
                if key in {"document_id", "page_version"}:
                    invalid["evidence"][key] = value
                    invalid["evidence"]["results"][0][key] = value
                response = await self.client.post(self.context_path, json=invalid)
                self.assertEqual(response.status_code, 410 if key == "session_id" else 409)
                self.assertEqual(response.json()["error"]["request_id"], self.request["request_id"])
        valid = await self.client.post(self.context_path, json=evidence)
        self.assertEqual(valid.json()["status"], "context_ready")
        self.assertEqual(len(self.calls), 1)

    async def test_scope_rejects_mismatched_observation(self):
        """Accept matching Validation evidence and reject a scope from another observation or run."""
        captured = self.evidence(await self.pause())
        identity = {
            key: captured["continuation"][key] for key in ("request_id", "session_id", "document_id", "page_version")
        }
        overview = self.request["overview"]
        code = "async function applyAdaptation(context) {}"
        payload = {
            **identity,
            "page": {
                "text": self.request["text"], "instructions": self.request["instructions"],
                "url": overview["url"], "viewport": overview["viewport"], "plan": self.model_output,
                "verified_scope": {
                    **identity, "expected_outcomes": self.model_output["expected_outcomes"],
                    "areas": [{"area_id": "area-1", "role": "primary", "region_id": "R1"}],
                },
                "coverage": captured["evidence"]["results"][0]["coverage"], "evidence": captured["evidence"],
            },
            "adaptation": {
                "version": code_version(code), "origin": page_origin(overview["url"]),
                "code": code, "required_selectors": [],
            },
            "attempt": 1, "checks": ["static"], "scoped_element_ids": [], "outside_scope_element_ids": [],
            "write_target_bindings": [],
        }
        alterations = {
            "request_id": str(uuid4()), "session_id": str(uuid4()),
            "document_id": "different-document", "page_version": "stale-observation",
        }
        async with AsyncClient(transport=ASGITransport(app=validation_api), base_url="http://validation") as client:
            valid = await client.post("/validate-context", json=payload)
            self.assertEqual(valid.status_code, 200, valid.text)
            self.assertEqual(valid.json()["static"]["status"], "pass")
            for field, stale_value in alterations.items():
                with self.subTest(field=field):
                    stale = deepcopy(payload)
                    stale["page"]["verified_scope"][field] = stale_value
                    rejected = await client.post("/validate-context", json=stale)
                    self.assertEqual(rejected.status_code, 422, rejected.text)
                    self.assertEqual(rejected.json()["error"]["request_id"], identity["request_id"])

    async def test_unissued_operation_cursor_and_duplicate_result_are_rejected(self):
        """Do not accept a valid token as authority for any browser operation outside its batch."""
        pause = await self.pause()
        evidence = self.evidence(pause)
        for target, cursor in (("unissued", None), ("R1", "unissued-cursor")):
            with self.subTest(target=target, cursor=cursor):
                invalid = deepcopy(evidence)
                entry = invalid["evidence"]["results"][0]
                entry["request"].update(region_id=target, cursor=cursor)
                entry["coverage"]["covered"] = [target]
                response = await self.client.post(self.context_path, json=invalid)
                self.assertEqual(response.status_code, 409)
                self.assertEqual(response.json()["error"]["code"], "INVALID_INSPECTION_BATCH")

        duplicate = deepcopy(evidence)
        duplicate["evidence"]["results"] *= 2
        response = await self.client.post(self.context_path, json=duplicate)
        self.assertEqual(response.json()["error"]["code"], "INVALID_INSPECTION_BATCH")
        valid = await self.client.post(self.context_path, json=evidence)
        self.assertEqual(valid.json()["status"], "context_ready")

    async def test_concurrent_continue_calls_have_one_winner(self):
        """Two requests using the same pending token advance the checkpoint once."""
        evidence = self.evidence(await self.pause())
        first, second = await asyncio.gather(*(
            self.client.post(self.context_path, json=evidence) for _ in range(2)
        ))
        winner, loser = sorted((first, second), key=lambda response: response.status_code)
        self.assertEqual(winner.json()["status"], "context_ready")
        self.assertEqual(loser.status_code, 409)
        self.assertEqual(loser.json()["error"]["code"], "INVALID_CONTINUATION")
        self.assertEqual(len(self.calls), 1)

    async def test_cancel_requires_matching_session_and_revokes_the_pending_checkpoint(self):
        """A wrong session cannot revoke work, and the owning session can end it immediately."""
        pause = await self.pause()
        session = self.request["session_id"]
        run = self.workflow._runs[(UUID(self.request["request_id"]), UUID(session))]
        self.assertIsNotNone(self.workflow.checkpointer.get_tuple(run.config))
        wrong = await self.client.delete(self.request_path, params={"session_id": str(uuid4())})
        self.assertEqual(wrong.status_code, 410)
        self.assertIsNotNone(self.workflow.checkpointer.get_tuple(run.config))
        cancel = await self.client.delete(self.request_path, params={"session_id": session})
        self.assertEqual(cancel.status_code, 204)
        self.assertFalse(cancel.content)
        self.assertIsNone(self.workflow.checkpointer.get_tuple(run.config))
        late = await self.client.post(self.context_path, json=self.evidence(pause))
        self.assertEqual(late.status_code, 410)
        self.assertEqual(late.json()["error"]["code"], "INSPECTION_EXPIRED")

    async def test_cancel_during_model_call_prevents_a_late_continuation(self):
        """Cancellation interrupts the in-flight graph before it can publish its first pause."""
        started = asyncio.Event()
        planner_stopped = asyncio.Event()

        async def wait_for_cancel(_role, _prompt, _payload, *, output_schema):
            started.set()
            try:
                await asyncio.Future()
            finally:
                planner_stopped.set()

        with patch("services.agent.context_workflow.complete", wait_for_cancel):
            pending = asyncio.create_task(self.client.post(self.start_path, json=self.request))
            async with asyncio.timeout(2):
                await started.wait()
                response = await self.client.delete(self.request_path, params={"session_id": self.request["session_id"]})
                result = await pending
        self.assertEqual(response.status_code, 204)
        self.assertEqual(result.status_code, 410)
        self.assertTrue(planner_stopped.is_set())
        run = next(iter(self.workflow._runs.values()))
        self.assertIsNone(self.workflow.checkpointer.get_tuple(run.config))

    async def test_lost_local_checkpoint_returns_expired_after_restart(self):
        """An old continuation after a local service restart is a clear expired-run error."""
        evidence = self.evidence(await self.pause())
        with patch.object(api, "inspection_workflow", InspectionWorkflow()):
            result = await self.client.post(self.context_path, json=evidence)
        self.assertEqual(result.status_code, 410)
        self.assertEqual(result.json()["error"]["code"], "INSPECTION_EXPIRED")
        self.assertEqual(len(self.calls), 1)

    async def test_ambiguous_plan_returns_only_a_correlated_question(self):
        """An Agent clarification is terminal and doesn't issue a browser continuation."""
        self.model_output = {"status": "needs_clarification", "question": "Which article should I change?"}
        response = await self.client.post(self.start_path, json=self.request)
        self.assertEqual(response.status_code, 200, response.text)
        reply = response.json()
        self.assertEqual(reply["status"], "needs_clarification")
        self.assertEqual(reply["question"], self.model_output["question"])
        self.assertEqual(reply["request_id"], self.request["request_id"])
        self.assertNotIn("continuation", reply)

    async def test_start_and_continue_accept_large_well_formed_messages(self):
        """Both routes parse large JSON bodies and pass them to the existing graph."""
        large_text = "Article text. " * 350_000
        self.request["overview"]["regions"][0]["label"] = large_text
        evidence = self.evidence(await self.pause())
        evidence["evidence"]["results"][0]["evidence"]["html"] = f"<article>{large_text}</article>"
        ready = await self.client.post(self.context_path, json=evidence)
        self.assertEqual(ready.status_code, 200, ready.text)
        self.assertEqual(ready.json()["status"], "context_ready")
        self.assertEqual(len(self.calls), 1)


class DirectContextHttpTests(unittest.IsolatedAsyncioTestCase):
    """Verify scoped descriptions and suggested actions through the production routes."""

    async def asyncSetUp(self):
        """Use the configured application graph with deterministic Agent responses."""
        example = json.loads(EXAMPLE.read_text(encoding="utf-8"))
        self.request = example["start"]
        self.request["request_id"] = str(uuid4())
        self.request["text"] = "Help me find the article control."
        self.request["overview"]["regions"].append({
            "region_id": "sidebar", "element_id": "filters", "label": "Unrelated sidebar", "element_count": 1,
        })
        self.plan = example["scope_outcome"] | {
            "kind": "action", "context_requests": [{"operation": "inspect_html", "region_id": "R1"}],
        }
        self.direct = {"kind": "action", "action": {"type": "focus", "selector": "#article"}}
        self.path = "/inspection-requests"
        self.suffix = f"/{self.request['request_id']}/context"
        self.calls = []
        self.reasoning = []

        async def complete(role, prompt, payload, *, output_schema, reasoning=True):
            self.calls.append((role, prompt, json.loads(payload)))
            self.reasoning.append(reasoning)
            output = self.direct if prompt in {SCOPED_DESCRIPTION_PROMPT, SCOPED_DIRECT_PROMPT} else self.plan
            return output if isinstance(output, str) else json.dumps(output)

        self.enterContext(patch("services.agent.context_workflow.complete", complete))
        self.client = await self.enterAsyncContext(AsyncClient(
            transport=ASGITransport(app=api.agent_api), base_url="http://testserver",
        ))

    async def pause(self):
        """Read the requested article markup first."""
        response = await self.client.post(self.path, json=self.request)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["requests"], [{"operation": "inspect_html", "region_id": "R1"}])
        return response.json()

    async def resume(self, pause, evidence, *, request=None, covered=("R1",), boundary_gap=False, next_cursor=None):
        """Submit one typed result for the issued operation and document."""
        continuation = pause["continuation"]
        observation = {key: continuation[key] for key in ("document_id", "page_version")}
        unavailable = [{"region_id": f"{observation['document_id']}:shadow",
                        "reason": "Shadow trees are outside this light-DOM map. Boundary detection depends on available browser APIs."}]
        return await self.client.post(self.path + self.suffix, json={
            "protocol_version": "context-v1", "continuation": continuation,
            "evidence": {**observation, "results": [{
                **observation, "request": request or pause["requests"][0],
                "status": "partial" if boundary_gap or next_cursor else "complete",
                "coverage": {"covered": list(covered), "pending": [], "unavailable": unavailable if boundary_gap else []},
                "evidence": evidence, "next_cursor": next_cursor,
            }]},
        })

    async def article(self):
        """Send selected HTML that includes a possible action target without proving uniqueness."""
        return await self.resume(await self.pause(), {
            "operation": "inspect_html", "html": '<article id="article">Field notes</article>', "element_ids": ["E1"],
        })

    async def test_description_uses_selected_evidence_and_returns_directly(self):
        """Keep the unrelated overview out of the second Agent call and return a correlated description."""
        self.plan["kind"] = "description"
        self.direct = {"kind": "description", "description": "The article contains field notes."}
        response = await self.article()
        self.assertEqual(response.status_code, 200, response.text)
        reply = response.json()
        self.assertEqual(reply["status"], "complete")
        self.assertEqual(reply["description"], self.direct["description"])
        self.assertEqual(reply["request_id"], self.request["request_id"])
        self.assertEqual(reply["coverage"]["covered"], ["R1"])
        self.assertEqual([role for role, _, _ in self.calls], ["agent", "agent"])
        model_input = self.calls[1][2]
        self.assertEqual([item["request"]["region_id"] for item in model_input["evidence"]["results"]], ["R1"])
        self.assertNotIn("Unrelated sidebar", json.dumps(model_input))
        self.assertNotIn("region_outline", model_input)

    async def test_plain_description_is_rejected(self):
        """Reject text outside the description contract and keep the error correlated."""
        self.plan["kind"] = "description"
        self.direct = "The article contains field notes."
        response = await self.article()
        self.assertEqual(response.status_code, 502, response.text)
        error = response.json()["error"]
        self.assertEqual(error["code"], "INVALID_MODEL_OUTPUT")
        self.assertEqual(error["request_id"], self.request["request_id"])
        self.assertNotIn(self.direct, response.text)
        self.assertEqual(self.reasoning, [True, False])

    async def test_page_wide_description_uses_the_exhaustive_outline_without_html(self):
        """Supply the headings from each listing and finish without requesting markup."""
        self.plan.update(kind="description", scope="page_wide", region_ids=[], element_ids=[], context_requests=[])
        self.direct = {"kind": "description", "description": "The page has a lead article and a resources section."}
        self.request["overview"]["regions"].pop()
        first_region = self.request["overview"]["regions"][0] | {
            "tag": "article", "child_region_count": 0,
            "headings": [{"element_id": "title", "label": "Field notes", "hidden": False}],
        }
        later_region = {
            "region_id": "resources", "element_id": "links", "tag": "section", "label": "Resources",
            "element_count": 2, "child_region_count": 0,
            "headings": [{"element_id": "help", "label": "Further reading", "hidden": False}],
        }
        response = await self.client.post(self.path, json=self.request)
        self.assertEqual(response.json()["requests"], [{"operation": "list_regions"}])
        listing = await self.resume(response.json(), {
            "operation": "list_regions", "regions": [first_region],
        }, next_cursor="next-region")
        self.assertEqual(listing.json()["requests"], [{"operation": "list_regions", "cursor": "next-region"}])
        response = await self.resume(listing.json(), {
            "operation": "list_regions", "regions": [later_region],
        }, covered=("resources",))
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["status"], "complete")
        self.assertEqual(len(self.calls), 2)
        model_input = self.calls[1][2]
        self.assertEqual(model_input["coverage"]["covered"], ["R1", "resources"])
        self.assertEqual([(region["tag"], region["label"], region["headings"][0]["label"])
                          for region in model_input["region_outline"]], [
            ("article", "Article", "Field notes"), ("section", "Resources", "Further reading"),
        ])
        self.assertEqual(model_input["evidence"]["results"], [])

    async def test_action_waits_for_exact_selector_then_accepts_one_live_match(self):
        """HTML alone cannot establish uniqueness, and a lookup for another selector cannot resume the action."""
        response = await self.article()
        self.assertEqual(response.status_code, 200, response.text)
        pause = response.json()
        self.assertEqual(pause["status"], "need_context")
        self.assertEqual(pause["requests"], [{"operation": "resolve_target", "selector": "#article"}])
        evidence = {"operation": "resolve_target", "element_ids": ["E1"]}
        wrong = await self.resume(pause, evidence, request={"operation": "resolve_target", "selector": "article"})
        self.assertEqual(wrong.status_code, 409)
        verified = await self.resume(pause, evidence, boundary_gap=True)
        self.assertEqual(verified.status_code, 200, verified.text)
        self.assertEqual(verified.json()["status"], "complete")
        self.assertEqual(verified.json()["action"], self.direct["action"])
        self.assertEqual(verified.json()["coverage"]["unavailable"][0]["region_id"], "doc-article:shadow")
        self.assertEqual([role for role, _, _ in self.calls], ["agent", "agent"])
        self.assertEqual(self.reasoning, [True, True])

    async def test_action_with_multiple_live_targets_returns_unavailable(self):
        """Do not give an action suggestion for a selector that matches multiple elements in Chrome."""
        pause = (await self.article()).json()
        response = await self.resume(pause, {"operation": "resolve_target", "element_ids": ["E1", "filters"]})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["status"], "context_unavailable")
        self.assertNotIn("action", response.json())

    async def test_action_with_unique_but_outside_target_returns_unavailable(self):
        """Keep an action within the selected target even if it could resolve elsewhere."""
        pause = (await self.article()).json()
        response = await self.resume(pause, {"operation": "resolve_target", "element_ids": ["filters"]}, covered=("sidebar",))
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["status"], "context_unavailable")
        self.assertNotIn("action", response.json())

    async def test_implicit_action_scope_rejects_live_target_outside_selected_html(self):
        """An explicit HTML inspection sets the scope when there are no primary IDs."""
        self.plan.update(region_ids=[], element_ids=[])
        self.direct["action"]["selector"] = "#filters"
        pause = (await self.article()).json()
        response = await self.resume(pause, {
            "operation": "resolve_target", "element_ids": ["filters"],
        }, covered=("sidebar",))
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["status"], "context_unavailable")

    async def test_implicit_action_scope_accepts_live_target_in_selected_html(self):
        """The rooted article confirms the in-scope target when the plan omits primary IDs."""
        self.plan.update(region_ids=[], element_ids=[])
        pause = (await self.article()).json()
        response = await self.resume(pause, {"operation": "resolve_target", "element_ids": ["E1"]})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["status"], "complete")
        self.assertEqual(response.json()["action"], self.direct["action"])

    async def test_explicit_region_accepts_live_descendant_proven_by_rooted_html(self):
        """A missing summary for a nested region does not discard its proven element membership."""
        self.plan["element_ids"] = []
        self.direct["action"]["selector"] = "#article-child"
        pause = await self.resume(await self.pause(), {
            "operation": "inspect_html", "html": '<article><button id="article-child">Read</button></article>',
            "element_ids": ["E1", "article-child"],
        })
        response = await self.resume(pause.json(), {
            "operation": "resolve_target", "element_ids": ["article-child"],
        }, covered=("nested-article-region",))
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["status"], "complete")
        self.assertEqual(response.json()["action"], self.direct["action"])

    async def test_action_reuses_the_verified_selector_of_a_selector_only_plan(self):
        """A precise selector issued by the plan can establish scope without primary IDs or HTML."""
        operation = {"operation": "resolve_target", "selector": "#article"}
        self.plan.update(region_ids=[], element_ids=[], context_requests=[operation])
        response = await self.client.post(self.path, json=self.request)
        self.assertEqual(response.json()["requests"], [operation])
        context = await self.resume(response.json(), {"operation": "resolve_target", "element_ids": ["E1"]})
        self.assertEqual(context.json()["requests"], [{
            "operation": "lookup_relationships", "element_id": "E1", "include_accessible_name": False,
        }])
        response = await self.resume(context.json(), {"operation": "lookup_relationships", "relationships": []})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["status"], "complete")
        self.assertEqual(response.json()["action"], self.direct["action"])

    async def test_direct_completion_rejects_the_wrong_result_kind(self):
        """A direct model call cannot change a description into an action or adaptation."""
        self.plan["kind"] = "description"
        response = await self.article()
        self.assertEqual(response.status_code, 502)
        self.assertEqual(response.json()["error"]["code"], "INVALID_MODEL_OUTPUT")

    async def test_direct_completion_can_ask_a_correlated_question(self):
        """Clarification after examining evidence remains a terminal question for the panel."""
        self.direct = {"status": "needs_clarification", "question": "Which control should receive focus?"}
        response = await self.article()
        self.assertEqual(response.status_code, 200, response.text)
        reply = response.json()
        self.assertEqual(reply["status"], "needs_clarification")
        self.assertEqual(reply["question"], self.direct["question"])
        self.assertEqual(reply["document_id"], self.request["overview"]["document_id"])
        self.assertNotIn("continuation", reply)


class ScreenExchangeHttpTests(unittest.IsolatedAsyncioTestCase):
    """Check the public screen-binding route and safe image error handling over real ASGI parsing."""

    async def test_screen_exchange_correlates_the_original_request_and_rejects_replay(self):
        from unittest.mock import AsyncMock
        from tests.unit.test_screen_workflow import request,response
        from tests.unit.test_screen_contracts import selection,observation_data
        original=request()
        payload=original.model_dump(mode='json')
        payload['screen_observation']=observation_data()
        workflow=InspectionWorkflow()
        with patch.object(api,'inspection_workflow',workflow),patch('services.agent.screen_workflow.complete',new=AsyncMock(return_value=selection().model_dump_json())):
            async with AsyncClient(transport=ASGITransport(app=api.agent_api),base_url='http://testserver') as client:
                started=await client.post('/inspection-requests',json=payload)
                self.assertEqual(started.status_code,200,started.text)
                from services.common.context_contracts import NeedScreenTargetsReply
                pending=NeedScreenTargetsReply.model_validate_json(started.text)
                bound=response(pending).model_dump(mode='json')
                path=f'/inspection-requests/{original.request_id}/screen-targets'
                ready=await client.post(path,json=bound)
                self.assertEqual(ready.status_code,200,ready.text)
                self.assertEqual(ready.json()['status'],'context_ready')
                self.assertEqual((await client.post(path,json=bound)).status_code,409)
                payload['screen_observation']['image']['data']='PRIVATE_IMAGE_BYTES'
                invalid=await client.post('/inspection-requests',json=payload)
                self.assertEqual(invalid.status_code,422)
                self.assertNotIn('PRIVATE_IMAGE_BYTES',invalid.text)
