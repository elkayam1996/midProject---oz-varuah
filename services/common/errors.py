"""Build consistent JSON errors and install common FastAPI error handlers."""

import json
import logging
from typing import TypeVar
from uuid import UUID, uuid4

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ValidationError
from starlette.exceptions import HTTPException
from starlette.requests import ClientDisconnect

logger = logging.getLogger(__name__)
Payload = TypeVar("Payload", bound=BaseModel)


class ServiceError(Exception):
    """Carry public details for an expected product or dependency failure."""

    def __init__(self, status_code: int, code: str, message: str, next_action: str):
        """Store the public status, code, explanation and next action."""
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.next_action = next_action


def error_response(
    status_code: int,
    code: str,
    message: str,
    next_action: str,
    *,
    request_id: UUID | None = None,
    headers: dict[str, str] | None = None,
) -> JSONResponse:
    """Return a structured error with the original ID when available."""
    return JSONResponse(
        status_code=status_code,
        content={
            "error": {
                "code": code,
                "message": message,
                "request_id": str(request_id or uuid4()),
                "next_action": next_action,
            }
        },
        headers=headers,
    )


async def read_payload(request: Request, schema: type[Payload]) -> Payload:
    """Read JSON and validate it as the endpoint's request type."""
    body = bytearray()
    try:
        async for chunk in request.stream():
            body.extend(chunk)
        return schema.model_validate_json(body)
    except (ClientDisconnect, ValidationError):
        # A rejected object can still carry a valid outer or nested request ID.
        try:
            value = json.loads(body)
            if isinstance(value, dict):
                value = value.get("request", value)
                if isinstance(value, dict) and isinstance(value.get("request_id"), str):
                    request.state.request_id = UUID(value["request_id"])
        except (ValueError, RecursionError):
            pass
        raise ServiceError(
            422, "INVALID_REQUEST", "The request is invalid.",
            "Check the request fields and retry.",
        ) from None


async def handle_service_error(request: Request, error: ServiceError) -> JSONResponse:
    """Render an expected failure using the request ID recorded by the endpoint."""
    return error_response(
        error.status_code, error.code, error.message, error.next_action,
        request_id=getattr(request.state, "request_id", None),
    )


async def handle_http_error(_request: Request, error: HTTPException) -> JSONResponse:
    """Use the HTTP exception's status and headers to return a structured error."""
    errors = {
        404: ("NOT_FOUND", "The requested endpoint was not found.", "Check the URL."),
        405: (
            "METHOD_NOT_ALLOWED",
            "The endpoint does not support this HTTP method.",
            "Use one of the methods listed in the Allow header.",
        ),
    }
    code, message, next_action = errors.get(
        error.status_code,
        ("HTTP_ERROR", "The service could not process this request.", "Check the request and retry."),
    )
    return error_response(error.status_code, code, message, next_action, headers=error.headers)


async def handle_invalid_request(
    _request: Request, _error: RequestValidationError
) -> JSONResponse:
    """Convert a request validation failure into a structured HTTP 422 response."""
    return error_response(
        422, "INVALID_REQUEST", "The request is invalid.", "Check the request fields and retry."
    )


async def handle_unexpected_error(request: Request, error: Exception) -> JSONResponse:
    """Log the exception and return a generic HTTP 500 response."""
    logger.error("Unexpected service error", exc_info=error)
    return error_response(
        500, "INTERNAL_ERROR", "The service encountered an unexpected error.", "Try again later.",
        request_id=getattr(request.state, "request_id", None),
    )


def register_error_handlers(app: FastAPI) -> None:
    """Install the shared handlers on the given app."""
    app.add_exception_handler(HTTPException, handle_http_error)
    app.add_exception_handler(RequestValidationError, handle_invalid_request)
    app.add_exception_handler(ServiceError, handle_service_error)
    app.add_exception_handler(Exception, handle_unexpected_error)
