"""Define the versioned, read-only context exchange and model outcomes."""

from collections import Counter
from typing import Annotated, Literal, Self
from uuid import UUID, uuid4

from pydantic import ConfigDict, Field, field_validator, model_validator

from services.common.contracts import (
    Adaptation,
    AgentResponse,
    Attempt,
    Contract,
    Instruction,
    NonEmptyText,
    RequestIdentity,
    ResultKind,
    TextScaleFactor,
    Version,
    page_origin,
)

from services.common.screen_contracts import (DescriptionLine, ScreenObservation, ScreenTargetBinding, ScreenChoice,
    ScreenImage, ScreenRect, RequestedObligation, VisibleElement, EffectReceipt)
from services.common.model_context import scoped_model_payload

# These identifiers are opaque. The workflow verifies issuance and observation ownership.
RegionRef = NonEmptyText
ElementRef = NonEmptyText
StylesheetRef = NonEmptyText
RuleRef = NonEmptyText
Scope = Literal["selected_regions", "page_wide"]
ProtocolVersion = Literal["context-v1"]
CssState = Literal["active", "inactive", "unknown"]


class Observation(Contract):
    """Identify the document and observation that issued the references."""

    document_id: NonEmptyText
    page_version: NonEmptyText


class UnavailableRegion(Contract):
    """Identify an inaccessible region and explain what could not be inspected."""

    region_id: RegionRef
    reason: NonEmptyText


class Coverage(Contract):
    """Record the regions covered, pending, or unavailable for this evidence."""

    covered: list[RegionRef]
    pending: list[RegionRef]
    unavailable: list[UnavailableRegion]

    @model_validator(mode="after")
    def check_partition(self) -> Self:
        """Require each reported region to appear once across the three states."""
        region_ids = self.covered + self.pending + [item.region_id for item in self.unavailable]
        if len(region_ids) != len(set(region_ids)):
            raise ValueError("Coverage must assign each region to exactly one state.")
        return self


class HeadingSummary(Contract):
    """Describe a heading attached to a region."""

    element_id: ElementRef
    label: NonEmptyText | None = None
    hidden: bool
    role: NonEmptyText | None = None
    owner_region_id: RegionRef | None = None


class ControlSummary(Contract):
    """Describe a control and its relationships without carrying input values."""

    element_id: ElementRef
    tag: NonEmptyText
    label: NonEmptyText | None = None
    hidden: bool
    control_type: NonEmptyText | None = None
    label_ids: list[ElementRef]
    disabled: bool
    checked: bool
    expanded: bool | None = None
    role: NonEmptyText | None = None
    owner_region_id: RegionRef | None = None


class RegionSummary(Contract):
    """Expose a region, its root element, and its place in the page map."""

    region_id: RegionRef
    element_id: ElementRef
    parent_id: RegionRef | None = None
    label: NonEmptyText | None = None
    element_count: Annotated[int, Field(ge=0)]
    tag: NonEmptyText | None = None
    hidden: bool | None = None
    child_region_count: Annotated[int, Field(ge=0)] | None = None
    control_count: Annotated[int, Field(ge=0)] | None = None
    region_kind: Literal["document", "semantic", "inferred"] | None = None
    authored_role: NonEmptyText | None = None
    headings: list[HeadingSummary] = Field(default_factory=list)
    controls: list[ControlSummary] = Field(default_factory=list)


class StylesheetSummary(Contract):
    """Identify a source and the stylesheet that imported it, when applicable."""

    stylesheet_id: StylesheetRef
    source_kind: Literal["external", "inline", "adopted"]
    url: NonEmptyText | None = None
    parent_stylesheet_id: StylesheetRef | None = None
    enclosing_rules: list[NonEmptyText] = Field(default_factory=list)
    condition_state: CssState | None = None


class ReadableStylesheet(StylesheetSummary):
    """Record how declarations were acquired and any source-specific limits."""

    acquisition: Literal["cssom", "fetched_text"]
    limitations: list[NonEmptyText] = Field(default_factory=list)


class UnavailableStylesheet(StylesheetSummary):
    """Identify a stylesheet whose source could not be inspected."""

    unavailable_reason: NonEmptyText


class Viewport(Contract):
    """Record the viewport dimensions in CSS pixels at capture time."""

    width: Annotated[int, Field(ge=0)]
    height: Annotated[int, Field(ge=0)]
    scroll_x: float | None = None
    scroll_y: float | None = None
    visual_width: Annotated[float, Field(ge=0)] | None = None
    visual_height: Annotated[float, Field(ge=0)] | None = None
    visual_offset_x: float | None = None
    visual_offset_y: float | None = None
    visual_scale: Annotated[float, Field(gt=0)] | None = None


class TextCandidate(Contract):
    """Record one browser-ranked text target hint for read-only planning."""

    selector: Annotated[NonEmptyText, Field(max_length=500)]
    label: Annotated[NonEmptyText, Field(max_length=120)]
    kind: Literal["heading", "summary", "selected"]


class ControlCandidate(Contract):
    """Report one browser-observed name, role and exact selector for planning focus."""

    element_id: ElementRef
    label: Annotated[NonEmptyText, Field(max_length=120)]
    role: Annotated[NonEmptyText, Field(max_length=100)]
    selector: Annotated[NonEmptyText, Field(max_length=500)]
    location: Annotated[NonEmptyText, Field(max_length=120)] | None = None


