"""Expose health and combine static checks and the Bedrock review for each proposal."""

import asyncio

from fastapi import FastAPI, Request
from pydantic import TypeAdapter, ValidationError

from services.common.bedrock_client import InvalidModelOutput, complete, structured_output_schema, validation_output_details
from services.common.context_contracts import (
    CheckExecutionError, ReviewerOutcome, ReviewerRevision, ReviewerCoverageMismatch, ScopedCheckReport, ScopedValidationRequest,
)
from services.common.contracts import CheckReport, CheckResult, ValidationRequest
from services.common.errors import ServiceError, read_payload, register_error_handlers
from services.common.telemetry import request_trace, span
from services.common.settings import INSPECTION_CAPABILITIES
from services.validation.checks import scoped_static_result, static_findings
from services.validation.prompts import REVIEWER_PROMPT, SCOPED_REVIEWER_PROMPT

validation_api = FastAPI()
register_error_handlers(validation_api)
reviewer_outcome = TypeAdapter(ReviewerOutcome)
_CHECK_OUTPUT_SCHEMA = structured_output_schema(TypeAdapter(CheckResult))
_REVIEWER_OUTPUT_SCHEMA = structured_output_schema(reviewer_outcome, omit_fields={"cursor"})


@validation_api.get("/healthz")
async def health() -> dict[str, str]:
    """Take no inputs, do no external work, and return {"status": "ok"}."""
    return {"status": "ok"}


@validation_api.get("/inspection-capabilities")
async def inspection_capabilities() -> dict[str, str | bool]:
    """Report which inspection and validation contracts this process serves."""
    return INSPECTION_CAPABILITIES


async def review(proposal: ValidationRequest) -> CheckResult:
    """Send the original request and proposal to the Reviewer and parse its verdict."""
    result = await complete(
        "reviewer", REVIEWER_PROMPT, proposal.model_dump_json(exclude_none=True), output_schema=_CHECK_OUTPUT_SCHEMA,
    )
    try:
        return CheckResult.model_validate_json(result)
    except ValidationError:
        raise InvalidModelOutput("reviewer") from None


@validation_api.post("/validate")
async def validate(http_request: Request) -> CheckReport:
    """Check one submitted proposal in parallel and return its combined findings."""
    proposal = await read_payload(http_request, ValidationRequest)
    http_request.state.request_id = proposal.request.request_id
    static, reviewer = await asyncio.gather(
        asyncio.to_thread(static_findings, proposal), review(proposal)
    )
    return CheckReport(
        request_id=proposal.request.request_id,
        version=proposal.adaptation.version,
        attempt=proposal.attempt,
        passed=not static and reviewer.passed,
        findings=static + reviewer.findings,
    )


async def review_scoped(proposal: ScopedValidationRequest) -> ReviewerOutcome:
    """Review exact code under the same verified scope used to derive static membership."""
    result = await complete(
        "reviewer", SCOPED_REVIEWER_PROMPT, proposal.reviewer_input(), output_schema=_REVIEWER_OUTPUT_SCHEMA,
    )
    try:
        return reviewer_outcome.validate_json(result)
    except ValidationError as error:
        reason, path = validation_output_details(error, safe_fields={
            "pass", "needs_revision", "need_context", "status", "findings", "context_requests", "operation",
            "list_regions", "inspect_html", "inspect_styles", "lookup_relationships", "resolve_target", "parent_id",
            "region_id", "element_id", "selector", "properties", "rule_ids", "include_layout",
            "include_accessible_name", "cursor",
        })
        raise InvalidModelOutput("reviewer", reason=reason, stage="review", path=path) from None


@validation_api.post("/validate-context", response_model_exclude_none=True)
async def validate_context(http_request: Request) -> ScopedCheckReport:
    """Run only the requested checks, overlapping static work and Reviewer when both are pending."""
    proposal = await read_payload(http_request, ScopedValidationRequest)
    http_request.state.request_id = proposal.request_id
    checks = {
        "static": lambda: asyncio.to_thread(scoped_static_result, proposal),
        "reviewer": lambda: review_scoped(proposal),
    }
    trace = request_trace.set(str(proposal.request_id))
    try:
        with span("validation", checks=len(proposal.checks)):
            outcomes = await asyncio.gather(*(checks[name]() for name in proposal.checks), return_exceptions=True)
    finally:
        request_trace.reset(trace)
    correction = any(isinstance(outcome, (ReviewerRevision, ReviewerCoverageMismatch)) for outcome in outcomes)
    results = {}
    for name, outcome in zip(proposal.checks, outcomes, strict=True):
        if isinstance(outcome, ServiceError) and correction:
            results[name] = CheckExecutionError(status="check_error")
        elif isinstance(outcome, BaseException):
            raise outcome
        else:
            results[name] = outcome
    return ScopedCheckReport(
        request_id=proposal.request_id,
        session_id=proposal.session_id,
        document_id=proposal.document_id,
        page_version=proposal.page_version,
        version=proposal.adaptation.version,
        attempt=proposal.attempt,
        **results,
    )
