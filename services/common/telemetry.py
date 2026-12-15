"""Emit bounded operational metadata without page content, prompts, URLs or credentials."""

from contextlib import contextmanager
from contextvars import ContextVar
import json
import logging
from time import monotonic

request_trace = ContextVar("inspection_request_id", default=None)
logger = logging.getLogger("oz.telemetry")
if not logger.handlers:
    logger.addHandler(logging.StreamHandler())
logger.setLevel(logging.INFO)
logger.propagate = False


def record(stage: str, started: float, outcome: str, **counts) -> None:
    """Log code-defined stage/outcome, correlation ID and numeric measurements only."""
    logger.info(json.dumps({"stage": stage, "request_id": request_trace.get(), "outcome": outcome,
        "duration_ms": round((monotonic() - started) * 1000, 1),
        **{key: value for key, value in counts.items() if isinstance(value, (int, float))}}, separators=(",", ":")))


@contextmanager
def span(stage: str, **counts):
    """Measure one provider or service stage, including cancellation and sanitized failures."""
    started = monotonic()
    outcome = "complete"
    try:
        yield
    except BaseException as error:
        outcome = type(error).__name__
        raise
    finally:
        record(stage, started, outcome, **counts)