class PageOverview(Observation):
    """Send the compact maps, their coverage and an optional listing cursor."""

    url: str
    viewport: Viewport
    focused_element_id: ElementRef | None = None
    regions: list[RegionSummary]
    stylesheets: list[ReadableStylesheet | UnavailableStylesheet]
    coverage: Coverage
    next_cursor: NonEmptyText | None = None
    text_candidates: Annotated[list[TextCandidate], Field(max_length=10)] = Field(default_factory=list)
    control_candidates: Annotated[list[ControlCandidate], Field(max_length=40)] = Field(
        default_factory=list, exclude_if=lambda candidates: not candidates,
    )

    @field_validator("url")
    @classmethod
    def check_url(cls, url: str) -> str:
        """Validate the page URL and return its original text."""
        page_origin(url)
        return url

class ListRegions(Contract):
    """List root or child regions, optionally resuming a previous listing."""

    operation: Literal["list_regions"]
    parent_id: RegionRef | None = None
    cursor: NonEmptyText | None = None


class InspectHtml(Contract):
    """Read redacted markup for one issued region, optionally using a cursor."""

    operation: Literal["inspect_html"]
    region_id: RegionRef
    cursor: NonEmptyText | None = None


class InspectStyles(Contract):
    """Read styles and optionally layout for an issued element and its ancestors."""

    operation: Literal["inspect_styles"]
    element_id: ElementRef
    properties: list[NonEmptyText] = Field(default_factory=list)
    rule_ids: list[RuleRef] = Field(default_factory=list)
    include_layout: bool = False
    cursor: NonEmptyText | None = None


class LookupRelationships(Contract):
    """Find related elements from one issued element."""

    operation: Literal["lookup_relationships"]
    element_id: ElementRef
    include_accessible_name: bool = False
    cursor: NonEmptyText | None = None


class ResolveTarget(Contract):
    """Query a selector in the observed document without executing an action."""

    operation: Literal["resolve_target"]
    selector: NonEmptyText
    cursor: NonEmptyText | None = None


class FindByRole(Contract):
    """Find live elements with the requested role and accessible name."""

    operation: Literal["find_by_role"]
    role: NonEmptyText
    name: NonEmptyText
    cursor: NonEmptyText | None = None


InspectionRequest = Annotated[
    ListRegions | InspectHtml | InspectStyles | LookupRelationships | ResolveTarget | FindByRole,
    Field(discriminator="operation"),
]


class RegionEvidence(Contract):
    """Return the region summaries listed by the inspection."""

    operation: Literal["list_regions"]
    regions: list[RegionSummary]


class HtmlEvidence(Contract):
    """Return redacted markup and issued elements, starting with the inspected root on the first page."""

    operation: Literal["inspect_html"]
    html: NonEmptyText
    element_ids: list[ElementRef]


class CssDeclaration(Contract):
    """Preserve a property's source value and CSS priority."""

    property: NonEmptyText
    value: str
    important: bool
    variable_names: list[NonEmptyText] = Field(default_factory=list)


class CssCondition(Contract):
    """Associate an enclosing condition with its observed applicability."""

    text: NonEmptyText
    state: CssState


class CssRule(Contract):
    """Carry ordered source text or a labeled reconstruction of selected declarations."""

    rule_id: RuleRef
    stylesheet_id: StylesheetRef
    css_text: NonEmptyText
    source_order: Annotated[int, Field(ge=0)]
    enclosing_rules: list[NonEmptyText]
    declarations: list[CssDeclaration]
    variable_names: list[NonEmptyText] = Field(default_factory=list)
    conditions: list[CssCondition] = Field(default_factory=list)
    condition_state: CssState | None = None
    structural_kind: Literal["layer_order"] | None = None
    selector: NonEmptyText | None = None
    projected: bool = False


class LayoutBounds(Contract):
    """Report an element's viewport-relative bounding rectangle in CSS pixels."""

    x: Annotated[float, Field(allow_inf_nan=False)]
    y: Annotated[float, Field(allow_inf_nan=False)]
    width: Annotated[float, Field(ge=0, allow_inf_nan=False)]
    height: Annotated[float, Field(ge=0, allow_inf_nan=False)]


class ElementStyles(Contract):
    """Associate candidate rules, inline styles and captured layout with an element."""

    element_id: ElementRef
    candidate_rule_ids: list[RuleRef]
    inline: list[CssDeclaration]
    bounds: LayoutBounds | None = None
    inline_variable_names: list[NonEmptyText] = Field(default_factory=list)
    inactive_rule_ids: list[RuleRef] = Field(default_factory=list)
    unknown_rule_ids: list[RuleRef] = Field(default_factory=list)


class StyleEvidence(Contract):
    """Return computed values and the available source and dependency evidence."""

    operation: Literal["inspect_styles"]
    computed: dict[NonEmptyText, str]
    elements: list[ElementStyles]
    rules: list[CssRule]
    dependency_rule_ids: list[RuleRef]
    unresolved_selector_rule_ids: list[RuleRef] = Field(default_factory=list)
    stylesheets: list[ReadableStylesheet]
    unavailable_sources: list[UnavailableStylesheet]
    limitations: list[NonEmptyText]


class ElementRelationship(Contract):
    """Identify a related element, including hidden or unnamed elements."""

    kind: Literal["ancestor", "label", "description", "controls", "controlled_by"]
    element_id: ElementRef
    hidden: bool
    label: NonEmptyText | None = None


class NamedControl(Contract):
    """Report a safe name from supported DOM evidence."""

    status: Literal["named"]
    value: NonEmptyText


class UnnamedControl(Contract):
    """Report a supported computation that yielded no name."""

    status: Literal["unnamed"]


