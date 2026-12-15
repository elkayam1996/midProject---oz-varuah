"""Check the Agent's quick request route over the ASGI application."""

import json
import unittest
from unittest.mock import AsyncMock, patch

from httpx import ASGITransport, AsyncClient

from services.agent import agent_api as api

REQUEST_ID = "11111111-1111-4111-8111-111111111111"


class QuickRequestHttpTests(unittest.IsolatedAsyncioTestCase):
    """Exercise real HTTP parsing with a deterministic Bedrock response."""

    async def test_a_quick_request_returns_the_checked_choice_over_http(self):
        """The route answers with a line number and keeps nothing about the request."""
        request = {"protocol_version": "quick-v1", "request_id": REQUEST_ID,
            "session_id": "22222222-2222-4222-8222-222222222222", "text": "Where do I book?", "items": [
                {"n": 1, "type": "group", "name": "Services", "inside": None, "place": "screen"},
                {"n": 2, "type": "link", "name": "Book appointment", "inside": 1, "place": "scroll"},
            ]}
        complete = AsyncMock(return_value=json.dumps(
            {"result": "found", "item": 2, "question": None, "choices": []}))
        with patch("services.agent.quick_workflow.complete", complete):
            async with AsyncClient(transport=ASGITransport(app=api.agent_api), base_url="http://testserver") as client:
                response = await client.post("/quick-requests", json=request)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json(),
            {"protocol_version": "quick-v1", "request_id": REQUEST_ID, "status": "found", "item": 2})
        self.assertEqual(api.inspection_workflow._runs, {})


if __name__ == "__main__":
    unittest.main()
