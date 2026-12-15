"""Plan, pause and resume read-only page inspection with local checkpoints."""

import asyncio
import json
import re
from collections.abc import Awaitable, Callable, Iterable
from dataclasses import dataclass, field
from functools import partial
from time import monotonic
from typing import Literal, NotRequired, TypedDict
from urllib.parse import urlsplit
from uuid import UUID, uuid4

from langchain_core.runnables import RunnableConfig
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.checkpoint.serde.jsonplus import JsonPlusSerializer
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt
from pydantic import TypeAdapter, ValidationError

from services.agent.agent_workflow import ActionDecision, DescriptionDecision, generate_scoped
from services.agent.choice_labels import screen_choices
from services.agent.clarification import focus_plan, selected_choice
from services.agent.screen_workflow import select_screen_targets, accept_screen_targets, confirm_located, map_observation
from services.agent.page_descriptions import describe_page, plain_text
from services.common.screen_contracts import (ScreenSelection, ScreenClarification, ScreenDiscovery, ScreenNotFound,
    ScreenTargetBinding, BoundScreenTarget, VisibleElement, RequestedObligation, RequestedEffect, EffectReceipt, effect_signature)
from services.agent.prompts import SCOPE_PROMPT, SCOPE_REFINEMENT_PROMPT, SCOPED_DESCRIPTION_PROMPT, SCOPED_DIRECT_PROMPT
from services.agent.validation_client import validate_scoped_adaptation
from services.common.bedrock_client import (
    InvalidModelOutput, Role, complete, log_invalid_model_output, structured_output_schema, validation_output_details,
)
from services.common.context_contracts import (
    CheckContextUnavailable, CheckExecutionError, CheckName, Clarification, ClarificationAnswerRequest, ClarificationTopic, ClarificationTurn, ControlCandidate,
    CompleteReply, ContextReadyReply, ContextRequest,
    ContextUnavailableReply, Continuation,
    ContinueInspectionRequest, Coverage, ElementMatches, EvidenceBundle, EvidenceView, ExcludedRegion, FindByRole, HtmlEvidence, InspectionReply,
    InspectionRequest, InspectionResult, InspectHtml, InspectStyles, ListRegions,
    LookupRelationships, NeedContextReply, NeedScreenTargetsReply, ScreenTargetsRequest, NeedsClarificationReply, PreviewFeedback, RegionEvidence,
    RegionSummary, RelationshipEvidence, ResolveTarget, ReviewerOutcome, ReviewerPass, ReviewerRevision,
    ScopeArea, ScopeOutcome, ScopePlan, ScopedPageContext, ScopedValidationRequest, StartInspectionRequest,
    StaticOutcome, StyleEvidence, TargetEvidence, UnavailableRegion, VerifiedScope, WriteTarget, WriteTargetBinding,
    ReviewerCoverageMismatch, EffectReceiptRequest, ScreenDetailRequest,
    target_query_complete,
)
from services.common.contracts import Action, Adaptation, ResultKind, TextScale, TextScaleFactor, adaptation_version, code_version, page_origin
from services.common.errors import ServiceError
from services.common.settings import MAX_ATTEMPTS, MAX_COVERAGE_CORRECTIONS, REQUEST_TIMEOUT, VALIDATION_BASE_URL
from services.common.telemetry import record, request_trace

MAX_INSPECTION_EXCHANGES = 64
# What the person can do when a request of one kind could not be done. Sentences for the person, in English only.
_HINTS = {
    "action": "Try naming the control or telling me where on the page you expect to find it.",
    "adaptation": "Tell me where the text appears or quote its first few words.",
    "description": "Try asking about a specific section or control on the page.",
    # A screen choice that was refused. "unreadable" stands for every answer that could not be used at all.
    "unavailable_target": "I can't move the keyboard there, because that item is not fully in view. Ask me where "
                          "it is first, then ask again.",
    "media_target": "I can make words bigger, but not a picture or a video. Name the words you want bigger.",
    "unreadable": "I could not work out what to do with that. Say it another way, or name words you see on the page.",
}

Planner = Callable[[StartInspectionRequest], Awaitable[ScopeOutcome]]
scope_outcome = TypeAdapter(ScopeOutcome)
direct_outcomes = {
    "action": TypeAdapter(ActionDecision | Clarification),
    "description": TypeAdapter(DescriptionDecision | Clarification),
}
_SCOPE_OUTPUT_SCHEMA = structured_output_schema(scope_outcome, omit_fields={"cursor", "requires_complete_style_sources"})
_DIRECT_OUTPUT_SCHEMAS = {kind: structured_output_schema(adapter) for kind, adapter in direct_outcomes.items()}
LAYOUT_PROPERTIES = [
    "display", "position", "box-sizing", "width", "min-width", "max-width", "height",
    "margin", "padding", "overflow", "gap", "grid-template-columns", "flex", "flex-wrap",
    "font-size", "line-height", "white-space", "writing-mode",
]
_OUTLINE_LISTING_LIMIT = 12
_OUTLINE_BATCH_SIZE = 4
_TEXT_REQUEST = re.compile(
    r"\b(?:text|fonts?|words?|letters?|print|paragraphs?|titles?|headings?|headlines?|summar(?:y|ies)|"
    r"descriptions?|sentences?|captions?|dates?|links?|article body|"
    r"[הבלה]?(?:טקסט|גופן|מילים|אותיות|כתב|כותרת|כותרות|פסקה|פסקאות|תקציר|תאריכים|קישורים))\b"
)
_DOUBLE_REQUEST = re.compile(
    r"\b(?:double|doubling|twice|(?:2|two)[ -]times|2\s*x|x\s*2|להכפיל|הכפל|פי\s*(?:2|שתיים|שניים))\b"
    r"|\b2\s*×|×\s*2\b|\b(?:to|at)\s*200\s*%|\b200\s*%\s+of\b"
)
_TEXT_INFORMATION = re.compile(
    r"^\s*(?:(?:can|could|would) you\s+)?(?:please\s+)?"
    r"(?:what|why|explain|describe|define|how (?:do|can|does|would|to)|מה|איך|למה|הסבר|תסביר)\b"
)
_OTHER_VISUAL_CHANGE = re.compile(r"\b(?:contrast|colour|color|bold(?:er)?|spacing|weight)\b|ניגודיות|צבע|מודגש|ריווח")
_TEXT_ENLARGEMENT = re.compile(
    r"\b(?:larger|bigger|enlarge|too small|tiny|easier to read|increase (?:the )?(?:text|font) size)\b"
    r"|(?:להגדיל|תגדיל|הגדל|גדול(?:ה|ים|ות)? יותר|קטנ(?:ה|ים|ות) מדי|קטן מדי)"
)
_SLIGHT_ENLARGEMENT = re.compile(r"\b(?:slightly|a little|a bit|modestly)\b|קצת|מעט|טיפה")
_LARGE_ENLARGEMENT = re.compile(r"\b(?:much|a lot|considerably|significantly|substantially)\b|הרבה|משמעותית|ממש")
_ARTICLE_TEXT = re.compile(r"\b(?:article|story)\b|(?:הכתבה|כתבה)")
_EXPLICIT_ARTICLE_PART = re.compile(r"\b(?:headline|title|summary|teaser|body|inside|full)\b|כותרת|תקציר|גוף|בתוך|המלאה")
_ARTICLE_EXTRAS = re.compile(r"\b(?:comments?|discussion|replies)\b|תגובות|דיון")
_ARTICLE_OUTER_CONTEXTS = {"aside", "complementary", "footer", "contentinfo", "nav", "navigation"}
_BELOW_HEADING = re.compile(
    r"\b(?:under(?:neath)?|below|after) (?:the |its |a )?(?:first |main |lead |top )?(?:headlines?|titles?|headings?)\b"
    r"|(?:מתחת|אחרי) ל?(?:הכותרת|כותרת)"
)
_STANDALONE_SUMMARY = re.compile(
    r"\b(?:just|only) (?:the |its )?(?:short |small |little )?(?:summar(?:y|ies)|descriptions?|subheadings?|teasers?)\b"
    r"|רק (?:את )?(?:התקציר|התקצירים|התיאור)"
)
_BODY_TEXT = re.compile(r"\b(?:article body|story body|body text|body (?:of|paragraphs))\b|גוף (?:הכתבה|המאמר)")
_HOME_PATH = re.compile(r"(?:^|[-/])(?:home|homepage|index)(?:\.(?:html?|php))?$|^/home/")
_HOME_LEAD = re.compile(r"\b(?:headline|summary|teaser|title)\b|כותרת|תקציר")
_HOME_BODY = re.compile(r"\bbody\b|\b(?:open|inside|full) (?:the )?(?:article|story)\b|גוף הכתבה|הכתבה המלאה")
_FIRST_OPTION = re.compile(r"(?:the )?first(?: (?:one|option|choice))?|option (?:1|one)|(?:האפשרות )?הראשו(?:ן|נה)")
_SECOND_OPTION = re.compile(r"(?:the )?second(?: (?:one|option|choice))?|option (?:2|two)|(?:האפשרות )?השני(?:יה|ה)?")
_ON_THIS_PAGE = re.compile(r"(?:the (?:one|text) )?(?:here|on this page|on the homepage)|כאן|פה|מה שרואים כאן")


class ContextState(TypedDict):
    """Keep the plan, observed evidence and current checkpoint boundary."""

    request: StartInspectionRequest
    plan: NotRequired[ScopePlan]
    screen_binding: NotRequired[ScreenTargetBinding]
    screen_selection: NotRequired[ScreenSelection]
    screen_candidates: NotRequired[list[VisibleElement]]
    effect_receipt: NotRequired[EffectReceipt]
    coverage_repairs: NotRequired[int]
    coverage_mismatch: NotRequired[ReviewerCoverageMismatch | None]
    verified_scope: NotRequired[VerifiedScope]
    scope_issues: NotRequired[list[str]]
    refined_evidence_count: NotRequired[int]
    selected_requests: NotRequired[list[InspectionRequest]]
    required_markup_elements: NotRequired[dict[str, list[str]]]
    regions: NotRequired[dict[str, RegionSummary]]
    evidence: NotRequired[dict[str, InspectionResult]]
    coverage: NotRequired[Coverage]
    received: NotRequired[EvidenceBundle | None]
    queue: NotRequired[list[InspectionRequest]]
    resume_stage: NotRequired[Role]
    handoff_evidence: NotRequired[list[str]]
    reply: NotRequired[InspectionReply]
    attempt: NotRequired[int]
    proposal: NotRequired[Adaptation]
    write_targets: NotRequired[list[WriteTarget]]
    direct_action: NotRequired[Action]
    findings: NotRequired[list[str]]
    static: NotRequired[StaticOutcome | None]
    reviewer: NotRequired[ReviewerOutcome | None]
    static_pass_key: NotRequired[str | None]
    reviewer_pass_key: NotRequired[str | None]
    role_requests: NotRequired[dict[str, list[InspectionRequest]]]
    active_role_requests: NotRequired[list[InspectionRequest]]
    reviewer_context_missing: NotRequired[list[str]]
    next_generation: NotRequired[str]
    outline_listings: NotRequired[int]
    needs_fresh_inspection: NotRequired[bool]
    chosen_control: NotRequired[ControlCandidate]
    allowed_choice_ids: NotRequired[list[str]]


class PageEvidenceChanged(ValueError):
    """Keep observations that contradict one another out of the same task."""


def _identity(request: StartInspectionRequest) -> dict:
    """Extract the request, session and observation carried across all rounds."""
    return {
        "request_id": request.request_id, "session_id": request.session_id,
        "document_id": request.overview.document_id, "page_version": request.overview.page_version,
    }


def _key(request: InspectionRequest) -> str:
    """Normalize an inspection so exact issued options and cursor can be compared."""
    return request.model_dump_json(exclude_none=True)


def _operation_key(request: InspectionRequest) -> str:
    """Identify all pages of the same inspection irrespective of cursor."""
    return _key(request.model_copy(update={"cursor": None}))


def _unique(requests: Iterable[InspectionRequest]) -> list[InspectionRequest]:
    """Keep the first occurrence of each exact operation in issue order."""
    return list({_key(request): request for request in requests}.values())


def _element_owners(regions: Iterable[RegionSummary]) -> dict[str, str]:
    """Index DOM elements that the map associates with a particular region."""
    owners = {}
    for region in regions:
        owners[region.element_id] = region.region_id
        for element in [*region.headings, *region.controls]:
            owners[element.element_id] = element.owner_region_id or region.region_id
    return owners


def _in_subtree(region_id: str, root_id: str, regions: dict[str, RegionSummary]) -> bool | None:
    """Check whether observed parent paths prove containment or disjointness."""
    if region_id == root_id:
        return True

    ancestry = set()
    parent = region_id
    while parent is not None:
        if parent in ancestry:
            return None
        ancestry.add(parent)
        summary = regions.get(parent)
        if summary is None:
            break
        parent = summary.parent_id
    if root_id in ancestry:
        return True
    if parent is None:
        return False

    # A shared ancestor above the scope root excludes the candidate even if
    # Chrome omitted the shared ancestor's summary from the overview.
    root_ancestry = set()
    parent = root_id
    while parent is not None and parent not in root_ancestry:
        if parent in ancestry:
            return False
        root_ancestry.add(parent)
        summary = regions.get(parent)
        parent = summary.parent_id if summary is not None else None
    return None


def _correlate_markup(
    result: InspectionResult, regions: dict[str, RegionSummary], earlier: Iterable[InspectionResult],
) -> InspectionResult:
    """Check rooted markup and credit only coverage proven by the observed region tree."""
    operation = result.request
    page = result.evidence
    previous = [item for item in earlier if isinstance(item.request, InspectHtml)]
    covered = set(result.coverage.covered)
    unavailable = {gap.region_id for gap in result.coverage.unavailable}
    conflict = f"Markup coverage for region {operation.region_id} conflicts with the same observation."
    if any(unavailable.intersection(item.coverage.covered) for item in previous):
        raise PageEvidenceChanged(conflict)
    if not isinstance(page, HtmlEvidence):
        return result

    root = regions.get(operation.region_id)
    ids = page.element_ids
    if not ids or operation.cursor is None and root is not None and ids[0] != root.element_id:
        raise ValueError(f"Markup did not identify the root of requested region {operation.region_id}.")
    owners = _element_owners(regions.values())
    if operation.cursor is None and ids[0] in owners and owners[ids[0]] != operation.region_id:
        raise ValueError(f"Markup used an element owned by another region as the root of {operation.region_id}.")
    if any(_in_subtree(owners[ref], operation.region_id, regions) is False for ref in ids if ref in owners):
        raise ValueError(f"Markup for region {operation.region_id} included elements outside the requested subtree.")

    elements = set(ids).union(
        ref for item in previous if _operation_key(item.request) == _operation_key(operation)
        and isinstance(item.evidence, HtmlEvidence) for ref in item.evidence.element_ids
    )
    trusted = []
    for ref in result.coverage.covered:
        relation = _in_subtree(ref, operation.region_id, regions)
        if relation is False or relation is True and ref in regions and regions[ref].element_id not in elements:
            raise ValueError(f"Markup coverage for region {ref} was not supported by the requested subtree and its elements.")
        if relation is True:
            trusted.append(ref)
    # Proven light-DOM coverage from a narrower read can repair an ancestor's capture omission.
    if any(
        gap.region_id in covered and not (
            item.status == "partial" and item.request.region_id != operation.region_id
            and _in_subtree(operation.region_id, item.request.region_id, regions) is True
            and gap.region_id in trusted and gap.region_id in regions
            and gap.region_id != f"{result.document_id}:shadow" and not gap.region_id.endswith(":boundary")
        )
        for item in previous for gap in item.coverage.unavailable
    ):
        raise PageEvidenceChanged(conflict)
    pending = result.coverage.pending
    if result.status == "partial" and not (trusted or pending or unavailable):
        pending = [operation.region_id]
    return result.model_copy(update={"coverage": result.coverage.model_copy(update={"covered": trusted, "pending": pending})})


