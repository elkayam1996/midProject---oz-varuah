"""Define the quick request: a short list of named page items in, one checked choice out."""

from typing import Annotated, Literal, Self
from uuid import UUID

from pydantic import Field, model_validator

from services.common.context_contracts import ClarificationTurn, RecentTurns
from services.common.contracts import Contract, NonEmptyText

QuickProtocol = Literal["quick-v1"]
QuickResult = Literal["found", "ask", "missing", "other"]
# Safety limits on what the model may write, not how long a question should be: that is asked in the prompt.
Question = Annotated[NonEmptyText, Field(max_length=500)]
Choices = Annotated[list[int], Field(max_length=8)]


class QuickItem(Contract):
    """One line of the list: a named thing on the page, without its size, position or picture."""

    n: Annotated[int, Field(ge=1)]
    type: NonEmptyText
    name: Annotated[NonEmptyText, Field(max_length=80)]
    inside: Annotated[int, Field(ge=1)] | None
    place: Literal["screen", "scroll", "covered"]


class QuickRequest(Contract):
    """The person's request with the list of what is on the page, the earlier questions about it and the last turns
    of the conversation."""

    protocol_version: QuickProtocol
    request_id: UUID
    session_id: UUID
    text: NonEmptyText
    items: Annotated[list[QuickItem], Field(min_length=1, max_length=1200)]
    clarifications: Annotated[list[ClarificationTurn], Field(max_length=2)] = Field(default_factory=list)
    recent: RecentTurns = Field(default_factory=list)

    @model_validator(mode="after")
    def check_items(self) -> Self:
        """Require lines numbered 1, 2, 3 and so on, each inside another line of the list or inside none."""
        for number, item in enumerate(self.items, 1):
            if item.n != number:
                raise ValueError("Items must be numbered in order, starting at 1.")
            if item.inside is not None and (item.inside == number or item.inside > len(self.items)):
                raise ValueError("inside must be the number of another item in the list.")
        return self


class QuickDecision(Contract):
    """What the model returns. All four fields are required."""

    result: QuickResult
    item: int | None
    question: Question | None
    choices: Choices


class QuickReply(Contract):
    """The checked answer sent to the panel. An item is given as its line number only, so the panel shows the
    page's own name for it. question is the one text the model writes, and it can mention names."""

    protocol_version: QuickProtocol
    request_id: UUID
    status: QuickResult
    item: int | None = None
    question: NonEmptyText | None = None
    choices: list[int] | None = None
