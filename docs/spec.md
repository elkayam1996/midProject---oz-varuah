# Web Accessibility Extension for Blind and Low-Vision Users

> **Product direction (14 December 2026):** the goal is now the five features in [product-direction.md](product-direction.md). This spec describes the system built so far and has not been updated to match yet.


> **Current architecture increment (13 December 2026):** The approved [full-page observation and coverage design](superpowers/specs/2026-12-13-full-page-coverage-design.md) extends viewport evidence with a loaded-document overview, semantic containers, requested-effect obligations and up to five automatic corrections. Rendered below-fold regions can be selected for adaptations. Common style effects are measured on original owners; incomplete appearance remains previewable. Implementation and local regressions are complete for these mechanisms; [real-site acceptance](superpowers/plans/2026-12-13-full-page-coverage.md) remains in progress. Earlier viewport-only descriptions below are historical where superseded by this design.

**Architecture decision — 12 December 2026:** the approved next increment uses the [current rendered screen and visible-element map](superpowers/specs/2026-12-12-visible-page-architecture.md) to select exact targets before detailed code inspection. The [implementation plan](superpowers/plans/2026-12-12-visible-page-workflow.md) is complete after the user’s explicit start cue on 12 December 2026. Sections 2, 4 and 5 describe that target architecture. The existing implementation and its verified limits are recorded in section 8 and the linked reports; the screen workflow is implemented and locally verified. The [final report](research/2026-12-12-visible-page-verification.md) records 329 passing checks, 36 final public trials and the remaining completion limits.

> **Current local behavior (13 December 2026):** At the user’s request, appearance failures now produce warnings and keep text previews applied with Undo. Capture no longer requires whole-page stability; actual viewport alignment, private masking, and original-node identity remain checked. This supersedes the earlier automatic visual rollback requirement below. See [the updated behavior](superpowers/specs/2026-12-13-keep-enlarged-text-design.md).

## 1. Product and users

A Chrome extension for blind people and people with low vision who encounter unreadable text, unlabelled controls or inaccessible navigation. It adapts the page, activates controls by voice and provides written/spoken descriptions. Website source files remain unchanged; adaptations run in the user's browser.

**Responsive accessibility is a core product behavior.** A page adaptation responds to the user's accessibility needs and the space available as the window resizes or the user zooms. When larger article text needs more room, for example, the adaptation can narrow a sidebar on a wide screen and move it below the article on a narrow screen. The sidebar's content, links and controls remain readable, reachable and operable.