def _correlate_listing(result: InspectionResult, regions: dict[str, RegionSummary]) -> InspectionResult:
    """Retain known topology and reject contradictory summaries for the same observation."""
    summaries = []
    seen = set()
    for region in result.evidence.regions:
        if region.region_id in seen:
            raise ValueError(f"Region {region.region_id} was listed more than once on the same page.")
        seen.add(region.region_id)
        if prior := regions.get(region.region_id):
            if (prior.element_id, prior.parent_id) != (region.element_id, region.parent_id):
                raise PageEvidenceChanged(f"Region {region.region_id} changed identity within the same observation.")
            if prior.child_region_count is not None:
                if region.child_region_count not in {None, prior.child_region_count}:
                    raise PageEvidenceChanged(f"Region {region.region_id} changed its declared child count within the same observation.")
                region = region.model_copy(update={"child_region_count": prior.child_region_count})
        summaries.append(region)
    return result.model_copy(update={"evidence": result.evidence.model_copy(update={"regions": summaries})})


def _target_owners(evidence: Iterable[InspectionResult]) -> dict[str, str]:
    """Index explicit owner mappings from accepted live element lookups."""
    return {
        element: owner for result in evidence if isinstance(result.evidence, ElementMatches)
        for element, owner in (result.evidence.owner_region_ids or {}).items()
    }


def _issued_references(
    state: ContextState,
) -> tuple[set[str], set[str], set[str], dict[str, set[str]]]:
    """Collect element, region, exclusion and rule references issued by the current observation."""
    overview = state["request"].overview
    summaries = state["regions"].values()
    regions = {region.region_id for region in summaries}
    regions.update(region.parent_id for region in summaries if region.parent_id)
    owners = _element_owners(summaries)
    regions.update(owners.values())
    elements = set(owners)
    elements.update(candidate.element_id for candidate in overview.control_candidates)
    elements.update(label for region in summaries for control in region.controls for label in control.label_ids)
    if overview.focused_element_id:
        elements.add(overview.focused_element_id)
    unavailable = {gap.region_id for gap in overview.coverage.unavailable}
    pending = set(overview.coverage.pending)
    rules: dict[str, set[str]] = {}
    for result in state.get("evidence", {}).values():
        page = result.evidence
        unavailable.update(gap.region_id for gap in result.coverage.unavailable)
        pending.update(result.coverage.pending)
        if isinstance(page, (HtmlEvidence, ElementMatches)):
            elements.update(page.element_ids)
        if isinstance(page, HtmlEvidence):
            regions.update(result.coverage.covered)
        elif isinstance(page, ElementMatches):
            regions.update((page.owner_region_ids or {}).values())
        elif isinstance(page, RelationshipEvidence):
            elements.update(item.element_id for item in page.relationships)
        elif isinstance(page, StyleEvidence):
            elements.update(item.element_id for item in page.elements)
            rules.setdefault(result.request.element_id, set()).update(rule.rule_id for rule in page.rules)
    return elements, regions, regions | unavailable | pending, rules


def _unissued_operation_field(
    operation: InspectionRequest, *, elements: set[str], regions: set[str], rules: dict[str, set[str]],
) -> str | None:
    """Return the schema field of the first unissued reference in a model inspection request."""
    if operation.cursor is not None:
        return "cursor"
    if isinstance(operation, ListRegions) and operation.parent_id is not None and operation.parent_id not in regions:
        return "parent_id"
    if isinstance(operation, InspectHtml) and operation.region_id not in regions:
        return "region_id"
    if isinstance(operation, (InspectStyles, LookupRelationships)) and operation.element_id not in elements:
        return "element_id"
    if isinstance(operation, InspectStyles) and set(operation.rule_ids) - rules.get(operation.element_id, set()):
        return "rule_ids"
    return None


def _check_plan(state: ContextState, plan: ScopePlan, *, stage: Literal["planning", "refinement"] = "planning") -> None:
    """Reject invented targets, exclusions and inspection references before issuing any operations."""
    elements, regions, exclusions, rules = _issued_references(state)
    references = (
        (set(plan.region_ids), regions, "region_ids"),
        ({ref for area in plan.supporting_layout for ref in area.region_ids}, regions, "supporting_layout[].region_ids"),
        (set(plan.element_ids), elements, "element_ids"),
        ({ref for area in plan.supporting_layout for ref in area.element_ids}, elements, "supporting_layout[].element_ids"),
        ({area.region_id for area in plan.excluded_regions}, exclusions, "excluded_regions[].region_id"),
    )
    for requested, issued, path in references:
        if requested - issued:
            raise InvalidModelOutput("agent", reason="invalid_reference", stage=stage, path=path)

    if (plan.supporting_layout or plan.requires_layout) and plan.kind != "adaptation":
        path = "supporting_layout" if plan.supporting_layout else "requires_layout"
        raise InvalidModelOutput("agent", reason="invalid_reference", stage=stage, path=path)

    for operation in plan.context_requests:
        if field := _unissued_operation_field(operation, elements=elements, regions=regions, rules=rules):
            raise InvalidModelOutput("agent", reason="invalid_reference", stage=stage, path=f"context_requests[].{field}")


def _layout_styles(element: str) -> InspectStyles:
    """Request responsive properties, captured bounds and ancestor style evidence for a target."""
    return InspectStyles(
        operation="inspect_styles", element_id=element, properties=LAYOUT_PROPERTIES, include_layout=True,
    )


def _target_lookup(plan: ScopePlan) -> ResolveTarget | None:
    """Return the explicit change-target lookup, independent of read-only context requests."""
    if plan.target_selector is not None:
        return ResolveTarget(operation="resolve_target", selector=plan.target_selector)
    return None


def _focus_lookup(request: StartInspectionRequest, plan: ScopePlan) -> ResolveTarget | None:
    """Use a unique browser candidate once the Agent selects its explicit ID."""
    if not request.verified_focus or plan.kind != "action" or len(plan.element_ids) != 1:
        return None
    matches = [candidate.selector for candidate in request.overview.control_candidates
               if candidate.element_id == plan.element_ids[0]]
    return ResolveTarget(operation="resolve_target", selector=matches[0]) if len(matches) == 1 else None


def _walks_page(plan: ScopePlan) -> bool:
    """Traverse the outline only when a page-wide plan needs regions rather than exact matches."""
    return plan.scope == "page_wide" and plan.target_selector is None


def _uses_outline(plan: ScopePlan) -> bool:
    """Use a bounded, read-only outline for general orientation."""
    return plan.kind == "description" and plan.scope == "page_wide"


def _bounded_outline(state: ContextState) -> bool:
    """Use a partial outline with clients that support recoverable evidence outcomes."""
    return state["request"].verified_focus and _uses_outline(state["plan"])


def _can_describe_from_overview(state: ContextState) -> bool:
    """Allow plain-language guidance from observed, named controls or a page outline."""
    plan = state["plan"]
    return plan.kind == "description" and bool(
        state["request"].overview.control_candidates or _uses_outline(plan) and state["regions"]
    )


def _selected_requests(
    plan: ScopePlan, regions: dict[str, RegionSummary], *, evidence: Iterable[InspectionResult] = (),
) -> list[InspectionRequest]:
    """Add supporting markup and geometry to the evidence that the planner explicitly selected."""
    owners = _element_owners(regions.values()) | _target_owners(evidence)
    targets = list(dict.fromkeys([*plan.element_ids, *(ref for area in plan.supporting_layout for ref in area.element_ids)]))
    scope = list(dict.fromkeys([
        *plan.region_ids,
        *(ref for area in plan.supporting_layout for ref in area.region_ids),
        *(owners[element] for element in targets if element in owners),
    ]))
    requests = list(plan.context_requests)
    if lookup := _target_lookup(plan):
        requests.insert(0, lookup)
    if plan.kind != "action" and (plan.kind, plan.scope) != ("description", "page_wide"):
        requests.extend(InspectHtml(operation="inspect_html", region_id=ref) for ref in scope)
    if plan.requires_layout or plan.supporting_layout:
        targets = list(dict.fromkeys([*targets, *(regions[ref].element_id for ref in scope if ref in regions)]))
        measured = {
            operation.element_id for operation in requests
            if isinstance(operation, InspectStyles) and operation.include_layout
        }
        requests.extend(_layout_styles(element) for element in targets if element not in measured)
    return _unique(requests)


def _parse_plan(output: str, *, stage: Literal["planning", "refinement"]) -> ScopeOutcome:
    """Validate an Agent plan and report only the failing schema field for its stage."""
    try:
        return scope_outcome.validate_json(output)
    except ValidationError as error:
        reason, path = validation_output_details(error, safe_fields={
            "plan", "needs_clarification", "status", "kind", "scope", "region_ids", "element_ids", "expected_outcomes",
            "target_selector", "text_scale", "supporting_layout", "purpose", "preserved_interactions", "excluded_regions", "reason", "requires_layout",
            "requires_complete_style_sources", "question", "context_requests", "operation", "list_regions", "inspect_html",
            "inspect_styles", "lookup_relationships", "resolve_target", "find_by_role", "role", "name",
            "parent_id", "region_id", "element_id", "selector",
            "properties", "rule_ids", "include_layout", "include_accessible_name", "cursor",
        })
        raise InvalidModelOutput("agent", reason=reason, stage=stage, path=path) from None


async def _plan_with_agent(request: StartInspectionRequest) -> ScopeOutcome:
    """Send the compact overview to the Agent and return its typed decision."""
    return await _complete_plan(SCOPE_PROMPT, request.model_dump_json(exclude_none=True), stage="planning")


async def _complete_plan(prompt: str, payload: str, *, stage: Literal["planning", "refinement"]) -> ScopeOutcome:
    """Parse a completed plan and retry a JSON or schema failure once with the same input."""
    try:
        output = await complete("agent", prompt, payload, output_schema=_SCOPE_OUTPUT_SCHEMA)
        return _parse_plan(output, stage=stage)
    except InvalidModelOutput as error:
        if error.reason not in {"invalid_json", "invalid_shape"}:
            raise
        # The provider adapter rejects completed replies with no visible text before parsing.
        if error.stage == "completion" and error.provider_stop_reason != "end_turn":
            raise
        location = f" at {error.path}" if error.path else ""
        retry_prompt = (
            f"{prompt}\n\nThe previous reply failed output validation ({error.reason}{location}). "
            "Use the same input to return exactly one JSON object matching the configured output schema."
        )
    return _parse_plan(
        await complete("agent", retry_prompt, payload, output_schema=_SCOPE_OUTPUT_SCHEMA), stage=stage,
    )


def _text_scale_hint(request: StartInspectionRequest) -> tuple[TextScaleFactor | None, bool]:
    """Provide a measured fallback for clear enlargement requests and flag explicit doubling."""
    original = request.text.casefold()
    # A detail to preserve in an answer must not change the original request into a color or spacing edit.
    if _TEXT_INFORMATION.search(original) or not _TEXT_REQUEST.search(original) or _OTHER_VISUAL_CHANGE.search(original):
        return None, False
    text = "\n".join([original, *(turn.answer.casefold() for turn in request.clarifications)])
    if _DOUBLE_REQUEST.search(text):
        return 2, True
    if not _TEXT_ENLARGEMENT.search(text):
        return None, False
    if _SLIGHT_ENLARGEMENT.search(text):
        return 1.25, False
    if _LARGE_ENLARGEMENT.search(text):
        return 2, False
    return 1.5, False


def _ambiguous_home_article(request: StartInspectionRequest) -> bool:
    """Identify unqualified article requests on home pages that admit two different targets."""
    path = urlsplit(request.overview.url).path.casefold().rstrip("/")
    text = request.text.casefold()
    return (
        bool(_HOME_PATH.search(path)) and bool(_ARTICLE_TEXT.search(text))
        and not _EXPLICIT_ARTICLE_PART.search(text)
    )


def _homepage_choice(request: StartInspectionRequest) -> Literal["lead", "body"] | None:
    """Resolve an answer to the one known homepage question, including ordinary references to its options."""
    for turn in reversed(request.clarifications):
        if turn.topic != "homepage_article":
            continue
        answer = re.sub(r"[^\w\s]", " ", turn.answer.casefold()).strip()
        if re.search(r"\b(?:not|don t)\b|(?:^|\s)לא\s", answer):
            return None
        option = re.split(r"[,;.!?]", turn.answer.casefold(), maxsplit=1)[0].strip()
        lead = option in {"1", "one"} or bool(_FIRST_OPTION.fullmatch(option) or _ON_THIS_PAGE.fullmatch(option) or _HOME_LEAD.search(answer))
        body = option in {"2", "two", "the article itself", "the story itself"} or bool(_SECOND_OPTION.fullmatch(option) or _HOME_BODY.search(answer))
        if lead != body:
            return "lead" if lead else "body"
        return None
    return None


def _no_clarification_progress(request: StartInspectionRequest, reason: str, kind: ResultKind = "adaptation") -> dict:
    """End a clarification when this document cannot resolve it. The reason is a sentence for the person, so it is also
    the reply's hint."""
    return {"reply": ContextUnavailableReply(
        **_identity(request), protocol_version=request.protocol_version, status="context_unavailable",
        kind=kind, coverage=request.overview.coverage, missing=[reason], hint=reason,
    )}


def _clarify(request: StartInspectionRequest, question: str, *, topic: ClarificationTopic | None = None,
             kind: ResultKind = "adaptation", choice_element_ids: list[str] = ()) -> dict:
    """Allow useful follow-ups while preventing repeated, unanswered clarification loops."""
    def key(text: str) -> str:
        return " ".join(re.findall(r"\w+", text.casefold()))

    if any(
        key(turn.question) == key(question)
        for turn in request.clarifications
    ):
        reason = (
            "לא הצלחתי לזהות את החלק שהתכוונת אליו. אפשר לציין כותרת, או לתאר איפה הטקסט מתחיל, ולשלוח בקשה חדשה."
            if re.search(r"[א-ת]", request.text)
            else "I still couldn't identify that part of the page. Try a new request with its heading or where the text starts."
        )
        return _no_clarification_progress(request, reason, kind)
    choices = []
    if request.resumable_clarifications and request.verified_focus and choice_element_ids:
        candidates = {item.element_id: item for item in request.overview.control_candidates}
        if len(set(choice_element_ids)) != len(choice_element_ids) or any(ref not in candidates for ref in choice_element_ids):
            raise InvalidModelOutput("agent", reason="invalid_reference", stage="clarification", path="choice_element_ids")
        choices = [candidates[ref] for ref in choice_element_ids]
    return {"reply": NeedsClarificationReply(
        **_identity(request), protocol_version=request.protocol_version, status="needs_clarification", question=question,
        topic=topic if request.structured_clarifications else None,
        question_id=uuid4() if request.resumable_clarifications else None, choices=choices,
    )}


