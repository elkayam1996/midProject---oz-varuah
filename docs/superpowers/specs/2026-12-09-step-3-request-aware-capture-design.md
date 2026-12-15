# Step 3: Request-aware DOM and CSS inspection design

**Status:** Direction agreed and saved on 9 December 2026. The [implementation plan](../plans/2026-12-09-step-3-request-aware-capture.md) records current completion and verification.

The approved [shared verified scope design](2026-12-09-step-3-verified-scope-design.md) refines the adaptation path below. It defines the scope shared by generation and Validation, how they check selector sets, and which evidence each role receives.

**Stage boundary:** DOM/CSS maps, selective capture, context exchanges, the supporting LangGraph/API changes, and displaying the result are step 3. The section about applying and verifying changes is a future step-4 handoff, not a step-3 implementation task. Approval, feedback-driven revision of applied changes, and undo remain step 4; saving/reuse, voice/control execution and deployment remain steps 5–7.

**Immediate scope clarification:** The user explicitly deferred new size-limit decisions, token-counting access, retrieval-budget tuning and optional-library selection. They are not prerequisites for starting the mapping and context-flow work. This plan does not authorize permission changes or promise that every request fits. Existing runtime bounds remain current implementation details until changed in a separately discussed step.

**References:** [Project spec](../../spec.md), [implementation plan](../plans/2026-12-09-step-3-request-aware-capture.md), [selective-context research](../../research/2026-12-09-selective-page-context.md), [input-limit research](../../research/2026-12-09-capture-input-limits.md).

## Approaches considered and selected

- Compact whole-page map alone: useful for orientation, insufficient for reliable changes.
- Selected sections alone: reduces input but can miss shared CSS, related labels and global scope.
- Whole-page batches alone: supports systematic coverage, but needs coordination across regions.
- **Selected direction:** connected DOM/CSS maps, request-selected detail, additional read-only retrieval when needed, and systematic batching for whole-page requests. Keep original source references available and preserve explicit coverage. No vector database or new model role is needed for this design.

## Agreed solution

**The proposed solution is a request-aware inspection system:** the extension maps the DOM and CSS locally, sends a compact overview, and supplies detailed HTML/CSS only where the user’s request requires it.

The browser remains the authoritative source. The Agent coordinates inspection, the Programmer generates changes, and Validation checks them.

### 1. Build connected DOM and CSS maps in Chrome

The extension first performs ordinary JavaScript analysis—no model call is needed for this step.

| Map | Contents |
|---|---|
| **DOM map** | Regions, headings, text structure, forms, controls, element relationships, visibility and current states. |
| **CSS map** | Available stylesheets, selectors, declarations, priorities, variables, imports, layers, ordering and conditional rules. |
| **Connections** | Relationships between selected elements, their ancestors, relevant CSS rules and style dependencies. |

Each document, region, element, stylesheet and rule receives a reference. References are tied to a document/version so an old request cannot accidentally target replacement elements.

We would use browser DOM/CSSOM APIs, with accessibility helpers where useful. Our own code would handle grouping, indexing and retrieval.

The maps must retain unnamed controls, collapsed components and relevant hidden relationships. Inaccessible frames, shadow content or stylesheets must be identified as unavailable rather than counted as inspected.

**Indexing locally does not mean uploading everything.** Detailed rule-to-element matching would happen for requested regions, avoiding an expensive comparison of every rule against every element upfront.

### 2. Send the overview and user request

After the user’s sharing consent, the extension sends:

- The request and applicable preferences.
- Page identity and version.
- A compact DOM overview and CSS overview.
- Coverage information: what is available, omitted or inaccessible.

The existing password/file-value protections would apply to every uploaded context bundle.

Large maps can themselves be hierarchical: the first overview lists major regions and counts; the Agent can expand a region without receiving the entire page.

### 3. The Agent plans the scope

The Agent receives the overview and returns a validated JSON plan describing:

