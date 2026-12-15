"""Answer a quick request with one text-only model call and check the answer against the list."""

import json
from time import monotonic

from pydantic import TypeAdapter, ValidationError

from services.agent.page_descriptions import code_like
from services.agent.prompts import QUICK_PROMPT, RECENT_PROMPT
from services.common.bedrock_client import (
    InvalidModelOutput, complete, structured_output_schema, validation_output_details,
)
from services.common.errors import ServiceError
from services.common.quick_contracts import QuickDecision, QuickItem, QuickReply, QuickRequest
from services.common.telemetry import record, request_trace

QUICK_SCHEMA = structured_output_schema(TypeAdapter(QuickDecision))


def item_lines(items: list[QuickItem]) -> str:
    """Input: the list. Output: one line per item, "n | type | name | inside: n or - | place"."""
    return "\n".join(
        f"{item.n} | {item.type} | {item.name} | inside: {item.inside or '-'} | {item.place}" for item in items
    )


def unreadable(item: QuickItem) -> bool:
    """Input: one line of the list. Work: apply the full request's naming rule to its name. Output: True if it
    must not be shown."""
    name = item.name
    # The list marks a name it cut at 80 characters with "..."; the mark is not part of the page's name.
    if len(name) == 80:
        name = name.removesuffix("...").strip()
    return code_like(name)


def checked_reply(request: QuickRequest, answer: str) -> QuickReply:
    """Input: the request and the model's text. Work: parse it and check every line number against the list.
    An answer that would show a code-like name is turned into "missing", so the full request runs.
    Output: the reply with only the fields of its result. Raises InvalidModelOutput when it cannot be used."""
    try:
        decision = QuickDecision.model_validate_json(answer)
    except ValidationError as error:
        reason, path = validation_output_details(error, safe_fields={"result", "item", "question", "choices"})
        raise InvalidModelOutput("agent", reason=reason, stage="quick_answer", path=path) from None

    def refused(path: str) -> InvalidModelOutput:
        """Input: the field at fault. Output: the error for an answer that does not fit the list."""
        return InvalidModelOutput("agent", reason="invalid_reference", stage="quick_answer", path=path)

    lines = range(1, len(request.items) + 1)
    reply = {"protocol_version": request.protocol_version, "request_id": request.request_id,
             "status": decision.result}
    if decision.result == "found":
        if decision.item not in lines:
            raise refused("item")
        reply["item"] = decision.item
    elif decision.result == "ask":
        if decision.question is None:
            raise refused("question")
        # A line named twice would become two buttons for the same item.
        choices = list(dict.fromkeys(decision.choices))
        if len(choices) < 2 or any(choice not in lines for choice in choices):
            raise refused("choices")
        reply.update(question=decision.question, choices=choices)
    # What the panel would show: the found item's name; for a question, each choice's name and its section's.
    shown = [reply["item"]] if "item" in reply else reply.get("choices", [])
    if "choices" in reply:
        shown = [*shown, *(request.items[line - 1].inside for line in shown if request.items[line - 1].inside)]
    if any(unreadable(request.items[line - 1]) for line in shown):
        return QuickReply(protocol_version=request.protocol_version, request_id=request.request_id, status="missing")
    return QuickReply(**reply)


async def answer_quick(request: QuickRequest) -> QuickReply:
    """Input: one quick request. Work: one Agent call with text only, then check the answer.
    Output: the reply. Raises InvalidModelOutput when the answer cannot be used. Stores nothing."""
    payload = {"request": request.text, "page_items": item_lines(request.items)}
    if request.clarifications:
        payload["clarifications"] = [turn.model_dump(exclude_none=True) for turn in request.clarifications]
    prompt = QUICK_PROMPT
    if request.recent:
        payload["recent"] = [turn.model_dump(exclude_none=True) for turn in request.recent]
        prompt += RECENT_PROMPT
    trace = request_trace.set(str(request.request_id))
    started = monotonic()
    outcome = None
    try:
        reply = checked_reply(request, await complete(
            "agent", prompt, json.dumps(payload, ensure_ascii=False), output_schema=QUICK_SCHEMA,
        ))
        outcome = reply.status
        return reply
    except BaseException as error:
        # Only a code or a class name is logged: a message could carry page text or the request.
        outcome = error.code if isinstance(error, ServiceError) else type(error).__name__
        raise
    finally:
        record("quick_answer", started, outcome, item_count=len(request.items))
        request_trace.reset(trace)
