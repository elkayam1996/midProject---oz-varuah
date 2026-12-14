"""Ask the Programmer for scoped code or more observed evidence."""

from typing import Literal

from pydantic import TypeAdapter, ValidationError

from services.agent.prompts import SCOPED_PROGRAMMER_PROMPT
from services.common.bedrock_client import InvalidModelOutput, complete, structured_output_schema, validation_output_details
from services.common.context_contracts import ProgrammerOutcome, ProgrammerProposal, ScopedPageContext, WriteTarget
from services.common.contracts import Action, Adaptation, Contract, NonEmptyText
from services.common.model_context import scoped_model_payload


class ActionDecision(Contract):
    """Select an action, or indicate that its target is unclear."""

    kind: Literal["action"]
    action: Action | None


class DescriptionDecision(Contract):
    """Select the description route and carry the text to read or display."""

    kind: Literal["description"]
    description: NonEmptyText


programmer_outcome = TypeAdapter(ProgrammerOutcome)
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