class UnknownControlName(Contract):
    """Explain why the browser-side computation was inconclusive."""

    status: Literal["unknown"]
    reason: NonEmptyText


AccessibleNameEvidence = Annotated[
    NamedControl | UnnamedControl | UnknownControlName,
    Field(discriminator="status"),
]


class RelationshipEvidence(Contract):
    """Return the relationships found for the requested element."""

    operation: Literal["lookup_relationships"]
    relationships: list[ElementRelationship]
    accessible_name: AccessibleNameEvidence | None = None


class ElementMatches(Contract):
    """Identify the live elements matched by a browser lookup and their known owners."""

    element_ids: list[ElementRef]
    owner_region_ids: dict[ElementRef, RegionRef] | None = None

    @model_validator(mode="after")
    def check_owner_keys(self) -> Self:
        """Require a supplied owner map to contain exactly the matched elements."""
        if self.owner_region_ids is not None and self.owner_region_ids.keys() != set(self.element_ids):
            raise ValueError("Owner mapping keys must match the lookup's element IDs.")
        return self


class TargetSummary(Contract):
    """Summarize a group of matching tags and its semantic neighborhood without paragraph text."""

    owner_region_id: RegionRef
    tag: Annotated[NonEmptyText, Field(max_length=100)]
    count: Annotated[int, Field(gt=0)]
    context_tag: Annotated[NonEmptyText, Field(max_length=100)] | None = None
    context_label: Annotated[NonEmptyText, Field(max_length=100)] | None = None
    owner_label: Annotated[NonEmptyText, Field(max_length=100)] | None = None


class TargetEvidence(ElementMatches):
    """Return the elements matched by an exact DOM selector."""

    operation: Literal["resolve_target"]
    target_summaries: list[TargetSummary] | None = None
    ancestor_element_ids: dict[ElementRef, list[ElementRef]] | None = None

    def within(self, element_id: str, roots: set[str], *, descendants: bool = False) -> bool | None:
        """Classify a live match against selected roots using browser-observed ancestry."""
        if element_id in roots:
            return True
        if not descendants:
            return False
        if self.ancestor_element_ids is None or element_id not in self.ancestor_element_ids:
            return None
        return bool(roots.intersection(self.ancestor_element_ids[element_id]))

    @model_validator(mode="after")
    def check_ancestors(self) -> Self:
        """Keep ancestry correlated to every live match without repeated or self ancestors."""
        if self.ancestor_element_ids is not None and (
            self.ancestor_element_ids.keys() != set(self.element_ids)
            or any(ref in ancestors or len(ancestors) != len(set(ancestors))
                   for ref, ancestors in self.ancestor_element_ids.items())
        ):
            raise ValueError("Target ancestry must describe each match's distinct parent chain.")
        return self

    @property
    def summaries_cover_targets(self) -> bool:
        """Tell whether the bounded groups describe every exact query match."""
        return self.target_summaries is not None and sum(group.count for group in self.target_summaries) == len(self.element_ids)

    @model_validator(mode="after")
    def check_summary_counts(self) -> Self:
        """Accept bounded, unique groups only for observed owners and within their match counts."""
        if not self.target_summaries:
            return self
        groups = {(group.owner_region_id, group.tag) for group in self.target_summaries}
        if len(groups) != len(self.target_summaries):
            raise ValueError("Target summary tag groups must be distinct within each owner.")
        counted = Counter()
        for group in self.target_summaries:
            counted[group.owner_region_id] += group.count
        if counted - Counter((self.owner_region_ids or {}).values()):
            raise ValueError("Target summary counts must describe observed matches in their exact owning regions.")
        return self


class RoleMatchEvidence(ElementMatches):
    """Return the elements matched by role and name for target discovery."""

    operation: Literal["find_by_role"]
    owner_region_ids: dict[ElementRef, RegionRef]


InspectionEvidence = Annotated[
    RegionEvidence | HtmlEvidence | StyleEvidence | RelationshipEvidence | TargetEvidence | RoleMatchEvidence,
    Field(discriminator="operation"),
]


class InspectionResult(Observation):
    """Bind one requested inspection to its evidence, coverage, and next page."""

    request: InspectionRequest
    status: Literal["complete", "partial", "unavailable"]
    coverage: Coverage
    evidence: InspectionEvidence | None = None
    next_cursor: NonEmptyText | None = None

    @model_validator(mode="after")
    def check_evidence(self) -> Self:
        """Match evidence to its operation, coverage, status, and paging."""
        if self.evidence is not None and self.evidence.operation != self.request.operation:
            raise ValueError("Evidence must match the requested operation.")
        if isinstance(self.evidence, RelationshipEvidence) and isinstance(self.request, LookupRelationships):
            if (self.evidence.accessible_name is not None) != self.request.include_accessible_name:
                raise ValueError("Accessible-name evidence must match the relationship opt-in.")
        if isinstance(self.evidence, ElementMatches) and self.evidence.owner_region_ids is not None:
            if not set(self.evidence.owner_region_ids.values()).issubset(self.coverage.covered):
                raise ValueError("Every lookup match owner must appear in covered regions.")
        if self.status == "complete":
            if self.evidence is None or self.coverage.pending or self.coverage.unavailable:
                raise ValueError("Complete inspection requires evidence without coverage gaps.")
            if isinstance(self.request, InspectHtml) and self.request.region_id not in self.coverage.covered:
                raise ValueError("Complete HTML inspection must cover its requested region.")
            if isinstance(self.evidence, StyleEvidence) and (
                self.evidence.unavailable_sources
                or self.evidence.limitations
                or any(source.limitations for source in self.evidence.stylesheets)
            ):
                raise ValueError("Complete style inspection cannot have source gaps or limitations.")
        elif self.status == "partial":
            has_gap = bool(self.coverage.pending or self.coverage.unavailable)
            if not (self.coverage.covered or has_gap):
                raise ValueError("Partial inspection must report coverage for at least one region.")
            if self.evidence is None or (not has_gap and self.next_cursor is None):
                raise ValueError("Partial inspection requires evidence and a coverage gap or cursor.")
        elif self.evidence is not None or self.coverage.covered or not self.coverage.unavailable:
            raise ValueError("Unavailable inspection requires unavailable coverage and no inspected evidence.")

        if self.next_cursor is not None and self.status != "partial":
            raise ValueError("A continuation cursor requires a partial result.")
        return self


