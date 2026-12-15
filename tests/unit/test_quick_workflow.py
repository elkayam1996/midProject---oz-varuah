"""Check that a quick answer can only point at a line of the list the panel sent."""

import json
import unittest
from unittest.mock import AsyncMock, patch

from pydantic import ValidationError

from services.agent.prompts import QUICK_PROMPT, RECENT_PROMPT
from services.agent.quick_workflow import answer_quick
from services.common.bedrock_client import InvalidModelOutput
from services.common.quick_contracts import QuickRequest

REQUEST_ID = "11111111-1111-4111-8111-111111111111"
BASE = {"protocol_version": "quick-v1", "request_id": REQUEST_ID,
        "session_id": "22222222-2222-4222-8222-222222222222", "text": "Where do I book?"}
ITEMS = [
    {"n": 1, "type": "group", "name": "Services", "inside": None, "place": "screen"},
    {"n": 2, "type": "link", "name": "Book appointment", "inside": 1, "place": "scroll"},
    {"n": 3, "type": "link", "name": "Cancel appointment", "inside": 1, "place": "scroll"},
]


class QuickWorkflowTests(unittest.IsolatedAsyncioTestCase):
    """Exercise the checks on the model's answer with the model call replaced."""

    def setUp(self):
        """Substitute only the external model call."""
        self.complete = AsyncMock()
        self.enterContext(patch("services.agent.quick_workflow.complete", self.complete))

    async def answer_with(self, decision):
        """Input: what the model returns. Work: answer one request over ITEMS. Output: the reply."""
        self.complete.return_value = json.dumps(decision)
        return await answer_quick(QuickRequest.model_validate_json(json.dumps({**BASE, "items": ITEMS})))

    async def test_a_found_item_comes_back_as_its_line_number_only(self):
        """A name shown to the user comes from the page, so the reply carries no name."""
        reply = await self.answer_with({"result": "found", "item": 2, "question": None, "choices": []})
        self.assertEqual(reply.model_dump(exclude_none=True, mode="json"),
            {"protocol_version": "quick-v1", "request_id": REQUEST_ID, "status": "found", "item": 2})
        payload = json.loads(self.complete.await_args.args[2])
        self.assertIn("2 | link | Book appointment | inside: 1 | scroll", payload["page_items"])
        self.assertNotIn("image", self.complete.await_args.kwargs)

    async def test_a_line_that_is_not_in_the_list_is_rejected(self):
        """Nothing is highlighted for a line the panel did not send."""
        for decision in ({"result": "found", "item": 9, "question": None, "choices": []},
                         {"result": "found", "item": None, "question": None, "choices": []}):
            with self.assertRaises(InvalidModelOutput):
                await self.answer_with(decision)

    async def test_a_question_needs_words_and_two_listed_choices(self):
        """A question is shown only when it offers at least two real items."""
        for decision in ({"result": "ask", "item": None, "question": "Which one?", "choices": [2]},
                         {"result": "ask", "item": None, "question": "Which one?", "choices": [2, 2]},
                         {"result": "ask", "item": None, "question": "Which one?", "choices": [2, 7]},
                         {"result": "ask", "item": None, "question": None, "choices": [2, 3]},
                         {"result": "ask", "item": None, "question": "?" * 501, "choices": [2, 3]}):
            with self.assertRaises(InvalidModelOutput):
                await self.answer_with(decision)
        reply = await self.answer_with({"result": "ask", "item": None, "question": "Book or cancel?", "choices": [2, 3]})
        self.assertEqual((reply.status, reply.question, reply.choices), ("ask", "Book or cancel?", [2, 3]))

    async def test_an_answer_that_would_show_a_code_like_name_is_missing(self):
        """The full request is sent instead, so an identifier or a type word is never shown as a name."""
        items = [*ITEMS, {"n": 4, "type": "group", "name": "footer", "inside": None, "place": "scroll"},
                 {"n": 5, "type": "link", "name": "Contact us", "inside": 4, "place": "scroll"},
                 {"n": 6, "type": "button", "name": "btn_primary", "inside": None, "place": "screen"},
                 {"n": 7, "type": "text", "name": "x_" + "a" * 75 + "...", "inside": None, "place": "screen"}]
        request = QuickRequest.model_validate_json(json.dumps({**BASE, "items": items}))
        for decision in ({"result": "found", "item": 6, "question": None, "choices": []},
                         {"result": "found", "item": 7, "question": None, "choices": []},
                         {"result": "ask", "item": None, "question": "Which one?", "choices": [2, 6]},
                         {"result": "ask", "item": None, "question": "Which one?", "choices": [2, 5]}):
            self.complete.return_value = json.dumps(decision)
            reply = await answer_quick(request)
            self.assertEqual((reply.status, reply.item, reply.question, reply.choices), ("missing", None, None, None))

    async def test_an_answer_that_is_not_json_is_refused(self):
        """Unreadable model text ends as the service's usual error, so it is not logged with a traceback."""
        self.complete.return_value = "I think it is line 2."
        with self.assertRaises(InvalidModelOutput) as raised:
            await answer_quick(QuickRequest.model_validate_json(json.dumps({**BASE, "items": ITEMS})))
        self.assertEqual(raised.exception.code, "INVALID_MODEL_OUTPUT")

    async def test_recent_turns_reach_the_model_and_a_seventh_is_refused(self):
        """A follow-up is read with its earlier turns; a first request reads exactly the words it read before."""
        turns = [{"kind": "request", "asked": "Where do I book?", "item_name": "Book appointment"},
                 {"kind": "page", "page_title": "Bookings"}]
        self.complete.return_value = json.dumps({"result": "missing", "item": None, "question": None, "choices": []})
        for recent in (turns, []):
            await answer_quick(QuickRequest.model_validate_json(
                json.dumps({**BASE, "items": ITEMS, "recent": recent})))
            _, prompt, payload = self.complete.await_args.args
            self.assertEqual(prompt, QUICK_PROMPT + RECENT_PROMPT if recent else QUICK_PROMPT)
            self.assertEqual(json.loads(payload).get("recent"), recent or None)
        with self.assertRaises(ValidationError):
            QuickRequest.model_validate_json(json.dumps({**BASE, "items": ITEMS, "recent": [turns[0]] * 7}))

    def test_a_list_whose_numbers_or_sections_do_not_add_up_is_refused(self):
        """A list the line numbers cannot be checked against never reaches the model."""
        for items in ([{**ITEMS[0], "n": 2}], [{**ITEMS[0], "inside": 5}]):
            with self.assertRaises(ValidationError):
                QuickRequest.model_validate_json(json.dumps({**BASE, "items": items}))


if __name__ == "__main__":
    unittest.main()
