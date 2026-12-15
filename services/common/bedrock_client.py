"""Constrain decisions from the configured Bedrock models and classify their failures."""

import asyncio
import json
import logging
import os
from collections.abc import Collection
from functools import lru_cache
from typing import Any, Literal

import boto3
from botocore.config import Config
from botocore.exceptions import (
    BotoCoreError,
    ClientError,
    ConnectionClosedError,
    ConnectTimeoutError,
    ReadTimeoutError,
)
from pydantic import TypeAdapter, ValidationError

from services.common.errors import ServiceError
from services.common.screen_contracts import ScreenImage
from services.common.settings import AWS_REGION, BEDROCK_MODELS, MODEL_TIMEOUT
from services.common.telemetry import span

Role = Literal["agent", "programmer", "reviewer"]
OutputReason = Literal["output_limit", "provider_stop", "invalid_json", "invalid_shape", "invalid_reference"]
_PROVIDER_STOP_REASONS = frozenset({
    "end_turn", "tool_use", "max_tokens", "stop_sequence", "guardrail_intervened", "content_filtered",
    "malformed_model_output", "malformed_tool_use", "model_context_window_exceeded",
})
logger = logging.getLogger(__name__)


def log_invalid_model_output(
    role: Role, *, reason: OutputReason, stage: str, path: str | None = None, provider_stop_reason: str | None = None,
    validation_code: str | None = None,
) -> None:
    """Record an output failure using code-defined stages, safe field paths, and a normalized provider stop."""
    logger.warning(
        "Unusable Bedrock response role=%s stage=%s reason=%s path=%s provider_stop_reason=%s validation_code=%s",
        role, stage, reason, path, provider_stop_reason, validation_code,
    )


class InvalidModelOutput(ServiceError):
    """Represent a model response that cannot be used by its caller."""

    def __init__(
        self,
        role: Role,
        *,
        reason: OutputReason | None = None,
        stage: str = "response",
        path: str | None = None,
        provider_stop_reason: str | None = None,
    ):
        """Keep the public error and log explicit diagnostics using code-defined stages and safe paths."""
        super().__init__(
            502, "INVALID_MODEL_OUTPUT", f"Bedrock returned an unusable {role} response.",
            "Retry or revise the request.",
        )
        self.role = role
        self.reason = reason or "invalid_shape"
        self.stage = stage
        self.path = path
        self.provider_stop_reason = (
            "unknown" if provider_stop_reason is not None and provider_stop_reason not in _PROVIDER_STOP_REASONS
            else provider_stop_reason
        )
        if reason is not None:
            log_invalid_model_output(
                role, reason=reason, stage=stage, path=path, provider_stop_reason=self.provider_stop_reason,
            )


def validation_output_details(
    error: ValidationError, *, safe_fields: Collection[str],
) -> tuple[OutputReason, str | None]:
    """Classify the first Pydantic error and keep only known field names and generic list positions."""
    first = error.errors(include_input=False, include_context=False, include_url=False)[0]
    if first["type"] == "json_invalid":
        return "invalid_json", None

    location = first["loc"]
    if first["type"] == "extra_forbidden":
        # The final location component is the unexpected key supplied by the model.
        location = location[:-1]
    path = []
    for part in location:
        if isinstance(part, int):
            path.append("[]")
        elif part in safe_fields:
            path.append(part)
        else:
            break
    return "invalid_shape", ".".join(path).replace(".[]", "[]") or None


def validation_failure_code(error: ValidationError) -> str:
    """Name a known validator failure without logging rejected values, messages or model JSON."""
    first = error.errors(include_input=False, include_context=True, include_url=False)[0]
    own_errors = {
        'Selected target IDs must be distinct.':'duplicate_targets',
        'Obligation IDs must be distinct.':'duplicate_obligation_ids',
        'Obligation target IDs must be selected original roots.':'obligation_target_mismatch',
        'An action needs exactly one target.':'action_target_count',
        'An action needs an action type.':'action_type_missing',
        'An action cannot include an adaptation factor.':'action_scale_conflict',
        'An adaptation cannot also select a one-time action.':'adaptation_action_conflict',
    }
    if first['type'] == 'value_error':
        return own_errors.get(str(first.get('ctx', {}).get('error')), 'contract_validator')
    safe = {'missing','extra_forbidden','literal_error','string_type','string_pattern_mismatch',
        'float_type','int_type','finite_number','greater_than','list_type','too_short','too_long',
        'json_invalid','union_tag_invalid','union_tag_not_found','model_type','bool_type'}
    return first['type'] if first['type'] in safe else 'invalid_field'