class EvidenceView(Observation):
    """Project the inspections a role needs from one document observation."""

    results: list[InspectionResult]

    @model_validator(mode="after")
    def check_observation(self) -> Self:
        """Reject evidence from another document or observation version."""
        if any(
            result.document_id != self.document_id or result.page_version != self.page_version
            for result in self.results
        ):
            raise ValueError("Every result must match its evidence bundle's observation.")
        return self


class EvidenceBundle(EvidenceView):
    """Require a browser inspection or an ephemeral readable detail image."""

    results: list[InspectionResult]
    screen_images: Annotated[list[ScreenImage], Field(max_length=4, exclude=True)] = Field(default_factory=list)

    @model_validator(mode='after')
    def check_nonempty(self) -> Self:
        """Permit image-only discovery without accepting an empty ordinary continuation."""
        if not self.results and not self.screen_images:
            raise ValueError('An evidence bundle requires inspection results or a detail image.')
        return self


def target_query_complete(result: InspectionResult) -> bool:
    """Recognize top-level light-DOM selector results, including explicit frame and shadow gaps."""
    if result.status == "complete":
        return True
    if result.status != "partial" or result.next_cursor is not None or result.coverage.pending:
        return False
    # A top-document selector cannot cross these roots. The gaps still describe
    # evidence unavailable outside the DOM in which the live query ran.
    boundary_reasons = {
        "Frame contents are outside this top-document map.",
        "Shadow trees are outside this light-DOM map. Boundary detection depends on available browser APIs.",
    }
    return bool(result.coverage.unavailable) and all(
        gap.reason in boundary_reasons
        and (gap.region_id == f"{result.document_id}:shadow" or gap.region_id.endswith(":boundary"))
        for gap in result.coverage.unavailable
    )


class SupportingLayout(Contract):
    """Identify nearby areas needed for reflow and interactions to preserve there."""

    region_ids: list[RegionRef]
    element_ids: list[ElementRef]
    purpose: NonEmptyText
    preserved_interactions: list[NonEmptyText]

    @model_validator(mode="after")
    def check_targets(self) -> Self:
        """Require an observed reference for the supporting area."""
        if not (self.region_ids or self.element_ids):
            raise ValueError("Supporting layout requires a region or element reference.")
        return self


class ExcludedRegion(Contract):
    """Explain why an observed page-wide candidate is outside the requested work."""

    region_id: RegionRef
    reason: NonEmptyText


class ScopePlan(Contract):
    """Describe the intended result, relevant targets, inspections and checks."""

    status: Literal["plan"]
    kind: ResultKind
    scope: Scope
    region_ids: list[RegionRef]
    element_ids: list[ElementRef]
    context_requests: list[InspectionRequest]
    expected_outcomes: list[NonEmptyText]
    target_selector: NonEmptyText | None = None
    text_scale: TextScaleFactor | None = None
    obligations: list[RequestedObligation] = Field(default_factory=list)
    supporting_layout: list[SupportingLayout] = Field(default_factory=list)
    excluded_regions: list[ExcludedRegion] = Field(default_factory=list)
    requires_layout: bool = False
    # Older plans may still send this field. Style readiness uses each inspection's explicit options.
    requires_complete_style_sources: bool = Field(default=False, exclude=True)

    @model_validator(mode="after")
    def check_targets(self) -> Self:
        """Keep selector targets explicit and accept exclusions for regional page-wide adaptations."""
        if self.target_selector is not None and (
            self.kind != "adaptation" or self.region_ids or self.element_ids or self.excluded_regions
        ):
            raise ValueError("A target selector is an adaptation's sole primary boundary.")
        if self.text_scale is not None and self.kind != "adaptation":
            raise ValueError("Measured text scaling is available for adaptations only.")
        refs = [area.region_id for area in self.excluded_regions]
        if refs and (self.kind != "adaptation" or self.scope != "page_wide"):
            raise ValueError("Region exclusions apply only to page-wide adaptations.")
        if len(set(refs)) != len(refs):
            raise ValueError("Each region may be excluded once.")
        return self


class Clarification(Contract):
    """Ask the user a question needed to determine the intended scope."""

    status: Literal["needs_clarification"]
    question: NonEmptyText
    choice_element_ids: Annotated[list[ElementRef], Field(max_length=8)] = Field(
        default_factory=list, exclude_if=lambda refs: not refs,
    )


class ContextRequest(Contract):
    """Ask the browser for specific additional evidence through the backend."""

    status: Literal["need_context"]
    context_requests: Annotated[list[InspectionRequest], Field(min_length=1)]


class WriteTarget(Contract):
    """Declare the exact live selector and verified area for one group of writes."""

    selector: NonEmptyText
    area_id: NonEmptyText
    cardinality: Literal["one", "nonempty_set"]


