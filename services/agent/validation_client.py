"""Check the Validation service's health and verify adaptation reports over HTTP."""

import asyncio
from uuid import UUID

import httpx
from pydantic import ValidationError

from services.common.context_contracts import ContextRequest, ResolveTarget, ScopedCheckReport, ScopedValidationRequest
from services.common.contracts import CheckReport, Contract, NonEmptyText, ValidationRequest
from services.common.errors import ServiceError
from services.common.settings import VALIDATION_TIMEOUT


class ValidationErrorDetails(Contract):
    """Read the public error details returned by the internal Validation API."""

    code: NonEmptyText
    message: NonEmptyText
    request_id: UUID
    next_action: NonEmptyText


class ValidationErrorResponse(Contract):
    """Read Validation's structured error envelope."""

    error: ValidationErrorDetails


async def validation_is_healthy(base_url: str) -> bool:
    """Use the Validation base URL to request health and return whether it is healthy."""
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.get(f"{base_url.rstrip('/')}/healthz")
            return response.status_code == 200 and response.json() == {"status": "ok"}
    except (httpx.RequestError, httpx.InvalidURL, ValueError):
        return False


async def validation_supports_inspection(base_url: str, expected: dict[str, str | bool]) -> bool:
    """Check the live Validation contract and required capabilities before any proposal."""
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.get(f"{base_url.rstrip('/')}/inspection-capabilities")
            if response.status_code != 200:
                return False
            capabilities = response.json()
            return isinstance(capabilities, dict) and all(capabilities.get(key) == value for key, value in expected.items())
    except (httpx.RequestError, httpx.InvalidURL, ValueError):
        return False


async def _post_validation(base_url: str, path: str, body: bytes, request_id: UUID) -> bytes:
    """Send one Validation request and accept a report or correlated service error."""
    try:
        async with asyncio.timeout(VALIDATION_TIMEOUT), httpx.AsyncClient(timeout=VALIDATION_TIMEOUT) as client:
            response = await client.post(
                f"{base_url.rstrip('/')}/{path}", content=body,
                headers={"Content-Type": "application/json"},
            )
    except (TimeoutError, httpx.TimeoutException):
        raise ServiceError(
            504, "REQUEST_TIMEOUT", "The Validation service timed out.", "Retry the request.",
        ) from None
    except (httpx.RequestError, httpx.InvalidURL):
        raise ServiceError(
            503, "DEPENDENCY_UNAVAILABLE", "The Validation service could not be reached.",
            "Check that Validation is running at VALIDATION_BASE_URL and retry.",
        ) from None

    try:
        if response.status_code == 200:
            return response.content
        elif response.status_code in (413, 502, 503, 504):
            details = ValidationErrorResponse.model_validate_json(response.content).error
            if details.request_id == request_id:
                raise ServiceError(response.status_code, details.code, details.message, details.next_action)
    except ValidationError:
        pass

    raise _invalid_response()


def _invalid_response() -> ServiceError:
    """Report a malformed or uncorrelated Validation response."""
    return ServiceError(
        502, "INVALID_VALIDATION_RESPONSE", "The Validation service returned an unexpected response.",
        "Check the Validation service and retry.",
    )


async def validate_adaptation(base_url: str, proposal: ValidationRequest) -> CheckReport:
    """Send a legacy proposal and verify the report matches the request, version and attempt."""
    request_id = proposal.request.request_id
    body = await _post_validation(
        base_url, "validate", proposal.model_dump_json(exclude_none=True).encode("utf-8"), request_id,
    )
    try:
        report = CheckReport.model_validate_json(body)
    except ValidationError:
        raise _invalid_response() from None
    if (report.request_id, report.version, report.attempt) != (
        request_id, proposal.adaptation.version, proposal.attempt,
    ):
        raise _invalid_response()
    return report


async def validate_scoped_adaptation(base_url: str, proposal: ScopedValidationRequest) -> ScopedCheckReport:
    """Run the pending scoped checks and verify their exact proposal and observation."""
    body = await _post_validation(
        base_url, "validate-context", proposal.model_dump_json(exclude_none=True).encode("utf-8"), proposal.request_id,
    )
    try:
        report = ScopedCheckReport.model_validate_json(body)
    except ValidationError:
        raise _invalid_response() from None
    if (
        (report.request_id, report.session_id, report.document_id, report.page_version, report.version, report.attempt)
        != (
            proposal.request_id, proposal.session_id, proposal.document_id, proposal.page_version,
            proposal.adaptation.version, proposal.attempt,
        )
        or {name for name in ("static", "reviewer") if getattr(report, name) is not None} != set(proposal.checks)
    ):
        raise _invalid_response()
    if isinstance(report.static, ContextRequest) and any(
        not isinstance(operation, ResolveTarget) or operation.cursor is not None
        or operation.selector not in proposal.selectors
        for operation in report.static.context_requests
    ):
        raise _invalid_response()
    return report