async def route_and_plan(state: ContextState, *, planner: Planner = _plan_with_agent) -> dict:
    """Return a clarification or initialize inspection from the accepted plan."""
    request = state["request"]
    if state.get("screen_binding"):
        # Selection and binding were validated before entering the checkpointed graph.
        return {"plan": state["plan"], "regions": state["regions"],
                "selected_requests": state["selected_requests"], "queue": [], "resume_stage": "agent"}
    amount, explicit = _text_scale_hint(request)
    measured = amount is not None or request.preview_feedback is not None
    planner_request = request
    if measured and _ambiguous_home_article(request):
        if not request.clarifications:
            question = (
                "התכוונת לכותרת ולתקציר בעמוד הזה, או לטקסט בגוף הכתבה לאחר פתיחתה?"
                if re.search(r"[א-ת]", request.text)
                else "Do you mean the lead headline and summary on this page, or the body text after opening the story?"
            )
            return _clarify(request, question, topic="homepage_article")
        choice = _homepage_choice(request)
        if choice == "body":
            reason = (
                "יש לפתוח את הכתבה ולשלוח את הבקשה בעמוד הכתבה כדי להגדיל את גוף הטקסט."
                if re.search(r"[א-ת]", request.text)
                else "Open the story, then ask to enlarge the body text on the story page."
            )
            return _no_clarification_progress(request, reason)
        if choice == "lead":
            planner_request = request.model_copy(update={"text": request.text +
                "\nThe user chose the lead headline and summary on this homepage. Honor any more specific part named in the answer."})
    plan = focus_plan(state["chosen_control"]) if state.get("chosen_control") else await planner(planner_request)
    if isinstance(plan, Clarification):
        offered = state.get("allowed_choice_ids")
        if offered and any(ref not in offered for ref in plan.choice_element_ids):
            return _no_clarification_progress(request, "The follow-up did not refer to the offered controls. Start a new request.", "action")
        return _clarify(request, plan.question, choice_element_ids=plan.choice_element_ids or offered)
    if state.get("allowed_choice_ids") and (
        plan.kind != "action" or len(plan.element_ids) != 1 or plan.element_ids[0] not in state["allowed_choice_ids"]
    ):
        return _no_clarification_progress(request, "The answer did not identify one of the offered controls. Start a new request.", "action")
    if measured:
        if plan.kind != "adaptation":
            return _clarify(request, "Which text on the page would you like enlarged?")
        factor = amount if explicit else plan.text_scale or amount or 1.5
        plan = plan.model_copy(update={"text_scale": factor})
    regions = {region.region_id: region for region in request.overview.regions}
    _check_plan({**state, "regions": regions}, plan)
    focus_lookup = _focus_lookup(request, plan)
    selected = [focus_lookup] if focus_lookup is not None else _selected_requests(plan, regions)
    if lookup := _target_lookup(plan) or focus_lookup:
        initial = [lookup]
    else:
        initial = [ListRegions(operation="list_regions")] if _walks_page(plan) else selected
    return {"plan": plan, "regions": regions, "selected_requests": selected, "queue": initial, "resume_stage": "agent"}


def _page_items(result: InspectionResult) -> set[str]:
    """Return stable evidence items so a new cursor alone cannot count as progress."""
    evidence = result.evidence
    if isinstance(evidence, RegionEvidence):
        return {region.region_id for region in evidence.regions}
    if isinstance(evidence, (HtmlEvidence, ElementMatches)):
        return set(evidence.element_ids)
    if isinstance(evidence, StyleEvidence):
        return (
            {f"element:{element.element_id}" for element in evidence.elements}
            | {f"rule:{rule.rule_id}" for rule in evidence.rules}
            | {f"property:{name}" for name in evidence.computed}
        )
    if isinstance(evidence, RelationshipEvidence):
        return {f"{item.kind}:{item.element_id}" for item in evidence.relationships}
    return set()


def _followups(
    result: InspectionResult, evidence: dict[str, InspectionResult], plan: ScopePlan, *, expand_scope: bool = True,
) -> tuple[list[InspectionRequest], list[str]]:
    """Follow only issued cursors and references, and flag page chains that stop adding evidence."""
    operation = result.request
    page = result.evidence
    next_requests = []
    missing = []
    if operation.cursor is not None or result.next_cursor is not None:
        earlier = set().union(*(
            _page_items(previous) for previous in evidence.values()
            if _operation_key(previous.request) == _operation_key(operation)
        ))
        next_page = operation.model_copy(update={"cursor": result.next_cursor})
        if (
            not (_page_items(result) - earlier)
            or result.next_cursor is not None and (_key(next_page) in evidence or next_page == operation)
        ):
            missing.append(f"{operation.operation} pagination stopped making progress.")
        elif result.next_cursor is not None:
            next_requests.append(next_page)
    if isinstance(page, RegionEvidence) and isinstance(operation, ListRegions):
        if any(region.parent_id != operation.parent_id for region in page.regions):
            missing.append("A region listing did not match its requested parent.")
        elif expand_scope and _walks_page(plan):
            next_requests.extend(
                ListRegions(operation="list_regions", parent_id=region.region_id)
                for region in page.regions if region.child_region_count != 0
            )
    if expand_scope and isinstance(page, TargetEvidence) and result.next_cursor is None:
        targets = {ref for previous in evidence.values() if _operation_key(previous.request) == _operation_key(operation)
                   and isinstance(previous.evidence, TargetEvidence) for ref in previous.evidence.element_ids}
        targets.update(page.element_ids)
        if plan.kind == "action" and len(targets) == 1:
            next_requests.append(LookupRelationships(operation="lookup_relationships", element_id=targets.pop()))
        elif plan.target_selector is None and plan.kind != "action" and (plan.kind, plan.scope) != ("description", "page_wide"):
            next_requests.extend(InspectHtml(operation="inspect_html", region_id=ref) for ref in result.coverage.covered)
            if plan.requires_layout:
                next_requests.extend(_layout_styles(element_id) for element_id in sorted(targets))
    return next_requests, missing


def _is_shell(region: RegionSummary) -> bool:
    """Avoid requesting a whole document wrapper when separately inspectable descendants exist."""
    return region.region_kind == "document" and bool(region.child_region_count)


def _html_pages(results: Iterable[InspectionResult]) -> list[list[InspectionResult]]:
    """Group accepted markup by capture and retain only closed cursor chains."""
    groups: dict[str, list[InspectionResult]] = {}
    for result in results:
        if isinstance(result.request, InspectHtml):
            groups.setdefault(_operation_key(result.request), []).append(result)
    return [
        pages for pages in groups.values()
        if pages[0].request.cursor is None and all(isinstance(result.evidence, HtmlEvidence) for result in pages)
        and pages[-1].next_cursor is None
    ]


def _html_coverage(pages: list[InspectionResult]) -> set[str]:
    """Keep coverage established by a capture unless a later page leaves it open."""
    covered: set[str] = set()
    for result in pages:
        covered.update(result.coverage.covered)
        covered.difference_update(result.coverage.pending, (gap.region_id for gap in result.coverage.unavailable))
    return covered


def _html_observations(
    state: ContextState, operation: InspectHtml, evidence: Iterable[InspectionResult],
) -> list[InspectionResult]:
    """Find markup proving the requested region and its explicitly targeted elements."""
    regions = state["regions"]
    plan = state["plan"]
    evidence = list(evidence)
    owners = _element_owners(regions.values()) | _target_owners(evidence)
    targets = {*plan.element_ids, *(ref for area in plan.supporting_layout for ref in area.element_ids)}
    required = {element for element in targets if owners.get(element) == operation.region_id}
    required.update(state.get("required_markup_elements", {}).get(operation.region_id, []))
    groups = _html_pages(evidence)
    for pages in sorted(groups, key=lambda group: group[0].request.region_id != operation.region_id):
        root = pages[0].request.region_id
        if (
            _in_subtree(operation.region_id, root, regions) is True
            and operation.region_id in _html_coverage(pages)
            and required.issubset(ref for result in pages for ref in result.evidence.element_ids)
        ):
            return pages
    return []


def _pending_inspections(
    state: ContextState, queue: Iterable[InspectionRequest], evidence: dict[str, InspectionResult],
) -> tuple[list[InspectionRequest], list[InspectionRequest]]:
    """Schedule unproven facts, holding a child until a required ancestor finishes."""
    pending = [
        operation for operation in _unique(queue) if _key(operation) not in evidence
        and (operation.cursor is not None or not _operation_observations(state, operation, evidence.values()))
    ]
    ready, deferred = [], []
    for operation in pending:
        if isinstance(operation, InspectHtml) and operation.cursor is None and any(
            isinstance(ancestor, InspectHtml) and ancestor.region_id != operation.region_id
            and _in_subtree(operation.region_id, ancestor.region_id, state["regions"]) is True
            for ancestor in pending
        ):
            deferred.append(operation)
        else:
            ready.append(operation)
    return ready, deferred


def _target_group(plan: ScopePlan, evidence: dict[str, InspectionResult]) -> tuple[str, ...]:
    """Read the accepted match IDs for the plan's explicit target selector."""
    lookup = _target_lookup(plan)
    result = evidence.get(_key(lookup)) if lookup is not None else None
    if result is not None and isinstance(result.evidence, TargetEvidence) and target_query_complete(result):
        return tuple(result.evidence.element_ids)
    return ()


def _layout_work(
    state: ContextState, evidence: dict[str, InspectionResult],
) -> tuple[list[InspectionRequest], list[str], dict[str, list[str]]]:
    """Find layout observations and keep the element required in each newly inferred HTML fragment."""
    plan = state["plan"]
    required = {region: list(elements) for region, elements in state.get("required_markup_elements", {}).items()}
    if not (plan.requires_layout or plan.supporting_layout):
        return [], [], required
    regions = state["regions"]
    scopes = {*plan.region_ids, *(ref for area in plan.supporting_layout for ref in area.region_ids)}
    targets = dict.fromkeys([*plan.element_ids, *(ref for area in plan.supporting_layout for ref in area.element_ids)])
    html = [result for pages in _html_pages(evidence.values()) for result in pages]
    markup_elements = {ref for result in html for ref in result.evidence.element_ids}
    markup_roots = {result.request.region_id: result.evidence.element_ids[0] for result in html if result.request.cursor is None}
    requests = []
    missing = []
    if group := _target_group(plan, evidence):
        # The Programmer can read each target's runtime size. One sample is enough
        # to show how the site styles a target without reading all of their ancestors.
        if plan.requires_layout and not any(
            isinstance(result.request, InspectStyles) and result.request.include_layout
            and result.request.element_id in group for result in evidence.values()
        ):
            requests.append(_layout_styles(group[0]))
    for scope in sorted(scopes):
        operation = InspectHtml(operation="inspect_html", region_id=scope)
        if _html_observations(state, operation, evidence.values()):
            root = regions[scope].element_id if scope in regions else markup_roots[scope]
            targets[root] = None
        else:
            missing.append(f"Markup for layout region {scope} is missing.")
    styles = [result for result in evidence.values() if isinstance(result.evidence, StyleEvidence) and result.request.include_layout]
    root_regions = {
        region.element_id: region for region in regions.values()
        if region.region_id in scopes or region.region_kind != "document" and region.tag not in {"html", "body"}
    }
    for target in targets:
        observed = [result for result in styles if result.request.element_id == target]
        operation = _layout_styles(target)
        attempted = any(
            isinstance(result.request, InspectStyles) and result.request.element_id == target
            and result.request.include_layout for result in evidence.values()
        )
        if not attempted:
            requests.append(operation)
        if target in markup_elements:
            continue
        ancestor = next((root_regions[element.element_id] for result in observed for element in result.evidence.elements
                         if element.element_id in root_regions), None)
        if ancestor is not None and ancestor.region_id not in markup_roots:
            operation = InspectHtml(operation="inspect_html", region_id=ancestor.region_id)
            if _key(operation) not in evidence:
                requests.append(operation)
                if target not in required.setdefault(ancestor.region_id, []):
                    required[ancestor.region_id].append(target)
                continue
        missing.append(f"Markup containing layout element {target} could not be established.")
    return _unique(requests), missing, required


def _summarize_coverage(state: ContextState, evidence: dict[str, InspectionResult]) -> Coverage:
    """Summarize structural coverage for descriptions and fragment coverage for adaptations."""
    overview = state["request"].overview
    global_scope = _walks_page(state["plan"])
    outline = global_scope and state["plan"].kind == "description"
    selected = {
        *state["plan"].region_ids,
        *(ref for area in state["plan"].supporting_layout for ref in area.region_ids),
        *(op.region_id for op in state["selected_requests"] if isinstance(op, InspectHtml)),
    }
    pending = set(state["regions"]) | set(overview.coverage.pending) | set(overview.coverage.covered) if global_scope else selected
    gaps = {
        item.region_id: item.reason for item in overview.coverage.unavailable
        if global_scope or item.region_id in selected
    }
    markup = set().union(*(_html_coverage(pages) for pages in _html_pages(evidence.values())))
    covered = set(markup)
    if outline:
        covered.update(ref for ref in overview.coverage.covered if ref in state["regions"])
    owners = _element_owners(state["regions"].values()) | _target_owners(evidence.values())
    for result in evidence.values():
        if isinstance(result.evidence, RegionEvidence) and outline:
            covered.update(region.region_id for region in result.evidence.regions)
        elif isinstance(result.request, InspectStyles):
            owner = owners.get(result.request.element_id)
            if isinstance(result.evidence, StyleEvidence) and owner in result.coverage.covered:
                covered.add(owner)
            # Source or applicability gaps describe the style evidence, not missing DOM coverage.
            continue
        elif isinstance(result.evidence, RelationshipEvidence):
            owner = owners.get(result.request.element_id)
            if owner in result.coverage.covered:
                covered.add(owner)
        elif isinstance(result.evidence, ElementMatches):
            resolved = {owners.get(element_id) for element_id in result.evidence.element_ids}
            covered.update(resolved.intersection(result.coverage.covered))
        pending.update(result.coverage.pending)
        gaps.update(
            (item.region_id, item.reason) for item in result.coverage.unavailable
            if not isinstance(result.request, InspectHtml) or item.region_id not in markup
        )
    if global_scope and not outline:
        # Layout evidence alone cannot turn a global markup gap into covered content.
        covered &= markup
        for region in state["regions"].values():
            if _is_shell(region) and region.region_id not in covered:
                gaps[region.region_id] = "The document wrapper was outside the selected HTML fragments."
    return Coverage(
        covered=sorted(covered - gaps.keys()),
        pending=sorted(pending - covered - gaps.keys()),
        unavailable=[UnavailableRegion(region_id=ref, reason=reason) for ref, reason in sorted(gaps.items())],
    )


def _listing_gaps(state: ContextState, evidence: dict[str, InspectionResult]) -> dict[str, str]:
    """Locate declared global branches that a completed traversal did not enumerate."""
    if not _walks_page(state["plan"]):
        return {}
    children: dict[str | None, set[str]] = {}
    gaps = {}
    for result in evidence.values():
        if not isinstance(result.request, ListRegions):
            continue
        if isinstance(result.evidence, RegionEvidence):
            children.setdefault(result.request.parent_id, set()).update(region.region_id for region in result.evidence.regions)
        elif result.request.parent_id is not None:
            ref = result.request.parent_id
            gaps[ref] = f"The children of region {ref} could not be listed."
    return gaps | {
        region.region_id: f"The region listing did not cover all declared children of {region.region_id}."
        for region in state["regions"].values()
        if (region.child_region_count or 0) > len(children.get(region.region_id, set()))
        or region.region_id not in children.get(region.parent_id, set())
    }


def _style_gaps(operation: InspectStyles, results: Iterable[InspectionResult]) -> list[str]:
    """Name each missing current value, measured bound, or full source rule."""
    styles = [result.evidence for result in results if isinstance(result.evidence, StyleEvidence)]
    computed = {name for page in styles for name, value in page.computed.items() if value.strip()}
    rules = {rule.rule_id for page in styles for rule in page.rules if not rule.projected}
    bounds = any(element.element_id == operation.element_id and element.bounds is not None
                 for page in styles for element in page.elements)
    element = operation.element_id
    missing = [f"Computed CSS property {name} for element {element} is unavailable."
               for name in sorted(set(operation.properties) - computed)]
    missing.extend(f"Full CSS rule {rule} for element {element} is unavailable."
                   for rule in sorted(set(operation.rule_ids) - rules))
    if operation.include_layout and not bounds:
        missing.append(f"Layout bounds for element {element} are unavailable.")
    if not (operation.properties or operation.rule_ids or operation.include_layout) and not (
        computed or bounds or any(page.rules for page in styles)
        or any(element.inline for page in styles for element in page.elements)
    ):
        missing.append(f"No usable style evidence was returned for element {element}.")
    return missing