def provider_rejection_category(error: ClientError) -> str:
    """Classify provider diagnostics locally, emitting only a code-defined category."""
    code = error.response.get('Error', {}).get('Code')
    message = str(error.response.get('Error', {}).get('Message', '')).lower()
    if code == 'ValidationException':
        if any(term in message for term in ('too many tokens','too long','token limit','maximum number of tokens',
                                            'context length','context window','input length','input tokens')):
            return 'input_capacity'
        if any(term in message for term in ('schema','structured output','textformat')):
            return 'output_schema'
        if any(term in message for term in ('image','pixels','dimensions')):
            return 'image_input'
        return 'invalid_request'
    if code in {'AccessDeniedException','UnrecognizedClientException','ExpiredTokenException'}:
        return 'access'
    return 'provider_unavailable'


def structured_output_schema(adapter: TypeAdapter, *, omit_fields: Collection[str] = ()) -> str:
    """Serialize a local decision contract for Bedrock, omitting named optional fields."""
    schema = adapter.json_schema()
    definitions = schema.get("$defs", {})

    def project(node: dict) -> dict:
        """Inline local definitions and adapt the schema nodes used by decision contracts."""
        if reference := node.get("$ref"):
            return project(definitions[reference.removeprefix("#/$defs/")])
        projected = {
            key: value for key, value in node.items()
            # Keep bounds in local Pydantic validation; Bedrock's grammar subset rejects them.
            if key not in {"$defs", "discriminator", "oneOf", "title", "maxItems", "minLength", "maxLength",
                           "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "multipleOf"}
            and not (key == "minItems" and value not in (0, 1))
        }
        if "properties" in node:
            required = node.get("required", ())
            projected["properties"] = {
                name: project(child) for name, child in node["properties"].items()
                if name not in omit_fields or name in required
            }
        # The contracts use disjoint discriminator literals, so anyOf suffices.
        if alternatives := node.get("oneOf", node.get("anyOf")):
            projected["anyOf"] = [project(alternative) for alternative in alternatives]
        if "items" in node:
            projected["items"] = project(node["items"])
        return projected

    # Preserve declaration order so the decision field precedes its contents.
    return json.dumps(project(schema), separators=(",", ":"))


@lru_cache(maxsize=1)
def _runtime() -> Any:
    """Create and reuse a Bedrock runtime client with bounded SDK timeouts."""
    return boto3.session.Session().client(
        "bedrock-runtime",
        region_name=AWS_REGION,
        config=Config(
            auth_scheme_preference="httpBearerAuth",
            connect_timeout=3,
            read_timeout=120,
            retries={"total_max_attempts": 1},
            ignore_configured_endpoint_urls=True,
        ),
    )


def _converse(role: Role, prompt: str, payload: str, *, output_schema: str, reasoning: bool = True,
              image: ScreenImage | None = None, images: Collection[ScreenImage] = ()) -> dict:
    """Send a prompt with a required output schema, optional thinking, and default inference."""
    model_id = BEDROCK_MODELS[role]
    options = {}
    # AWS documents low effort for these Claude 5.5 models. Other overrides use their defaults.
    haiku = model_id.endswith("anthropic.claude-haiku-5-5")
    if haiku or model_id.endswith("anthropic.claude-sonnet-5-5"):
        options["additionalModelRequestFields"] = (
            {"thinking": {"type": "adaptive"}, "output_config": {"effort": "low"}} if reasoning
            else {"thinking": {"type": "disabled" if haiku else "between_tools"}}
        )
    content = [{"text": payload}]
    for item in reversed(([image] if image is not None else []) + list(images)):
        content.insert(0, {"image": {"format": item.format, "source": {"bytes": item.decoded()}}})
    return _runtime().converse(
        modelId=model_id,
        system=[{"text": prompt}],
        messages=[{"role": "user", "content": content}],
        outputConfig={
            "textFormat": {"type": "json_schema", "structure": {"jsonSchema": {"schema": output_schema}}},
        },
        **options,
    )


async def complete(role: Role, prompt: str, payload: str, *, output_schema: str, reasoning: bool = True,
                   image: ScreenImage | None = None, images: Collection[ScreenImage] = ()) -> str:
    """Run a bounded structured model call and return only completed text."""
    if not os.getenv("AWS_BEARER_TOKEN_BEDROCK", "").strip():
        raise ServiceError(
            503, "DEPENDENCY_UNAVAILABLE", "The Bedrock API key is missing.",
            "Set AWS_BEARER_TOKEN_BEDROCK in the service environment and restart the service.",
        )
    try:
        with span(f"provider_{role}", input_bytes=len(payload.encode("utf-8"))):
            async with asyncio.timeout(MODEL_TIMEOUT):
                for attempt in range(2):
                    try:
                        with span(f"provider_{role}_attempt", attempt=attempt + 1):
                            response = await asyncio.to_thread(
                                _converse, role, prompt, payload, output_schema=output_schema, reasoning=reasoning,
                                **({"image": image} if image is not None else {}),
                                **({"images": images} if images else {}),
                            )
                        break
                    except (ClientError, ConnectionClosedError) as error:
                        retryable = isinstance(error, ConnectionClosedError) or error.response.get("Error", {}).get("Code") in {
                            "ServiceUnavailableException", "ThrottlingException", "InternalServerException",
                        }
                        if attempt or not retryable:
                            raise
                        await asyncio.sleep(0.2)
    except (TimeoutError, ConnectTimeoutError, ReadTimeoutError):
        raise ServiceError(
            504, "REQUEST_TIMEOUT", f"The Bedrock {role} call timed out.",
            "Retry the request.",
        ) from None
    except ClientError as error:
        code = error.response.get("Error", {}).get("Code")
        status = error.response.get("ResponseMetadata", {}).get("HTTPStatusCode")
        category = provider_rejection_category(error)
        logger.warning("Bedrock request rejected role=%s category=%s input_bytes=%d", role, category,
                       len(payload.encode('utf-8')))
        if status in (408, 504) or code == "ModelTimeoutException":
            raise ServiceError(
                504, "REQUEST_TIMEOUT", f"The Bedrock {role} call timed out.",
                "Retry the request.",
            ) from None
        if category in {'input_capacity','output_schema','image_input','invalid_request'}:
            messages = {'input_capacity':'The selected page context exceeded the model input capacity.',
                'output_schema':'The provider rejected the service output contract.',
                'image_input':'The provider rejected the supplied image format or dimensions.',
                'invalid_request':'The provider rejected the request format.'}
            raise ServiceError(503, 'PROVIDER_REQUEST_REJECTED', messages[category],
                'Keep the current preview; retry after the service context or contract is corrected.') from None
        if status in (400, 401, 403, 404):
            raise ServiceError(
                503, "DEPENDENCY_UNAVAILABLE", f"Bedrock rejected the configured {role} request.",
                "Check the API key, AWS Region, model access and model support for Structured Outputs.",
            ) from None
        raise ServiceError(
            503, "DEPENDENCY_UNAVAILABLE", f"The Bedrock {role} model is unavailable.",
            "Retry the request in a moment.",
        ) from None
    except BotoCoreError:
        raise ServiceError(
            503, "DEPENDENCY_UNAVAILABLE", f"The service could not connect to Bedrock for the {role} call.",
            "Check the AWS Region and network connection, then retry.",
        ) from None

    stop_reason = response.get("stopReason")
    if stop_reason != "end_turn":
        reason = "output_limit" if stop_reason == "max_tokens" else "provider_stop"
        raise InvalidModelOutput(
            role, reason=reason, stage="completion",
            provider_stop_reason=stop_reason if isinstance(stop_reason, str) else "unknown",
        )

    message = response.get("output", {}).get("message", {})
    text = "".join(block.get("text", "") for block in message.get("content", []))
    if not text.strip():
        raise InvalidModelOutput(role, reason="invalid_shape", stage="completion", provider_stop_reason="end_turn")
    return text
