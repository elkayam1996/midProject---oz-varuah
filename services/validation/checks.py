"""Check adaptation artifacts against the original page without running their code."""

import json
import os
import subprocess
from pathlib import Path

from bs4 import BeautifulSoup
from soupsieve import SelectorSyntaxError

from services.common.context_contracts import (
    CheckContextUnavailable, ContextRequest, InspectionResult, ResolveTarget, ReviewerPass, ReviewerRevision,
    ScopedValidationRequest, StaticOutcome, TargetEvidence, target_query_complete,
)
from services.common.contracts import Adaptation, TextScale, ValidationRequest, adaptation_version, page_origin
from services.common.errors import ServiceError

PARSER_SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "check_javascript.mjs"


def _javascript_findings(code: str, scale: TextScale | None = None) -> list[str]:
    """Send code to the local Acorn script and return its syntax and format findings."""
    try:
        result = subprocess.run(
            ["node", str(PARSER_SCRIPT)],
            input=json.dumps({"code": code, "factor": scale.factor if scale else None, "wrap": scale.wrap if scale else False}),
            capture_output=True,
            encoding="utf-8",
            check=True,
            timeout=5,
            env={"PATH": os.environ.get("PATH", os.defpath)},
        )
        findings = json.loads(result.stdout)["findings"]
        if not isinstance(findings, list) or not all(isinstance(item, str) for item in findings):
            raise ValueError("Invalid parser response.")
    except subprocess.TimeoutExpired:
        raise ServiceError(
            504, "REQUEST_TIMEOUT", "The JavaScript parser timed out.", "Retry the request.",
        ) from None
    except (OSError, subprocess.CalledProcessError, KeyError, TypeError, ValueError):
        raise ServiceError(
            503, "DEPENDENCY_UNAVAILABLE", "The JavaScript parser is unavailable.",
            "Install Node.js and run npm ci from the project directory before retrying.",
        ) from None
    return findings


def _code_findings(adaptation: Adaptation, url: str) -> list[str]:
    """Check artifact metadata and JavaScript format without executing the proposal."""
    findings = []
    if adaptation.origin != page_origin(url):
        findings.append("The adaptation origin must match the original page origin.")
    scale = adaptation.text_scale
    if adaptation.version != adaptation_version(adaptation.code, adaptation.origin, adaptation.required_selectors, scale):
        findings.append("The adaptation version must match the SHA-256 hash of the reviewed artifact.")
    findings.extend(_javascript_findings(adaptation.code, scale))
    return findings


def static_findings(proposal: ValidationRequest) -> list[str]:
    """Check a legacy proposal against its original full snapshot."""
    adaptation = proposal.adaptation
    snapshot = proposal.request.snapshot
    findings = _code_findings(adaptation, snapshot.url)
    if adaptation.text_scale is not None:
        findings.append("Measured text scaling requires verified browser targets from scoped inspection.")
    if adaptation.required_selectors:
        page = BeautifulSoup(snapshot.html, "html.parser")
        for selector in adaptation.required_selectors:
            try:
                if page.select_one(selector) is None:
                    findings.append(f"Required selector {selector!r} matches no element in the original HTML.")
            except (SelectorSyntaxError, NotImplementedError):
                findings.append(f"Required selector {selector!r} is invalid or unsupported.")
    return findings


def _invalid_live_selector(result: InspectionResult) -> bool:
    """Distinguish known invalid syntax from a query the browser could not complete."""
    return result.status == "unavailable" and any(
        gap.region_id == result.document_id and gap.reason == "The target selector is invalid."
        for gap in result.coverage.unavailable
    )


def scoped_static_result(proposal: ScopedValidationRequest) -> StaticOutcome:
    """Check code, single-match preconditions, declared writes and selector-group coverage."""
    findings = _code_findings(proposal.adaptation, proposal.page.url)
    if scale := proposal.adaptation.text_scale:
        if len(proposal.write_target_bindings) != 1 or proposal.write_target_bindings[0].selector != scale.selector:
            findings.append("Declare one write target using the exact verified text selector.")
    missing = []
    pending = {}
    live = proposal.selector_results
    for selector in dict.fromkeys(proposal.adaptation.required_selectors):
        result = live.get(selector)
        if result is None:
            pending[selector] = ResolveTarget(operation="resolve_target", selector=selector)
            continue
        targets = result.evidence.element_ids if isinstance(result.evidence, TargetEvidence) else []
        if _invalid_live_selector(result):
            findings.append(f"Required selector {selector!r} is invalid in the observed document.")
        elif len(set(targets)) > 1:
            findings.append(f"Required selector {selector!r} matched more than one element in the observed light DOM.")
        elif not target_query_complete(result) or len(set(targets)) != len(targets):
            missing.append(f"Required selector {selector!r} could not be verified in the observed light DOM.")
        elif not targets:
            findings.append(f"Required selector {selector!r} matched no element in the observed light DOM.")
    for binding in proposal.write_target_bindings:
        result = live.get(binding.selector)
        if result is None:
            pending[binding.selector] = ResolveTarget(operation="resolve_target", selector=binding.selector)
            continue
        label = f"Write selector {binding.selector!r} for area {binding.area_id}"
        if _invalid_live_selector(result):
            findings.append(f"{label} is invalid in the observed document.")
            continue
        matches = binding.matches
        if binding.cardinality == "one" and len(matches) > 1:
            findings.append(f"{label} matched more than one element in the observed light DOM.")
        if "outside" in matches.values():
            findings.append(f"{label} matched elements outside its declared area.")
        target_ids = result.evidence.element_ids if isinstance(result.evidence, TargetEvidence) else []
        if not target_query_complete(result) or len(target_ids) != len(matches):
            missing.append(f"The full match set for {label} could not be verified in the observed light DOM.")
        elif not matches:
            findings.append(f"{label} matched no element in the observed light DOM.")
        elif "unknown" in matches.values():
            missing.append(f"The scope of every match for {label} could not be verified.")
    if findings:
        return ReviewerRevision(status="needs_revision", findings=list(dict.fromkeys(findings)))
    if missing:
        return CheckContextUnavailable(status="context_unavailable", missing=list(dict.fromkeys(missing)))
    if pending:
        return ContextRequest(status="need_context", context_requests=list(pending.values()))
    for area in proposal.page.verified_scope.areas:
        if not area.target_element_ids:
            continue
        if proposal.page.screen_binding is not None and proposal.adaptation.text_scale is None:
            # A selected container grants its subtree; a useful change need not write its root.
            # Individual declarations above still require exact live in-scope matches.
            continue
        written = {
            element_id
            for binding in proposal.write_target_bindings if binding.area_id == area.area_id
            for element_id, membership in binding.matches.items() if membership == "inside"
        }
        missing_count = len(set(area.target_element_ids) - written)
        if missing_count:
            findings.append(f"Declare writes covering every verified match of {area.target_selector!r}. "
                            f"The current declarations omit {missing_count} target(s).")
    if findings:
        return ReviewerRevision(status="needs_revision", findings=findings)
    return ReviewerPass(status="pass")