def _operation_observations(
    state: ContextState, operation: InspectionRequest, evidence: Iterable[InspectionResult],
) -> list[InspectionResult]:
    """Find the same-observation inspection pages that can establish a requested fact."""
    if isinstance(operation, InspectHtml):
        return _html_observations(state, operation, evidence)
    results = list(evidence)
    if isinstance(operation, InspectStyles) and (operation.properties or operation.rule_ids or operation.include_layout):
        signature = _request_signature(operation)
        related = [result for result in results if isinstance(result.request, InspectStyles)
                   and result.request.element_id == operation.element_id]
        direct = [result for result in related if _request_signature(result.request) == signature]
        missing = set(_style_gaps(operation, direct))
        if not missing:
            return direct
        contributing = list(direct)
        for result in related:
            if result in direct:
                continue
            remaining = missing.intersection(_style_gaps(operation, [result]))
            if remaining != missing:
                contributing.append(result)
                missing = remaining
                if not missing:
                    return contributing
        return direct
    return [result for result in results if _operation_key(result.request) == _operation_key(operation)]


def _evidence_gaps(
    state: ContextState, operations: Iterable[InspectionRequest], evidence: Iterable[InspectionResult],
) -> list[str]:
    """Assess required facts using the accepted evidence that can prove each one."""
    missing = []
    evidence = list(evidence)
    for operation in _unique(op.model_copy(update={"cursor": None}) for op in operations):
        results = _operation_observations(state, operation, evidence)
        if isinstance(operation, InspectHtml):
            if not results:
                missing.append(f"Markup for region {operation.region_id} is missing.")
                missing.extend(
                    gap.reason for result in evidence if _operation_key(result.request) == _operation_key(operation)
                    for gap in result.coverage.unavailable if gap.region_id == operation.region_id
                )
        elif isinstance(operation, InspectStyles):
            observations = results if not (operation.properties or operation.rule_ids or operation.include_layout) else (
                result for result in evidence if isinstance(result.request, InspectStyles)
                and result.request.element_id == operation.element_id
            )
            missing.extend(_style_gaps(operation, observations))
        elif any(result.evidence is None for result in results):
            missing.extend(gap.reason for result in results for gap in result.coverage.unavailable)
        elif state["plan"].kind == "action" and isinstance(operation, ResolveTarget) and len({
            element for result in results if isinstance(result.evidence, TargetEvidence)
            for element in result.evidence.element_ids
        }) != 1:
            missing.append("The action's selector did not identify exactly one target in the observed document.")
    return missing


def _required_gaps(
    state: ContextState, evidence: dict[str, InspectionResult], coverage: Coverage,
) -> list[str]:
    """Identify gaps in the plan's required observations and overall coverage."""
    plan = state["plan"]
    outline = _bounded_outline(state)
    global_adaptation = plan.kind == "adaptation" and _walks_page(plan)
    mandatory = [
        *(operation for operation in state["selected_requests"] if not (
            isinstance(operation, ListRegions) and (outline or global_adaptation and operation.parent_id is not None)
        )),
        *(result.request for result in evidence.values() if isinstance(result.request, ListRegions)
          and not (outline or global_adaptation and result.request.parent_id is not None)),
    ]
    if plan.requires_layout and (group := _target_group(plan, evidence)):
        sample = _layout_styles(group[0])
        if sample not in plan.context_requests:
            mandatory = [operation for operation in mandatory if operation != sample]
    missing = _evidence_gaps(state, mandatory, evidence.values())
    selected_regions = {operation.region_id for operation in state["selected_requests"] if isinstance(operation, InspectHtml)}
    for region in coverage.pending:
        if (_walks_page(plan) and not (global_adaptation or outline)
            or region in selected_regions or region in plan.region_ids):
            missing.append(f"Coverage for region {region} remains pending.")
    if not evidence and not (state["request"].verified_focus and _can_describe_from_overview(state)):
        missing.append("The plan did not identify any page context to inspect.")
    return list(dict.fromkeys(missing))


def _scope_observations(state: ContextState) -> tuple[dict[str, str], dict[str, set[str]]]:
    """Index observed owners and elements from accepted, rooted fragments."""
    evidence = state["evidence"].values()
    owners = _element_owners(state["regions"].values()) | _target_owners(evidence)
    markup: dict[str, set[str]] = {}
    for result in evidence:
        if isinstance(result.evidence, HtmlEvidence):
            markup.setdefault(result.request.region_id, set()).update(result.evidence.element_ids)
    return owners, markup


def _element_in_region(
    element: str, root: str, regions: dict[str, RegionSummary],
    owners: dict[str, str], markup: dict[str, set[str]],
) -> bool | None:
    """Determine a match's membership from its owner or a proven rooted fragment."""
    if element in owners:
        membership = _in_subtree(owners[element], root, regions)
        if membership is not None:
            return membership
    for fragment, members in markup.items():
        if element not in members:
            continue
        if _in_subtree(fragment, root, regions) is True:
            return True
        if _in_subtree(fragment, root, regions) is False and _in_subtree(root, fragment, regions) is False:
            return False
    return None


def _scope_areas(state: ContextState) -> tuple[tuple[ScopeArea, ...], list[str]]:
    """Normalize equivalent boundaries and identify conflicting or blanket grants."""
    plan = state["plan"]
    regions = state["regions"]
    owners, markup = _scope_observations(state)
    primary = [(ref, None) for ref in plan.region_ids] + [(None, ref) for ref in plan.element_ids]
    target_group = _target_group(plan, state["evidence"])
    entries = [("primary", region, element, None, ()) for region, element in primary]
    for area in plan.supporting_layout:
        targets = [(ref, None) for ref in area.region_ids] + [(None, ref) for ref in area.element_ids]
        entries.extend(
            ("supporting_layout", region, element, area.purpose, tuple(area.preserved_interactions))
            for region, element in targets
        )
    entries = list(dict.fromkeys(entries))
    issues = [] if primary or target_group else ["The plan needs an explicit primary element or region for the requested change."]
    document_regions = {
        region.region_id for region in regions.values()
        if region.region_kind == "document" or region.tag in {"html", "body"}
    }
    document_regions.update(
        result.request.region_id for result in state["evidence"].values()
        if isinstance(result.evidence, HtmlEvidence) and result.request.cursor is None
        and re.match(r"\s*<(?:html|body)(?=[\s/>])", result.evidence.html, re.IGNORECASE)
    )
    root_elements = {region.region_id: region.element_id for region in regions.values()}
    complete_roots = set()
    for result in state["evidence"].values():
        if not isinstance(result.evidence, HtmlEvidence) or result.request.cursor is not None:
            continue
        root = result.request.region_id
        root_elements.setdefault(root, result.evidence.element_ids[0])
        if result.status == "complete":
            complete_roots.add(root)

    conflicts: dict[tuple[str, str], bool | None] = {}
    redundant = set()
    for index, (role, region, element, purpose, interactions) in enumerate(entries):
        if region in document_regions:
            issues.append(f"The document wrapper {region} cannot grant changes to its entire subtree.")
        for other_index, (other_role, other_region, other_element, other_purpose, other_interactions) in enumerate(entries):
            if index == other_index:
                continue
            if region is None:
                contains = element == other_element
            elif other_region is not None:
                contains = _in_subtree(other_region, region, regions)
                if contains is None and (other_root := root_elements.get(other_region)) is not None:
                    if other_root in markup.get(region, ()):
                        contains = True
                    elif region in complete_roots:
                        contains = False
            else:
                contains = _element_in_region(other_element, region, regions, owners, markup)
                if contains is None and region in complete_roots:
                    contains = False
            if (role, purpose, interactions) != (other_role, other_purpose, other_interactions):
                first, second = sorted((region or element, other_region or other_element))
                if contains is True:
                    conflicts[first, second] = True
                elif contains is None:
                    conflicts.setdefault((first, second), None)
            elif contains is True:
                redundant.add(other_index)
    for (first, second), overlap in conflicts.items():
        if overlap:
            issues.append(f"Change boundaries {first} and {second} have overlapping permissions.")
        else:
            issues.append(f"The relationship between change boundaries {first} and {second} could not be verified.")
    for _, region, element, _, _ in entries if target_group else ():
        if region is None:
            if element in target_group:
                issues.append("A supporting layout element is also one of the requested targets.")
            continue
        memberships = {_element_in_region(ref, region, regions, owners, markup) for ref in target_group}
        if True in memberships:
            issues.append("A supporting layout region overlaps the requested targets. Select its exact layout element.")
        elif None in memberships and region not in complete_roots:
            issues.append("The relationship between a supporting layout region and the requested targets is unverified.")
    areas = tuple(
        ScopeArea(
            area_id=f"area-{index}", role=role, region_id=region, element_id=element,
            purpose=purpose, preserved_interactions=interactions,
        )
        for index, (role, region, element, purpose, interactions) in enumerate(
            (entry for index, entry in enumerate(entries) if index not in redundant), start=2 if target_group else 1,
        )
    )
    if target_group:
        areas = (ScopeArea(
            area_id="area-1", role="primary", target_selector=plan.target_selector, target_element_ids=target_group,
        ), *areas)
    if plan.text_scale is not None and (not target_group or len(areas) != 1):
        issues.append("The text operation needs the observed target set. Use a general adaptation for additional layout changes.")
    return areas, list(dict.fromkeys(issues))


def _scope_requirements(
    state: ContextState, areas: tuple[ScopeArea, ...], listing_gaps: dict[str, str],
) -> tuple[list[str], list[str]]:
    """Separate unresolved classifications from missing evidence in explicitly required regions."""
    plan = state["plan"]
    regions = state["regions"]
    evidence = state["evidence"].values()
    roots = {area.region_id for area in areas if area.region_id is not None}
    covered = {ref for result in evidence if isinstance(result.evidence, HtmlEvidence) for ref in result.coverage.covered}
    missing = [f"Rooted markup for required region {ref} could not be verified." for ref in sorted(roots - covered)]
    issues = []
    if not _walks_page(plan):
        return issues, missing

    unavailable = {gap.region_id: gap.reason for gap in state["coverage"].unavailable}
    excluded = {area.region_id for area in plan.excluded_regions}
    owners, markup = _scope_observations(state)
    exact_owners = set()
    for area in areas:
        if area.element_id is None:
            continue
        element = area.element_id
        owner = owners.get(element)
        if owner is None:
            issues.append(f"The owning region of page-wide target element {element} could not be verified.")
            continue
        exact_owners.add(owner)
        if owner not in covered or not any(
            element in members and _in_subtree(owner, fragment, regions) is True
            for fragment, members in markup.items()
        ):
            issues.append(f"Local markup for page-wide target element {element} in region {owner} could not be verified.")

    # A document wrapper can still own local controls or text outside its child regions.
    candidates = set(regions) | unavailable.keys() | set(state["coverage"].pending) | exact_owners
    for ref in sorted(candidates):
        included = any(_in_subtree(ref, root, regions) is True for root in roots)
        if ref in excluded:
            if included or ref in exact_owners:
                issues.append(f"Region {ref} is excluded and also contains a planned change target.")
            continue
        if included and ref not in covered:
            missing.append(f"Coverage for required page-wide region {ref} could not be verified.")
        elif not included and ref not in exact_owners:
            issue = f"Page-wide scope for region {ref} is unverified."
            if ref in unavailable:
                issue = f"{issue} {unavailable[ref]}"
            issues.append(issue)
    # A local exclusion leaves the relevance of unlisted descendants unresolved.
    missing.extend(listing_gaps.values())
    return issues, missing


def _verify_scope(state: ContextState) -> VerifiedScope:
    """Freeze the normalized scope once the planning observations satisfy its requirements."""
    areas, issues = _scope_areas(state)
    if issues:
        raise ValueError("Scope verification requires a resolved adaptation plan.")
    return VerifiedScope(
        **_identity(state["request"]), areas=areas, expected_outcomes=tuple(state["plan"].expected_outcomes),
        obligations=tuple(state['plan'].obligations),
    )


def select_role_evidence(
    state: ContextState, role: Role, *, requests: Iterable[InspectionRequest] | None = None,
) -> EvidenceView | None:
    """Project the role's starting observations or the details it explicitly requested."""
    by_role = {
        "agent": {"list_regions", "inspect_html", "inspect_styles", "lookup_relationships", "resolve_target", "find_by_role"},
        "programmer": {"inspect_html", "inspect_styles", "lookup_relationships", "resolve_target", "find_by_role"},
        "reviewer": {"inspect_styles", "lookup_relationships", "resolve_target", "find_by_role"},
    }
    evidence = state.get("evidence", {})
    selected = requests if requests is not None else (
        operation for operation in state.get("selected_requests", []) if operation.operation in by_role[role]
        and not (role == "agent" and (state["plan"].kind, state["plan"].scope) == ("description", "page_wide")
                 and isinstance(operation, ListRegions))
    )
    keys = {_key(result.request) for operation in selected
            for result in _operation_observations(state, operation, evidence.values())}
    if state.get("screen_binding") and requests is None:
        # Optional facts should still inform generation; optional means not a prerequisite.
        keys.update(key for key, result in evidence.items()
                    if result.evidence is not None and result.request.operation != "list_regions")
    results = [result for key, result in evidence.items() if key in keys]
    if not results:
        return None
    overview = state["request"].overview
    return EvidenceView(document_id=overview.document_id, page_version=overview.page_version, results=results)


def _collect_results(
    state: ContextState, *, expand_scope: bool = True, static_selectors: set[str] | None = None,
) -> tuple[dict, list[InspectionRequest], list[str], dict]:
    """Validate, index and paginate the exact evidence returned for the pending batch."""
    plan = state["plan"]
    evidence = dict(state.get("evidence", {}))
    regions = dict(state["regions"])
    queue = list(state["queue"])
    selected_requests = list(state["selected_requests"])
    target_lookup = _target_lookup(plan)
    focus_lookup = _focus_lookup(state["request"], plan)
    outline = _bounded_outline(state)
    missing = []
    invalid_markup = {}
    needs_fresh_inspection = False
    if received := state.get("received"):
        for result in received.results:
            supplementary = (bool(state.get("screen_binding")) and state.get("resume_stage") == "agent"
                             and not state.get("active_role_requests") and result.request not in selected_requests)
            try:
                overview = state["request"].overview
                if (result.document_id, result.page_version) != (overview.document_id, overview.page_version):
                    raise PageEvidenceChanged("Inspection evidence did not match the planned page observation.")
                if isinstance(result.request, InspectHtml):
                    result = _correlate_markup(result, regions, evidence.values())
                if isinstance(result.evidence, RegionEvidence):
                    result = _correlate_listing(result, regions)
                    owners = _element_owners(result.evidence.regions)
                    if any(owners.get(element, owner) != owner for element, owner in _target_owners(evidence.values()).items()):
                        raise PageEvidenceChanged("A region listing contradicted previously observed element ownership.")
                if isinstance(result.evidence, ElementMatches) and result.evidence.owner_region_ids:
                    owners = _element_owners(regions.values()) | _target_owners(evidence.values())
                    if any(owners.get(element, owner) != owner for element, owner in result.evidence.owner_region_ids.items()):
                        raise PageEvidenceChanged("An element lookup contradicted previously observed region ownership.")
                if isinstance(result.evidence, StyleEvidence) and (
                    result.request.cursor is None or result.evidence.computed
                ) and (not result.evidence.elements or result.evidence.elements[0].element_id != result.request.element_id):
                    raise ValueError(f"Style evidence did not identify requested element {result.request.element_id}.")
            except ValueError as error:
                if outline and isinstance(result.request, ListRegions):
                    ref = result.request.parent_id or f"{result.document_id}:outline"
                    invalid_markup[ref] = "The page structure changed while this part of the outline was being read."
                elif not supplementary or isinstance(error, PageEvidenceChanged):
                    missing.append(str(error))
                    needs_fresh_inspection |= isinstance(error, PageEvidenceChanged)
                if isinstance(result.request, InspectHtml):
                    invalid_markup[result.request.region_id] = str(error)
                continue
            if supplementary or isinstance(result.request, ResolveTarget) and (not expand_scope or result.request == focus_lookup):
                followups, gaps = [], []
            else:
                followups, gaps = _followups(result, evidence, plan, expand_scope=expand_scope)
            queue.extend(followups)
            missing.extend(gaps)
            evidence[_key(result.request)] = result
            static_target = isinstance(result.request, ResolveTarget) and result.request.selector in (static_selectors or ())
            classify_listing = (
                isinstance(result.request, ListRegions) and (
                    outline or plan.kind == "adaptation" and _walks_page(plan) and result.request.parent_id is not None
                )
            )
            if result.evidence is None and not supplementary and not (
                static_target or classify_listing or result.request == target_lookup
                or isinstance(result.request, (InspectHtml, InspectStyles))
            ):
                missing.extend(gap.reason for gap in result.coverage.unavailable)
            if isinstance(result.evidence, TargetEvidence):
                selected_requests.extend(operation for operation in followups if operation.cursor is None)
            if isinstance(result.evidence, RegionEvidence):
                regions.update((region.region_id, region) for region in result.evidence.regions)
    updates = {"received": None, "evidence": evidence, "regions": regions, "selected_requests": _unique(selected_requests),
               "needs_fresh_inspection": needs_fresh_inspection}
    return updates, queue, missing, invalid_markup