class ProgrammerProposal(Contract):
    """Supply proposed code, preconditions and write declarations for validation."""

    status: Literal["proposal"]
    code: NonEmptyText
    required_selectors: list[NonEmptyText]
    write_targets: list[WriteTarget]
    wrap: bool = False


class ReviewerPass(Contract):
    """Indicate that the reviewer found no issue requiring another iteration."""

    status: Literal["pass"]


class ReviewerRevision(Contract):
    """Supply findings the programmer must address in the next proposal."""

    status: Literal["needs_revision"]
    findings: Annotated[list[NonEmptyText], Field(min_length=1)]


class ReviewerCoverageMismatch(Contract):
    """Send an intent/selection omission back to the Agent, never widen Programmer scope."""

    status: Literal['coverage_mismatch']
    findings: Annotated[list[NonEmptyText], Field(min_length=1)]


ScopeOutcome = Annotated[ScopePlan | Clarification, Field(discriminator="status")]
ProgrammerOutcome = Annotated[ProgrammerProposal | ContextRequest, Field(discriminator="status")]
ReviewerOutcome = Annotated[ReviewerPass | ReviewerRevision | ReviewerCoverageMismatch | ContextRequest, Field(discriminator="status")]


class CheckContextUnavailable(Contract):
    """Explain why required evidence cannot resolve a static check."""

    status: Literal["context_unavailable"]
    missing: Annotated[list[NonEmptyText], Field(min_length=1)]


StaticOutcome = Annotated[
    ReviewerPass | ReviewerRevision | ContextRequest | CheckContextUnavailable,
    Field(discriminator="status"),
]
CheckName = Literal["static", "reviewer"]


class InspectionIdentity(RequestIdentity):
    """Correlate a workflow reply with a request, session and document."""

    document_id: NonEmptyText


class ScopeArea(Contract):
    """Grant one explicit change boundary and its role in the requested adaptation."""

    model_config = ConfigDict(frozen=True)

    area_id: NonEmptyText
    role: Literal["primary", "supporting_layout"]
    region_id: RegionRef | None = None
    element_id: ElementRef | None = None
    target_selector: NonEmptyText | None = None
    target_element_ids: Annotated[
        tuple[ElementRef, ...], Field(strict=False, exclude_if=lambda element_ids: not element_ids)
    ] = ()
    purpose: NonEmptyText | None = None
    preserved_interactions: Annotated[tuple[NonEmptyText, ...], Field(strict=False)] = ()

    @model_validator(mode="after")
    def check_boundary(self) -> Self:
        """Require one boundary and freeze distinct browser matches for a selector area."""
        if sum(ref is not None for ref in (self.region_id, self.element_id, self.target_selector)) != 1:
            raise ValueError("A scope area needs exactly one region, element or selector reference.")
        if self.target_selector is not None and (
            self.role != "primary" or not self.target_element_ids
            or len(set(self.target_element_ids)) != len(self.target_element_ids)
        ):
            raise ValueError("A selector area needs distinct matched elements and a primary role.")
        if self.target_selector is None and self.target_element_ids:
            raise ValueError("Only a selector area can carry matched element IDs.")
        if self.role == "supporting_layout" and self.purpose is None:
            raise ValueError("A supporting layout area needs a purpose.")
        if self.role == "primary" and (self.purpose is not None or self.preserved_interactions):
            raise ValueError("Only supporting layout areas carry layout purposes and interactions.")
        return self


class VerifiedScope(InspectionIdentity):
    """Freeze an adaptation's explicit boundaries in one request and observation."""

    model_config = ConfigDict(frozen=True)

    # The checkpoint format encodes tuples as lists. Restore the immutable containers on load.
    areas: Annotated[tuple[ScopeArea, ...], Field(strict=False)]
    expected_outcomes: Annotated[tuple[NonEmptyText, ...], Field(strict=False)]
    obligations: Annotated[tuple[RequestedObligation, ...], Field(strict=False)] = ()

    @model_validator(mode="after")
    def check_areas(self) -> Self:
        """Require a primary target and distinct issued area IDs and boundaries."""
        if not any(area.role == "primary" for area in self.areas):
            raise ValueError("A verified adaptation scope requires a primary area.")
        if len({area.area_id for area in self.areas}) != len(self.areas):
            raise ValueError("Scope area IDs must be unique.")
        if len({(area.region_id, area.element_id, area.target_selector) for area in self.areas}) != len(self.areas):
            raise ValueError("A change boundary may appear once in a verified scope.")
        return self


class Continuation(InspectionIdentity):
    """Carry backend-issued metadata binding one pause to its resume stage."""

    continuation_id: UUID
    resume_stage: Literal["agent", "programmer", "reviewer"]


class PreviewFeedback(Contract):
    """Carry a local, measured failure from an explicitly retried preview."""

    code: Literal["TEXT_CLIPPED", "TEXT_SIZE_MISMATCH", "PROTECTED_CONTENT_CHANGED"]
    message: Annotated[NonEmptyText, Field(max_length=500)]


ClarificationTopic = Literal["homepage_article"]


class ClarificationTurn(Contract):
    """Keep a prior Agent question separate from the user's answer and original request."""

    question: NonEmptyText
    answer: NonEmptyText
    topic: ClarificationTopic | None = None


# A text of an earlier turn: never empty, and short, so a conversation adds little to a request.
ShortText = Annotated[NonEmptyText, Field(max_length=200)]


