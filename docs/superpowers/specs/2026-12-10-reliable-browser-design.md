# Reliable browser tasks

10 December 2026

## Intent and evidence

Implement the user's request to research, repair, and extensively test the failures in [the live report](../../research/2026-12-10-live-journey-failures.md). [Primary-source research](../../research/2026-12-10-reliable-browser-architecture.md) supports exact target bindings, resumable explicit state, live operation checks, and bounded work. It does not establish that other products pass these journeys.

## Approaches

1. More prompts and retries retain the architecture that lost the MTA choice and cannot prove browser eligibility.
2. Replace the extension with a general browser agent. This adds scope and still requires native permissions, target identity and rendered text verification.
3. **Selected:** retain model interpretation and the existing browser executor; make task state, target identity, operation eligibility and time budgets explicit. This is an implementation decision under the user's end-to-end authorization.

## Contracts

- Python >=3.12; existing FastAPI, LangGraph, Chrome extension and Node test stack. No new runtime dependencies.
- Preserve the original request, question, browser-issued choices and observation through clarification. Return a question token and resume the server-owned request through a dedicated answer endpoint. Never replace the original candidate set with a later ranked sample.
- Options contain exact element IDs and browser-derived names and locations. Buttons submit an exact option; unambiguous free text may match the option name/location or ordinal. A unique choice needs no additional model call. Unresolved free text can be interpreted against the preserved evidence, but cannot authorize a target outside the offered set. If no exact options were supplied, ordinary clarification remains supported.
- Retain browser target identity, name, role, href and enclosing context from observation through execution. A selector matching a different node, or a changed meaning on the same node, is not the original choice.
- Document identity, URL route and layout are separate. Fragment-only updates preserve applicable work in the same document. Path/query changes require fresh evidence; same-URL document replacements always invalidate it. Resize and modal changes are checked at execution.
- Before offering Preview or Reading, one browser preflight returns independent eligibility, exact excerpts and recovery reasons. Unsupported enlargement may still permit reading; empty or hidden text permits neither. Execution rechecks the binding. Fit is measured after a reversible preview; failed fit rolls back and may retain reading recovery.
- Keep capture counts/listings from one structure per synchronous DOM observation. Contradictory evidence is never used for a provider call; a fresh-inspection recovery preserves the task and is bounded.
- Enforce the existing 240-second inspection budget across all HTTP continuation rounds, including provider work. An answer starts a new active turn; a pending question expires separately. Bound repeated evidence exchanges and expose safe stage/duration/count diagnostics without recording page content or user text.
- Preserve typed errors, exact document targeting, consent, original content, form state, protected interactions, rollback, and undo.

## Delivery and validation

Repair stale baseline test doubles separately from product fixes. Add failing regressions for duplicate names and omitted samples, stale/changed choices, replayed answers, hash updates versus route/reload, preflight failures, inconsistent capture, stalled provider and exhausted budgets. Run all Python unit/HTTP and JavaScript suites, then native Chrome fixture journeys repeatedly at representative widths and zoom with exact outcome assertions. Repeat public-site journeys when access/provider availability permits; report deterministic fixture results separately from live-model results. Record times, direct completion, safe rejection and reading recovery separately. No claim of universal reliability or screen-reader validation without the corresponding evidence.

## Scope and decisions

General generated JavaScript remains on its existing Programmer/Reviewer route. This increment does not silently broaden text edits into arbitrary ancestor layout changes, activate hidden controls, grant Chrome permissions, add permanent backend storage, or claim participant/VoiceOver testing. A safely rejected unsupported layout remains an incomplete in-page adaptation.

The current feature checkout contains the pre-existing implementation as untracked files. Work stays here with a source-only baseline snapshot at `/tmp/oz-reliability-baseline`; no staging or commits will absorb that earlier work. Final review compares against that snapshot. This preserves the user's starting state but leaves integration/committing for a later explicit step.


## Embedded-widget learning, 11 December

The user's additional request led to [source and deployed-widget research](../../research/2026-12-11-embedded-accessibility-architecture.md). Prepared operations and explicit state are transferable. Keep the current two-phase text baseline capture and journaled restoration, which the modified deployed widget independently illustrates. Generic page modes need distinct scope and lifecycle contracts; they cannot stand in for an exact text request. Further removal of model generation from supported operations is a proposed performance step requiring matched timings and its own implementation boundary. This increment retains the existing Programmer/Reviewer requirements for code proposals.