def _target_gap(result: InspectionResult) -> str | None:
    """Explain an unusable target lookup before collecting any requested details."""
    if result.evidence is None and any(
        gap.reason == "The target selector is invalid." for gap in result.coverage.unavailable
    ):
        return "Chrome could not search for the requested elements because the selector was invalid."
    if (
        not isinstance(result.evidence, TargetEvidence)
        or not target_query_complete(result)
        or len(set(result.evidence.element_ids)) != len(result.evidence.element_ids)
    ):
        return "Chrome could not verify the requested elements on this page."
    if not result.evidence.element_ids:
        return "Chrome found no elements matching the requested target on this page."
    return None


def _known_regions(ref: str, regions: dict[str, RegionSummary]) -> Iterable[RegionSummary]:
    """Yield an observed owner and its ancestor chain without crossing an unknown region."""
    visited = set()
    while ref in regions and ref not in visited:
        visited.add(ref)
        region = regions[ref]
        yield region
        ref = region.parent_id


def _measured_scope_gap(
    request: StartInspectionRequest, selector: str, evidence: TargetEvidence, regions: dict[str, RegionSummary],
) -> str | None:
    """Require complete target descriptions and keep article edits inside the article's content."""
    if not evidence.summaries_cover_targets:
        return "Chrome could not describe every match in the bounded text summary. Choose a narrower text selector."
    text = "\n".join([request.text.casefold(), *(turn.answer.casefold() for turn in request.clarifications)])
    if _BELOW_HEADING.search(text) or _STANDALONE_SUMMARY.search(text) or _BODY_TEXT.search(text):
        summary_selectors = {candidate.selector for candidate in request.overview.text_candidates if candidate.kind == "summary"}
        if selector not in summary_selectors and any(group.tag != "p" for group in evidence.target_summaries):
            return ("The proposed target did not identify the requested summary or body paragraph. "
                    "Choose the text itself, leaving nearby headlines and story labels alone.")
    if not _ARTICLE_TEXT.search(request.text.casefold()):
        return None
    for group in evidence.target_summaries:
        context = {group.context_tag, *(region.authored_role or region.tag for region in _known_regions(group.owner_region_id, regions))}
        if (context & _ARTICLE_OUTER_CONTEXTS
            or _ARTICLE_EXTRAS.search((group.context_label or "").casefold())
            or _ARTICLE_EXTRAS.search((group.owner_label or "").casefold())):
            return "The selector matches surrounding page content. Choose only the requested article text."
    return None


def assess_context(state: ContextState) -> dict:
    """Index received evidence, then produce the next inspection batch or a handoff reply."""
    plan = state["plan"]
    outline = _bounded_outline(state)
    request = state["request"]
    updates, queue, missing, invalid_markup = _collect_results(state, expand_scope=not bool(state.get("screen_binding")))
    updates["scope_issues"] = []
    evidence = updates["evidence"]
    current = {**state, **updates}
    coverage = _summarize_coverage(current, evidence)
    lookup = _target_lookup(plan)
    if lookup is not None and (result := evidence.get(_key(lookup))):
        gap = _target_gap(result)
        if gap is None and plan.text_scale is not None and not state.get("screen_binding"):
            if result.evidence.target_summaries is None:
                reason = "The extension did not supply the required text summaries. Reload it and send again."
                return {**updates, "coverage": coverage, "queue": [], **_unavailable({**current, "coverage": coverage}, [reason],
                    hint="Reload the extension and send the request again.")}
            gap = _measured_scope_gap(request, lookup.selector, result.evidence, current["regions"])
        if gap is not None:
            if plan.text_scale is not None and "refined_evidence_count" not in state:
                return {**updates, "coverage": coverage, "queue": [], "scope_issues": [gap]}
            return {**updates, "coverage": coverage, "queue": [], **_unavailable({**current, "coverage": coverage}, [gap])}
    queue, deferred = _pending_inspections(current, queue, evidence)
    if (_walks_page(plan) or lookup is not None) and not queue:
        queue, deferred = _pending_inspections(current, updates["selected_requests"], evidence)
    if not queue and not missing:
        layout_queue, layout_gaps, required_markup = _layout_work(current, evidence)
        if layout_queue:
            updates["selected_requests"] = _unique([*updates["selected_requests"], *layout_queue])
            updates["required_markup_elements"] = required_markup
            current.update(updates)
            queue, deferred = _pending_inspections(current, layout_queue, evidence)
        if not queue:
            missing.extend(layout_gaps)
    identity = _identity(request)
    if outline:
        # A compact orientation can finish with observed regions. Reserve exact reads for
        # the user's named details and avoid visiting every sibling on a busy home page.
        used = state.get("outline_listings", 0)
        listings = [operation for operation in queue if isinstance(operation, ListRegions)]
        required = [operation for operation in queue if not isinstance(operation, ListRegions)]
        queue = [*required, *listings[:max(0, _OUTLINE_LISTING_LIMIT - used)]]
    if queue and not missing:
        batch = queue[:_OUTLINE_BATCH_SIZE] if outline else queue[:1] if _walks_page(plan) else queue
        if outline:
            updates["outline_listings"] = used + sum(isinstance(operation, ListRegions) for operation in batch)
        continuation = Continuation(**identity, continuation_id=uuid4(), resume_stage="agent")
        return {**updates, "coverage": coverage, "queue": [*queue[len(batch):], *deferred], "reply": NeedContextReply(
            protocol_version=request.protocol_version, status="need_context", continuation=continuation, requests=batch,
        )}
    listing_gaps = _listing_gaps(current, evidence)
    if plan.kind != "adaptation" and not outline:
        missing.extend(listing_gaps.values())
    if outline:
        listing_gaps = {region_id: "This part of the page was outside the captured outline."
                        for region_id in listing_gaps}
    unverified = listing_gaps | invalid_markup
    if unverified:
        existing = {gap.region_id: gap.reason for gap in coverage.unavailable}
        coverage = Coverage(
            covered=[ref for ref in coverage.covered if ref not in unverified],
            pending=[ref for ref in coverage.pending if ref not in unverified],
            unavailable=[UnavailableRegion(region_id=ref, reason=reason) for ref, reason in (existing | unverified).items()],
        )
    missing.extend(_required_gaps(current, evidence, coverage))
    current["coverage"] = coverage
    if plan.kind == "adaptation" and not missing:
        areas, issues = _scope_areas(current)
        classification_issues, scope_missing = _scope_requirements(current, areas, listing_gaps)
        issues.extend(classification_issues)
        has_discovery = (
            plan.scope == "page_wide"
            or updates["regions"] != {region.region_id: region for region in request.overview.regions}
            or any(result.evidence is not None and not isinstance(result.evidence, RegionEvidence)
                   for result in evidence.values())
        )
        can_refine = (
            "refined_evidence_count" not in state if plan.text_scale is not None
            else has_discovery and len(evidence) > state.get("refined_evidence_count", 0)
        )
        if issues and can_refine:
            return {**updates, "coverage": coverage, "queue": [], "scope_issues": [*issues, *scope_missing]}
        missing.extend([*issues, *scope_missing])
        if not missing:
            updates["verified_scope"] = _verify_scope(current)
    stage = "programmer" if plan.kind == "adaptation" else "agent"
    selected = select_role_evidence(current, stage)
    if not (selected or _can_describe_from_overview(current) or missing):
        missing.append("The plan did not obtain relevant evidence for the next stage.")
    if missing:
        return {**updates, "coverage": coverage, "queue": [], **_unavailable(current, missing)}
    limitations = [
        gap for result in evidence.values() if isinstance(result.evidence, StyleEvidence)
        for gap in [
            *result.evidence.limitations,
            *(source.unavailable_reason for source in result.evidence.unavailable_sources),
            *(item for source in result.evidence.stylesheets for item in source.limitations),
        ]
    ]
    return {
        **updates, "coverage": coverage, "queue": [], "resume_stage": stage,
        "handoff_evidence": [_key(result.request) for result in selected.results] if selected else [],
        "reply": ContextReadyReply(
            **identity, protocol_version=request.protocol_version, status="context_ready", kind=plan.kind,
            resume_stage=stage, coverage=coverage, limitations=list(dict.fromkeys(limitations)),
        ),
    }


async def refine_scope(state: ContextState) -> dict:
    """Ask the Agent to resolve explicit boundaries using only accepted inspection evidence."""
    request = state["request"]
    if state.get("screen_binding"):
        return _unavailable(state, ["The exact selected targets could not establish a supported write scope.", *state["scope_issues"]])
    evidence = state["evidence"]
    previous = state["plan"]
    payload = json.dumps({
        "request": request.model_dump(mode="json", exclude_none=True),
        "plan": previous.model_dump(mode="json", exclude_none=True),
        "scope_issues": state["scope_issues"],
        "coverage": state["coverage"].model_dump(mode="json"),
        "regions": [region.model_dump(mode="json", exclude_none=True) for region in state["regions"].values()],
        "evidence": [result.model_dump(mode="json", exclude_none=True) for result in evidence.values()
                     if not isinstance(result.request, ListRegions)],
    }, ensure_ascii=False)
    plan = await _complete_plan(SCOPE_REFINEMENT_PROMPT, payload, stage="refinement")
    if isinstance(plan, Clarification):
        return _clarify(request, plan.question, kind=previous.kind)
    if (plan.kind, plan.scope) != (previous.kind, previous.scope):
        return _unavailable(state, ["The adaptation needs a new request to change its scope."])
    if previous.text_scale is not None:
        plan = plan.model_copy(update={"text_scale": previous.text_scale})
    elif previous.target_selector is not None and plan.target_selector != previous.target_selector:
        return _unavailable(state, ["The adaptation needs a new request to change the requested targets."])
    _check_plan(state, plan, stage="refinement")
    if lookup := _target_lookup(plan):
        selected = _selected_requests(plan, state["regions"], evidence=evidence.values())
        return {
            "plan": plan, "refined_evidence_count": len(evidence), "selected_requests": selected,
            "queue": [lookup] if _key(lookup) not in evidence else [],
        }
    selected = _unique([
        *state["selected_requests"], *_selected_requests(plan, state["regions"], evidence=evidence.values()),
    ])
    return {
        "plan": plan, "refined_evidence_count": len(evidence), "selected_requests": selected,
        "queue": [operation for operation in selected if _key(operation) not in evidence],
    }


def request_context(state: ContextState) -> dict:
    """Pause on the prepared batch and return the evidence supplied by a validated resume."""
    return {"received": interrupt(state["reply"].model_dump(mode="json", exclude_none=True))}


def _after_assess(state: ContextState) -> str:
    """Interrupt for more evidence or finish at the correlated reply."""
    return "request_context" if isinstance(state["reply"], NeedContextReply) else END


def _after_context_request(state: ContextState) -> str:
    """Resume the paused evidence phase or finish the proposed action's exact selector check."""
    if state.get("direct_action") is not None:
        return "verify_direct_action"
    return "assess_context" if state["resume_stage"] == "agent" else "assess_role_context"


def _measured_region_summaries(
    areas: tuple[ScopeArea, ...], owners: dict[str, str], regions: dict[str, RegionSummary],
) -> list[RegionSummary]:
    """Supply matched owning regions first and bounded ancestry context without copying related markup."""
    direct = dict.fromkeys(owners[element] for area in areas for element in area.target_element_ids if element in owners)
    ancestors = dict.fromkeys(region.region_id for ref in direct for region in _known_regions(ref, regions))
    refs = list(direct)[:24] + [ref for ref in ancestors if ref not in direct][:24]
    return [regions[ref].model_copy(update={
        "label": regions[ref].label[:100] if regions[ref].label else None,
        "headings": [heading.model_copy(update={"label": heading.label[:100] if heading.label else None})
                     for heading in regions[ref].headings[:2]],
        "controls": [],
    }) for ref in refs if ref in regions]


def _scoped_page(
    state: ContextState, role: Literal["programmer", "reviewer"], *, selectors: Iterable[str] = (),
) -> ScopedPageContext:
    """Build a role input from planned evidence and explicitly requested additions."""
    original = state["request"]
    requested = state.get("role_requests", {}).get(role, [])
    planned = select_role_evidence(state, role)
    results = {_key(result.request): result for result in planned.results} if planned else {}
    if details := select_role_evidence(state, role, requests=requested):
        results.update((_key(result.request), result) for result in details.results)
    if lookup := _target_lookup(state["plan"]):
        key = _key(lookup)
        results[key] = state["evidence"][key]
    for selector in selectors:
        key = _key(ResolveTarget(operation="resolve_target", selector=selector))
        if result := state["evidence"].get(key):
            results[key] = result
    scope = state["verified_scope"]
    region_summaries = []
    if state["plan"].text_scale is not None:
        regions = state["regions"]
        owners = _element_owners(regions.values()) | _target_owners(state["evidence"].values())
        region_summaries = _measured_region_summaries(scope.areas, owners, regions)
    elif role == "reviewer":
        owners = _element_owners(state["regions"].values()) | _target_owners(state["evidence"].values())
        relevant = {area.region_id or owners.get(area.element_id) for area in scope.areas}
        for operation in state["selected_requests"]:
            if isinstance(operation, InspectHtml):
                relevant.add(operation.region_id)
            elif isinstance(operation, (InspectStyles, LookupRelationships)):
                relevant.add(owners.get(operation.element_id))
        region_summaries = [summary for ref, summary in state["regions"].items() if ref in relevant]
    return ScopedPageContext(
        text=original.text, instructions=original.instructions, url=original.overview.url,
        viewport=original.overview.viewport, plan=state["plan"], verified_scope=scope,
        coverage=state["coverage"], region_summaries=region_summaries, preview_feedback=original.preview_feedback,
        clarifications=original.clarifications, screen_binding=state.get("screen_binding"),
        screen_candidates=state.get('screen_candidates', []), effect_receipt=state.get('effect_receipt'),
        evidence=EvidenceView(
            document_id=original.overview.document_id, page_version=original.overview.page_version,
            results=list(results.values()),
        ),
    )


def _scope_membership(state: ContextState) -> tuple[list[str], list[str]]:
    """Classify live legacy selector matches using the same frozen areas supplied to both roles."""
    areas = state["verified_scope"].areas
    roots = {area.region_id for area in areas if area.region_id is not None}
    exact = {area.element_id for area in areas if area.element_id is not None}
    exact.update(element for area in areas for element in area.target_element_ids)
    selectors = set(state["proposal"].required_selectors)
    owners, markup = _scope_observations(state)
    targets = {
        element for result in state["evidence"].values()
        if isinstance(result.evidence, TargetEvidence) and result.request.selector in selectors
        for element in result.evidence.element_ids
    }
    inside, outside = set(), set()
    for element in targets:
        memberships = [_element_in_region(element, root, state["regions"], owners, markup) for root in roots]
        if state.get("screen_binding") and state["plan"].text_scale is None:
            memberships.extend(result.evidence.within(element, exact, descendants=True)
                               for result in state["evidence"].values()
                               if isinstance(result.evidence, TargetEvidence) and element in result.evidence.element_ids)
        if element in exact or True in memberships:
            inside.add(element)
        elif all(membership is False for membership in memberships):
            outside.add(element)
    return sorted(inside), sorted(outside)


