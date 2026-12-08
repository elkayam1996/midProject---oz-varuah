# Web Accessibility Extension for Blind and Low-Vision Users

## 1. Product and users

A Chrome extension for blind people and people with low vision who encounter unreadable text, unlabelled controls or inaccessible navigation. It adapts the page, activates controls by voice and provides written/spoken descriptions. Website source files remain unchanged; adaptations run in the user's browser.

[Tampermonkey](https://www.tampermonkey.net/) is the main reference: scripts reused on matching URLs. Its likely core is URL matching, script execution and local storage. We add AI-generated adaptations, checks, voice actions and page explanations. [Helperbird](https://www.helperbird.com/features/accessibility/) informs accessibility features.

## 2. User flow

The accessible [Chrome side panel](https://developer.chrome.com/docs/extensions/reference/api/sidePanel) accepts text/speech and replies in either form. Code adaptations run locally; voice actions operate the current page's controls.

```mermaid
flowchart TD
    C["User in Chrome<br/>Blind or low vision"] -->|"Request"| E["Extension"]
    E -->|"Displays modified website<br/>Actions and text/speech replies"| C

    E -->|"Page code, request and instructions"| A["Agent — coordinator"]
    A -->|"Action or description"| E
    A -->|"Task or correction"| P["Programmer model"]
    P -->|"Proposed code"| A
    A -->|"Code to check"| V["Validation system<br/>Code checks and Reviewer in parallel"]
    V -->|"Result and issues"| A
    A -->|"Code that passed checks"| E
    E -->|"Save after approval"| D[("Local storage")]
```

1. **Start.** Use standing instructions and saved code on each new page (Section 3). When AI is needed, send the URL, full current HTML/CSS, JavaScript when needed, request and instructions to the Agent. It standardizes the input without dropping content and selects a route.
2. **Adapt the page.** The Programmer writes code and returns it through the Agent to validation. Code checks and a Reviewer model run in parallel; both must pass. Findings go through the Agent to the Programmer for corrections.
3. **Try and approve.** Apply passing code for the user to try. Approval saves it locally for one page or the whole site. Rejection requires a reason; send it with the requirements, page and latest code for revision. Keep the preview until a replacement passes.
4. **Activate a control.** The Agent returns an action type, target and page version. The extension checks them against the current page, executes once using its built-in action handler, and reports the result.
5. **Describe the page.** The Agent explains the current content, main sections and available actions from the supplied page. The extension displays or speaks the answer.

Actions and descriptions bypass the Programmer and Validation API. Only code adaptations use the preview/approval loop: **one initial attempt and two automatic corrections** per round; user feedback starts a new round. After three failures, offer retry or a revised request.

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

```mermaid
flowchart TD
    C["User in Chrome<br/>Blind or low vision"] -->|"Text/voice request and approval"| E["Chrome extension<br/>Side panel and local executor"]
    E -->|"Displays modified website<br/>Actions and text/speech replies"| C
    E <-->|"Load / save after approval"| D[("Local storage<br/>Instructions and approved code")]

    E -->|"HTTPS — page code, request and instructions"| A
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
| Extension | Owns saved data and current session; captures the page, applies adaptations, checks/executes actions and displays/speaks results. |
| Agent API | Owns [LangGraph](https://docs.langchain.com/oss/python/langgraph/workflows-agents) routing, attempt limits and Agent/Programmer calls. Returns code, an action, a description or an error. |
| Validation API | Owns code-check rules and Reviewer calls. Accepts the page, proposed code and requirements; returns pass/fail and findings. |

Generated code uses Chrome's [userScripts API](https://developer.chrome.com/docs/extensions/reference/api/userScripts), with site permissions and user-script access enabled. External CSS/JS collection uses permitted [extension requests](https://developer.chrome.com/docs/extensions/develop/concepts/network-requests). Speech uses Chrome-supported [recognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition) and [TTS](https://developer.chrome.com/docs/extensions/reference/api/tts).

Dotted arrows show [Langfuse](https://langfuse.com/integrations/frameworks/langgraph) traces: inputs/outputs, prompt versions, errors, latency, tokens and cost.

## 5. Data

- **Instructions — local.** Saved preferences such as "Make text larger", their revision, and where they apply: all sites, one site or one page.
- **Approved adaptation — local.** Code, version, approval, linked instructions and URL scope. A comparison value per URL detects relevant page changes.
- **Page snapshot — temporary.** URL, full HTML/CSS, required JavaScript and page version, sent to cloud processing.
- **Request — current session.** A request to adapt, activate or describe, with an ID, page snapshot, status and result. Adaptations may have several code versions and rejection reasons; actions track their target and execution result.
- **Check report — current session.** Code-check and Reviewer findings linked to a proposed version and attempt.

The extension holds session state; services process requests without permanent task storage. Langfuse retains model traces according to deployment settings.

## 6. Functional and non-functional requirements

### Functional — what the system must do

- **FR1 — Text size.** Enlarge text without clipping content or hiding controls.
- **FR2 — Contrast.** Adjust text/background colours to the user's request.
- **FR3 — Screen readers.** Repair control names, field labels and announced states.
- **FR4 — Keyboard access.** Make requested controls reachable and operable by keyboard.
- **FR5 — Voice actions.** Activate a requested control, such as opening a menu, and report the result.
- **FR6 — Page descriptions.** Explain current content, main areas and available actions in text or speech.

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
| Browser | All features, approval/rejection, reuse, stale results, speech, recovery and browser closure; test the panel with keyboard/screen reader and enlarged text. |
| AWS | Health check, real Bedrock request and Langfuse trace. |

**Acceptance examples:** compare task completion before and after; supplement automated checks with manual use.

| Request | Expected result |
|---|---|
| Enlarge text | Requested size without clipping content or hiding controls. |
| Use white text on black | Requested contrast; text and controls remain readable. |
| Name the search button | Screen reader announces its purpose; the original search still works. |
| Operate a menu by keyboard | Keyboard opens, navigates and closes it; focus returns to the trigger. |
| Say "Open the menu" | The intended menu opens once; an ambiguous or stale target causes no action. |
| Ask "Describe this page" | Written/spoken description matches the current content and controls; the page remains unchanged. |

Work in branches/PRs from day one. CI runs mocked tests on every PR; merging to `main` deploys both services to EC2 and runs a health check. Update this spec in the same PR as design changes. **Implementation starts after staff approve the spec PR.** Store publication is outside the project.

## 8. Part 2 setup decisions

- Python framework, local storage engine, exact models (**Sonnet or less powerful**), AWS Region and packaging.
- Browser/screen-reader setup, speech language/availability, enlargement checks and trace retention.
- Page capture details and session handling across panel closure/navigation. Reject results for an outdated page.
- Preview replacement/recovery, including refresh and unsaved forms, remains a Part 2 decision; keep the current preview until a validated replacement is ready.
