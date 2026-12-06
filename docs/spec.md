# Personal Web Accessibility Extension

Part 1 draft | 2 December 2026 | Implementation: 12 December | Staff review: 15 December

## 1. Product, users and problem

[**Tampermonkey**](https://www.tampermonkey.net/) is the main reference product: it manages and runs scripts that modify webpages in the user's browser. [**Helperbird**](https://www.helperbird.com/features/accessibility/) is a reference for personal accessibility tools.
The target users are blind people, people with low vision and people with motor disabilities who struggle to read, understand or operate website content and controls.
This project recreates local script execution and reuse on matching URLs, then adds natural-language requests, AI-generated changes, validation, revisions and user approval.
**Inferred reference design:** URL rules select scripts, the extension runs them, and storage retains settings. This inference is based on public features; Tampermonkey's private architecture is unknown.

## 2. Solution and scope

The product is a Chrome extension with a side panel. It accepts typed or spoken requests and provides text and spoken responses using Chrome's speech features.

- **Standing instructions:** saved user requirements that automatically start the adaptation process on each new page, following the reuse rules below.
- **Special requests:** additional requests that the user chooses to apply to one page URL or the whole site.
- **Adaptations:** custom code generated from the full page HTML and CSS, plus JavaScript when needed. Changes run in the user's browser and are saved only after approval. The website's server is unchanged.
- **Site-wide reuse:** apply the **same approved code** to other compatible pages. Leave incompatible additional pages unchanged, without modifying the shared code or generating a separate repair for that page.

Users can request custom changes beyond predefined presets. RAG is not included because the supplied page provides the context for each task.

## 3. User and system flow

1. **Collect the task.** When a page opens, check standing instructions and saved adaptations. Follow the reuse rules below. When a new task is needed, collect the page code, URL, any special request and all applicable instructions. Standing instructions alone can start a task.
2. **Generate code.** The Agent puts the task into a standard format and sends it to the Programmer LLM. The Programmer returns proposed code, called a *candidate*.
3. **Validate.** The Agent sends the candidate to the Validation API. Automated code checks and an independent Reviewer LLM run in parallel. The Agent sends any reported issues back to the Programmer. Each revision is validated again.
4. **Preview and approve.** The extension applies a candidate that passes validation as a local preview. User approval saves it in the local database for the chosen page or site.
5. **Handle rejection.** The user provides a typed or spoken reason. The Agent sends it, the original requirements, page code and latest candidate to the Programmer. Keep the current preview until a revision passes validation. Then replace it and ask for approval again.
6. **Limit retries.** Each round allows **one initial candidate and up to two automatic revisions**. After three failed attempts, explain the failure and offer retry or a revised request. New user feedback starts a new round.
7. **Handle browser closure.** Unapproved work ends when the browser closes. The next visit starts fresh; standing instructions and approved adaptations remain saved. Results from an earlier session are not applied.

**On a return visit:** compare HTML/CSS locally, ignoring image replacements and changes limited to advertisements. If relevant code and instructions are unchanged, reuse the approved adaptation without an LLM call. Changes to either trigger Agent reassessment of a previously adapted page. Incompatible additional pages remain unchanged under the site-wide reuse rule.

## 4. Services and AI

The proposed architecture has two Python REST services communicating over HTTP. They use Amazon Bedrock to access models in three roles: **Agent** (coordinates the task), **Programmer** (writes code) and **Reviewer** (reviews the candidate). Models must be no more powerful than **Sonnet**; the exact models and AWS Region are still to be chosen.

```mermaid
flowchart LR
  E["Chrome Extension"] <-->|HTTPS| A["Agent API - Python"]
  A <-->|HTTP| V["Validation API - Python"]
  A <-->|"Agent / Programmer calls"| B["Amazon Bedrock"]
  V <-->|"Reviewer call"| B
  V --> C["Code checks"]
```

| Component | Responsibility and ownership |
|---|---|
| Chrome extension | Owns local storage. Handles the side panel, speech, page-code collection, URL matching, change detection, previews and approval. |
| Agent API | Runs the LangGraph workflow. Calls the Agent and Programmer LLMs, requests validation, tracks attempts and feedback, and returns results. |
| Validation API | Owns validation rules. Runs code checks and the Reviewer LLM in parallel, then combines their findings. The extension applies the changes. |

**LangGraph** controls the workflow between generation, validation and revision. The REST framework and storage for temporary task state are still to be chosen.
**Langfuse** records model calls, inputs/outputs, prompt versions, errors, response times, token usage and cost. How long traces are retained remains undecided.

**Technical sources:** [Bedrock](https://docs.aws.amazon.com/bedrock/latest/userguide/what-is-bedrock.html), [LangGraph](https://docs.langchain.com/oss/python/langgraph/workflows-agents), [Langfuse](https://langfuse.com/integrations/frameworks/langgraph), [Chrome Side Panel](https://developer.chrome.com/docs/extensions/reference/api/sidePanel).

## 5. Functional requirements

| ID | Required behavior |
|---|---|
| FR1 | Automatically process standing instructions when a page opens, following reuse rules. Accept typed/spoken requests for a user-selected page or site. |
| FR2 | Collect full page code and preserve it, along with user instructions, when formatting the task. |
| FR3 | Have the Programmer generate custom code and return it through the Agent. |
| FR4 | Check syntax, required existing page elements, URL scope and output structure. In parallel, have the Reviewer assess the candidate against the request and page code. |
| FR5 | Preview only candidates that pass validation; save only after approval. Require a reason for rejection and retain the preview while a revision is prepared and validated. |
| FR6 | Reuse approved code on compatible pages within its scope. Leave incompatible additional pages and shared code unchanged. Reassess relevant changes to previously adapted pages. |
| FR7 | Allow at most three generation attempts per round; report failure when none passes. |

## 6. Quality requirements and error handling

| Area | Requirement |
|---|---|
| Accessibility | Panel controls work with a keyboard and screen reader. Verify speech features and the outcomes in Section 9. |
| Data | Store approved adaptations locally. Do not resume unapproved work after browser closure. Page code is processed in the cloud; server and trace retention policies remain undecided. |
| Consistency | Associate each adaptation with its URL scope and instructions. Reapplying or replacing it must not duplicate changes or event listeners. |
| Operations | Run automated tests in CI and trace model calls with Langfuse. Reuse approved code without model calls when relevant page code and instructions are unchanged. |

| Event | Defined behavior |
|---|---|
| Candidate fails validation | Keep any current preview. Return findings through the Agent for revision. Do not apply or save the failed candidate. |
| All three attempts fail | Keep any current preview. Explain the failure and offer retry or a revised request. |
| Speech recognition is unavailable | Explain the problem. Keep typed input available and leave the page as it is. |
| Page-code collection fails | Leave the current display unchanged and offer to collect the code again. Do not treat incomplete input as complete or apply new changes. |
| Model or Validation API request fails | Leave the current display unchanged. Explain the failure and offer retry. Do not apply or save an unvalidated candidate. |
| Code fails while being applied | Do not save it. Restore the previous working preview, or the page before adaptation. Explain the failure and offer retry. The recovery mechanism is deferred to Part 2. |

Failures do not alter stored approved code. Service errors include an error code, explanation and request ID. The side panel explains the failure and available recovery action through accessible text and speech.

Element checks verify that the page contains the elements the candidate declares it needs **before execution**. They exclude elements created by the candidate and cannot discover every dependency. Code checks and LLM review do not prove accessibility; browser tests and user-task checks are also needed.

## 7. Data model

| Entity | Main fields and relationships | Storage |
|---|---|---|
| User instructions | ID, text, revision and scope: global, page or site. | Local |
| Page snapshot | URL, HTML, CSS, collected JavaScript and a signature used to detect changes. | Temporary task state; not restored after browser closure. Server retention undecided. |
| Adaptation version | Instructions, URL/scope, approved code, version and approval. Site-wide code is shared across compatible pages; change-detection signatures are stored per URL. | Local database after approval |
| Task and candidate | Requirements, status, attempt count, latest code and rejection reason. One task has multiple candidates. | Current session; storage location undecided |
| Validation report | Candidate/attempt, code-check findings, Reviewer findings and result. | Retention policy undecided |

## 8. AWS and CI/CD

```mermaid
flowchart LR
  subgraph Client["User computer"]
    E["Chrome Extension"] <--> D[("Local DB")]
  end
  subgraph AWS
    subgraph EC2
      A["Agent API"] <-->|HTTP| V["Validation API"]
    end
    B["Amazon Bedrock"]
    A <--> B
    V <--> B
  end
  E <-->|HTTPS| A
  A --> L["Langfuse"]
  V --> L
  CI["Repo CI/CD"] -->|"merge to main"| A
  CI -->|"merge to main"| V
```

Both services run on EC2. Packaging and deployment tools will be chosen during implementation.
Submit `docs/spec.md` in a PR to `main`. Work in branches and PRs from day one. CI runs on every PR with external dependencies mocked. Merging to `main` deploys the services to EC2 and runs a health check. Include spec updates in any PR that changes the design.
**Part 2 starts only after course staff approve the spec.** Publishing to the Chrome Web Store is not required.

## 9. Test plan

| Layer | Planned scenarios |
|---|---|
| Unit | URL matching, HTML/CSS change detection, ignored image/ad changes, required-element checks and attempt counting. |
| HTTP integration | Test both APIs with Bedrock/Langfuse mocked: success, revisions, exhausted attempts and service failures. Verify structured errors and that only candidates that pass validation reach preview. |
| Browser | Test automatic standing instructions, speech, preview, approval and saving, rejection with a reason, replacement, return visits and updates. Verify site-wide reuse, incompatible pages left unchanged and error recovery. Closing the browser clears pending work but preserves approved adaptations. |
| Accessibility | Run the examples below before and after adaptation; record task completion and observed behavior. Test panel requests, approval and rejection with a keyboard and screen reader. Supplement manual checks with automated checks. |
| Deployment | Run the AWS health check, make a real Bedrock request and verify its Langfuse trace. |

**Example acceptance tests for custom requests:**

| User need and request | Expected result |
|---|---|
| Blindness: give an unlabelled search control an accessible name. | The screen reader announces the control's actual purpose. Activating it still performs the original search action. |
| Low vision: display text at 24 px, white on black. | The text uses the requested size and colors without clipping or overlap. Surrounding controls remain usable. |
| Motor disability: operate a mouse-only menu with a keyboard. | Tab reaches the menu trigger; Enter/Space opens it; keyboard navigation reaches its items; Escape closes it and returns focus to the trigger. |

## Decisions still open for spec review

- Define how to collect external and dynamically loaded page code, and how to handle unavailable sources or model input limits.
- Choose temporary task storage and define behavior when the panel closes, the page reloads or navigation makes a result outdated. Decide server and trace retention policies.
- Confirm the service split and choose the browser/screen-reader test environment.

**Deferred to Part 2:** how to replace previews and recover from application failures, including whether to refresh the page and how to handle page/form state. Keep the existing preview until its validated replacement is ready.