def _proposal_selectors(state: ContextState) -> list[str]:
    """Combine preconditions with declared write selectors in stable issue order."""
    return list(dict.fromkeys([
        *state["proposal"].required_selectors, *(target.selector for target in state["write_targets"]),
    ]))


def _write_target_bindings(state: ContextState) -> list[WriteTargetBinding]:
    """Classify each exact live match against its own declared change boundary."""
    areas = {area.area_id: area for area in state["verified_scope"].areas}
    owners, markup = _scope_observations(state)
    bindings = []
    for target in state["write_targets"]:
        area = areas[target.area_id]
        operation = ResolveTarget(operation="resolve_target", selector=target.selector)
        result = state["evidence"].get(_key(operation))
        matches = {}
        if result and isinstance(result.evidence, TargetEvidence):
            exact_targets = set(area.target_element_ids) if area.target_selector is not None else {area.element_id}
            for element in result.evidence.element_ids:
                inside = result.evidence.within(
                    element, exact_targets,
                    descendants=bool(state.get("screen_binding")) and state["plan"].text_scale is None,
                ) if area.region_id is None else _element_in_region(
                    element, area.region_id, state["regions"], owners, markup,
                )
                matches[element] = {True: "inside", False: "outside", None: "unknown"}[inside]
        bindings.append(WriteTargetBinding(**target.model_dump(), matches=matches))
    return bindings


def _direct_action_membership(state: ContextState) -> tuple[list[str], list[str]]:
    """Keep the action route's single-target inference from rooted HTML or its planned selector."""
    plan = state["plan"]
    regions = state["regions"]
    roots = set(plan.region_ids) or {op.region_id for op in plan.context_requests if isinstance(op, InspectHtml)}
    selector_only = not roots
    inside = set()
    relations = {
        region_id: [_in_subtree(region_id, root, regions) for root in roots] for region_id in regions
    }
    outside = set()
    for element, region_id in _element_owners(regions.values()).items():
        membership = relations.get(region_id, ())
        if True in membership:
            inside.add(element)
        elif membership and all(relation is False for relation in membership):
            outside.add(element)
    planned_targets = {_key(op) for op in plan.context_requests if isinstance(op, ResolveTarget)}
    for key, result in state["evidence"].items():
        if isinstance(result.evidence, HtmlEvidence) and (
            result.request.region_id in roots or True in relations.get(result.request.region_id, ())
        ):
            inside.update(result.evidence.element_ids)
        if (
            selector_only and key in planned_targets and isinstance(result.evidence, TargetEvidence)
            and len(result.evidence.element_ids) == 1 and target_query_complete(result)
        ):
            inside.update(result.evidence.element_ids)
    return sorted(inside), sorted(outside - inside)


def _request_signature(operation: InspectionRequest) -> str:
    """Compare style requests without treating property or rule order as new evidence."""
    if isinstance(operation, InspectStyles):
        operation = operation.model_copy(update={
            "properties": sorted(set(operation.properties)), "rule_ids": sorted(set(operation.rule_ids)),
        })
    return _operation_key(operation)


def _unavailable(state: ContextState, missing: Iterable[str], hint: str | None = None) -> dict:
    """Return a correlated terminal explanation without starting another generation attempt. The reasons in `missing`
    are for diagnosis; the person gets `hint`, or else the general one for this kind of request."""
    request = state["request"]
    refresh = request.verified_focus and state.get("needs_fresh_inspection", False)
    return {"next_generation": END, "reply": ContextUnavailableReply(
        **_identity(request), protocol_version=request.protocol_version,
        status="context_unavailable", kind=state["plan"].kind, coverage=state["coverage"],
        missing=(["The page changed while it was being checked. Try again to use the current page."] if refresh
                 else list(dict.fromkeys(missing))),
        recovery="refresh_page" if refresh else None,
        hint=None if refresh else hint or _HINTS[state["plan"].kind],
    )}


def _context_batch(state: ContextState, role: Role, requests: list[InspectionRequest]) -> dict:
    """Issue the exact missing operations through the existing dedicated interrupt."""
    request = state["request"]
    return {
        "next_generation": "request_context", "resume_stage": role, "reply": NeedContextReply(
            protocol_version=request.protocol_version, status="need_context", requests=requests,
            continuation=Continuation(**_identity(request), continuation_id=uuid4(), resume_stage=role),
        ),
    }


def _direct_action_in_scope(state: ContextState, target: str, covered: list[str]) -> bool:
    """Check selected element IDs, rooted evidence and known owner ancestry for a live match."""
    plan = state["plan"]
    if plan.element_ids:
        return target in plan.element_ids
    if not plan.region_ids and plan.scope == "page_wide":
        return True
    inside, outside = _direct_action_membership(state)
    return target in inside or (target not in outside and any(
        _in_subtree(owner, region, state["regions"]) is True
        for owner in covered for region in plan.region_ids
    ))


def _direct_action_reply(state: ContextState, action: Action, result: InspectionResult | None) -> dict:
    """Bind focus only to the one live, in-scope match returned for this selector."""
    if (result and isinstance(result.request, ResolveTarget) and result.request.selector == action.selector
        and target_query_complete(result) and isinstance(result.evidence, TargetEvidence)):
        targets = result.evidence.element_ids
        if len(targets) == 1 and _direct_action_in_scope(state, targets[0], result.coverage.covered):
            request = state["request"]
            return {"reply": CompleteReply(
                **_identity(request), protocol_version=request.protocol_version, status="complete",
                kind="action", coverage=state["coverage"], action=action,
                focus_target_id=targets[0] if request.verified_focus and action.type == "focus" else None,
            )}
    return _unavailable(state, ["The suggested selector could not be verified as one target in the observed top-level page and planned scope."])


def _parse_direct_answer(kind: str, output: str) -> ActionDecision | DescriptionDecision | Clarification:
    """Validate the action or description decision and report a safe field path on failure."""
    try:
        return direct_outcomes[kind].validate_json(output)
    except ValidationError as error:
        reason, path = validation_output_details(error, safe_fields={
            "ActionDecision", "DescriptionDecision", "Clarification", "kind", "action", "type", "selector",
            "description", "status", "question",
        })
        raise InvalidModelOutput("agent", reason=reason, stage="direct_answer", path=path) from None


async def answer_direct_request(state: ContextState) -> dict:
    """Ask the existing Agent for a scoped result and request live verification when needed."""
    request = state["request"]
    plan = state["plan"]
    if binding := state.get("screen_binding"):
        target = binding.targets[0]
        action = Action(type=state["screen_selection"].action_type, selector=target.selector)
        return _direct_action_reply(state, action, state["evidence"].get(_key(ResolveTarget(operation="resolve_target", selector=target.selector))))
    if focus := _focus_lookup(request, plan):
        action = Action(type="focus", selector=focus.selector)
        return _direct_action_reply(state, action, state["evidence"].get(_key(focus)))
    evidence = select_role_evidence(state, "agent")
    if evidence is None and _can_describe_from_overview(state):
        evidence = EvidenceView(document_id=request.overview.document_id, page_version=request.overview.page_version, results=[])
    if evidence is None:
        return _unavailable(state, ["The selected evidence is missing."])
    page = ScopedPageContext(
        text=request.text, instructions=request.instructions, url=request.overview.url,
        viewport=request.overview.viewport, plan=plan, coverage=state["coverage"], evidence=evidence,
        clarifications=request.clarifications,
    )
    payload = page.model_dump(mode="json", exclude_none=True)
    if request.overview.control_candidates:
        payload["control_candidates"] = [candidate.model_dump(mode="json") for candidate in request.overview.control_candidates]
    if _uses_outline(plan):
        # ListRegions populates the complete observed outline. Keep the selected detailed evidence separate.
        fields = {
            "region_id": True, "parent_id": True, "label": True, "tag": True, "region_kind": True,
            "authored_role": True, "hidden": True, "control_count": True,
            "headings": {"__all__": {"label", "hidden"}},
            "controls": {"__all__": {"label", "tag", "control_type", "hidden", "disabled"}},
        }
        outline = [
            region.model_dump(mode="json", include=fields, exclude_none=True) for region in state["regions"].values()
        ]
        payload["region_outline"] = outline
    payload = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    output_schema = _DIRECT_OUTPUT_SCHEMAS[plan.kind]
    if plan.kind == "description":
        output = await complete("agent", SCOPED_DESCRIPTION_PROMPT, payload, output_schema=output_schema, reasoning=False)
    else:
        output = await complete("agent", SCOPED_DIRECT_PROMPT, payload, output_schema=output_schema)
    selected = _parse_direct_answer(plan.kind, output)
    if isinstance(selected, ActionDecision) and selected.action is None:
        selected = Clarification(status="needs_clarification", question="Which page control do you want to use?")
    if isinstance(selected, Clarification):
        return _clarify(request, selected.question, kind=plan.kind, choice_element_ids=selected.choice_element_ids)
    if isinstance(selected, DescriptionDecision):
        return {"reply": CompleteReply(
            **_identity(request), protocol_version=request.protocol_version, status="complete",
            coverage=state["coverage"], **selected.model_dump(),
        )}
    action = selected.action
    operation = ResolveTarget(operation="resolve_target", selector=action.selector)
    if verified := state["evidence"].get(_key(operation)):
        return _direct_action_reply(state, action, verified)
    return {"direct_action": action, **_context_batch(state, "agent", [operation])}


def verify_direct_action(state: ContextState) -> dict:
    """Resume after Chrome checks the proposed selector and include its coverage in the reply."""
    action = state["direct_action"]
    updates, _, missing, _ = _collect_results(state, expand_scope=False)
    current = {**state, **updates}
    updates["coverage"] = _summarize_coverage(current, updates["evidence"])
    current["coverage"] = updates["coverage"]
    if missing:
        return {**updates, **_unavailable(current, missing)}
    operation = ResolveTarget(operation="resolve_target", selector=action.selector)
    return {**updates, **_direct_action_reply(current, action, updates["evidence"].get(_key(operation)))}


def _role_context(
    state: ContextState, role: Literal["programmer", "reviewer"], operations: list[InspectionRequest],
) -> dict:
    """Check references and schedule only evidence the current role has not seen."""
    if role == "reviewer":
        visible = _scoped_page(state, role, selectors=_proposal_selectors(state))
    else:
        visible = _scoped_page(state, role)
    seen = {_request_signature(result.request) for result in visible.evidence.results}
    elements, region_refs, _, rules = _issued_references(state)
    requested = []
    for operation in _unique(operations):
        signature = _request_signature(operation)
        if field := _unissued_operation_field(operation, elements=elements, regions=region_refs, rules=rules):
            log_invalid_model_output(
                role, reason="invalid_reference", stage="generation" if role == "programmer" else "review",
                path=f"context_requests[].{field}",
            )
            return _unavailable(state, [f"The {role} requested context using an unissued inspection reference."])
        unfinished = next((result for result in reversed(list(state["evidence"].values()))
                           if _operation_key(result.request) == _operation_key(operation) and result.next_cursor
                           and _key(result.request.model_copy(update={"cursor": result.next_cursor})) not in state["evidence"]), None)
        if unfinished is not None:
            # A role can promote an optional partial observation to required context.
            # Resume the browser's saved cursor rather than asking the model to invent one.
            requested.extend([operation, unfinished.request.model_copy(update={"cursor": unfinished.next_cursor})])
            seen.add(signature)
            continue
        if signature in seen or _operation_observations(state, operation, visible.evidence.results):
            continue
        seen.add(signature)
        requested.append(operation)
    if not requested:
        plan = state["plan"]
        if plan.target_selector is None and not plan.element_ids:
            return _unavailable(state, [f"The {role} requested context that was already inspected."])
        attempt = state.get("attempt", 0)
        if role == "programmer":
            attempt += 1
        finding = f"The {role} requested evidence that was already supplied. Use the supplied evidence and return a code proposal."
        return _correction(attempt, list(dict.fromkeys([finding, *state.get("findings", [])])))
    requests = dict(state.get("role_requests", {}))
    requests[role] = _unique([*requests.get(role, []), *requested])
    batch, deferred = _pending_inspections(state, requested, state["evidence"])
    updates = {"role_requests": requests, "active_role_requests": requested, "resume_stage": role, "queue": deferred}
    if batch:
        return {**updates, **_context_batch(state, role, batch)}
    return {**updates, "next_generation": "assess_role_context"}


def assess_role_context(state: ContextState) -> dict:
    """Process scoped evidence and resume its original phase without consuming an attempt."""
    role = state["resume_stage"]
    pending = state.get("static")
    static_selectors = {
        operation.selector for operation in pending.context_requests if isinstance(operation, ResolveTarget)
    } if isinstance(pending, ContextRequest) and role == "reviewer" else set()
    updates, queue, missing, invalid_markup = _collect_results(state, expand_scope=False, static_selectors=static_selectors)
    current = {**state, **updates}
    evidence = updates["evidence"]
    coverage = _summarize_coverage(current, evidence)
    if invalid_markup:
        gaps = {gap.region_id: gap.reason for gap in coverage.unavailable} | invalid_markup
        coverage = Coverage(
            covered=[ref for ref in coverage.covered if ref not in gaps],
            pending=[ref for ref in coverage.pending if ref not in gaps],
            unavailable=[UnavailableRegion(region_id=ref, reason=reason) for ref, reason in gaps.items()],
        )
    updates["coverage"] = coverage
    current["coverage"] = coverage
    active = {_operation_key(operation) for operation in state["active_role_requests"]}
    if queue and not missing:
        batch, deferred = _pending_inspections(current, queue, evidence)
        if batch:
            requests = dict(state["role_requests"])
            requests[role] = _unique([*requests[role], *batch])
            updates["role_requests"] = requests
            updates["active_role_requests"] = _unique([*state["active_role_requests"], *batch])
            updates["queue"] = deferred
            return {**updates, **_context_batch(current, role, batch)}
    relevant = [
        result for result in evidence.values() if _operation_key(result.request) in active
        and not (isinstance(result.request, ResolveTarget) and result.request.selector in static_selectors)
    ]
    required = [operation for operation in state["active_role_requests"]
                if not (isinstance(operation, ResolveTarget) and operation.selector in static_selectors)]
    missing.extend(_evidence_gaps(current, required, evidence.values()))
    missing.extend(
        f"The live selector {result.request.selector!r} could not be verified in the observed light DOM."
        for result in relevant if isinstance(result.request, ResolveTarget) and not target_query_complete(result)
    )
    if missing:
        if static_selectors:
            # Live selector evidence can confirm a revision even when Reviewer
            # evidence needed for the same proposal was unavailable.
            return {**updates, "reviewer_context_missing": missing, "next_generation": "validate_scoped"}
        return {**updates, **_unavailable(current, missing)}
    return {**updates, "next_generation": "generate_scoped" if role == "programmer" else "validate_scoped"}


def _correction(attempt: int, findings: list[str]) -> dict:
    """Start a code correction or terminate at the configured generation-attempt budget.

    Input: the attempts used and the checkers' findings. Output: the state update for another attempt. When none is
    left it raises a fixed sentence: findings are internal text, so none of them is put in a message a person reads.
    """
    if attempt >= MAX_ATTEMPTS:
        raise ServiceError(
            422, "ATTEMPT_LIMIT", f"The Agent could not produce a checked adaptation after {MAX_ATTEMPTS} attempts.",
            "Send the request again to try a new adaptation.",
        )
    return {"attempt": attempt, "findings": findings, "next_generation": "generate_scoped"}


