# Personal Web Accessibility Extension

## 1. Product and users

A Chrome extension that lets people describe an accessibility problem and changes the page to help them use it. It serves blind people, people with low vision and people with motor disabilities—for example, someone who cannot identify a button with a screen reader or open a menu by keyboard.

[Tampermonkey](https://www.tampermonkey.net/) is the main reference: local scripts reused on matching URLs. We add AI-generated changes, checks and user approval. [Helperbird](https://www.helperbird.com/features/accessibility/) is a reference for accessibility features. Our inferred starting design is URL matching, a script runner and local storage.

## 2. User flow — functional requirements

The [Chrome side panel](https://developer.chrome.com/docs/extensions/reference/api/sidePanel) accepts text or speech and replies in either form, using Chrome's speech features. Changes run locally; the website's server is unchanged.

1. **Start.** On each new page, check saved instructions and code (Section 3). Standing instructions start automatically. Users can also request a change for one page URL or the whole site.
2. **Generate.** Send full HTML and CSS, JavaScript when needed, URL and applicable instructions to the Agent, an AI coordinator. It standardizes the task without dropping content and asks a separate Programmer model to write custom code.
3. **Check.** The Agent sends the code to the Validation API. Code checks and a separate Reviewer model run in parallel. Problems return through the Agent to the Programmer for correction and another check.
4. **Approve.** Only passing code runs as a preview. User approval saves it locally for the selected page or site.
5. **Revise.** Rejection requires a typed or spoken reason. The Programmer receives it, the original requirements, page code and latest proposed code through the Agent. Keep the preview until a replacement passes checks, then ask for approval again.

Each round allows **one initial attempt and two automatic corrections**. After three failures, offer retry or a revised request. User feedback starts a new round.

Closing the browser ends unapproved work. Start fresh next time and ignore old-session results; saved instructions and approved code remain.

## 3. Saved changes

Compare HTML/CSS locally, ignoring image replacements and changes limited to advertisements.

| Situation | Action |
|---|---|
| Same page; relevant code and instructions unchanged | Reuse approved code without a model call. |
| Previously adapted page or its instructions changed | Ask the Agent to reassess; repeat checks, preview and approval. |
| Another page covered by site-wide approval | Apply the **same approved code** if compatible. Otherwise leave the page and shared code unchanged; generate no separate repair for that page. |

## 4. Services and AWS

Two Python REST services run on EC2 and communicate over HTTP. [Bedrock](https://docs.aws.amazon.com/bedrock/latest/userguide/what-is-bedrock.html) provides access to the Agent, Programmer and Reviewer models.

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

| Component | Responsibility |
|---|---|
| Extension | Owns local storage; collects page code, handles input, applies changes and detects page updates. |
| Agent API | Calls the Agent and Programmer; manages checks, corrections, attempt limits and user feedback. |
| Validation API | Owns validation rules; checks syntax, output format, URL scope and declared required elements. Runs the Reviewer in parallel. |

[LangGraph](https://docs.langchain.com/oss/python/langgraph/workflows-agents) manages the workflow. [Langfuse](https://langfuse.com/integrations/frameworks/langgraph) records model inputs/outputs, prompt versions, errors, response times, tokens and cost.

## 5. Data

| Record | Contents |
|---|---|
| Instructions — local | ID, text, revision, global/page/site scope. |
| Approved change — local | Code, version, approval, instructions and URL scope. Site-wide code is shared; change signatures are per URL. |
| Page snapshot — temporary | URL, HTML, CSS, collected JavaScript and change signature. |
| Task and proposed versions — current session | Requirements, status, attempt count, latest code and rejection reason. One task has multiple versions. |
| Check report | Proposed version/attempt, code-check findings, Reviewer findings and result. |

Page code goes to cloud processing. Temporary storage and server/report/trace retention remain undecided.

## 6. Accessibility and reliability — non-functional requirements

- The panel must work with a keyboard and screen reader.
- Reapplying or replacing code must not duplicate changes or event listeners.
- Element checks cover declared elements required before execution, excluding elements the code creates. They cannot discover every dependency or prove accessibility; browser tests are required.
- Errors include a code, explanation and request ID. The panel explains the problem and next action through text/speech. Failures never overwrite approved stored code.

| Failure | Behavior |
|---|---|
| Validation fails | Keep any current preview and return issues for correction. After three failures, offer retry or a revised request. |
| Page collection or cloud request fails | Keep the display and offer retry. Do not accept incomplete input as complete or apply unchecked code. |
| Speech recognition unavailable | Explain the problem; keep typed input available and the page unchanged. |
| Applying code fails | Do not save it. Restore the last working preview or the page before the change; explain the failure and offer retry. |

## 7. Tests and delivery

| Test | What to verify |
|---|---|
| Unit | URL matching, HTML/CSS change detection, ignored image/ad changes, required elements and attempt limits. |
| HTTP integration | Both APIs with Bedrock/Langfuse mocked: success, correction loops, service failures, structured errors and attempt limits. Only passing code reaches preview. |
| Browser | Section 2's flow, reuse, failure recovery and browser closure. Test text/speech and keyboard/screen-reader use of the panel. |
| AWS | Deployment health check, a real Bedrock request and its Langfuse trace. |

**Example accessibility tests:** record task completion before and after. Automated checks supplement manual testing.

| Request | Expected result |
|---|---|
| Name an unlabelled search control | The screen reader announces its purpose; activation still performs the original search. |
| Use 24 px white text on black | Requested styles without clipping or overlap; nearby controls remain usable. |
| Make a mouse-only menu work by keyboard | Tab reaches it; Enter/Space opens it; items are keyboard-accessible; Escape closes it and returns focus to the trigger. |

Work in branches and PRs. CI tests every PR with external dependencies mocked. Merging to `main` deploys to EC2 and runs a health check. Design changes include a spec update in the same PR.

Submit `docs/spec.md` through a PR to `main`. **Implementation starts after staff approval.** Chrome Web Store publication is not required.

## 8. Open decisions

- External/dynamic code collection, unavailable sources and model input limits.
- Temporary storage, panel closure, reload/navigation, outdated results and data retention.
- Exact models (**Sonnet or less powerful**), AWS Region, REST framework and browser/screen-reader test environment; confirm the service split.

**Part 2 decisions:** packaging/deployment tools and how to replace or restore previews, including refresh and unsaved form state. Keep the current preview until a validated replacement is ready.
