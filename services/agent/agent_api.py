"""Expose Agent health, readiness and accessibility requests."""

import asyncio
from contextlib import asynccontextmanager
from uuid import UUID

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, Response

from services.agent.context_workflow import InspectionWorkflow
from services.agent.quick_workflow import answer_quick
from services.agent.validation_client import validation_is_healthy, validation_supports_inspection
from services.common.context_contracts import ClarificationAnswerRequest, ContinueInspectionRequest, InspectionReply, StartInspectionRequest, ScreenTargetsRequest, EffectReceiptRequest
from services.common.errors import (
    ServiceError, error_response, read_payload, register_error_handlers,
)
from services.common.quick_contracts import QuickReply, QuickRequest
from services.common.settings import INSPECTION_CAPABILITIES, QUICK_TIMEOUT, REQUEST_TIMEOUT, VALIDATION_BASE_URL

agent_api = FastAPI()
register_error_handlers(agent_api)
inspection_workflow = InspectionWorkflow(generate_adaptations=True, complete_direct_requests=True)


@agent_api.get("/healthz")
async def health() -> dict[str, str]:
    """Take no inputs or external calls and return the Agent's health status."""
    return {"status": "ok"}


@agent_api.get("/readyz")
async def readiness() -> JSONResponse:
    """Take no inputs, check Validation over HTTP, and return readiness or an error."""
    if await validation_is_healthy(VALIDATION_BASE_URL):
        return JSONResponse({"status": "ready"})

    return error_response(
        503,
        "DEPENDENCY_UNAVAILABLE",
        "The Validation service did not report healthy.",
        "Check that the Validation service is running at VALIDATION_BASE_URL, then retry.",
    )


@agent_api.get("/inspection-capabilities")
async def inspection_capabilities(verified_focus: bool = False) -> JSONResponse:
    """Allow the panel to verify the current Agent and Validation contracts without sharing page data."""
    if await validation_supports_inspection(VALIDATION_BASE_URL, INSPECTION_CAPABILITIES):
        capabilities = {**INSPECTION_CAPABILITIES, "verified_focus": True, "resumable_clarifications": True,
            "screen_observation_v1": True, "full_page_observation_v1": True, "effect_coverage_v1": True,
            "quick_requests_v1": True, "conversation_v1": True} if verified_focus else INSPECTION_CAPABILITIES
        return JSONResponse(capabilities)
    return error_response(
        503,
        "INCOMPATIBLE_VALIDATION",
        "The Validator is unavailable or serves an older inspection contract.",
        "Start or restart the Validation service from the current project and select Send again.",
    )


@asynccontextmanager
async def _inspection_timeout():
    """Bound inspection payload reads and graph execution using the Agent's request timeout."""
    try:
        async with asyncio.timeout(REQUEST_TIMEOUT):
            yield
    except TimeoutError:
        raise ServiceError(
            504, "REQUEST_TIMEOUT", "The Agent request timed out.", "Start a new inspection.",
        ) from None


@agent_api.post("/quick-requests", response_model_exclude_none=True)
async def quick_request(http_request: Request) -> QuickReply:
    """Read one quick request and return the checked choice. Nothing is kept afterwards."""
    try:
        async with asyncio.timeout(QUICK_TIMEOUT):
            request = await read_payload(http_request, QuickRequest)
            http_request.state.request_id = request.request_id
            return await answer_quick(request)
    except TimeoutError:
        raise ServiceError(
            504, "REQUEST_TIMEOUT", "The quick answer took too long.", "The full request is sent instead.",
        ) from None


@agent_api.post("/inspection-requests", response_model_exclude_none=True)
async def start_inspection(http_request: Request) -> InspectionReply:
    """Read an overview and return the first inspection batch or a terminal reply."""
    async with _inspection_timeout():
        request = await read_payload(http_request, StartInspectionRequest)
        http_request.state.request_id = request.request_id
        return await inspection_workflow.start(request)


@agent_api.post("/inspection-requests/{request_id}/context", response_model_exclude_none=True)
async def resume_inspection(request_id: UUID, http_request: Request) -> InspectionReply:
    """Resume the pending inspection with correlated browser evidence."""
    http_request.state.request_id = request_id
    async with _inspection_timeout():
        request = await read_payload(http_request, ContinueInspectionRequest)
        return await inspection_workflow.resume(request_id, request)


@agent_api.post("/inspection-requests/{request_id}/screen-targets", response_model_exclude_none=True)
async def bind_screen_targets(request_id: UUID, http_request: Request) -> InspectionReply:
    """Resume the original request with Chrome's exact selected nodes and implementation evidence."""
    http_request.state.request_id = request_id
    async with _inspection_timeout():
        request = await read_payload(http_request, ScreenTargetsRequest)
        return await inspection_workflow.bind_screen_targets(request_id, request)


@agent_api.delete("/inspection-requests/{request_id}", status_code=204)
async def cancel_inspection(request_id: UUID, session_id: UUID, http_request: Request) -> Response:
    """Cancel pending work for the supplied session ID query parameter and request ID."""
    http_request.state.request_id = request_id
    inspection_workflow.cancel(request_id, session_id)
    return Response(status_code=204)


@agent_api.post('/inspection-requests/{request_id}/effect-receipt', response_model_exclude_none=True)
async def receive_effect_receipt(request_id: UUID, http_request: Request) -> InspectionReply:
    """Resume the original reviewed artifact once from independently measured Preview effects."""
    http_request.state.request_id = request_id
    async with _inspection_timeout():
        request = await read_payload(http_request, EffectReceiptRequest)
        return await inspection_workflow.receive_effect_receipt(request_id, request)


@agent_api.post("/inspection-requests/{request_id}/answer", response_model_exclude_none=True)
async def answer_inspection(request_id: UUID, http_request: Request) -> InspectionReply:
    """Resume a server-owned clarification without replacing its original page evidence."""
    http_request.state.request_id = request_id
    async with _inspection_timeout():
        answer = await read_payload(http_request, ClarificationAnswerRequest)
        return await inspection_workflow.answer(request_id, answer)