async def generate_scoped_proposal(state: ContextState) -> dict:
    """Generate a scoped proposal or gather requested evidence without charging an attempt."""
    page = _scoped_page(state, "programmer")
    attempt = state.get("attempt", 0) + 1
    findings = state.get("findings", [])
    try:
        result = await generate_scoped(page, state.get("proposal"), findings, write_targets=state.get("write_targets", []))
    except InvalidModelOutput as error:
        finding = (
            "Use an issued area ID from verified_scope for each declared write target."
            if error.reason == "invalid_reference" else "Return a valid JSON proposal or a request for specific new evidence."
        )
        return _correction(attempt, list(dict.fromkeys([finding, *findings])))
    if isinstance(result, ContextRequest):
        return _role_context(state, "programmer", result.context_requests)
    origin = page_origin(page.url)
    scale = None
    if page.plan.text_scale is not None:
        area = page.verified_scope.areas[0]
        scale = TextScale(factor=page.plan.text_scale, selector=area.target_selector,
                          element_ids=list(area.target_element_ids), wrap=result.wrap)
    proposal = Adaptation(
        version=adaptation_version(result.code, origin, result.required_selectors, scale), origin=origin,
        code=result.code, required_selectors=result.required_selectors, text_scale=scale,
    )
    return {
        "proposal": proposal, "write_targets": result.write_targets, "attempt": attempt, "findings": [],
        "static": None, "reviewer": None, "static_pass_key": None, "reviewer_pass_key": None,
        "reviewer_context_missing": [],
        "next_generation": "validate_scoped",
    }


def _static_check_key(validation: ScopedValidationRequest) -> str:
    """Fingerprint the proposal and only the facts consumed by the static check."""
    facts = validation.model_dump(mode="json", include={
        "adaptation": True, "attempt": True, "page": {"url", "verified_scope"},
        "write_target_bindings": True,
    })
    facts["exact_live_results"] = {
        selector: result.model_dump(mode="json") for selector, result in validation.selector_results.items()
    }
    return code_version(json.dumps(facts, sort_keys=True))


async def validate_scoped_proposal(state: ContextState, *, base_url: str) -> dict:
    """Apply the trusted HTTP outcomes to the current proposal and retain completed checks."""
    proposal = state["proposal"]
    reviewer_missing = state.get("reviewer_context_missing", [])
    scoped, outside = _scope_membership(state)
    validation = ScopedValidationRequest(
        **_identity(state["request"]), adaptation=proposal, attempt=state["attempt"], checks=["static", "reviewer"],
        page=_scoped_page(state, "reviewer", selectors=_proposal_selectors(state)),
        scoped_element_ids=scoped, outside_scope_element_ids=outside,
        write_target_bindings=_write_target_bindings(state),
    )
    static_key = _static_check_key(validation)
    reviewer_key = code_version(validation.reviewer_input())
    static = state.get("static") if state.get("static_pass_key") == static_key else None
    reviewer = state.get("reviewer") if state.get("reviewer_pass_key") == reviewer_key else None
    checks: list[CheckName] = []
    if not isinstance(static, ReviewerPass):
        checks.append("static")
    if not reviewer_missing and not isinstance(reviewer, ReviewerPass):
        checks.append("reviewer")
    if checks:
        report = await validate_scoped_adaptation(base_url, validation.model_copy(update={"checks": checks}))
        static = report.static if report.static is not None else static
        reviewer = report.reviewer if report.reviewer is not None else reviewer
    updates = {
        "static": None if isinstance(static, CheckExecutionError) else static,
        "reviewer": None if isinstance(reviewer, CheckExecutionError) else reviewer,
        "static_pass_key": static_key if isinstance(static, ReviewerPass) else None,
        "reviewer_pass_key": reviewer_key if isinstance(reviewer, ReviewerPass) else None,
    }
    coverage_warnings = []
    if isinstance(reviewer, ReviewerCoverageMismatch) and state.get('screen_binding'):
        if state.get('coverage_repairs', 0) < MAX_COVERAGE_CORRECTIONS:
            return {**updates, 'coverage_mismatch': reviewer, 'next_generation': END}
        # The intent/effect repair budget is shared by the logical request. Further concerns
        # remain visible with the useful artifact; concrete unsafe code still fails static checks.
        coverage_warnings = reviewer.findings
        reviewer = ReviewerPass(status='pass')
    findings = [
        finding for result in (static, reviewer) if isinstance(result, ReviewerRevision) for finding in result.findings
    ]
    if findings:
        return {**updates, **_correction(state["attempt"], findings)}
    if isinstance(static, CheckContextUnavailable):
        return {**updates, **_unavailable(state, [*static.missing, *reviewer_missing])}
    if reviewer_missing:
        return {**updates, **_unavailable(state, reviewer_missing)}
    operations = [
        operation for result in (static, reviewer) if isinstance(result, ContextRequest)
        for operation in result.context_requests
    ]
    if operations:
        return {**updates, **_role_context({**state, **updates}, "reviewer", operations)}
    if not (isinstance(static, ReviewerPass) and isinstance(reviewer, ReviewerPass)):
        raise ServiceError(
            502, "INVALID_VALIDATION_RESPONSE", "Validation did not return two passing checks.",
            "Check the Validation service and retry.",
        )
    return {**updates, "next_generation": END, "reply": CompleteReply(
        **_identity(state["request"]), protocol_version=state["request"].protocol_version, status="complete",
        kind="adaptation", adaptation=proposal, coverage=state["coverage"],
        obligations=state['plan'].obligations, effect_warnings=coverage_warnings,
    )}


@dataclass
class _Run:
    """Track one local graph thread, its current continuation and its in-flight invocation."""

    thread_id: str
    expires_at: float
    request: StartInspectionRequest
    pending: NeedContextReply | NeedScreenTargetsReply | None = None
    screen_request: StartInspectionRequest | None = None
    screen_decision: ScreenSelection | ScreenDiscovery | None = None
    screen_discovery: bool = False
    screen_evidence: list | None = None
    screen_choice_id: str | None = None
    screen_map: dict | None = None
    screen_images: list | None = None
    selection_repair: dict | None = None
    coverage_repairs: int = 0
    artifact_versions: set[str] = field(default_factory=set)
    effect_continuation: Continuation | None = None
    completed_reply: CompleteReply | None = None
    repair_state: dict | None = None
    processing_remaining: float | None = None
    question: NeedsClarificationReply | None = None
    expiry_handle: asyncio.TimerHandle | None = None
    task: asyncio.Task | None = None
    closed: bool = False
    deadline_expired: bool = False
    exchanges: int = 0

    @property
    def config(self) -> RunnableConfig:
        """Address only the checkpoint thread associated with this run."""
        return {"configurable": {"thread_id": self.thread_id}}


def _expired() -> ServiceError:
    """Give the same restart instruction for missing, canceled or expired runs."""
    return ServiceError(410, "INSPECTION_EXPIRED", "The inspection is no longer active.", "Start a new inspection.")