[Tampermonkey](https://www.tampermonkey.net/) is the main reference: scripts reused on matching URLs. Its likely core is URL matching, script execution and local storage. We add AI-generated adaptations, checks, voice actions and page explanations. [Helperbird](https://www.helperbird.com/features/accessibility/) informs accessibility features.

## 2. User flow

The accessible [Chrome side panel](https://developer.chrome.com/docs/extensions/reference/api/sidePanel) accepts text/speech and replies in either form. Code adaptations run locally; voice actions operate the current page's controls.

```mermaid
flowchart TD
    C["User in Chrome<br/>Blind or low vision"] -->|"Request"| E["Extension"]
    E -->|"Displays modified website<br/>Actions and text/speech replies"| C

    E -->|"Request, instructions, screen image and visible map"| A["Agent — coordinator"]
    A -->|"Observed target IDs"| E
    E -->|"Exact binding and selected code/styles"| A
    A -->|"Action or description"| E
    A -->|"Task or correction"| P["Programmer model"]
    P -->|"Proposed code"| A
    A -->|"Code to check"| V["Validation system<br/>Code checks and Reviewer in parallel"]
    V -->|"Result and issues"| A
    A -->|"Code that passed checks"| E
    E -->|"Save after approval"| D[("Local storage")]
```

1. **Start from the current screen.** After the user sends a request and the sharing disclosure covers images, the extension captures a redacted screenshot and a map of visible text/controls with exact IDs, positions, visibility and coverage. Both go to the Agent with the request and standing instructions in the initial call. The extension checks that the map and image describe a consistent viewport and document. The Agent selects a route and observed target IDs or asks a specific question. Hidden/offscreen content is not silently substituted for something the user refers to on screen. Explicit requests for another area or the whole page can expand read-only discovery with declared coverage. Saved reuse and standing-instruction automation remain the later work in Section 3.
2. **Inspect and adapt the selected target.** The browser binds the selected IDs to the original live elements before collecting their markup, styles and relevant layout dependencies. Hidden ancestors may explain a constraint without becoming requested targets. The backend shares the same original outcome, exact binding and verified write scope with the Programmer, static checker and Reviewer. Supporting layout writes retain the existing explicit scope requirements. Code checks and a Reviewer model run in parallel and both must pass. Programmer or Validation may request more selected HTML/CSS. Validation resumes with the same proposal and reuses a passing check only when scope, binding and required evidence still hold. Findings go through the Agent to the Programmer for corrections.
3. **Try and approve.** Apply passing code in a tracked preview. Check the requested improvement and existing page behavior across relevant widths before approval. If the preview blocks access to content or breaks a working interaction, restore the previous working state. Approval saves passing code locally for one page or the whole site. Rejection requires a reason; send it with the requirements, page and latest code for revision. Keep the preview until a replacement passes.
4. **Activate a control.** The Agent returns an action type, target and page version. The extension checks them against the current page, executes once using its built-in action handler, and reports the result.
5. **Describe the observed screen.** The Agent selects claims about observed elements and their relationships. The backend checks IDs, membership and geometry and renders the description from those facts. DOM order does not establish visual order; a partial sample does not establish the first story. Unavailable or incomplete evidence is stated explicitly. The extension displays or speaks the checked answer. Broader article interpretation requires a separate supported evidence contract.

Actions and descriptions bypass the Programmer and Validation API. Descriptions still require deterministic fact checks in the Agent service, and actions require browser binding and action-specific checks. Only code adaptations use the preview/approval loop: **one initial attempt and two automatic corrections** per round; user feedback starts a new round. After three failures, offer retry or a revised request. A browser failure returns a specific diagnosis and eligible recovery choices; do not repeat an unchanged failed enlargement. Preserve the original goal and exact targets for reading or a smaller measured preview, and finish incomplete cleanup before another change.

Browser closure ends unapproved work. Ignore old-session results on return; saved instructions and approved code remain.

## 3. Saved changes

Compare HTML/CSS locally, ignoring image replacements and advertisement-only changes. Reuse approved adaptations; one-time actions are never replayed on later visits.

| Situation | Action |
|---|---|
| Same page; relevant code and instructions unchanged | Reuse approved code without a model call. |
| Previously adapted page or instructions changed | Reassess through checks, preview and approval. |
| Another page covered by site-wide approval | Apply the **same approved code** if compatible. Otherwise leave the page and shared code unchanged; generate no separate repair for that page. |

## 4. Services and AWS

Two Python REST services run on EC2 and communicate over HTTP. The extension uses HTTPS. [Bedrock](https://docs.aws.amazon.com/bedrock/latest/userguide/what-is-bedrock.html) supplies three model roles: Agent, Programmer and Reviewer.

Every model decision uses Bedrock Structured Outputs with a schema derived from its backend reply contract. The initial Agent request includes image content and a structured visible-element map in the same call; verify that the configured Agent model supports images and Structured Outputs together. The backend validates target references and scope before requesting effects. For screen orientation, the model selects typed claims and the backend produces the final natural-language `description` after checking their facts. Legacy text-only callers retain their documented contracts. [Bedrock Structured Outputs](https://docs.aws.amazon.com/bedrock/latest/userguide/structured-output.html)

```mermaid
flowchart TD
    C["User in Chrome<br/>Blind or low vision"] -->|"Text/voice request and approval"| E["Chrome extension<br/>Side panel and local executor"]
    E -->|"Displays modified website<br/>Actions and text/speech replies"| C
    E <-->|"Load / save after approval"| D[("Local storage<br/>Instructions and approved code")]

    E -->|"HTTPS — request, screen observation; selected evidence after binding"| A
    A -->|"HTTPS — code, action, description or error"| E

    subgraph AWS["AWS"]
        subgraph EC2["EC2 — Python services"]
            A["Agent API<br/>Python + LangGraph"]
            V["Validation API<br/>Code checks and AI review in parallel"]
            A <-->|"HTTP — adaptations only"| V
        end

        subgraph Bedrock["Amazon Bedrock — model roles"]
            M1["Agent<br/>Coordinates the task"]
            M2["Programmer<br/>Writes the code"]
            M3["Reviewer<br/>Reviews the change"]
        end

        A <--> M1
        A <--> M2
        V <--> M3
    end

    A -.->|"Model-call traces"| L["Langfuse"]
    V -.->|"Model-call traces"| L
```

| Component | Responsibility |
|---|---|
| Extension | Owns saved data and current session; captures the visible screen, binds exact targets, retrieves selected implementation evidence, applies and measures adaptations, checks/executes actions, restores failures and displays/speaks results. |
| Agent API | Owns [LangGraph](https://docs.langchain.com/oss/python/langgraph/workflows-agents) routing, visual selection, binding/evidence correlation, description fact checks, attempt limits and Agent/Programmer calls. Returns code, an action, a checked description or an explicit limitation/error. |
| Validation API | Owns code-check rules and Reviewer calls. Accepts the page, proposed code and requirements; returns pass/fail and findings. |

Generated code uses Chrome's [userScripts API](https://developer.chrome.com/docs/extensions/reference/api/userScripts), with site permissions and user-script access enabled. External CSS/JS collection uses permitted [extension requests](https://developer.chrome.com/docs/extensions/develop/concepts/network-requests). Speech uses Chrome-supported [recognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition) and [TTS](https://developer.chrome.com/docs/extensions/reference/api/tts).

Dotted arrows show [Langfuse](https://langfuse.com/integrations/frameworks/langgraph) traces: inputs/outputs, prompt versions, errors, latency, tokens and cost.

## 5. Data

- **Instructions — local.** Saved preferences such as "Make text larger", their revision, and where they apply: all sites, one site or one page.
- **Approved adaptation — local.** Code, version, approval, linked instructions and URL scope. A comparison value per URL detects relevant page changes.
- **Page context — temporary.** A redacted screenshot and visible-element map belong to the same document, inspection and `view_id`; deeper DOM/CSS evidence is collected after binding the selected target. The first request to a site uses **Allow and send** after disclosing what the Agent and Amazon Bedrock receive, including images. Reuse a session's origin approval only if it covers that image-sharing disclosure. Each request still starts with a user send. Preserve existing protected-value exclusions in screenshots; raw images are not persisted in browser storage, saved adaptations, logs or replay fixtures. Selected HTML/CSS continues to report dependencies and coverage. Separate JavaScript downloads remain outside the current capture scope.
- **Request — current session.** A request to adapt, activate or describe, with an ID, screen observation, exact target binding, requested outcome, status and result. Adaptation requests carry verified scope linked to the same targets and observation. Adaptations may have several code versions and rejection reasons. Actions and previews track observed results; recovery retains the original goal and target IDs.
- **Check report — current session.** Code-check and Reviewer findings linked to a proposed version and attempt.

The extension holds session state. The request-aware design adds temporary backend checkpoint state for context exchanges; it does not introduce permanent task storage. Langfuse retains model traces according to deployment settings.

## 6. Functional and non-functional requirements

### Functional — what the system must do

- **FR1 — Text size.** Enlarge text without clipping content or hiding controls.
- **FR2 — Contrast.** Adjust text/background colours to the user's request.
- **FR3 — Screen readers.** Repair control names, field labels and announced states.
- **FR4 — Keyboard access.** Make requested controls reachable and operable by keyboard.
- **FR5 — Voice actions.** Activate a requested control, such as opening a menu, and report the result.
- **FR6 — Page descriptions.** Explain current content, main areas and available actions in text or speech.
- **FR7 — Responsive accessibility.** Layout adaptations respond to viewport changes and zoom. A change may resize, wrap, or reposition nearby areas when needed to fulfill the request. Its scope includes the requested targets and the supporting areas it affects. Preserve existing content access, readable text, usable controls, keyboard navigation, meaningful reading order, working interactions and form state across the affected areas. Track target and supporting changes together so undo restores both.

Users request adaptations freely; standing instructions, approval, revision and reuse follow Sections 2–3. Code validation checks syntax, output format, URL scope and declared elements required before execution, excluding elements created by the change. Browser tests remain necessary; validation cannot prove accessibility.

Failures must explain the problem and next action through text/speech:

| Failure | Behavior |
|---|---|
| Validation fails | Keep the preview; return findings for correction within the attempt limit. |
| Required page code unavailable, too large, or cloud request fails | Explain and offer retry; preserve the page. Never silently truncate or apply unchecked code. |
| Action target missing, ambiguous or outdated | Do not act; ask for clarification or a fresh request. |
| Speech unavailable | Keep accessible typed input and written replies available. |
| Applying code fails | Do not save; restore the previous working preview/page and offer retry. |

### Non-functional — qualities the system must meet

- **NFR1 — Accessibility.** All panel controls/messages support keyboard and screen readers, visible focus, readable contrast and enlarged text.
- **NFR2 — Reliable application.** Reapplying code must not duplicate changes/listeners; repeated responses must not execute an action twice.
- **NFR3 — Data integrity.** Failures must never overwrite approved stored code.
- **NFR4 — Consistent errors.** Every service error must include a code, explanation and request ID.

## 7. Tests and delivery

| Test | What to verify |
|---|---|
| Unit | URL matching, change detection, ignored image/ad changes, required elements, action targets and attempt limits. |
| HTTP integration | Mock Bedrock/Langfuse; test all three routes, correction loops, service failures and structured errors. |
| Step 3 offline replay | Use sanitized browser and model replies to check authorized target sets, evidence reuse, partial CSS, invalid replies and continuation through the local graph and Validation API. |
| Visible-screen workflow | Check map/image consistency, zoom/scroll transforms, local redaction, coverage, exact ID binding before code inspection, CSS-reordered/overlapping content, claim validation, stale targets and failure-specific recovery. Run repeated real-site journeys on the final revision and report completed requests, recoveries, safe refusals and external blocks separately. |
| Browser | All features, approval/rejection, reuse, stale results, speech, recovery and browser closure. Test the panel with keyboard, screen reader and enlarged text. Test adaptive page reflow by resizing an applied preview through representative desktop, tablet and phone widths and testing zoom. Check for lost content access, new clipping or overlap, and regressions in links, menus, forms and keyboard focus. Verify that undo restores target and supporting layout changes. |
| AWS | Health check, real Bedrock request and Langfuse trace. |

**Acceptance examples:** compare task completion before and after; supplement automated checks with manual use.

| Request | Expected result |
|---|---|
| Enlarge the article text | The article is readable at the requested size. Nearby regions reflow as needed as Chrome is resized, with access to their content and controls preserved. No new clipping, overlap or broken interactions. Undo restores the article and supporting layout changes. |
| Use white text on black | Requested contrast; text and controls remain readable. |
| Name the search button | Screen reader announces its purpose; the original search still works. |
| Operate a menu by keyboard | Keyboard opens, navigates and closes it; focus returns to the trigger. |
| Say "Open the menu" | The intended menu opens once; an ambiguous or stale target causes no action. |
| Ask "Describe this page" | Written/spoken description matches the current content and controls; the page remains unchanged. |

Work in branches/PRs from day one. CI runs mocked tests on every PR; merging to `main` deploys both services to EC2 and runs a health check. Update this spec in the same PR as design changes. **Implementation starts after staff approve the spec PR.** Store publication is outside the project.

## 8. Part 2 setup decisions

The entries below record the existing implementation and earlier decisions. The visible-page increment is implemented and locally verified; its [design](superpowers/specs/2026-12-12-visible-page-architecture.md) supersedes DOM-first target selection while retaining the working inspection, scope, execution and Undo components.

- The Python services use FastAPI and run on Uvicorn. uv manages Python dependencies.
- Run Validation locally on port `8004` and Agent on `8005`. Agent uses HTTPX to call Validation's health endpoint for readiness. Set `VALIDATION_BASE_URL` in the Agent environment to override `http://127.0.0.1:8004`.
- Step 1 covers health, readiness and structured HTTP errors. Step 2 adds `POST /requests` to Agent and `POST /validate` to Validation. The local demo uses Amazon Bedrock Runtime in `us-east-1` with an API key. The default US inference profiles, updated at the user’s request on 12 December 2026, use Claude Sonnet 5.5 for Agent and Reviewer and Claude Haiku 5.5 for Programmer. Region and role models can be configured through the environment.
- The extension, Agent and Validation validate the JSON structure of exchanged messages. The application accepts well-formed snapshots, evidence and code without fixed byte caps. Bedrock calls use Structured Outputs and are subject to the provider's model limits. The backend checks generated code without executing it.
- The immediate implementation follows the manual demo roadmap. The Step 2 live Bedrock demonstration returned validated code, a description and an action; the separate review passed. The first Step 4 increment adds browser preview and undo as described below; user approval remains later work. Local regression tests exist. Langfuse tracing, the full acceptance coverage and CI/CD in §7 remain pending course requirements.
- Step 3 selectively captures the top document's HTML5 markup and CSS. Selected HTML can include form markup, inline scripts and embedded source attributes. Recognized password and file values are redacted. Separate asset downloads are limited to stylesheets under existing Chrome permissions. Separate frame documents, canvas pixels and shadow-tree contents are outside the current capture scope.
- On 9 December 2026 the user agreed to [request-aware DOM/CSS inspection](superpowers/specs/2026-12-09-step-3-request-aware-capture-design.md), with [small implementation tasks](superpowers/plans/2026-12-09-step-3-request-aware-capture.md). Local maps, context schemas, read-only retrieval, resumable LangGraph/API exchanges, scoped generation and review, and panel results are step 3. The adaptation limit is three proposal attempts. A valid context request uses no generation attempt. Execution, functional preview verification, approval, feedback and undo are step 4. Chrome verified region expansion, selected HTML and computed CSS on Wikipedia, GOV.UK and GitHub. The DOM map offers opt-in accessible-name evidence for supported controls. The CSS map returns selected computed values, partial rule declarations and full rules by ID. Both maps report unavailable or unresolved evidence. Local Chrome checks verified consent, automatic evidence exchanges, result display and cancellation.
- The [shared scope design](superpowers/specs/2026-12-09-step-3-verified-scope-design.md) lets the Agent identify a group of elements by selector. Chrome finds the live matches and returns relevant details. The Programmer generates code for that set and Validation checks the proposed writes against it. The [demo record](demo.md#10-december-2026) preserves the observations and measurements.
- The Step 3 overview includes up to one named heading and one named control per displayed region, with references to the live DOM elements. The Agent can also ask Chrome for elements that match an accessible role and name. The Agent explicitly selects the requested targets before adaptation generation. Visual changes use verified DOM matches and selected CSS evidence. The [DOM mapper research note](research/2026-12-10-dom-mapper-agent-landscape.md#what-to-improve-first) explains the selection rule.
- Local storage engine and deployment packaging remain Part 2 decisions.
- Browser/screen-reader setup, speech language/availability, enlargement checks and trace retention.
- Each Send identifies one inspection of the selected document. Subsequent reads gather live evidence for that inspection. Edits to the same document do not cancel it. The panel checks document identity across tab changes and navigation.
- The first Step 4 increment adds explicit Preview and Undo preview controls for checked adaptations. The extension rechecks the code hash, entry-point format, origin, current document/inspection and required elements before executing through Chrome's `userScripts` API in `USER_SCRIPT` world. Chrome 135 or newer and user-script access are required. One preview is active per document; repeating its code version is harmless, and applying a different result currently requires Undo first.
- Preview helpers track style/attribute edits, inserted/removed nodes, listeners and registered cleanup, including later writes from handlers. Undo retains actual nodes and typed values, and preserves later site changes when their current values differ from the preview's writes. Failed application cleans its tracked effects; failed cleanup remains available for retry. This contract does not guarantee reversal of arbitrary JavaScript side effects outside the helpers. Responsive acceptance, revision, replacement recovery, approval and saved reuse remain pending.
- Preview replacement/recovery, including refresh and unsaved forms, remains a Part 2 decision; keep the current preview until a validated replacement is ready.
- Measured text enlargement accepts free-form requests and keeps the original goal through clarification. The Agent chooses a supported amount based on the user's wording. The backend binds the reviewed text operation to exact Chrome element IDs. Chrome runs the equivalent packaged operation, checks actual size, clipping, horizontal scroll and nearby content, and undoes tracked effects when a required check fails. The panel uses plain language and can send a measured finding into a fresh revision on the user's next Send. This path uses toolbar-granted page access. Other JavaScript adaptations continue through User Scripts. [Reliability research](research/2026-12-10-adaptation-reliability.md)

- Reliability increment (11 December 2026): resumable question tokens retain the original observation and browser-issued control choices. Exact choices avoid an additional planning call; free-form interpretation is confined to offered controls. Live node, name, destination and enclosing context are checked before focus. Only fragment URL changes retain applicability in the same document. Shared text preflight independently gates enlargement and reading; rendered fit is still measured after reversible application.
- Each active inspection turn has one 240-second deadline and at most 64 graph exchanges; a question can wait 15 minutes and an accepted answer starts a new active turn. Provider work has a 125-second budget, including at most one retry for a transient service error. State is in memory; restart requires fresh inspection. Stage timing logs exclude page text and prompts. These bounds prevent indefinite work; they do not establish that all requests complete quickly.
- [Public-site verification](research/2026-12-11-reliability-verification.md) reports direct completion, reading recovery, safe rejection and access blocks separately. Model target interpretation, responsive hidden controls, inaccessible frames and native access grants remain reliability limits. No VoiceOver listening or participant validation is claimed.
