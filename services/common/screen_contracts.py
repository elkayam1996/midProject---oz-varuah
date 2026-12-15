"""Validate screen evidence and exact target selections without importing workflow contracts."""

import base64
import binascii
import re
import struct
import zlib
from typing import Annotated, Literal, Self

from pydantic import BeforeValidator, ConfigDict, Field, model_validator

from services.common.contracts import Contract, NonEmptyText, TextScaleFactor

Finite = Annotated[float, Field(allow_inf_nan=False)]
Positive = Annotated[float, Field(gt=0, allow_inf_nan=False)]
# Bedrock Converse's documented per-image limits; reject excess rather than silently cropping.
MAX_IMAGE_BYTES = 3_750_000
MAX_IMAGE_EDGE = 8000


class ScreenRect(Contract):
    """A rendered rectangle in layout-viewport CSS pixels."""

    x: Finite
    y: Finite
    width: Annotated[float, Field(ge=0, allow_inf_nan=False)]
    height: Annotated[float, Field(ge=0, allow_inf_nan=False)]


class ScreenViewport(Contract):
    """Record the coordinate systems needed to connect image pixels to DOM rectangles."""

    width: Positive
    height: Positive
    scroll_x: Finite
    scroll_y: Finite
    visual_width: Positive
    visual_height: Positive
    visual_offset_x: Finite
    visual_offset_y: Finite
    visual_scale: Positive
    device_pixel_ratio: Positive