- Whether the request needs an adaptation, action or description.
- Whether its scope is local or page-wide.
- Which regions or elements are relevant.
- For [responsive accessibility](../../spec.md#6-functional-and-non-functional-requirements), which regions are the requested targets, which nearby areas may resize, wrap or move to make room, and which existing interactions must be preserved. For example, enlarging an article can require evidence about a neighboring sidebar and the page's current layout rules.
- What evidence is needed.
- What outcomes should be checked.

For example:

```json
{
  "kind": "adaptation",
  "scope": "selected_regions",
  "target_ids": ["M1"],
  "context_requests": [
    {
      "operation": "inspect_region",
      "target_id": "M1",
      "include": ["html", "typography", "related_css", "ancestor_layout"]
    }
  ],
  "expected_outcomes": [
    "Article text is twice its original size",
    "Article text remains readable without clipping"
  ]
}
```

We define the schema and available operations. The Agent fills in the plan; backend code validates its references and requests.

### 4. Retrieve selected HTML and connected CSS

The backend asks the extension for specific evidence through predefined, read-only inspection operations.

For a selected article, that evidence could include:

- Article HTML and relevant surrounding structure.
- Associated labels, descriptions or controlled elements.
- Matching CSS rules and relevant ancestor rules.
- Referenced variables and surrounding media/layer conditions.
- Current computed styles and layout measurements.
- Explicit information about unavailable evidence.

**CSS rules explain the styling instructions; computed styles show their current result.** We need both where styling conflicts matter. A matching rule is not automatically the winning rule, and currently inactive focus or responsive rules must remain discoverable.

The graph pauses while waiting for Chrome and resumes when the versioned evidence arrives. The user still clicks Send once.

### 5. Check evidence and request more when necessary

A proposed `assess_context` node combines:

| Checks performed by code | Judgment performed by the Agent |
|---|---|
| IDs exist and versions match | Selected regions match the user’s intent |
| Requested evidence was returned or marked unavailable | Important dependencies may be missing |
| Planned batches have been examined | There is enough evidence to attempt the change |
| Each model call fits its configured budgets | Ambiguity requires clarification |

The model can request more context, but it cannot declare unavailable or unexamined sections “covered.”

For a page-wide request, the workflow systematically examines relevant regions in batches and maintains a coverage record. It does not merely choose the highest-ranked fragments, nor eventually concatenate every batch into an oversized prompt.

### 6. Generate one coordinated adaptation

The Programmer receives the user’s request, scope plan and selected evidence.

Its structured response can be:

- **`proposal`** — generated adaptation code and required targets.
- **`need_context`** — specific additional evidence needed before proceeding.

For broad requests, the workflow coordinates changes across regions and shared styles rather than independently generating conflicting patches for each section.

The existing limit remains **three generated proposals per adaptation round**. Context retrieval has a separate bounded budget; requesting information does not consume a generation attempt.

### 7. Validate, distinguish failures, and continue

The separate Validation service continues to run static checks and the Reviewer in parallel.

| Validation outcome | Workflow response |
|---|---|
| **Pass** | Return the checked adaptation |
| **Needs revision** | Send findings to the Programmer |
| **Needs context** | Retrieve evidence and review the retained proposal again |

All outputs use defined JSON schemas, server-side validation and application checks. Structured output controls the response format; it does not establish that the model’s reasoning is correct.

The current prompts and contracts would be updated to describe **partial evidence and explicit coverage**. Checking a selector against a fragment cannot establish its uniqueness across the live page.

### 8. Apply and verify in stage 4

A reviewed proposal is not yet proof that the request has been fulfilled.

The apply-and-preview stage would:

- Confirm the intended document and resolve targets against the live page.
- Apply and track the requested changes and supporting reflow together.
- Check the rendered result as the same preview is resized across representative desktop, tablet and phone widths and tested with zoom.
- Check that affected content remains readable and reachable, and that links, menus, forms and keyboard focus retain their working behavior. Detect new clipping, overlap and styling conflicts.
- Restore the previous working state on failure and support undo of the full preview and user feedback.

For example, a CSS declaration may be overridden, or the site may replace an element later. These require browser-side checks; sending more CSS alone does not solve them.

Actions and descriptions use the same context-gathering process when needed, then continue to bypass the Programmer/Validation adaptation loop.

### How LangGraph changes

```mermaid
flowchart TD
    A[Extension: DOM and CSS maps] --> B[Agent: route and plan]
    B --> C[Gather and assess context]
    C -->|Missing evidence or another batch| D[Pause: request context from Chrome]
    D -->|Versioned evidence| C
    C -->|Adaptation| E[Programmer]
    C -->|Action or description| H[Return direct result]
    E -->|Proposal| F[Validation: static checks and Reviewer]
    E -->|Needs context| D
    F -->|Needs context| D
    F -->|Needs revision| E
    F -->|Pass| G[Return checked adaptation]
```

After additional context arrives, the workflow resumes the requesting stage and preserves any pending proposal.

For an adaptation, the Agent sends the proposal and scoped evidence to Validation over `POST /validate-context`. Validation returns separate static and Reviewer outcomes tied to the same request, page observation, code version and attempt. A correction creates a new attempt. If only evidence is missing, the Agent retains the proposal and reuses passing checks whose inputs still match. A required selector uses a read-only live query for one existing element in the observed top-level light DOM. Separately, every match of a declared write selector must belong to its named primary target or supporting area.

The panel drives this exchange after a user send. On the first request for a site's origin in a Chrome session, the panel discloses what the Agent and Amazon Bedrock receive and uses **Allow and send**. Later requests to that origin use **Send**. Chrome session storage holds the user's approval. The panel sends the overview and collects each validated batch from the original Chrome document and observation. It shows progress, clarification, missing context or the final result. Navigation, replacement and panel closure revoke the old request locally and ask the Agent to release it. For descriptions and action suggestions, the Agent responds from selected evidence. Whole-page descriptions also use a compact outline of observed regions and headings. An action suggestion requires a single read-only match for its exact selector within the planned scope.

Graph state would gain the maps, scope plan, evidence references, coverage record, pending context requests, resume stage and retrieval budget. We would also add checkpointing and an extension–backend continuation protocol.

## Implementation interpretation

- Build the map with local DOM/CSSOM analysis. A semantic map is not a promise of a complete native accessibility-tree snapshot. Retain unnamed controls and fallback regions when semantic HTML is absent.
- Preserve original selected HTML, including inline scripts and embedded markup, subject to the existing password/file redaction. Do not download separate JavaScript files. Selection is explicit, not silent truncation.
- Index source rules once; retrieve connections for requested regions on demand. Keep stylesheet/rule ordering, conditional ancestry, variable dependencies, inline declarations and relevant ancestor information. Do not call a candidate match a winning declaration. Flag unsupported matching cases explicitly.
- The first map and every evidence bundle may be hierarchical/paged. Include continuation references and coverage status. Do not describe a page-wide task as covered when only top-ranked fragments were examined.
- Backend-generated continuation metadata binds the request, session, document, observation version, pending inspection and resume stage. Reject stale or duplicate continuations without repeating work. If relevant evidence changes, stop or refresh explicitly rather than mixing observations.
- Save graph state between context exchanges. Pause in a dedicated request-context node so resuming does not repeat earlier model calls or increment generation attempts. Resume the requesting stage and retain the pending proposal when the Reviewer needs context.
- Use the existing Agent role for planning and contextual judgment. Mapping, extraction, coverage bookkeeping, identifier validation and routing are ordinary code. Additional graph nodes do not imply additional model roles.
- Three generated proposals remain the maximum per adaptation round. A valid `need_context` response is not a proposal. Malformed model output and repeated unproductive context requests must terminate under the existing request lifecycle rather than form unbounded loops; precise tuning is deferred.
- LangGraph state may retain evidence and concise findings, but the input builder selects what each call receives. Never make batching ineffective by automatically sending the accumulated raw evidence to every role.
- Partial-context prompts and validation contracts must identify evidence scope honestly. A selector match in a fragment is not a whole-page uniqueness check. Read-only live target lookup may supply evidence in step 3; execution and functional verification remain step 4.
- Existing action/description backend routes may use selective context and display their results. Do not implement voice, speech, one-time control execution, or automatic adaptation execution in this step.

## Step-3 acceptance

One Send click on a real public website starts an inspection workflow: overview upload, specific context request, selected HTML/CSS reply, optional additional retrieval, validated adaptation result displayed. Demonstrate both a local request and a whole-page request with an explicit coverage record. Record the actual exchanged data and model inputs; do not claim measured savings or broad website coverage without evidence. Check navigation, missing CSS, stale IDs and panel interruption. No generated code is applied during this demonstration.

## Delivery sequence and status

Tasks 1–4 are complete. The shared JSON schemas and local maps support paged region summaries, selected HTML, relationships, opt-in accessible names and selected CSS. Chrome verified HTML retrieval and selected computed styles on the local fixture, Wikipedia, GOV.UK and GitHub. The local LangGraph and API loop was demonstrated over HTTP and with Chrome fixture evidence using a stand-in planner. The final Task 4 revision passed the local HTTP checks, 43 unit tests, nine HTTP tests and 24 browser mocks. Independent review approved the changes. Tasks 5–7 connect generation, validation and the panel's Send flow and demonstrate them together. See the implementation plan for the specific checks and observed results.