class ConversationTurn(Contract):
    """One earlier turn of the conversation, as the panel remembers it: what was asked and answered, the item the
    helper found, and the title of the page. A "page" turn records that the person reached another page."""

    kind: Literal["request", "page"]
    asked: ShortText | None = None
    answer: ShortText | None = None
    item_name: ShortText | None = None
    item_type: ShortText | None = None
    item_section: ShortText | None = None
    page_title: ShortText | None = None


# The turns one request may carry, oldest first.
RecentTurns = Annotated[list[ConversationTurn], Field(max_length=6)]


class ClarificationAnswerRequest(Observation):
    """Resume only the pending question for this session and browser observation."""

    session_id: UUID
    question_id: UUID
    answer: NonEmptyText
    choice_id: ElementRef | None = None


class StartInspectionRequest(Contract):
    """Start the versioned inspection flow with a user request and compact maps."""

    protocol_version: ProtocolVersion
    request_id: UUID = Field(default_factory=uuid4)
    session_id: UUID = Field(default_factory=uuid4)
    text: NonEmptyText
    instructions: list[Instruction]
    overview: PageOverview
    screen_observation: ScreenObservation | None = Field(default=None, exclude_if=lambda screen: screen is None)
    preview_feedback: PreviewFeedback | None = None
    clarifications: list[ClarificationTurn] = Field(default_factory=list, exclude_if=lambda turns: not turns)
    structured_clarifications: bool = Field(default=False, exclude_if=lambda enabled: not enabled)
    verified_focus: bool = Field(default=False, exclude_if=lambda enabled: not enabled)
    resumable_clarifications: bool = Field(default=False, exclude_if=lambda enabled: not enabled)
    recent: RecentTurns = Field(default_factory=list, exclude_if=lambda turns: not turns)


    @model_validator(mode="after")
    def check_screen_observation(self) -> Self:
        """Do not attach image/map evidence from a different document or inspection."""
        if self.screen_observation is not None and (
            self.screen_observation.document_id, self.screen_observation.page_version
        ) != (self.overview.document_id, self.overview.page_version):
            raise ValueError("The screen observation must match the request's document and inspection.")
        return self


class ScopedPageContext(Contract):
    """Send the request, its approved scope and only relevant evidence to an adaptation role."""

    text: NonEmptyText
    instructions: list[Instruction]
    url: str
    viewport: Viewport
    plan: ScopePlan
    verified_scope: VerifiedScope | None = None
    coverage: Coverage
    evidence: EvidenceView
    region_summaries: list[RegionSummary] = Field(default_factory=list)
    screen_binding: ScreenTargetBinding | None = Field(default=None, exclude_if=lambda binding: binding is None)
    screen_candidates: list[VisibleElement] = Field(default_factory=list)
    effect_receipt: EffectReceipt | None = None
    preview_feedback: PreviewFeedback | None = None
    clarifications: list[ClarificationTurn] = Field(default_factory=list, exclude_if=lambda turns: not turns)

    @field_validator("url")
    @classmethod
    def check_url(cls, url: str) -> str:
        """Validate the observed address used to derive the adaptation origin."""
        page_origin(url)
        return url

    @model_validator(mode="after")
    def check_observation(self) -> Self:
        """Require an adaptation scope bound to the supplied evidence observation."""
        scope = self.verified_scope
        if (scope is not None) != (self.plan.kind == "adaptation"):
            raise ValueError("A verified scope is required only for adaptations.")
        if scope is not None and (scope.document_id, scope.page_version) != (
            self.evidence.document_id, self.evidence.page_version,
        ):
            raise ValueError("Verified scope and evidence must refer to the same observation.")
        if self.screen_binding is not None:
            binding = self.screen_binding
            if (binding.document_id, binding.page_version) != (self.evidence.document_id, self.evidence.page_version):
                raise ValueError("Screen binding and evidence must refer to the same observation.")
            if scope is not None:
                exact = {ref for area in scope.areas for ref in area.target_element_ids}
                exact.update(area.element_id for area in scope.areas if area.element_id is not None)
                if exact != {target.element_id for target in binding.targets} or any(area.region_id for area in scope.areas):
                    raise ValueError("Screen scope must preserve exactly the selected browser targets.")
        return self


class WriteTargetBinding(WriteTarget):
    """Record each observed match's membership in the declared area."""

    matches: dict[ElementRef, Literal["inside", "outside", "unknown"]]