class InspectionWorkflow:
    """Own a checkpointed context graph and serialize each session's continuation use."""

    def __init__(
        self, planner: Planner = _plan_with_agent, *, generate_adaptations: bool = False,
        validation_base_url: str = VALIDATION_BASE_URL, complete_direct_requests: bool = False,
    ):
        """Compile context gathering with optional direct replies and adaptation validation."""
        # Only these application state types may be reconstructed from a checkpoint.
        checkpoint_models = (
            StartInspectionRequest, ScopePlan, ExcludedRegion, VerifiedScope, ScopeArea, PreviewFeedback, ClarificationTurn, ControlCandidate,
            RegionSummary, Coverage, InspectionResult, EvidenceBundle,
            InspectHtml, InspectStyles, ListRegions, LookupRelationships, ResolveTarget, FindByRole,
            NeedContextReply, NeedsClarificationReply, ContextReadyReply, ContextUnavailableReply,
            Action, Adaptation, TextScale, CheckContextUnavailable, CompleteReply, ContextRequest, ReviewerPass, ReviewerRevision,
            WriteTarget, ScreenSelection, ScreenTargetBinding, BoundScreenTarget,
            VisibleElement, RequestedObligation, RequestedEffect, EffectReceipt, ReviewerCoverageMismatch,
        )
        self.checkpointer = InMemorySaver(serde=JsonPlusSerializer(
            allowed_msgpack_modules=[(model.__module__, model.__name__) for model in checkpoint_models],
        ))
        flow = StateGraph(ContextState)
        flow.add_node("route_and_plan", partial(route_and_plan, planner=planner))
        flow.add_node("assess_context", assess_context)
        flow.add_node("refine_scope", refine_scope)
        flow.add_node("request_context", request_context)
        flow.add_edge(START, "route_and_plan")
        flow.add_conditional_edges("route_and_plan", lambda state: END if "reply" in state else "assess_context")
        ready = {"adaptation": "generate_scoped"} if generate_adaptations else {}
        resume_routes = ["assess_context"]
        if complete_direct_requests:
            ready.update(action="answer_direct", description="answer_direct")
            resume_routes.append("verify_direct_action")
            flow.add_node("answer_direct", answer_direct_request)
            flow.add_node("verify_direct_action", verify_direct_action)
            flow.add_conditional_edges("answer_direct", _after_assess, ["request_context", END])
            flow.add_edge("verify_direct_action", END)
        if generate_adaptations:
            flow.add_node("generate_scoped", generate_scoped_proposal)
            flow.add_node("validate_scoped", partial(validate_scoped_proposal, base_url=validation_base_url))
            flow.add_node("assess_role_context", assess_role_context)
            resume_routes.append("assess_role_context")
            for node in ("generate_scoped", "validate_scoped", "assess_role_context"):
                flow.add_conditional_edges(
                    node, lambda state: state["next_generation"],
                    ["generate_scoped", "validate_scoped", "assess_role_context", "request_context", END],
                )
        flow.add_conditional_edges(
            "assess_context",
            lambda state: "refine_scope" if state["scope_issues"] else (
                ready.get(state["reply"].kind, END)
                if isinstance(state["reply"], ContextReadyReply) else _after_assess(state)
            ),
            [*dict.fromkeys(ready.values()), "refine_scope", "request_context", END],
        )
        flow.add_conditional_edges(
            "refine_scope",
            lambda state: END if isinstance(state.get("reply"), (NeedsClarificationReply, ContextUnavailableReply))
            else "assess_context",
            ["assess_context", END],
        )
        flow.add_conditional_edges("request_context", _after_context_request, resume_routes)
        self.graph = flow.compile(checkpointer=self.checkpointer)
        self._runs: dict[tuple[UUID, UUID], _Run] = {}

    def _close(self, run: _Run) -> None:
        """Revoke the continuation and release the thread after any active graph call stops."""
        run.closed = True
        run.pending = None
        run.question = None
        run.screen_request = None
        run.screen_evidence = None
        run.screen_images = None
        run.screen_map = None
        run.effect_continuation = None
        run.repair_state = None
        run.completed_reply = None
        run.artifact_versions.clear()
        run.request = run.request.model_copy(update={"screen_observation": None})
        # Keep the original expiry callback: this closed ID remains a replay
        # tombstone only until that deadline, then its retained request is freed.
        if run.task is not None:
            run.task.cancel()
        else:
            self.checkpointer.delete_thread(run.thread_id)

    def _expire(self, key: tuple[UUID, UUID], run: _Run) -> None:
        """Release a run when its existing request lifetime elapses."""
        if self._runs.get(key) is run:
            del self._runs[key]
            run.deadline_expired = run.task is not None
            self._close(run)

    def _get(self, request_id: UUID, session_id: UUID) -> _Run:
        """Look up a live run without exposing work belonging to another session."""
        key = (request_id, session_id)
        run = self._runs.get(key)
        if run is None or run.closed:
            raise _expired()
        if asyncio.get_running_loop().time() >= run.expires_at:
            self._expire(key, run)
            raise _expired()
        return run

    def _schedule_expiry(self, run: _Run, seconds: float) -> None:
        """Give active work one budget and a pending human question a separate 15-minute lifetime."""
        if run.expiry_handle:
            run.expiry_handle.cancel()
        loop = asyncio.get_running_loop()
        run.expires_at = loop.time() + seconds
        key = (run.request.request_id, run.request.session_id)
        run.expiry_handle = loop.call_at(run.expires_at, self._expire, key, run)

    async def _advance(self, run: _Run, update: dict | Command | None, *, stage: str = "planning", invoke=None) -> InspectionReply:
        """Execute through the next interruption or handoff and clean up on failure."""
        run.exchanges += 1
        if run.exchanges > MAX_INSPECTION_EXCHANGES:
            self._close(run)
            raise ServiceError(409, "INSPECTION_BUDGET_EXHAUSTED", "This inspection needed too many exchanges.",
                               "Try a request for one specific section or control.")
        started = monotonic()
        trace = request_trace.set(str(run.request.request_id))
        outcome = "cancelled"
        run.task = asyncio.create_task(invoke if invoke is not None else self.graph.ainvoke(update, run.config))
        try:
            async with asyncio.timeout_at(run.expires_at):
                state = await run.task
                if state.get('coverage_mismatch') is not None:
                    mismatch = state['coverage_mismatch']
                    run.coverage_repairs += 1
                    run.selection_repair = {'findings': mismatch.findings,
                        'previous_selection': run.screen_decision.model_dump(mode='json')}
                    run.screen_request = state['request']
                    self.checkpointer.delete_thread(run.thread_id)
                    run.task = asyncio.create_task(self._select_screen(run))
                    state = await run.task
            if run.closed or asyncio.get_running_loop().time() >= run.expires_at:
                raise _expired()
            reply = state["reply"]
            if isinstance(reply, CompleteReply) and state.get("screen_binding"):
                reply = reply.model_copy(update={"screen_binding": state["screen_binding"]})
            repeated_artifact = False
            if isinstance(reply, CompleteReply) and reply.kind == 'adaptation':
                repeated_artifact = reply.adaptation.version in run.artifact_versions
                run.artifact_versions.add(reply.adaptation.version)
                if repeated_artifact:
                    reply = reply.model_copy(update={'effect_warnings': [*reply.effect_warnings,
                        'The correction returned an already reviewed artifact; the partial preview remains available.']})
            if (isinstance(reply, CompleteReply) and reply.kind == 'adaptation' and reply.obligations
                and reply.screen_binding is not None and run.coverage_repairs < MAX_COVERAGE_CORRECTIONS
                and not repeated_artifact):
                run.effect_continuation = Continuation(**_identity(state['request']),
                    continuation_id=uuid4(), resume_stage='programmer')
                reply = reply.model_copy(update={'effect_continuation': run.effect_continuation})
                run.completed_reply = reply
                # Preserve only original intent, independently bound scope and the evidence needed
                # for the next bounded correction. No screen PNG is retained in this handoff.
                keys = {'request','plan','screen_binding','screen_selection','screen_candidates','verified_scope',
                    'regions','evidence','selected_requests','coverage','proposal','write_targets',
                    'required_markup_elements','handoff_evidence','role_requests'}
                run.repair_state = {key:value for key,value in state.items() if key in keys}
                run.processing_remaining = max(0, run.expires_at - asyncio.get_running_loop().time())
                self._schedule_expiry(run, 900)
            outcome = reply.status
            run.pending = reply if isinstance(reply, (NeedContextReply, NeedScreenTargetsReply)) else None
            run.request = state["request"]
            run.question = reply if isinstance(reply, NeedsClarificationReply) and reply.question_id else None
            if run.question:
                run.processing_remaining = max(0, run.expires_at - asyncio.get_running_loop().time())
                self._schedule_expiry(run, 900)
            if run.pending is None and not isinstance(reply, ContextReadyReply):
                self.checkpointer.delete_thread(run.thread_id)
            if run.pending is None and run.question is None:
                run.screen_request = None
                run.screen_evidence = None
                run.screen_images = None
                if run.effect_continuation is None:
                    run.screen_map = None
                run.request = run.request.model_copy(update={"screen_observation": None})
            return reply
        except TimeoutError:
            outcome = "REQUEST_TIMEOUT"
            self._close(run)
            raise ServiceError(504, "REQUEST_TIMEOUT", "The inspection exceeded its active time budget.",
                               "Try again or request one specific section.") from None
        except asyncio.CancelledError:
            was_closed = run.closed
            self._close(run)
            if run.deadline_expired and not asyncio.current_task().cancelling():
                outcome = "REQUEST_TIMEOUT"
                raise ServiceError(504, "REQUEST_TIMEOUT", "The inspection exceeded its active time budget.",
                                   "Try again or request one specific section.") from None
            if was_closed and not asyncio.current_task().cancelling():
                raise _expired() from None
            raise
        except Exception as error:
            outcome = error.code if isinstance(error, ServiceError) else type(error).__name__
            self._close(run)
            raise
        finally:
            record(stage, started, outcome, exchanges=run.exchanges)
            request_trace.reset(trace)
            run.task = None
            if run.closed:
                self.checkpointer.delete_thread(run.thread_id)

    async def start(self, request: StartInspectionRequest) -> InspectionReply:
        """Reserve a session-scoped checkpoint and start the Agent's planning step."""
        key = (request.request_id, request.session_id)
        if key in self._runs:
            raise ServiceError(409, "INSPECTION_EXISTS", "This inspection ID has already been used.", "Start a new inspection.")
        loop = asyncio.get_running_loop()
        run = _Run(thread_id=f"{request.session_id}:{request.request_id}:{uuid4()}", expires_at=loop.time() + REQUEST_TIMEOUT,
                   request=request.model_copy(deep=True))
        self._runs[key] = run
        self._schedule_expiry(run, REQUEST_TIMEOUT)
        if request.screen_observation is not None:
            run.screen_request = run.request
            run.screen_map = request.screen_observation.model_dump(mode='json', exclude_none=True)
            return await self._advance(run, None, stage="screen_selection", invoke=self._select_screen(run))
        return await self._advance(run, {"request": run.request})

    async def _select_screen(self, run: _Run) -> dict:
        """Keep image bytes outside checkpoints and return a browser binding or read-only continuation."""
        request = run.screen_request
        observed = request.screen_observation or map_observation(run.screen_map)
        identity = _identity(request)
        empty = Coverage(covered=[], pending=[], unavailable=[])
        def unavailable(reason, *, kind="adaptation", recovery=None, hint=None):
            """Input: the reason for diagnostics, the result kind, the recovery and a sentence for the person. Work:
            end this selection. Nothing here sees the live page, so none of these is a page change; "not_found" is only
            for something that was searched for and is not there. Output: the final state."""
            return {"request": request, "reply": ContextUnavailableReply(**identity,
                protocol_version=request.protocol_version, status="context_unavailable", kind=kind,
                coverage=empty, missing=[reason], recovery=recovery, hint=hint)}
        try:
            options = {}
            if request.screen_observation is None: options['screen_map'] = run.screen_map
            if run.screen_images: options['images'] = run.screen_images
            if run.selection_repair: options['repair'] = run.selection_repair
            decision = await select_screen_targets(request, discovery=run.screen_evidence,
                choice_id=run.screen_choice_id, **options)
            run.screen_images = None
        except ValueError as error:
            refused = getattr(error, "refused", None)
            return unavailable("The response did not identify a supported target in the observed screen. Refresh or clarify the visible target.",
                               hint=_HINTS.get(refused, _HINTS["unreadable"]))
        if isinstance(decision, ScreenSelection):
            run.screen_decision = decision
            continuation = Continuation(**identity, continuation_id=uuid4(), resume_stage="agent")
            return {"request": request, "reply": NeedScreenTargetsReply(protocol_version=request.protocol_version,
                status="need_screen_targets", continuation=continuation, view_id=decision.view_id,
                target_ids=decision.target_ids, outcome=decision.outcome,
                obligations=decision.obligations, intent=decision.route)}
        if isinstance(decision, ScreenNotFound):
            return unavailable("Nothing on the observed page is, or leads to, what was asked for.", recovery="not_found")
        if isinstance(decision, ScreenClarification):
            if any(turn.question.strip().casefold() == decision.question.strip().casefold()
                   for turn in request.clarifications):
                return unavailable("The same question was repeated without resolving the target. Describe the target differently or choose an offered item.",
                                   hint="Try describing it in another way, or say where on the page you see it.")
            language = 'he' if re.search(r'[א-ת]', decision.question + request.text) else 'en'
            return {"request": request, "reply": NeedsClarificationReply(**identity,
                protocol_version=request.protocol_version, status="needs_clarification", question=decision.question,
                question_id=uuid4(), screen_choices=screen_choices(observed, decision.choice_ids, language))}
        if isinstance(decision, ScreenDiscovery):
            previous = [item for bundle in run.screen_evidence or [] for item in bundle["results"]]
            used = {json.dumps(item["request"], sort_keys=True) for item in previous}
            if decision.scope == "page":
                operations = [ListRegions(operation="list_regions")]
                for result in previous:
                    if (result.get("evidence") or {}).get("operation") == "list_regions":
                        operations.extend(ListRegions(operation="list_regions", parent_id=region["region_id"])
                            for region in result["evidence"]["regions"] if region.get("child_region_count", 0) > 0)
            else:
                words = set(decision.query.casefold().split())
                visible = [item for item in observed.elements if item.in_viewport and item.visibility in ("visible", "partial")]
                if decision.area:
                    area = decision.area
                    viewport = request.overview.viewport
                    sx, sy = viewport.scroll_x or 0, viewport.scroll_y or 0
                    visible = [item for item in visible if any(r.x+sx < area.x+area.width and r.x+r.width+sx > area.x
                        and r.y+sy < area.y+area.height and r.y+r.height+sy > area.y for r in item.rects)]
                visible.sort(key=lambda item: len(words & set(item.label.casefold().split())), reverse=True)
                operations = [LookupRelationships(operation="lookup_relationships", element_id=item.element_id,
                    include_accessible_name=True) for item in visible[:8]]
            operations = [op for op in operations if json.dumps(op.model_dump(mode="json",exclude_none=True),sort_keys=True) not in used][:4]
            if not operations and decision.area is None:
                return unavailable("No additional read-only evidence is available for that area. Name an item on the current screen.",
                                   recovery="not_found" if decision.to_find else None,
                                   hint=None if decision.to_find else "Try naming something you can see on the screen now.")
            run.screen_decision = decision
            run.screen_discovery = True
            return {"request": request, "reply": NeedContextReply(protocol_version=request.protocol_version,
                status="need_context", continuation=Continuation(**identity,continuation_id=uuid4(),resume_stage="agent"),
                discovery_scope=decision.scope,requests=operations,
                screen_detail=ScreenDetailRequest(view_id=decision.view_id,bounds=decision.area) if decision.area else None)}
        language = 'he' if re.search(r'[א-ת]', request.text) else 'en'
        try:
            lines, picked, dropped = describe_page(decision, observed, language)
        except ValueError:
            lines, picked, dropped = [], 0, 0
        if not lines:
            record("screen_description_validation", monotonic(), "unverified_picks", pick_count=picked)
            return unavailable("The requested relationship could not be verified on this screen.", kind="description",
                               hint=_HINTS["description"])
        if dropped:
            record("screen_description_validation", monotonic(), "picks_dropped", pick_count=picked, dropped_count=dropped)
        # Coverage has one state per document; several visible gaps retain their distinct reasons together.
        gap_reasons = list(dict.fromkeys(gap.reason for gap in observed.coverage.gaps))
        coverage = Coverage(covered=list(dict.fromkeys(item.element_id for line in lines for item in line.items)), pending=[],
            unavailable=[UnavailableRegion(region_id=observed.document_id,reason=" ".join(gap_reasons))]
                if gap_reasons else [])
        return {"request":request, "reply":CompleteReply(**identity,protocol_version=request.protocol_version,
            status="complete",kind="description",description=plain_text(lines),coverage=coverage,screen_view_id=observed.view_id,
            description_lines=lines,description_language=language)}

    async def bind_screen_targets(self, request_id: UUID, browser: ScreenTargetsRequest) -> InspectionReply:
        """Input: the request ID and Chrome's binding. Work: consume it once; answer a locate request at once,
        otherwise enter the existing verified-scope graph. Output: the next reply, or ServiceError."""
        run = self._get(request_id, browser.continuation.session_id)
        pending = run.pending
        if not isinstance(pending, NeedScreenTargetsReply) or pending.continuation != browser.continuation or run.task is not None:
            raise ServiceError(409,"INVALID_CONTINUATION","This screen continuation is stale or already used.","Start a new inspection.")
        locating = run.screen_decision.route == 'locate'
        accept = confirm_located if locating else accept_screen_targets
        try:
            accepted = accept(run.screen_request,run.screen_decision,browser,screen_map=run.screen_map)
        except ValueError:
            raise ServiceError(409,"INVALID_SCREEN_BINDING","The browser evidence did not preserve the selected screen targets.","Refresh the current screen.") from None
        original = run.screen_request
        run.pending = None
        run.screen_request = None
        run.screen_evidence = None
        if locating:
            # Pointing changes nothing on the page, so no Programmer, Reviewer or graph run is needed.
            reply = CompleteReply(**_identity(original), protocol_version=original.protocol_version,
                status="complete", kind="locate", locate=accepted, screen_binding=browser.binding,
                coverage=Coverage(covered=[accepted.element_id], pending=[], unavailable=[]))

            async def located() -> dict:
                """Input: none. Work: pair the image-free request with the answer. Output: the final state."""
                return {"request": original.model_copy(update={"screen_observation": None}), "reply": reply}

            return await self._advance(run, None, stage="screen_locate", invoke=located())
        run.request = accepted["request"]
        accepted['coverage_repairs'] = run.coverage_repairs
        return await self._advance(run,accepted,stage="screen_binding")

    async def answer(self, request_id: UUID, answer: ClarificationAnswerRequest) -> InspectionReply:
        """Consume one exact question atomically and resume its original browser observation."""
        run = self._get(request_id, answer.session_id)
        question = run.question
        if (question is None or question.question_id != answer.question_id or run.task is not None
            or (question.document_id, question.page_version) != (answer.document_id, answer.page_version)):
            raise ServiceError(409, "INVALID_QUESTION", "This question is stale or already answered.", "Start a new request.")
        if run.screen_request is not None:
            allowed = {choice.element_id for choice in question.screen_choices}
            if answer.choice_id is not None and answer.choice_id not in allowed:
                raise ServiceError(409,"INVALID_CHOICE","That item was not an offered choice.","Choose an offered option.")
            original = run.screen_request
            run.screen_request = original.model_copy(update={"clarifications":[*original.clarifications,
                ClarificationTurn(question=question.question,answer=answer.answer)]})
            run.screen_choice_id = answer.choice_id
            run.question = None
            self._schedule_expiry(run, run.processing_remaining if run.processing_remaining is not None else REQUEST_TIMEOUT)
            return await self._advance(run,None,stage="screen_clarification",invoke=self._select_screen(run))
        choice = selected_choice(question.choices, answer.answer, answer.choice_id)
        if answer.choice_id is not None and choice is None:
            raise ServiceError(409, "INVALID_CHOICE", "That control was not an offered choice.", "Choose an offered option.")
        request = run.request.model_copy(update={"clarifications": [*run.request.clarifications,
            ClarificationTurn(question=question.question, answer=answer.answer, topic=question.topic)]})
        # No await before consuming: duplicate deliveries cannot both resume the question.
        run.question = None
        run.request = request
        run.exchanges = 0
        self._schedule_expiry(run, run.processing_remaining if run.processing_remaining is not None else REQUEST_TIMEOUT)
        state = {"request": request, "allowed_choice_ids": [item.element_id for item in question.choices]}
        if choice:
            state["chosen_control"] = choice
        return await self._advance(run, state, stage="clarification")

    async def resume(self, request_id: UUID, request: ContinueInspectionRequest) -> InspectionReply:
        """Match the exact pending batch, revoke its continuation, and resume the checkpoint."""
        continuation = request.continuation
        run = self._get(request_id, continuation.session_id)
        pending = run.pending
        if not isinstance(pending, NeedContextReply) or pending.continuation != continuation:
            raise ServiceError(
                409, "INVALID_CONTINUATION", "The continuation is stale, mismatched or already used.",
                "Use the latest continuation or start a new inspection.",
            )
        issued = [_key(operation) for operation in pending.requests]
        results = {_key(result.request): result for result in request.evidence.results}
        if len(request.evidence.results) != len(issued) or results.keys() != set(issued):
            raise ServiceError(
                409, "INVALID_INSPECTION_BATCH", "The evidence did not match the issued inspection batch.",
                "Send one result for each issued inspection using its original options and cursor.",
            )
        # There is no await between matching and clearing the continuation.
        run.pending = None
        evidence = request.evidence.model_copy(update={"results": [results[key] for key in issued]})
        if run.screen_discovery:
            run.screen_discovery = False
            run.screen_evidence = [*(run.screen_evidence or []), evidence.model_dump(mode="json",exclude_none=True)]
            run.screen_images = evidence.screen_images
            return await self._advance(run,None,stage="screen_discovery",invoke=self._select_screen(run))
        evidence = evidence.model_copy(update={'screen_images': []})
        return await self._advance(run, Command(resume=evidence), stage=f"{pending.continuation.resume_stage}_context")

    async def receive_effect_receipt(self, request_id: UUID, request: EffectReceiptRequest) -> InspectionReply:
        """Consume the latest artifact's receipt once within the shared correction and active-time budgets."""
        run = self._get(request_id, request.continuation.session_id)
        original = run.completed_reply
        receipt = request.receipt
        if (run.effect_continuation != request.continuation or run.task is not None or original is None
            or run.coverage_repairs >= MAX_COVERAGE_CORRECTIONS or original.adaptation.version != request.artifact_version):
            raise ServiceError(409, 'INVALID_CONTINUATION', 'This effect receipt is stale or already used.',
                               'Keep the current preview or send a new request.')
        binding = original.screen_binding
        if (receipt.request_id, receipt.document_id, receipt.page_version, receipt.view_id,
            receipt.binding_id, receipt.artifact_version) != (
            str(request_id), binding.document_id, binding.page_version, binding.view_id,
            binding.binding_id, request.artifact_version):
            raise ServiceError(409, 'INVALID_EFFECT_RECEIPT', 'The measurements do not match the original artifact.',
                               'Keep the current preview or send a new request.')
        expected = {item.obligation_id:item for item in original.obligations}
        if (len(receipt.obligations) != len(expected) or {item.obligation_id for item in receipt.obligations} != set(expected)
            or any(item.target_ids != expected[item.obligation_id].target_ids
                or not set(item.missing_target_ids) <= set(item.target_ids)
                or effect_signature(item.effects) != effect_signature(expected[item.obligation_id].effects)
                or any(not set(sample.target_ids) <= set(item.target_ids)
                    or sample.target_id is not None and sample.target_id not in item.target_ids
                    for effect in item.effects for sample in effect.samples)
                for item in receipt.obligations)):
            raise ServiceError(409, 'INVALID_EFFECT_RECEIPT', 'The measurements changed the requested obligations.',
                               'Keep the current preview or send a new request.')
        # Consume before the next await: duplicate delivery cannot produce another correction.
        run.effect_continuation = None
        incomplete = any(item.missing_target_ids or any(effect.method != 'unmeasured'
            and (effect.unsatisfied or effect.unavailable or not effect.expected) for effect in item.effects)
            for item in receipt.obligations)
        if not incomplete or not run.processing_remaining or run.processing_remaining <= 0:
            result = original.model_copy(update={'effect_continuation':None})
            self._close(run)
            return result
        run.coverage_repairs += 1
        state = {**run.repair_state, 'coverage_repairs':run.coverage_repairs, 'effect_receipt':receipt,
            'attempt':0, 'findings':['The original independently inventoried owners have measured unmet effects. '
                'Use page.effect_receipt to correct them inside the original scope and preserve useful changes. '
                'The original baselines will be reused; do not compound previous scaling.'],
            'coverage_mismatch':None}
        run.repair_state = None
        run.completed_reply = None
        self._schedule_expiry(run, run.processing_remaining)
        return await self._advance(run, state, stage='effect_correction')

    def cancel(self, request_id: UUID, session_id: UUID) -> None:
        """End pending work for the matching session, including a graph call in flight."""
        run = self._get(request_id, session_id)
        if run.pending is None and run.task is None and run.question is None and run.effect_continuation is None:
            raise _expired()
        self._close(run)
