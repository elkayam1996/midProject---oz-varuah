"""Define the shared JSON contracts and derive adaptation scope and version."""

import json
from decimal import Decimal
from hashlib import sha256
from typing import Annotated, Literal, Self
from urllib.parse import urlsplit
from uuid import UUID, uuid4

from pydantic import (
    AnyHttpUrl,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    TypeAdapter,
    field_validator,
    model_validator,
)

from services.common.settings import MAX_ATTEMPTS

NonEmptyText = Annotated[str, StringConstraints(pattern=r"\S")]
Attempt = Annotated[int, Field(ge=1, le=MAX_ATTEMPTS)]
Version = Annotated[str, StringConstraints(pattern=r"^[0-9a-f]{64}$")]
ResultKind = Literal["adaptation", "action", "description"]
TextScaleFactor = Annotated[float, Field(gt=0, allow_inf_nan=False)]
HTTP_URL = TypeAdapter(AnyHttpUrl)


def page_origin(url: str) -> str:
    """Derive the canonical HTTP(S) origin from a page URL."""
    parsed = urlsplit(str(HTTP_URL.validate_python(url)))
    if parsed.username is not None or parsed.password is not None:
        raise ValueError("Page URLs must not include credentials.")
    return f"{parsed.scheme}://{parsed.netloc}"


def code_version(code: str) -> str:
    """Return the SHA-256 digest of the original UTF-8 JavaScript."""
    return sha256(code.encode("utf-8")).hexdigest()


class Contract(BaseModel):
    """Reject unknown fields and implicit type conversions."""

    model_config = ConfigDict(extra="forbid", strict=True)


class Scope(Contract):
    """Identify a global, site or page instruction's scope."""

    kind: Literal["all", "site", "page"]
    key: str

    @model_validator(mode="after")
    def check_key(self) -> Self:
        """Check that site keys are origins and page keys exclude fragments."""
        if self.kind == "site" and self.key != page_origin(self.key):
            raise ValueError("Site scope requires an exact origin.")
        if self.kind == "page":
            page_origin(self.key)
            if "#" in self.key:
                raise ValueError("Page scope must not include a fragment.")
        return self


class Instruction(Contract):
    """Represent a saved preference with its revision and scope."""

    id: NonEmptyText
    revision: Annotated[int, Field(ge=0)]
    text: NonEmptyText
    scope: Scope


class Asset(Contract):
    """Carry one captured stylesheet or script with its associated URL."""

    url: str
    text: str


class PageSnapshot(Contract):
    """Carry the complete HTML, CSS and required JavaScript of the current page."""

    url: str
    html: NonEmptyText
    css: list[Asset]
    javascript: list[Asset]

    @field_validator("url")
    @classmethod
    def check_url(cls, url: str) -> str:
        """Check the page URL without changing its original text."""
        page_origin(url)
        return url


class TextScale(Contract):
    """Describe the reviewed operation and exact browser-issued targets for a measured preview."""

    factor: TextScaleFactor
    selector: NonEmptyText
    element_ids: Annotated[list[NonEmptyText], Field(min_length=1)]
    wrap: bool

    @model_validator(mode="after")
    def check_distinct_targets(self) -> Self:
        """Reject duplicated target IDs in the reviewed operation."""
        if len(self.element_ids) != len(set(self.element_ids)):
            raise ValueError("Text scale targets must be distinct.")
        return self


def adaptation_version(
    code: str, origin: str, required_selectors: list[str], text_scale: TextScale | None = None,
) -> str:
    """Hash the measured operation with its code and prerequisites, preserving legacy code hashes."""
    if text_scale is None:
        return code_version(code)
    # Match JSON.stringify's decimal/exponent thresholds for any supported positive factor.
    # Python otherwise writes 2.0, 1e-07 and very large integers differently from Chrome.
    factor = float(text_scale.factor)
    if 1e-6 <= factor < 1e21:
        number = format(Decimal(repr(factor)), "f")
        if "." in number:
            number = number.rstrip("0").rstrip(".")
    else:
        mantissa, exponent = repr(factor).split("e")
        mantissa = mantissa.removesuffix(".0")
        number = f"{mantissa}e{int(exponent):+d}"
    before = json.dumps([code, origin, required_selectors], ensure_ascii=False, separators=(",", ":"))
    after = json.dumps([text_scale.selector, text_scale.element_ids, text_scale.wrap], ensure_ascii=False, separators=(",", ":"))
    return code_version(before[:-1] + "," + number + "," + after[1:])


class Adaptation(Contract):
    """Bind proposed code to its origin, version and required DOM elements."""

    version: Version
    origin: NonEmptyText
    code: NonEmptyText
    required_selectors: list[NonEmptyText]
    text_scale: TextScale | None = Field(default=None, exclude_if=lambda value: value is None)


class Action(Contract):
    """Request one built-in browser action against a CSS selector."""

    type: Literal["click", "focus"]
    selector: NonEmptyText


class AgentRequest(Contract):
    """Carry a user request, its original snapshot and optional revision context."""

    request_id: UUID = Field(default_factory=uuid4)
    session_id: UUID = Field(default_factory=uuid4)
    page_version: NonEmptyText = Field(default_factory=lambda: f"{uuid4()}:0")
    snapshot: PageSnapshot
    instructions: list[Instruction]
    text: NonEmptyText
    previous: Adaptation | None = None
    feedback: NonEmptyText | None = None

    @model_validator(mode="after")
    def check_feedback(self) -> Self:
        """Require a prior adaptation when feedback is supplied."""
        if self.feedback is not None and self.previous is None:
            raise ValueError("Feedback requires a previous adaptation.")
        return self


class RequestIdentity(Contract):
    """Correlate backend messages with the original request and observation."""

    request_id: UUID
    session_id: UUID
    page_version: NonEmptyText


class AgentResponse(RequestIdentity):
    """Return the result matching the selected kind and the original request IDs."""

    kind: ResultKind
    adaptation: Adaptation | None = None
    action: Action | None = None
    description: NonEmptyText | None = None

    @model_validator(mode="after")
    def check_result(self) -> Self:
        """Require exactly one result field and match it to the selected kind."""
        results = [kind for kind in ("adaptation", "action", "description") if getattr(self, kind) is not None]
        if results != [self.kind]:
            raise ValueError("The result must match its kind.")
        return self


class ValidationRequest(Contract):
    """Carry the original request and the current adaptation attempt."""

    request: AgentRequest
    adaptation: Adaptation
    attempt: Attempt


class CheckResult(Contract):
    """Carry a pass or fail decision with findings when a check fails."""

    passed: bool
    findings: list[NonEmptyText]

    @model_validator(mode="after")
    def check_findings(self) -> Self:
        """Reject a pass with findings or a failure without findings."""
        if self.passed == bool(self.findings):
            raise ValueError("Only a failed check report contains findings.")
        return self


class CheckReport(CheckResult):
    """Bind a check result to one adaptation attempt."""

    request_id: UUID
    version: Version
    attempt: Attempt
