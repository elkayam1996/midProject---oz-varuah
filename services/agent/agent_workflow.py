"""Route requests and run the bounded generation and validation loop in LangGraph."""

import asyncio
import json
from typing import Annotated, Literal, NotRequired, TypedDict

from bs4 import BeautifulSoup
from langgraph.graph import END, START, StateGraph
from pydantic import Field, TypeAdapter, ValidationError
from soupsieve import SelectorSyntaxError

from services.agent.prompts import AGENT_PROMPT, PROGRAMMER_PROMPT, SCOPED_PROGRAMMER_PROMPT
from services.agent.validation_client import validate_adaptation
from services.common.bedrock_client import InvalidModelOutput, complete, structured_output_schema, validation_output_details
from services.common.context_contracts import ProgrammerOutcome, ProgrammerProposal, ScopedPageContext, WriteTarget
from services.common.contracts import (
    Action,
    Adaptation,
    AgentRequest,
    AgentResponse,
    Contract,
    NonEmptyText,
    ValidationRequest,
    code_version,
    page_origin,
)
from services.common.errors import ServiceError
from services.common.model_context import scoped_model_payload
from services.common.settings import MAX_ATTEMPTS, VALIDATION_BASE_URL


class AdaptationDecision(Contract):
    """Select the adaptation route without proposing code."""

    kind: Literal["adaptation"]


class ActionDecision(Contract):
    """Select an action, or indicate that its target is unclear."""

    kind: Literal["action"]
    action: Action | None


class DescriptionDecision(Contract):
    """Select the description route and carry the text to read or display."""

    kind: Literal["description"]
    description: NonEmptyText


class GeneratedCode(Contract):
    """Accept code and selectors from the Programmer, leaving IDs to the service."""

    code: NonEmptyText
    required_selectors: list[NonEmptyText]


class WorkflowState(TypedDict):
    """Retain the original request and the latest state of its adaptation round."""

    request: AgentRequest
    response: NotRequired[AgentResponse]
    proposal: NotRequired[Adaptation]
    attempt: NotRequired[int]
    findings: NotRequired[list[str]]


Decision = TypeAdapter(Annotated[
    AdaptationDecision | ActionDecision | DescriptionDecision, Field(discriminator="kind")
])
programmer_outcome = TypeAdapter(ProgrammerOutcome)
_ROUTE_OUTPUT_SCHEMA = structured_output_schema(Decision)
_GENERATED_CODE_OUTPUT_SCHEMA = structured_output_schema(TypeAdapter(GeneratedCode))
_PROGRAMMER_OUTPUT_SCHEMA = structured_output_schema(programmer_outcome, omit_fields={"cursor"})


async def generate_scoped(
    page: ScopedPageContext, latest_proposal: Adaptation | None, findings: list[str], *,
    write_targets: list[WriteTarget],
) -> ProgrammerOutcome:
    """Ask the existing Programmer for code or specific additional observed evidence."""
    previous = latest_proposal.model_dump(mode="json") if latest_proposal else None
    if previous is not None:
        previous["write_targets"] = [target.model_dump(mode="json") for target in write_targets]
    payload = scoped_model_payload({
        "page": page.model_dump(mode="json", exclude_none=True),
        "latest_proposal": previous,
        "findings": findings,
    }, role='programmer')
    result = await complete("programmer", SCOPED_PROGRAMMER_PROMPT, payload, output_schema=_PROGRAMMER_OUTPUT_SCHEMA)
    try:
        outcome = programmer_outcome.validate_json(result)
    except ValidationError as error:
        reason, path = validation_output_details(error, safe_fields={
            "proposal", "need_context", "status", "code", "required_selectors", "write_targets", "area_id",
            "cardinality", "wrap", "context_requests", "operation", "list_regions", "inspect_html", "inspect_styles",
            "lookup_relationships", "resolve_target", "parent_id", "region_id", "element_id", "selector",
            "properties", "rule_ids", "include_layout", "include_accessible_name", "cursor",
        })
        raise InvalidModelOutput("programmer", reason=reason, stage="generation", path=path) from None
    if isinstance(outcome, ProgrammerProposal):
        scope = page.verified_scope
        area_ids = {area.area_id for area in scope.areas} if scope else set()
        if any(target.area_id not in area_ids for target in outcome.write_targets):
            raise InvalidModelOutput(
                "programmer", reason="invalid_reference", stage="generation", path="proposal.write_targets[].area_id",
            )
    return outcome