class ScreenImage(Contract):
    """Carry an ephemeral redacted PNG separately from serialized model text and diagnostics."""

    model_config = ConfigDict(hide_input_in_errors=True)

    format: Literal['png']
    data: Annotated[NonEmptyText, Field(max_length=MAX_IMAGE_BYTES * 4 // 3 + 4, repr=False, exclude=True)]
    width: Annotated[int, Field(gt=0, le=MAX_IMAGE_EDGE)]
    height: Annotated[int, Field(gt=0, le=MAX_IMAGE_EDGE)]
    scale_x: Positive
    scale_y: Positive
    redactions: list[ScreenRect]
    bounds: ScreenRect | None = None

    def decoded(self) -> bytes:
        """Decode transport base64 for the provider; never include it in an exception message."""
        try:
            raw = base64.b64decode(self.data, validate=True)
        except (binascii.Error, ValueError):
            raise ValueError('Screen image must be valid base64 PNG data.') from None
        if len(raw) > MAX_IMAGE_BYTES:
            raise ValueError('Screen image exceeds the provider capacity.')
        return raw

    @model_validator(mode='after')
    def check_png(self) -> Self:
        """Check PNG framing, CRCs and declared dimensions without decoding image pixels."""
        raw = self.decoded()
        if not raw.startswith(b'\x89PNG\r\n\x1a\n'):
            raise ValueError('Screen image is not a PNG.')
        offset, dimensions, has_pixels, ended = 8, None, False, False
        while offset + 12 <= len(raw):
            size = struct.unpack_from('>I', raw, offset)[0]
            kind = raw[offset + 4:offset + 8]
            end = offset + 12 + size
            if end > len(raw):
                raise ValueError('Screen image has a truncated PNG chunk.')
            content = raw[offset + 8:end - 4]
            crc = struct.unpack_from('>I', raw, end - 4)[0]
            if zlib.crc32(kind + content) & 0xffffffff != crc:
                raise ValueError('Screen image has an invalid PNG checksum.')
            if offset == 8:
                if kind != b'IHDR' or size != 13:
                    raise ValueError('Screen image has no valid PNG header.')
                dimensions = struct.unpack_from('>II', content)
            elif kind == b'IHDR':
                raise ValueError('Screen image has duplicate PNG headers.')
            has_pixels |= kind == b'IDAT' and size > 0
            offset = end
            if kind == b'IEND':
                ended = size == 0 and offset == len(raw)
                break
        if not ended or not has_pixels or dimensions != (self.width, self.height):
            raise ValueError('Screen image data and declared dimensions do not match.')
        if self.bounds is not None and (self.bounds.width <= 0 or self.bounds.height <= 0
            or abs(self.bounds.width * self.scale_x - self.width) > 1
            or abs(self.bounds.height * self.scale_y - self.height) > 1):
            raise ValueError('Screen image bounds do not match its pixel coordinate transform.')
        return self


class VisibleElement(Contract):
    """Safe text and rendered geometry linked to a browser-owned live node."""

    element_id: NonEmptyText
    kind: Literal['heading', 'text', 'control', 'group', 'media']
    label: NonEmptyText
    role: NonEmptyText | None = None
    rects: Annotated[list[ScreenRect], Field(min_length=1)]
    visibility: Literal['visible', 'partial', 'covered', 'uncertain']
    label_complete: bool
    group_id: NonEmptyText | None = None
    heading_id: NonEmptyText | None = None
    in_viewport: bool = True
    geometry_source: Literal['own', 'descendants'] = 'own'
    # How a combobox is used: a search input, another typing field, or (None) a list or button-like one.
    typing: Literal['text', 'search'] | None = Field(default=None, exclude_if=lambda value: value is None)

    @property
    def is_exposed(self) -> bool:
        """Return whether the element has supported exposure in the current viewport."""
        return self.in_viewport and self.visibility in ('visible', 'partial')


class ScreenGap(Contract):
    """Explain an omitted, masked, uncertain or unbound area of the visible screen."""

    reason: NonEmptyText
    rect: ScreenRect


class ScreenCoverage(Contract):
    """Prevent a partial candidate map from being represented as complete observation."""

    complete: bool
    gaps: list[ScreenGap]

    @model_validator(mode='after')
    def check_gaps(self) -> Self:
        if self.complete == bool(self.gaps):
            raise ValueError('Screen coverage must report the gaps that make it incomplete.')
        return self


class ScreenObservation(Contract):
    """One consistent visible map and screenshot; images are omitted from text serialization."""

    model_config = ConfigDict(hide_input_in_errors=True)

    document_id: NonEmptyText
    page_version: NonEmptyText
    view_id: NonEmptyText
    captured_at_ms: Annotated[float, Field(ge=0, allow_inf_nan=False)]
    fingerprint: NonEmptyText
    viewport: ScreenViewport
    image: ScreenImage
    page_image: ScreenImage | None = None
    document_bounds: ScreenRect | None = None
    elements: list[VisibleElement]
    coverage: ScreenCoverage

    @model_validator(mode='after')
    def check_map(self) -> Self:
        if (abs(self.viewport.visual_width * self.image.scale_x - self.image.width) > 1
            or abs(self.viewport.visual_height * self.image.scale_y - self.image.height) > 1):
            raise ValueError('Image dimensions do not match the viewport coordinate transform.')
        issued = {element.element_id: element for element in self.elements}
        if len(issued) != len(self.elements):
            raise ValueError('Visible element IDs must be distinct.')
        for element in self.elements:
            if not element.element_id.startswith(self.document_id + ':'):
                raise ValueError('A visible element belongs to a different document.')
            for reference, expected_kind in ((element.group_id, 'group'), (element.heading_id, 'heading')):
                if reference is not None and (reference not in issued or reference == element.element_id
                                              or issued[reference].kind != expected_kind):
                    raise ValueError('A screen relationship must name an observed group or heading.')
            if not any(rect.width > 0 and rect.height > 0 for rect in element.rects):
                raise ValueError('A visible element requires a nonempty rendered rectangle.')
        return self


class RequestedEffect(Contract):
    """Describe the requested result without restricting the allowed adaptation operations."""

    property: NonEmptyText
    value: NonEmptyText | Annotated[float, Field(allow_inf_nan=False)]
    mode: Literal['set', 'multiply']


class RequestedObligation(Contract):
    """Keep a source phrase, original roots and content inventory intent together."""

    obligation_id: NonEmptyText
    target_ids: Annotated[list[NonEmptyText], Field(min_length=1)]
    source_phrase: NonEmptyText
    extent: Literal['visible', 'subtree']
    subject: Literal['text', 'headlines', 'links', 'elements']
    effects: list[RequestedEffect]


def effect_signature(effects: list[RequestedEffect]) -> list[tuple]:
    """Compare browser-normalized measurement aliases while preserving arbitrary property names."""
    aliases = {'text-color':'color', 'background':'background-color',
               'text-decoration':'text-decoration-line', 'underline':'text-decoration-line'}
    result = []
    for effect in effects:
        name = re.sub('[A-Z]', lambda match:'-' + match[0].lower(), effect.property).replace('_','-').lower()
        signature = (aliases.get(name,name),effect.value,effect.mode)
        if signature not in result:
            result.append(signature)
    return result


class EffectSample(Contract):
    """Locate an original owner inside a bound root using CSS facts, never form text or values."""

    owner_id: NonEmptyText
    target_ids: list[NonEmptyText]
    reason: Annotated[NonEmptyText, Field(max_length=500)]
    target_id: NonEmptyText | None = None
    relative_selector: NonEmptyText | None = None
    tag: NonEmptyText | None = None
    actual: NonEmptyText | Finite | Annotated[list[Finite], Field(min_length=4, max_length=4)] | None = None
    expected: NonEmptyText | Finite | Annotated[list[Finite], Field(min_length=4, max_length=4)] | None = None

    @model_validator(mode='after')
    def check_locator(self) -> Self:
        """Keep a diagnostic path anchored to one of the sample's original selected roots."""
        if (self.target_id is None) != (self.relative_selector is None):
            raise ValueError('An effect diagnostic locator requires its original target and relative selector.')
        if self.target_id is not None and self.target_id not in self.target_ids:
            raise ValueError('An effect diagnostic locator must belong to a reported original target.')
        return self


class EffectOutcome(RequestedEffect):
    """Report each original inventory owner's measured result, including missing evidence."""

    expected: Annotated[int, Field(ge=0)]
    satisfied: Annotated[int, Field(ge=0)]
    unsatisfied: Annotated[int, Field(ge=0)]
    unavailable: Annotated[int, Field(ge=0)]
    unknown: Annotated[int, Field(ge=0)]
    method: NonEmptyText
    samples: Annotated[list[EffectSample], Field(max_length=20)] = Field(default_factory=list)

    @model_validator(mode='after')
    def check_counts(self) -> Self:
        """Reject contradictory counts instead of treating unavailable owners as successful."""
        if self.expected != self.satisfied + self.unsatisfied + self.unavailable + self.unknown:
            raise ValueError('Effect outcome counts must partition the original expected owners.')
        return self


class ObligationOutcome(Contract):
    """Group measured properties under the exact original selection obligation."""

    obligation_id: NonEmptyText
    target_ids: list[NonEmptyText]
    effects: list[EffectOutcome]
    missing_target_ids: list[NonEmptyText] = Field(default_factory=list)


class EffectReceipt(Contract):
    """Correlate local effect measurements with the artifact and its original browser binding."""

    request_id: NonEmptyText
    document_id: NonEmptyText
    page_version: NonEmptyText
    view_id: NonEmptyText
    binding_id: NonEmptyText
    artifact_version: NonEmptyText
    obligations: list[ObligationOutcome]
    complete: bool
    has_gaps: bool


class ScreenSelection(Contract):
    """Select observed IDs and the requested outcome, never invented selectors or clicks."""

    kind: Literal['selection']
    route: Literal['adaptation', 'action', 'locate']
    view_id: NonEmptyText
    target_ids: Annotated[list[NonEmptyText], Field(min_length=1)]
    outcome: NonEmptyText
    text_scale: TextScaleFactor | None = None
    action_type: Literal['focus', 'click'] | None = None
    obligations: list[RequestedObligation] = Field(default_factory=list)

    @model_validator(mode='after')
    def check_route(self) -> Self:
        """Input: the parsed selection. Work: check distinct IDs and that the fields fit the chosen route.
        Output: the selection, or ValueError."""
        if len(set(self.target_ids)) != len(self.target_ids):
            raise ValueError('Selected target IDs must be distinct.')
        if len({item.obligation_id for item in self.obligations}) != len(self.obligations):
            raise ValueError('Obligation IDs must be distinct.')
        if any(not set(item.target_ids) <= set(self.target_ids) for item in self.obligations):
            raise ValueError('Obligation target IDs must be selected original roots.')
        if self.route == 'action':
            if len(self.target_ids) != 1:
                raise ValueError('An action needs exactly one target.')
            if self.action_type is None:
                raise ValueError('An action needs an action type.')
            if self.text_scale is not None:
                raise ValueError('An action cannot include an adaptation factor.')
        elif self.route == 'locate':
            if len(self.target_ids) != 1:
                raise ValueError('Locate needs exactly one target.')
            if self.action_type is not None or self.text_scale is not None or self.obligations:
                raise ValueError('Locate cannot include an action, a scaling factor or obligations.')
        elif self.action_type is not None:
            raise ValueError('An adaptation cannot also select a one-time action.')
        return self


def _first(limit):
    """Input: a count. Work: build a pre-validator that keeps only the first items of a list.
    Output: the validator, so a longer list is cut instead of rejected."""
    return BeforeValidator(lambda value: value[:limit] if isinstance(value, list) else value)


class ScreenDescriptionDecision(Contract):
    """Choose observed element IDs for fixed slots; the service checks them and writes the text."""

    kind: Literal['description']
    view_id: NonEmptyText
    message_id: NonEmptyText | None = None
    main_id: NonEmptyText | None = None
    # Longer lists are cut (details to 3, controls to 5), never rejected.
    detail_ids: Annotated[list[NonEmptyText], _first(3), Field(max_length=3)] = Field(default_factory=list)
    control_ids: Annotated[list[NonEmptyText], _first(5), Field(max_length=5)] = Field(default_factory=list)

    @model_validator(mode='after')
    def check_not_empty(self) -> Self:
        if not (self.message_id or self.main_id or self.detail_ids or self.control_ids):
            raise ValueError('A description must choose at least one element.')
        return self


class DescriptionItem(Contract):
    """One element of a description line: its ID, its quoted name and (for controls) its kind word."""

    element_id: NonEmptyText
    name: NonEmptyText | None
    word: NonEmptyText | None = Field(default=None, exclude_if=lambda value: value is None)


class DescriptionLine(Contract):
    """One row of the description: an introduction and the checked elements it lists."""

    part: Literal['message', 'message_controls', 'main', 'details', 'controls']
    intro: NonEmptyText
    items: Annotated[list[DescriptionItem], Field(min_length=1)]


class ScreenClarification(Contract):
    """Ask about a remaining ambiguity without changing the observation."""

    kind: Literal['clarification']
    view_id: NonEmptyText
    question: NonEmptyText
    choice_ids: list[NonEmptyText] = Field(default_factory=list)


class ScreenChoice(Contract):
    """Offer an observed label and ID without inventing a selector before browser binding."""

    element_id: NonEmptyText
    label: NonEmptyText
    location: NonEmptyText | None = Field(default=None, exclude_if=lambda value: value is None)


class ScreenDiscovery(Contract):
    """Request an explicit read-only search; this is not permission to manipulate the page."""

    kind: Literal['discovery']
    view_id: NonEmptyText
    scope: Literal['viewport', 'page']
    query: NonEmptyText
    area: ScreenRect | None = None
    # True when the user wants to find something: if the search then runs out, the thing was not found.
    to_find: bool = False


class ScreenNotFound(Contract):
    """Say that nothing on the observed page is, or leads to, what the user asks to find."""

    kind: Literal['not_found']
    view_id: NonEmptyText


ScreenDecision = Annotated[
    ScreenSelection | ScreenDescriptionDecision | ScreenClarification | ScreenDiscovery | ScreenNotFound,
    Field(discriminator='kind'),
]


class BoundScreenTarget(Contract):
    """A browser-derived selector and owner for one exact selected node."""

    element_id: NonEmptyText
    selector: NonEmptyText
    owner_region_id: NonEmptyText


class MeasuredTextOutcome(Contract):
    """A requested factor, or the factor actually verified by the packaged executor."""
    factor: TextScaleFactor | None


class ExecutionReceipt(Contract):
    """Keep measured success, partial recovery and restoration tied to the original selection."""
    request_id: NonEmptyText
    document_id: NonEmptyText
    page_version: NonEmptyText
    view_id: NonEmptyText
    binding_id: NonEmptyText
    target_ids: Annotated[list[NonEmptyText], Field(min_length=1)]
    expected: MeasuredTextOutcome
    actual: MeasuredTextOutcome
    outcome: Literal['verified', 'recovered', 'accepted_with_warnings', 'unverified', 'not_applied']
    checked: list[NonEmptyText]
    unavailable: list[NonEmptyText]
    warnings: list[Literal['font_size', 'clipping', 'overlap', 'occlusion', 'horizontal_scroll',
                           'protected_content', 'focus', 'control_geometry']] = Field(default_factory=list)
    restoration: Literal['active', 'restored', 'cleanup_incomplete']

    @model_validator(mode='after')
    def check_result(self) -> Self:
        success = self.outcome in ('verified', 'recovered')
        accepted = self.outcome == 'accepted_with_warnings'
        if (success and (self.restoration != 'active' or self.actual.factor is None or not self.checked)
            or not (success or accepted) and self.actual.factor is not None or self.expected.factor is None
            or len(set(self.target_ids)) != len(self.target_ids) or set(self.checked) & set(self.unavailable)):
            raise ValueError('A receipt must distinguish measured success from unavailable checks and incomplete cleanup.')
        if success and ((self.outcome == 'verified' and self.actual.factor != self.expected.factor)
                        or (self.outcome == 'recovered' and self.actual.factor >= self.expected.factor)):
            raise ValueError('Recovery must report its smaller actual factor separately from the original goal.')
        if (accepted and (self.restoration != 'active' or not self.warnings
                          or 'control_semantics' not in self.checked or set(self.warnings) & set(self.checked)
                          or (self.actual.factor is None) != ('font_size' in self.warnings))
            or not accepted and self.warnings):
            raise ValueError('Appearance warnings must be separate from passed checks and unconfirmed size.')
        return self


class RecoveryDiagnosis(Contract):
    """Offer explicit actions for a specific checked failure condition."""
    reason: Literal['target_changed', 'hidden_target', 'blocking_dialog', 'unsupported_structure',
                    'insufficient_space', 'size_mismatch', 'protected_content_changed', 'cleanup_incomplete']
    actions: list[Literal['refresh', 'read', 'smaller', 'undo']]
    smaller_factors: list[TextScaleFactor]
    message: NonEmptyText

    @model_validator(mode='after')
    def check_actions(self) -> Self:
        if (self.reason == 'cleanup_incomplete' and self.actions != ['undo']
            or self.reason in ('target_changed', 'hidden_target', 'blocking_dialog') and set(self.actions) - {'refresh'}
            or ('smaller' in self.actions) != bool(self.smaller_factors)):
            raise ValueError('Recovery actions must be eligible for the diagnosed condition.')
        return self


class ScreenTargetBinding(Contract):
    """Correlate selected live targets with their original screen observation."""

    document_id: NonEmptyText
    page_version: NonEmptyText
    view_id: NonEmptyText
    binding_id: NonEmptyText
    targets: Annotated[list[BoundScreenTarget], Field(min_length=1)]

    @model_validator(mode='after')
    def check_targets(self) -> Self:
        if len({target.element_id for target in self.targets}) != len(self.targets):
            raise ValueError('A screen binding cannot repeat a target.')
        return self


def validate_selection(selection: ScreenSelection, observation: ScreenObservation) -> ScreenSelection:
    """Check issued targets and require viewport exposure for one-time actions."""
    issued = {element.element_id: element for element in observation.elements}
    if selection.view_id != observation.view_id or any(
        ref not in issued
        or (selection.route == 'action' and not issued[ref].is_exposed)
        or (selection.text_scale is not None and issued[ref].kind == 'media') for ref in selection.target_ids
    ):
        raise ValueError('Selection must refer to available editable targets in the observed view.')
    return selection


def validate_binding(binding: ScreenTargetBinding, observation: ScreenObservation,
                     target_ids: list[str]) -> ScreenTargetBinding:
    """Require browser evidence for exactly the requested IDs in the original observation."""
    if (binding.document_id, binding.page_version, binding.view_id) != (
        observation.document_id, observation.page_version, observation.view_id
    ) or {target.element_id for target in binding.targets} != set(target_ids):
        raise ValueError('Screen binding does not match the selected observation and targets.')
    if not set(target_ids).issubset(element.element_id for element in observation.elements):
        raise ValueError('Screen binding contains unissued targets.')
    return binding
