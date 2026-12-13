"""Exercise real server-owned questions with duplicate controls and stale answers."""

import asyncio
import unittest
from uuid import uuid4

from services.agent.context_workflow import InspectionWorkflow
from services.common.context_contracts import Clarification, ControlCandidate, ClarificationAnswerRequest
from services.common.errors import ServiceError
from test_context_workflow import ARTICLE, plan, respond, start
from test_context_outcomes import target


class ReliableClarificationTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.request = start(ARTICLE)
        self.request.text = "Move focus to elevator status."
        self.request.verified_focus = True
        self.request.resumable_clarifications = True
        self.request.overview.control_candidates = [
            ControlCandidate(element_id="quick", label="Elevator status", role="link", selector="#quick", location="Quick links"),
            ControlCandidate(element_id="footer", label="Elevator status", role="link", selector="#footer", location="Footer"),
        ]
        self.calls = []
        self.next_plan = plan(kind="action", regions=(), element_ids=["footer"])

        async def planner(request):
            self.calls.append(request)
            if len(self.calls) == 1:
                return Clarification(status="needs_clarification", question="Quick links or Footer?",
                                     choice_element_ids=["quick", "footer"])
            return self.next_plan

        self.workflow = InspectionWorkflow(planner, complete_direct_requests=True)
        self.question = await self.workflow.start(self.request)

    def answer(self, text="The one in Quick links", **fields):
        return ClarificationAnswerRequest(session_id=self.request.session_id,
            question_id=self.question.question_id, document_id="page", page_version="page:0", answer=text, **fields)

    async def test_location_answer_uses_original_choice_without_replanning(self):
        self.assertEqual([item.location for item in self.question.choices], ["Quick links", "Footer"])
        # A newer ranked sample is never supplied. The held question is the authority.
        pause = await self.workflow.answer(self.request.request_id, self.answer())
        self.assertEqual(pause.requests[0].selector, "#quick")
        reply = await respond(self.workflow, pause, target(pause.requests[0], ["quick"]))
        self.assertEqual(reply.focus_target_id, "quick")
        self.assertEqual(len(self.calls), 1)

    async def test_button_choice_and_ordinal_are_exact(self):
        for answer in [self.answer("Choose this", choice_id="quick"), self.answer("the first one")]:
            with self.subTest(answer=answer.answer):
                if len(self.calls) != 1 or self.workflow._get(self.request.request_id, self.request.session_id).question is None:
                    await self.asyncSetUp()
                    answer = self.answer(answer.answer, choice_id=answer.choice_id)
                pause = await self.workflow.answer(self.request.request_id, answer)
                self.assertEqual(pause.requests[0].selector, "#quick")
                self.assertEqual(len(self.calls), 1)

    async def test_replaced_target_cannot_substitute_same_selector(self):
        pause = await self.workflow.answer(self.request.request_id, self.answer())
        reply = await respond(self.workflow, pause, target(pause.requests[0], ["replacement"]))
        self.assertEqual(reply.status, "context_unavailable")

    async def test_invalid_token_document_or_choice_keeps_question_pending(self):
        for changes in [{"question_id": uuid4()}, {"document_id": "other"}, {"page_version": "page:2"},
                        {"choice_id": "unoffered"}]:
            with self.subTest(changes=changes), self.assertRaises(ServiceError):
                await self.workflow.answer(self.request.request_id, self.answer().model_copy(update=changes))
        pause = await self.workflow.answer(self.request.request_id, self.answer())
        self.assertEqual(pause.requests[0].selector, "#quick")

    async def test_concurrent_duplicate_answers_are_consumed_once(self):
        replies = await asyncio.gather(*(self.workflow.answer(self.request.request_id, self.answer()) for _ in range(2)),
                                       return_exceptions=True)
        self.assertEqual(sum(isinstance(reply, ServiceError) for reply in replies), 1)
        self.assertEqual(sum(getattr(reply, "status", None) == "need_context" for reply in replies), 1)

    async def test_free_answer_cannot_escape_offered_set(self):
        self.next_plan = plan(kind="action", regions=(), element_ids=["heading"])
        reply = await self.workflow.answer(self.request.request_id, self.answer("the link near the timetable"))
        self.assertEqual(reply.status, "context_unavailable")
        self.assertEqual(len(self.calls), 2)

    async def test_negation_does_not_select_the_negated_location(self):
        self.next_plan = plan(kind="action", regions=(), element_ids=["footer"])
        pause = await self.workflow.answer(self.request.request_id, self.answer("not Quick links"))
        self.assertEqual(pause.requests[0].selector, "#footer")
        self.assertEqual(len(self.calls), 2)

    async def test_cancelled_question_cannot_resume(self):
        self.workflow.cancel(self.request.request_id, self.request.session_id)
        with self.assertRaises(ServiceError):
            await self.workflow.answer(self.request.request_id, self.answer())

    async def test_followup_question_preserves_the_original_choice_boundary(self):
        self.request.overview.control_candidates.append(ControlCandidate(
            element_id="third", label="Other control", role="link", selector="#third", location="Other section"))
        # This candidate was observed, but was never offered in the original question.
        self.workflow._get(self.request.request_id, self.request.session_id).request.overview.control_candidates.append(
            self.request.overview.control_candidates[-1])
        self.next_plan = Clarification(status="needs_clarification", question="Which of those locations do you mean?")
        followup = await self.workflow.answer(self.request.request_id, self.answer("I am unsure"))
        self.assertEqual({item.element_id for item in followup.choices}, {"quick", "footer"})
        self.next_plan = plan(kind="action", regions=(), element_ids=["third"])
        reply = await self.workflow.answer(self.request.request_id, self.answer("near the timetable").model_copy(
            update={"question_id": followup.question_id}))
        self.assertEqual(reply.status, "context_unavailable")

    async def test_negated_contraction_is_not_a_deterministic_choice(self):
        self.next_plan = plan(kind="action", regions=(), element_ids=["footer"])
        pause = await self.workflow.answer(self.request.request_id, self.answer("Quick links isn't the one I meant"))
        self.assertEqual(pause.requests[0].selector, "#footer")
        self.assertEqual(len(self.calls), 2)

    async def test_shared_name_and_unique_location_resolve_together(self):
        pause = await self.workflow.answer(self.request.request_id, self.answer("Elevator status in Quick links"))
        self.assertEqual(pause.requests[0].selector, "#quick")
        self.assertEqual(len(self.calls), 1)