def _has_unique_target(html: str, selector: str) -> bool:
    """Check that a proposed action's selector resolves uniquely in the captured HTML."""
    try:
        return len(BeautifulSoup(html, "html.parser").select(selector, limit=2)) == 1
    except (SelectorSyntaxError, NotImplementedError):
        return False


async def _route(state: WorkflowState) -> dict:
    """Ask the Agent for the route and return actions or descriptions immediately."""
    request = state["request"]
    result = await complete(
        "agent", AGENT_PROMPT, request.model_dump_json(exclude_none=True), output_schema=_ROUTE_OUTPUT_SCHEMA,
    )
    try:
        selected = Decision.validate_json(result)
    except ValidationError:
        raise InvalidModelOutput("agent") from None

    if isinstance(selected, AdaptationDecision):
        return {}
    if request.feedback is not None:
        raise InvalidModelOutput("agent")
    if isinstance(selected, ActionDecision) and (
        selected.action is None or not await asyncio.to_thread(
            _has_unique_target, request.snapshot.html, selected.action.selector,
        )
    ):
        raise ServiceError(
            422, "ACTION_TARGET_UNCLEAR", "The requested action did not identify a unique target.",
            "Name the control more specifically and retry with the current page.",
        )
    return {"response": AgentResponse(
        request_id=request.request_id,
        session_id=request.session_id,
        page_version=request.page_version,
        **selected.model_dump(),
    )}


def _after_route(state: WorkflowState) -> str:
    """Finish a direct result or start generating an adaptation."""
    return END if "response" in state else "generate"


async def _generate(state: WorkflowState) -> dict:
    """Ask the Programmer for an adaptation or correction and derive its metadata."""
    request = state["request"]
    previous_proposal = state.get("proposal")
    attempt = state.get("attempt", 0) + 1
    findings = state.get("findings", [])
    payload = json.dumps({
        "request": request.model_dump(mode="json", exclude_none=True),
        "attempt": attempt,
        "latest_proposal": previous_proposal.model_dump() if previous_proposal else None,
        "findings": findings,
    }, ensure_ascii=False)
    try:
        result = await complete("programmer", PROGRAMMER_PROMPT, payload, output_schema=_GENERATED_CODE_OUTPUT_SCHEMA)
        generated = GeneratedCode.model_validate_json(result)
    except (InvalidModelOutput, ValidationError):
        return {
            "attempt": attempt,
            "findings": [
                *findings,
                "Return only JSON with nonempty JavaScript code and a list of required selectors.",
            ],
        }

    proposal = Adaptation(
        version=code_version(generated.code),
        origin=page_origin(request.snapshot.url),
        code=generated.code,
        required_selectors=generated.required_selectors,
    )
    return {"attempt": attempt, "proposal": proposal, "findings": []}


async def _validate(state: WorkflowState) -> dict:
    """Send the current proposal to Validation and keep its findings or checked result."""
    request = state["request"]
    proposal = state["proposal"]
    report = await validate_adaptation(VALIDATION_BASE_URL, ValidationRequest(
        request=request, adaptation=proposal, attempt=state["attempt"],
    ))
    if not report.passed:
        return {"findings": report.findings}
    return {"response": AgentResponse(
        request_id=request.request_id,
        session_id=request.session_id,
        page_version=request.page_version,
        kind="adaptation",
        adaptation=proposal,
    )}


def _next_attempt(state: WorkflowState) -> str:
    """Choose validation, correction, completion or an exhausted-round error."""
    if "response" in state:
        return END
    if not state.get("findings"):
        return "validate"
    if state["attempt"] < MAX_ATTEMPTS:
        return "generate"
    raise ServiceError(
        422, "ATTEMPT_LIMIT", f"No adaptation passed validation after {MAX_ATTEMPTS} attempts.",
        "Retry the request or describe the requested change more specifically.",
    )


flow = StateGraph(WorkflowState)
flow.add_node("route", _route)
flow.add_node("generate", _generate)
flow.add_node("validate", _validate)
flow.add_edge(START, "route")
flow.add_conditional_edges("route", _after_route, [END, "generate"])
flow.add_conditional_edges("generate", _next_attempt, ["validate", "generate"])
flow.add_conditional_edges("validate", _next_attempt, [END, "generate"])
workflow = flow.compile()
