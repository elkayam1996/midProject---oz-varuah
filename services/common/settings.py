"""Read service addresses and model settings and define local demo limits."""

import os

VALIDATION_BASE_URL = os.getenv("VALIDATION_BASE_URL", "http://127.0.0.1:8004")
INSPECTION_CAPABILITIES = {"protocol_version": "context-v1", "measured_text_scale": True, "structured_clarifications": True}
AWS_REGION = os.getenv("AWS_REGION", "us-east-1")
BEDROCK_MODELS = {
    "agent": os.getenv("BEDROCK_AGENT_MODEL_ID", "us.anthropic.claude-sonnet-5-5"),
    "programmer": os.getenv("BEDROCK_PROGRAMMER_MODEL_ID", "us.anthropic.claude-haiku-5-5"),
    "reviewer": os.getenv("BEDROCK_REVIEWER_MODEL_ID", "us.anthropic.claude-sonnet-5-5"),
}

MAX_ATTEMPTS = 5
MAX_COVERAGE_CORRECTIONS = 5
# The first use of a structured output schema can take longer while Bedrock compiles it.
MODEL_TIMEOUT = 125
VALIDATION_TIMEOUT = 130
REQUEST_TIMEOUT = 240
# One small text-only call; the panel gives up after 10 seconds and sends the full request.
QUICK_TIMEOUT = 15