class ScopedValidationRequest(InspectionIdentity):
    """Bind the proposal and pending checks to the original request and observation."""

    page: ScopedPageContext
    adaptation: Adaptation
    attempt: Attempt
    checks: Annotated[list[CheckName], Field(min_length=1, max_length=2)]
    scoped_element_ids: list[ElementRef]
    outside_scope_element_ids: list[ElementRef]
    write_target_bindings: list[WriteTargetBinding]

    @property
    def selectors(self) -> set[str]:
        """Identify the exact live selectors the two proposal checks can use."""
        return set(self.adaptation.required_selectors) | {binding.selector for binding in self.write_target_bindings}

    @property
    def selector_results(self) -> dict[str, InspectionResult]:
        """Index the unpaginated live observations for the proposal's selectors."""
        selectors = self.selectors
        return {
            result.request.selector: result for result in self.page.evidence.results
            if isinstance(result.request, ResolveTarget) and result.request.cursor is None
            and result.request.selector in selectors
        }

    def reviewer_input(self) -> str:
        """Serialize the exact code, scope, declarations and evidence sent for review."""
        return scoped_model_payload(self.model_dump(mode='json',
            include={"page", "adaptation", "write_target_bindings"}, exclude_none=True), role='reviewer')

    @model_validator(mode="after")
    def check_scope(self) -> Self:
        """Require one matching observation and bind declarations to their issued facts."""
        if (self.document_id, self.page_version) != (self.page.evidence.document_id, self.page.evidence.page_version):
            raise ValueError("Validation evidence must match the request observation.")
        scope = self.page.verified_scope
        if scope is None or (scope.request_id, scope.session_id, scope.document_id, scope.page_version) != (
            self.request_id, self.session_id, self.document_id, self.page_version,
        ):
            raise ValueError("Verified scope must match the validation request, session and observation.")
        if len(set(self.checks)) != len(self.checks):
            raise ValueError("Each check may be requested once.")
        if set(self.scoped_element_ids) & set(self.outside_scope_element_ids):
            raise ValueError("An element cannot be both inside and outside the scope.")
        areas = {area.area_id: area for area in scope.areas}
        selector_areas = {area.target_selector: area for area in scope.areas if area.target_selector is not None}
        target_selector = self.page.plan.target_selector
        if selector_areas.keys() != ({target_selector} if target_selector is not None else set()):
            raise ValueError("The verified selector area must match the plan's primary selector.")
        scale = self.adaptation.text_scale
        if (scale.factor if scale else None) != self.page.plan.text_scale:
            raise ValueError("The preview operation must match the measured plan.")
        if scale is not None and (
            len(areas) != 1 or scale.selector != target_selector
            or tuple(scale.element_ids) != selector_areas[scale.selector].target_element_ids
        ):
            raise ValueError("Measured text scaling must carry the exact frozen selector and target IDs.")
        for selector, area in selector_areas.items():
            observed = next((
                result for result in self.page.evidence.results
                if isinstance(result.request, ResolveTarget) and result.request.selector == selector
                and result.request.cursor is None
            ), None)
            if (
                observed is None or not isinstance(observed.evidence, TargetEvidence)
                or not target_query_complete(observed)
                or len(observed.evidence.element_ids) != len(area.target_element_ids)
                or set(observed.evidence.element_ids) != set(area.target_element_ids)
            ):
                raise ValueError("A selector area's members must match its complete browser query.")
            if scale is not None and not observed.evidence.summaries_cover_targets:
                raise ValueError("Measured text scaling requires context summaries for every target group.")
        live_targets = self.selector_results
        for binding in self.write_target_bindings:
            area = areas.get(binding.area_id)
            if area is None:
                raise ValueError("A write target must name an area in the verified scope.")
            result = live_targets.get(binding.selector)
            evidence = result.evidence if result else None
            expected = set(evidence.element_ids) if isinstance(evidence, TargetEvidence) else set()
            if binding.matches.keys() != expected:
                raise ValueError("A write target binding must describe every exact live selector match.")
            if area.element_id is not None and any(
                membership != ("inside" if element_id == area.element_id else "outside")
                for element_id, membership in binding.matches.items()
            ):
                raise ValueError("An exact element area must classify every match by its element ID.")
            if area.target_selector is not None:
                frozen_ids = set(area.target_element_ids)
                if any(
                    membership != {True: "inside", False: "outside", None: "unknown"}[
                        evidence.within(element_id, frozen_ids,
                                        descendants=self.page.screen_binding is not None and scale is None)
                    ]
                    for element_id, membership in binding.matches.items()
                ):
                    raise ValueError("A selector area must classify each match by its verified element set and browser-observed ancestry.")
        return self


class CheckExecutionError(Contract):
    """Mark an unavailable peer check when the other check has confirmed a correction."""

    status: Literal["check_error"]


class ScopedCheckReport(InspectionIdentity):
    """Return each requested check for the same proposal version and attempt."""

    version: Version
    attempt: Attempt
    static: StaticOutcome | CheckExecutionError | None = None
    reviewer: ReviewerOutcome | CheckExecutionError | None = None

    @model_validator(mode="after")
    def check_reported_error(self) -> Self:
        """Keep a check error in a report only when its peer confirmed a correction."""
        outcomes = (self.static, self.reviewer)
        if any(isinstance(result, CheckExecutionError) for result in outcomes) and not any(
            isinstance(result, (ReviewerRevision, ReviewerCoverageMismatch)) for result in outcomes
        ):
            raise ValueError("A check error must accompany a confirmed finding.")
        return self


class ContinueInspectionRequest(Contract):
    """Return browser evidence along with the continuation issued by the backend."""

    protocol_version: ProtocolVersion
    continuation: Continuation
    evidence: EvidenceBundle

    @model_validator(mode="after")
    def check_observation(self) -> Self:
        """Require consistent observation fields in the continuation and evidence."""
        if (
            self.evidence.document_id != self.continuation.document_id
            or self.evidence.page_version != self.continuation.page_version
        ):
            raise ValueError("Evidence must match its continuation's observation.")
        return self


class ScreenDetailRequest(Contract):
    """Request one readable redacted image in document CSS coordinates."""

    view_id: NonEmptyText
    bounds: ScreenRect


class NeedContextReply(Contract):
    """Pause the workflow on backend-issued operations for read-only inspection."""

    protocol_version: ProtocolVersion
    status: Literal["need_context"]
    continuation: Continuation
    discovery_scope: Literal["viewport", "page"] | None = Field(default=None, exclude_if=lambda scope: scope is None)
    requests: list[InspectionRequest]
    screen_detail: ScreenDetailRequest | None = Field(default=None, exclude_if=lambda detail: detail is None)

    @model_validator(mode='after')
    def check_nonempty(self) -> Self:
        """Require either concrete read-only operations or an explicitly bounded image detail."""
        if not self.requests and self.screen_detail is None:
            raise ValueError('A context request requires operations or an image detail.')
        return self


class NeedScreenTargetsReply(Contract):
    """Ask Chrome to bind issued screen IDs before inspecting or pointing to them."""

    protocol_version: ProtocolVersion
    status: Literal["need_screen_targets"]
    continuation: Continuation
    view_id: NonEmptyText
    target_ids: Annotated[list[ElementRef], Field(min_length=1)]
    outcome: NonEmptyText
    intent: Literal['adaptation', 'action', 'locate'] = 'adaptation'
    obligations: list[RequestedObligation] = Field(default_factory=list)


class ScreenTargetsRequest(Contract):
    """Resume one pending visual selection with exact binding and ordinary scoped evidence."""

    protocol_version: ProtocolVersion
    continuation: Continuation
    binding: ScreenTargetBinding
    evidence: EvidenceBundle
    regions: list[RegionSummary] = Field(default_factory=list)
    obligations: list[RequestedObligation] = Field(default_factory=list)

    @model_validator(mode="after")
    def check_observation(self) -> Self:
        expected = (self.continuation.document_id, self.continuation.page_version)
        if (self.binding.document_id, self.binding.page_version) != expected or (
            self.evidence.document_id, self.evidence.page_version
        ) != expected:
            raise ValueError("Screen binding and evidence must match their continuation's observation.")
        return self


class NeedsClarificationReply(InspectionIdentity, Clarification):
    """Return a correlated question for the user."""

    protocol_version: ProtocolVersion
    topic: ClarificationTopic | None = None
    question_id: UUID | None = None
    choices: list[ControlCandidate] = Field(default_factory=list, exclude_if=lambda choices: not choices)
    screen_choices: list[ScreenChoice] = Field(default_factory=list, exclude_if=lambda choices: not choices)


class CompleteReply(AgentResponse):
    """Return a reviewed adaptation, an action result, a description, or a located element."""

    protocol_version: ProtocolVersion
    status: Literal["complete"]
    document_id: NonEmptyText
    coverage: Coverage
    obligations: list[RequestedObligation] = Field(default_factory=list, exclude_if=lambda items: not items)
    effect_continuation: Continuation | None = Field(default=None, exclude_if=lambda value: value is None)
    effect_warnings: list[NonEmptyText] = Field(default_factory=list, exclude_if=lambda warnings: not warnings)
    screen_binding: ScreenTargetBinding | None = Field(default=None, exclude_if=lambda binding: binding is None)
    focus_target_id: ElementRef | None = Field(default=None, exclude_if=lambda element_id: element_id is None)
    screen_view_id: NonEmptyText | None = Field(default=None, exclude_if=lambda view: view is None)
    description_lines: list[DescriptionLine] | None = Field(default=None, exclude_if=lambda lines: lines is None)
    description_language: Literal["en", "he"] | None = Field(default=None, exclude_if=lambda language: language is None)

    @model_validator(mode="after")
    def check_focus_target(self) -> Self:
        """Input: the parsed reply. Work: keep focus and description fields to their own kinds and require a
        located element's exact binding. Output: the reply, or ValueError."""
        if self.focus_target_id is not None and (self.action is None or self.action.type != "focus"):
            raise ValueError("A focus target reference requires a focus action.")
        if self.screen_view_id is not None and self.kind != "description":
            raise ValueError("A description view is only valid for a description.")
        # A screen description always carries its lines and language; nothing else may.
        if (self.description_lines is None) != (self.screen_view_id is None) or (
                self.description_language is None) != (self.screen_view_id is None):
            raise ValueError("A screen description requires its lines and language, and only it may carry them.")
        if self.kind == "locate" and (self.screen_binding is None
                or [target.element_id for target in self.screen_binding.targets] != [self.locate.element_id]):
            raise ValueError("A located element requires its exact screen binding.")
        return self


class EffectReceiptRequest(Contract):
    """Consume the latest artifact's one-use correction handoff after user Preview."""

    protocol_version: ProtocolVersion
    continuation: Continuation
    artifact_version: Version
    receipt: EffectReceipt


class ContextReadyReply(InspectionIdentity):
    """Hand sufficient context to the next stage with any remaining limitations."""

    protocol_version: ProtocolVersion
    status: Literal["context_ready"]
    kind: ResultKind
    resume_stage: Literal["agent", "programmer"]
    coverage: Coverage
    limitations: list[NonEmptyText] = Field(default_factory=list)


class ContextUnavailableReply(InspectionIdentity):
    """End gathering with an explanation of required evidence that could not be obtained."""

    protocol_version: ProtocolVersion
    status: Literal["context_unavailable"]
    kind: ResultKind
    coverage: Coverage
    missing: Annotated[list[NonEmptyText], Field(min_length=1)]
    # refresh_page: the page really changed during the check. not_found: something was searched for and is not there.
    recovery: Literal["refresh_page", "not_found"] | None = Field(default=None, exclude_if=lambda recovery: recovery is None)
    # A sentence written for the person about what they can do next. The panel shows it; `missing` is only for diagnosis.
    hint: NonEmptyText | None = Field(default=None, exclude_if=lambda hint: hint is None)


InspectionReply = Annotated[
    NeedContextReply | NeedScreenTargetsReply | NeedsClarificationReply | CompleteReply | ContextReadyReply | ContextUnavailableReply,
    Field(discriminator="status"),
]
