# "Where is it?" Implementation Plan (stages 0 and 1)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The user asks where something is; the helper finds it anywhere on the page, scrolls to it, dims the rest, outlines and enlarges it, and says where it is, without clicking or typing anything.

**Architecture:** First remove the old snapshot path that nothing uses. Then add a fourth result kind, `locate`, to the existing screen flow: one Agent call selects one observed element, Chrome binds the exact node, the Agent service confirms the binding and answers at once (no Programmer, no Reviewer, no graph run), and the panel asks the page to show a spotlight. The spotlight is a packaged script, never model-written code.

**Tech Stack:** Chrome MV3 extension in plain JavaScript with no build step; Python FastAPI, Pydantic and LangGraph services; Amazon Bedrock Converse (Agent role = Claude Sonnet 5.5). Tests use `unittest`, `node:test`, and Chrome for Testing for the `native-*.test.mjs` files.

**Spec:** [docs/product-direction.md](../../product-direction.md): feature 1, "Where the help appears", and "Rules". Stage order: [docs/roadmap.md](../../roadmap.md).

## Global Constraints

From the spec, word for word:

- "The helper never clicks or types without asking first."
- "Every change is checked before the user relies on it."
- "It must be safe on sensitive sites, such as banking, health and government."
- "On the real page. Everything else dims, and the next step is enlarged where it already is. A clean, separate view is used only for very crowded pages."
- "Not a zoom tool." "Not a robot that does the task for the user." "Not an accessibility menu for one website."
- Fixed architecture: a browser extension, and an agent, a programmer and validators on Amazon Bedrock.

From the project rules ([.agents/skills/guided-project-work/SKILL.md](../../../.agents/skills/guided-project-work/SKILL.md)):

- **Step order is implementation, then manual demonstration, then automated tests.** This replaces test-first. Tasks 2 and 4 cannot be shown alone, so their demonstration is the end-to-end one in Task 5.
- Get the user's agreement before starting each task. Stop after each task and show the result.
- A separate builder agent and reviewer agent for each task.
- No new dependencies. Development stays local.
- Every file states its purpose at the top. Every function has a comment with its inputs, its work and its output.
- Minimal code: only what the task names.

Design limits set by this plan:

- Everything the helper draws on a page takes its colours, sizes and shapes from the help style of Task 3. No other file contains a colour or a size.
- Nothing the helper draws moves, fades or flashes. It appears and disappears in one step.
- The spotlight never calls `click()`, `focus()`, or changes a field value.

## Review Focus

Conditions the spec implies and a person will meet. Each has a test in the task named.

1. **The target is inside an open pop-up (cookie banner, login dialog).** The highlight must be drawn above the pop-up. Task 4, native test 2.
2. **The target is far down the page or the user scrolls afterwards.** The page scrolls to it and the outline follows it. Task 4, native tests 1 and 3.
3. **The page changes after the answer** (the element is removed, or the user clicks). The highlight disappears completely and leaves nothing behind. Task 4, native test 3; Task 6, native test 5.
4. **The target is a password or other private field.** Only its name is shown, taken from the already-masked page map, never from the model and never its value. Task 2, workflow test 1.
5. **A parent box cuts off the enlarged target, or the name is very long or in Hebrew.** Enlargement is undone when it is cut off; the label card stays inside the window. Task 6, native test 6; Task 4, native test 4.

## Before starting

The working tree holds an uncommitted documentation cleanup from 14 December (6 deleted files, 4 edited documents, plus this plan, the roadmap and the approved style page). Commit it on its own once the user approves, so Task 1's commit contains only Task 1.

## Commands used in every task

```sh
.venv/bin/python -m unittest discover -s tests/unit -q
.venv/bin/python -m unittest discover -s tests/http -q
node --test tests/browser/*.test.cjs
CHROME_FOR_TESTING_BIN='/path/to/chrome-for-testing' node --test --test-concurrency=1 tests/browser/native-*.test.mjs
```

Baseline on 14 December: unit 218 OK, http 31 OK, browser 168 pass and 1 skipped. The native tests were not run; `CHROME_FOR_TESTING_BIN` is not set on this machine, and those tests skip without it. Tasks 4 and 6 add native tests, so set it before Task 4 and record the native baseline first.

## File map

| File | Task | Change |
|---|---|---|
| `services/agent/agent_api.py`, `agent_workflow.py`, `prompts.py`, `validation_client.py` | 1 | Remove the snapshot route and what only it used |
| `services/validation/validation_api.py`, `prompts.py`, `checks.py` | 1 | Remove `/validate` and what only it used |
| `services/common/contracts.py` | 1, 2 | Remove snapshot contracts; add `Located` and the `locate` kind |
| `extension/background.js`, `extension/capture.js` | 1, 4 | Remove snapshot capture; add locate messages and node lookup |
| `examples/adaptation_request.json`, `README.md`, `docs/spec.md` | 1 | Remove the example and its mentions |
| `services/common/screen_contracts.py`, `context_contracts.py` | 2 | `locate` in the selection, the binding request and the reply |
| `services/agent/screen_workflow.py`, `context_workflow.py`, `prompts.py` | 2 | Select, confirm and answer a locate request |
| `extension/help-style.js` (new) | 3 | The one place that holds the colours, sizes and shapes of on-page help |
| `docs/design/help-style-preview.html` | 3 | The approved look; connected to the real values in this task |
| `tests/browser/help-style.test.cjs` (new) | 3 | Contrast and size checks of the style |
| `extension/visible-map.js` | 4 | Let a locate binding accept off-screen and covered targets |
| `extension/spotlight.js` (new) | 4, 6 | Show, follow and remove the highlight; enlarge in place |
| `extension/preview.js` | 4 | Worker side of `locate_target` and `clear_locate` |
| `extension/panel.js`, `panel.html` | 5 | Accept the `locate` reply, run the spotlight, show the text and button |
| `tests/browser/native-locate.test.mjs` (new) | 4, 6 | Real-Chrome tests of binding and spotlight |
| `docs/research/2026-12-14-where-is-it-live-check.md` (new), `docs/roadmap.md`, `docs/product-direction.md`, `README.md` | 7 | Results and updated documents |

---

### Task 1: Remove the old snapshot path

The first product version posted a full page copy to `POST /requests`. The panel has not used it since the screen flow replaced it; only two tests and one README example still call it.

**Files:**
- Modify: `services/agent/agent_api.py`, `services/agent/agent_workflow.py`, `services/agent/prompts.py`, `services/agent/validation_client.py`, `services/validation/validation_api.py`, `services/validation/prompts.py`, `services/validation/checks.py`, `services/common/contracts.py`, `extension/background.js`, `extension/capture.js`, `README.md`, `docs/spec.md`
- Delete: `examples/adaptation_request.json`
- Test: `tests/unit/test_styling_guidance.py`, `tests/unit/test_inspection_reply_diagnostics.py`

**Interfaces:**
- Consumes: nothing.
- Produces: `services/agent/agent_workflow.py` still exports `ActionDecision`, `DescriptionDecision`, `programmer_outcome`, `_PROGRAMMER_OUTPUT_SCHEMA` and `generate_scoped` unchanged. `extension/background.js` still has `download(url, signal)`. `AgentResponse`, `RequestIdentity`, `Adaptation`, `Action`, `TextScale`, `Instruction` and `Scope` stay in `services/common/contracts.py`.

- [ ] **Step 1: Remove the service code**

| File | Remove |
|---|---|
| `services/agent/agent_api.py` | the `POST /requests` route `submit_request`; the imports of `workflow`, `AgentRequest`, `AgentResponse` |
| `services/agent/agent_workflow.py` | `AdaptationDecision`, `GeneratedCode`, `WorkflowState`, `Decision`, `_ROUTE_OUTPUT_SCHEMA`, `_GENERATED_CODE_OUTPUT_SCHEMA`, `_has_unique_target`, `_route`, `_after_route`, `_generate`, `_validate`, `_next_attempt`, `flow`, `workflow`, and imports left unused. New module docstring: `"""Ask the Programmer for scoped code or more observed evidence."""` |
| `services/agent/prompts.py` | `AGENT_PROMPT`, `PROGRAMMER_PROMPT` |
| `services/agent/validation_client.py` | `validate_adaptation` and imports left unused |
| `services/validation/validation_api.py` | `review`, the `POST /validate` route `validate`, `_CHECK_OUTPUT_SCHEMA`, and imports left unused |
| `services/validation/prompts.py` | `REVIEWER_PROMPT` |
| `services/validation/checks.py` | `static_findings` and imports left unused |
| `services/common/contracts.py` | `Asset`, `PageSnapshot`, `AgentRequest`, `ValidationRequest`, `CheckResult`, `CheckReport` |

- [ ] **Step 2: Remove the extension code**

In `extension/background.js` remove `cssUnescape`, `cssImports`, `stylesheetText`, `collect`, `capture`, and the `type === "capture"` branch of the message listener. Keep `download`; `acquireInspectionCss` uses it. In `extension/capture.js` remove `copyStylesheetState`, `captureStylesheet`, `capture`, the `capture` entry of `globalThis.ozPageCapture`, and names left unused in the destructuring of `index`. Change the first line comment to `// Runs the page maps in Chrome's isolated world and exposes them to the extension worker.`

- [ ] **Step 3: Remove the tests, the example and the mentions**

- `tests/unit/test_styling_guidance.py`: delete `test_legacy_adaptation_dispatches_guide_to_all_three_roles`, `LEGACY_REQUEST`, and the `workflow as legacy_workflow` import.
- `tests/unit/test_inspection_reply_diagnostics.py`: delete `test_legacy_adaptation_constrains_the_route_generation_and_review`, `LEGACY_EXAMPLE`, and the two rows that name `_ROUTE_OUTPUT_SCHEMA` and `_GENERATED_CODE_OUTPUT_SCHEMA` in `test_provider_schemas_keep_objects_closed_and_serialize_decisions_first`.
- Delete `examples/adaptation_request.json`.
- `README.md`: delete the section `## Try an accessibility request` up to the next `##` heading.
- `docs/spec.md` line 179: delete the sentence that says Step 2 adds `POST /requests` and `POST /validate`.

- [ ] **Step 4: Check that nothing still names the removed code**

Run:
```sh
git grep -n -w -e AgentRequest -e PageSnapshot -e ValidationRequest -e CheckReport -e CheckResult \
  -e validate_adaptation -e static_findings -e AGENT_PROMPT -e PROGRAMMER_PROMPT -e REVIEWER_PROMPT \
  -e cssImports -e cssUnescape -e stylesheetText -e adaptation_request -e legacy_workflow \
  -- services extension tests examples README.md docs/spec.md
```
Expected: no output.

- [ ] **Step 5: Demonstrate**

Start both services as the README describes. Run `curl -i -X POST http://127.0.0.1:8005/requests` and `curl -i -X POST http://127.0.0.1:8004/validate`. Expected: `404 Not Found` for both. Then load the extension in Chrome, open any public page, and send "Describe this page". Expected: a description appears as before.

- [ ] **Step 6: Run the three suites**

Expected: unit 216 OK (two tests removed), http 31 OK, browser 168 pass and 1 skipped.

- [ ] **Step 7: Commit**

```sh
git add -A services extension tests examples README.md docs/spec.md
git commit -m "Remove the unused full-snapshot request path"
```

---

### Task 2: Agent service: the `locate` route

**Files:**
- Modify: `services/common/contracts.py`, `services/common/screen_contracts.py`, `services/common/context_contracts.py`, `services/agent/screen_workflow.py`, `services/agent/context_workflow.py`, `services/agent/prompts.py`
- Test: `tests/unit/test_screen_contracts.py`, `tests/unit/test_screen_workflow.py`, `tests/http/test_context_exchange.py`

**Interfaces:**
- Consumes: the existing `select_screen_targets`, `validate_binding`, `InspectionWorkflow._advance(run, update, *, stage, invoke)`.
- Produces, for Tasks 4 and 5:
  - `NeedScreenTargetsReply.intent` may be `'locate'`; then `target_ids` has exactly one ID, which may be any element of the observation, on screen or not.
  - The browser answers with the usual `ScreenTargetsRequest`; for locate its `evidence.results` needs only the `resolve_target` result of the bound selector.
  - The final reply is `CompleteReply` with `kind == 'locate'`, `locate == {element_id, label, kind, role?}` and `screen_binding` set.

- [ ] **Step 1: Add the contracts**

In `services/common/contracts.py`:
```python
ReplyKind = Literal["adaptation", "action", "description", "locate"]

class Located(Contract):
    """Name the one observed element that answers a 'where is it' request."""

    element_id: NonEmptyText
    label: NonEmptyText
    kind: Literal["heading", "text", "control", "group", "media"]
    role: NonEmptyText | None = None
```
`AgentResponse.kind` becomes `ReplyKind`, `AgentResponse` gains `locate: Located | None = None`, and `check_result` checks the four fields `("adaptation", "action", "description", "locate")`. Leave `ResultKind` as it is: `ScopePlan`, `ContextReadyReply` and `ContextUnavailableReply` use it, and `ScopePlan` is a schema the older planner's model fills in, so `locate` must not appear there.

In `services/common/screen_contracts.py`: `ScreenSelection.route: Literal['adaptation', 'action', 'locate']`. In `check_route`, a `locate` selection needs exactly one target and must have `action_type is None`, `text_scale is None` and no obligations; each violation raises `ValueError`. `validate_selection` needs no change: only `action` requires an exposed target.

In `services/common/context_contracts.py`: `NeedScreenTargetsReply.intent: Literal['adaptation', 'action', 'locate']`. `CompleteReply.check_focus_target` also raises `ValueError("A located element requires its exact screen binding.")` when `kind == 'locate'` and `screen_binding` is missing or its targets are not exactly `[locate.element_id]`.

- [ ] **Step 2: Confirm the binding in `services/agent/screen_workflow.py`**

Move the checks at the top of `accept_screen_targets` (from `validate_binding` through the loop over `selectors`) into `_check_bound_evidence(observed, selection, browser) -> None`, which raises `ValueError` as today, and call it from `accept_screen_targets`. Add:
```python
def confirm_located(request: StartInspectionRequest, selection: ScreenSelection, browser: ScreenTargetsRequest,
                    *, screen_map: dict | None = None) -> Located:
    """Check Chrome's exact binding and name the found element from the observed map. Raises ValueError."""
```
`label`, `kind` and `role` come from the observed `VisibleElement` with the selected ID, never from the model.

- [ ] **Step 3: Answer without the graph in `InspectionWorkflow.bind_screen_targets`**

When `run.screen_decision.route == 'locate'`: call `confirm_located`, turn its `ValueError` into the same `INVALID_SCREEN_BINDING` error as today, and build `CompleteReply(**_identity(request), protocol_version=request.protocol_version, status="complete", kind="locate", locate=found, screen_binding=browser.binding, coverage=Coverage(covered=[found.element_id], pending=[], unavailable=[]))`. Then clear `run.pending`, `run.screen_request` and `run.screen_evidence`, and return `await self._advance(run, None, stage="screen_locate", invoke=...)` where the awaited value is `{"request": <request without screen_observation>, "reply": <the CompleteReply>}`. `_advance` then does the same clean-up it does for a description.

- [ ] **Step 4: Teach the Agent the route in `SCREEN_SELECTION_PROMPT`**

Replace the sentence
> Use adaptation for persistent visual changes, action for a requested one-time focus or click, and description for orientation.

with
> Use adaptation for persistent visual changes, locate when the user wants to find something or asks where or how to do something on this page, action only for an explicit request to move keyboard focus, and description for orientation.

After the sentence that ends "require in_viewport=true and visibility of visible or partial." add:
> For locate select exactly one observed element: the control, link, field, heading, text or section the user needs next, and leave text_scale, action_type and obligations unset. A locate target may be anywhere on the mapped page, including below the viewport, covered or uncertain; the browser scrolls to it and highlights it for the user. The assistant never clicks, types or submits for the user: treat a request to click, press, open or choose something as locate, so the user can do it themselves. When the user names a task, such as booking an appointment, locate the element that starts that task. When several observed elements fit equally well, clarify with their choice IDs instead of guessing.

- [ ] **Step 5: Write the unit tests**

In `tests/unit/test_screen_contracts.py`, class `ScreenContractTests`:
```python
def test_locate_accepts_one_observed_element_anywhere_on_the_page(self):
    data = observation_data()
    data['elements'][1] |= {'in_viewport': False, 'visibility': 'uncertain'}
    observed = ScreenObservation.model_validate(data)
    found = selection(route='locate', text_scale=None)
    self.assertIs(validate_selection(found, observed), found)
    with self.assertRaises(ValueError):  # a one-time action still needs an exposed target
        validate_selection(selection(route='action', action_type='focus', text_scale=None), observed)

def test_locate_rejects_extra_targets_actions_scaling_and_obligations(self):
    obligation = {'obligation_id': 'o1', 'target_ids': ['doc:e2'], 'source_phrase': 'the sentence',
                  'extent': 'visible', 'subject': 'text', 'effects': []}
    for changes in [{'target_ids': ['doc:e1', 'doc:e2']}, {'action_type': 'focus'}, {'text_scale': 1.5},
                    {'obligations': [obligation]}]:
        with self.subTest(changes=changes), self.assertRaises(ValidationError):
            selection(**({'route': 'locate', 'text_scale': None} | changes))
```

In `tests/unit/test_screen_workflow.py`, a module helper and two tests in `ScreenWorkflowTests`:
```python
def locate_response(pending):
    """Return only the exact selector lookup, which is all a locate binding sends."""
    full = response(pending).model_dump(mode='json')
    full['evidence']['results'] = full['evidence']['results'][:1]
    return ScreenTargetsRequest.model_validate(full)

async def test_locate_completes_after_binding_without_programmer_or_reviewer(self):
    planner = AsyncMock(side_effect=AssertionError('Locate must not plan from the DOM'))
    workflow = InspectionWorkflow(planner, generate_adaptations=True, complete_direct_requests=True)
    original = request()
    found = selection(route='locate', text_scale=None, outcome='Show the visible sentence')
    refused = AsyncMock(side_effect=AssertionError('Locate needs no Programmer or Reviewer'))
    with patch('services.agent.screen_workflow.complete', new=AsyncMock(return_value=found.model_dump_json())) as provider, \
         patch('services.agent.context_workflow.generate_scoped', new=refused), \
         patch('services.agent.context_workflow.validate_scoped_adaptation', new=refused):
        pending = await workflow.start(original)
        self.assertEqual((pending.status, pending.intent, pending.target_ids), ('need_screen_targets', 'locate', ['doc:e2']))
        reply = await workflow.bind_screen_targets(original.request_id, locate_response(pending))
        with self.assertRaises(ServiceError) as replay:
            await workflow.bind_screen_targets(original.request_id, locate_response(pending))
    provider.assert_awaited_once()
    self.assertEqual((reply.status, reply.kind), ('complete', 'locate'))
    # The name comes from the observed, already masked map, not from the model.
    self.assertEqual(reply.locate.model_dump(exclude_none=True),
                     {'element_id': 'doc:e2', 'label': 'Visible sentence', 'kind': 'text'})
    self.assertEqual(reply.screen_binding.binding_id, 'binding')
    self.assertIsNone(reply.adaptation)
    self.assertIsNone(reply.action)
    self.assertEqual(replay.exception.code, 'INVALID_CONTINUATION')

async def test_locate_rejects_a_binding_for_a_different_element(self):
    workflow = InspectionWorkflow()
    original = request()
    found = selection(route='locate', text_scale=None)
    with patch('services.agent.screen_workflow.complete', new=AsyncMock(return_value=found.model_dump_json())):
        pending = await workflow.start(original)
        changed = locate_response(pending).model_dump(mode='json')
        changed['binding']['targets'][0]['element_id'] = 'doc:e1'
        with self.assertRaises(ServiceError) as caught:
            await workflow.bind_screen_targets(original.request_id, ScreenTargetsRequest.model_validate(changed))
    self.assertEqual(caught.exception.code, 'INVALID_SCREEN_BINDING')
```

- [ ] **Step 6: Write the HTTP test**

In `tests/http/test_context_exchange.py`, beside `test_screen_exchange_correlates_the_original_request_and_rejects_replay` and with the same imports plus `locate_response`:
```python
async def test_locate_exchange_returns_the_found_element_over_http(self):
    original = request()
    payload = original.model_dump(mode='json')
    payload['screen_observation'] = observation_data()
    found = selection(route='locate', text_scale=None)
    with patch.object(api, 'inspection_workflow', InspectionWorkflow()), \
         patch('services.agent.screen_workflow.complete', new=AsyncMock(return_value=found.model_dump_json())):
        async with AsyncClient(transport=ASGITransport(app=api.agent_api), base_url='http://testserver') as client:
            started = await client.post('/inspection-requests', json=payload)
            pending = NeedScreenTargetsReply.model_validate_json(started.text)
            self.assertEqual(pending.intent, 'locate')
            done = await client.post(f'/inspection-requests/{original.request_id}/screen-targets',
                                     json=locate_response(pending).model_dump(mode='json'))
    self.assertEqual(done.status_code, 200, done.text)
    body = done.json()
    self.assertEqual((body['status'], body['kind'], body['locate']['element_id']), ('complete', 'locate', 'doc:e2'))
    self.assertEqual(body['screen_binding']['binding_id'], 'binding')
    self.assertNotIn('adaptation', body)
    self.assertNotIn('action', body)
```

- [ ] **Step 7: Run the unit and HTTP suites**

Expected: unit 220 OK, http 32 OK. If an existing test fails only because `locate` now appears in the `route` enum of the provider schema, add `locate` to that test's expected enum.

- [ ] **Step 8: Commit**

```sh
git add services tests/unit tests/http
git commit -m "Add the locate route to the Agent service"
```

---

### Task 3: The help style

One visual style for everything the helper draws on a web page. Stage 1 uses it for the spotlight. Stages 2 to 4 draw their own pieces (message card, step card, added words) from the same values, and stage 4 lets the user's eyesight profile choose the size and the colour set. The user approved this look on 14 December 2026, on the board saved as [docs/design/help-style-preview.html](../../design/help-style-preview.html). This task builds the style for real and connects that page to it, so the approved look and the code cannot drift apart.

The rules of the style come from the project's research on poor eyesight ([low vision by condition](../../../research_notes/Vision%20needs%20and%20tool%20gaps/low_vision_by_condition.md)):

1. **Light against dark carries everything.** Nobody has to tell two colours apart. Every text pairing has a contrast ratio of at least 7:1.
2. **Low glare.** Cards are dark by default, text is off-white, and there is no glow and no large bright area.
3. **Thick shapes.** The outline is at least 4px and every border at least 2px.
4. **Close together.** The card touches the item it names, so a person with a narrow field of view finds both at once.
5. **Large text.** The smallest text is 19px.
6. **One accent colour, with a dark edge on both sides,** so the outline shows on light, dark and busy pages.
7. **Nothing moves.**

The values:

| | Yellow (default) | Soft (for eyes that glare hurts) | Light card (for people who read dark-on-light better) |
|---|---|---|---|
| `surface` (card) | `#101214` | `#15181b` | `#f4f1ea` |
| `text` | `#f4f1ea` | `#d9d4c8` | `#101214` |
| `accent` (outline, borders) | `#ffd43b` | `#d9b43a` | `#ffd43b` |
| `keyline` (dark edge) | `#101214` | `#101214` | `#101214` |
| `dim` (rest of the page) | `rgba(9, 12, 18, .74)` | `rgba(9, 12, 18, .84)` | `rgba(9, 12, 18, .74)` |
| Text on card | 16.6:1 | 12.1:1 | 16.6:1 |
| Outline on its dark edge | 13.2:1 | 9.4:1 | 13.2:1 |

Size steps: `standard` 1, `large` 1.25, `largest` 1.5. Default enlargement of the found item: 1.6.

**Files:**
- Create: `extension/help-style.js`, `tests/browser/help-style.test.cjs`
- Modify: `docs/design/help-style-preview.html`

**Interfaces:**
- Consumes: the approved board `docs/design/help-style-preview.html`. The values in this task are the ones it already uses.
- Produces, for Tasks 4 and 6. The file exports the same way as `extension/dom-map.js`: `module.exports` under Node, `globalThis.ozHelpStyle` in a page.
```js
ozHelpStyle = {
  sets,              // {yellow, soft, light}; each is {surface, text, accent, keyline, dim} as in the table
  steps,             // {standard: 1, large: 1.25, largest: 1.5}
  defaults,          // {set: 'yellow', step: 'standard', enlarge: 1.6}
  metrics(step),     // -> {grow, cardGap}. grow = 4 * steps[step] + 6: outline, dark edge and 4px of clear space. cardGap = 16.
  css({set, step}),  // -> the CSS text for one shadow root whose content sits inside <div class="oz">
  contrast(a, b),    // -> the WCAG contrast ratio of two #rrggbb colours
};
```
  An unknown set or step name throws `RangeError`.

- [ ] **Step 1: Write `extension/help-style.js`**

File comment: `// The one visual style for everything the helper draws on a web page: colours, sizes and shapes. No other file holds these values.`

`css({set, step})` returns exactly these rules, with the five colours of the chosen set and the number of the chosen step filled in:
```css
:host { all: initial; }
.oz { --oz-surface: <surface>; --oz-text: <text>; --oz-accent: <accent>; --oz-keyline: <keyline>; --oz-dim: <dim>; --oz-step: <step>;
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans Hebrew", sans-serif; }
.oz-ring { position: fixed; box-sizing: border-box; pointer-events: none;
  border: calc(4px * var(--oz-step)) solid var(--oz-accent); border-radius: calc(8px + 4px * var(--oz-step));
  box-shadow: 0 0 0 2px var(--oz-keyline), inset 0 0 0 2px var(--oz-keyline), 0 0 0 100vmax var(--oz-dim); }
.oz-card { position: fixed; box-sizing: border-box; max-width: min(460px, 92vw); pointer-events: none;
  padding: calc(12px * var(--oz-step)) calc(18px * var(--oz-step)) calc(14px * var(--oz-step));
  background: var(--oz-surface); color: var(--oz-text); border: 2px solid var(--oz-accent); border-radius: 14px;
  box-shadow: 0 0 0 2px var(--oz-keyline), 0 10px 28px rgba(0, 0, 0, .45); }
.oz-card::before { content: none; position: absolute; left: var(--oz-pointer, 28px); width: 14px; height: 14px;
  background: var(--oz-surface); border: 2px solid var(--oz-accent); transform: rotate(45deg); }
.oz-card.below::before { content: ""; top: -9px; border-right: 0; border-bottom: 0; }
.oz-card.above::before { content: ""; bottom: -9px; border-left: 0; border-top: 0; }
.oz-name { margin: 0; font-size: calc(28px * var(--oz-step)); line-height: 1.22; font-weight: 700; letter-spacing: .005em; }
.oz-kind { margin: calc(4px * var(--oz-step)) 0 0; font-size: calc(19px * var(--oz-step)); line-height: 1.3; font-weight: 600; color: var(--oz-accent); }
```
The last shadow of `.oz-ring` is the dimming. `.oz-card::before` is the small pointer that joins the card to the item. In the `light` set only, `.oz-kind` is `color: var(--oz-text); text-decoration: underline 3px; text-underline-offset: 4px`, because yellow text on a light card cannot be read.

- [ ] **Step 2: Connect the approved page to the real values (`docs/design/help-style-preview.html`)**

Today the page carries its own copy of the style: the first block of its `<style>` element, marked "The help style", and the numbers in its script. Change only that:
- Load `../../extension/help-style.js`.
- Delete the copied rules for `.oz`, the `set-` and `step-` classes, `.oz-ring`, `.oz-card`, `.oz-name` and `.oz-kind`.
- Give every sample its own shadow root, styled only by `ozHelpStyle.css({set, step})`, and place the outline and the card from the sample item's real rectangle with `ozHelpStyle.metrics`. The style's pieces are `position: fixed`; give each sample box `transform: translateZ(0)` so they are placed inside the sample.
- Take the enlargement from `ozHelpStyle.defaults.enlarge`.
- Keep the sample pages, the captions and the order of the four sections as they are.
- Section 4 shows pieces of later stages. Keep its three rules (`.oz-tag`, `.oz-eyebrow`, `.oz-steps`) in the page, under a comment that says they are illustrations for stages 2 to 4 and are not part of `help-style.js`.
- Update the comment at the top of the page: it no longer carries a copy of the values.

- [ ] **Step 3: Demonstrate that the real style matches the approved look**

Open the page in Chrome with the user, at 100% and at 200% browser zoom. It must look the same as before this task; `git diff` and the earlier version in git are the comparison. If the user asks for a change, make it in `help-style.js` only and reload. Task 4 does not start until the user confirms.

- [ ] **Step 4: Write the tests (`tests/browser/help-style.test.cjs`)**

```js
const test = require("node:test");
const assert = require("node:assert/strict");
const style = require("../../extension/help-style.js");

test("every colour set keeps strong light-against-dark contrast", () => {
  for (const [name, set] of Object.entries(style.sets)) {
    assert.ok(style.contrast(set.text, set.surface) >= 7, `${name}: text on card`);
    assert.ok(style.contrast(set.accent, set.keyline) >= 7, `${name}: outline on its dark edge`);
  }
  assert.equal(Math.round(style.contrast("#f4f1ea", "#101214") * 10) / 10, 16.6);
  assert.equal(Math.round(style.contrast("#ffd43b", "#101214") * 10) / 10, 13.2);
});

test("the default is the yellow set at the standard size, and sizes grow in steps", () => {
  assert.deepEqual(style.defaults, { set: "yellow", step: "standard", enlarge: 1.6 });
  assert.deepEqual(style.steps, { standard: 1, large: 1.25, largest: 1.5 });
  assert.deepEqual(style.metrics("standard"), { grow: 10, cardGap: 16 });
  assert.deepEqual(style.metrics("largest"), { grow: 12, cardGap: 16 });
});

test("the style sheet carries the chosen set and size, and nothing in it moves", () => {
  const css = style.css({ set: "soft", step: "large" });
  assert.match(css, /--oz-accent:\s*#d9b43a/);
  assert.match(css, /--oz-step:\s*1\.25/);
  assert.doesNotMatch(css, /transition|animation|@keyframes/);
  assert.throws(() => style.css({ set: "pink", step: "standard" }), RangeError);
  assert.throws(() => style.metrics("huge"), RangeError);
});
```

- [ ] **Step 5: Run the browser suite**

Expected: 171 pass and 1 skipped.

- [ ] **Step 6: Commit**

```sh
git add extension/help-style.js docs/design/help-style-preview.html tests/browser/help-style.test.cjs
git commit -m "Add one visual style for on-page help and connect its preview page"
```

---

### Task 4: Browser: bind a locate target and show the spotlight

**Files:**
- Create: `extension/spotlight.js`, `tests/browser/native-locate.test.mjs`
- Modify: `extension/visible-map.js`, `extension/capture.js`, `extension/preview.js`, `extension/background.js`
- Test: `tests/browser/preview-worker.test.cjs`, `tests/browser/native-locate.test.mjs`

**Interfaces:**
- Consumes: `NeedScreenTargetsReply.intent == 'locate'` from Task 2; the panel already passes `intent` to the worker message `inspection_screen_targets`. `ozHelpStyle.css`, `ozHelpStyle.metrics` and `ozHelpStyle.defaults` from Task 3.
- Produces, for Tasks 5 and 6:
  - `globalThis.ozPageCapture.screenTargetNodes(bindingId) -> [{element_id, node}]`; throws an error with `code: 'TARGET_CHANGED'` when the binding is stale.
  - `globalThis.ozSpotlight.show({bindingId, label, kind}) -> Receipt` (synchronous); `kind` is an optional short word such as `Button`, shown as the card's second line, `clear() -> {shown: false}`, `status() -> Receipt | {shown: false}`.
  - `Receipt = {shown: true, element_id, scrolled, covered, enlarged, position: {vertical: 'top'|'middle'|'bottom', horizontal: 'left'|'center'|'right'}, ring: {x, y, width, height}, card: {x, y, width, height}, label}`. `enlarged` is always `false` until Task 6. `label` is the text shown on the card.
  - Worker messages from the panel: `{type: "locate_target", windowId, page, pageVersion, screenBinding, label, kind}` answers a `Receipt` or `{error}`; `{type: "clear_locate", windowId, page}` answers `{shown: false}` or `{error}`.

- [ ] **Step 1: Let a locate binding accept off-screen and covered targets (`extension/visible-map.js`, `bindScreenTargets`)**

`options.intent === 'locate'` behaves like `'adaptation'` in three places: the selected IDs are passed to `scan` so they are always re-read, the viewport is not compared, and identity is compared without layout. It differs in one: the open-dialog check still runs, so a target blocked by a dialog fails with `BLOCKING_DIALOG`. The two checks after it (`in_viewport`, and visibility of visible or partial) are skipped for locate.

- [ ] **Step 2: Collect only what locate needs (`extension/capture.js`)**

In `observeScreenTargets`, when `intent === 'locate'` the request list holds only the `resolve_target` request of each bound selector: no relationships, no styles, no `inspect_html`, no effect inventory. `regions` is returned as today. Add `screenTargetNodes: bindingId => screen.targetNodes(bindingId)` to `globalThis.ozPageCapture`.

- [ ] **Step 3: Write `extension/spotlight.js`**

File comment: `// Shows where one found element is: scrolls to it, dims the rest of the page, outlines it and shows its name. Runs in Chrome's isolated world. It never clicks, focuses or types.` The script is a no-op if `globalThis.ozSpotlight` already exists.

`show({bindingId, label, kind})`, in order:
1. Call `clear()`. Read the one node from `ozPageCapture.screenTargetNodes(bindingId)`; if there is not exactly one, throw `Object.assign(new Error('The highlighted item changed. Send the request again.'), {code: 'TARGET_CHANGED'})`.
2. `scrolled` is true when the node's rectangle is not fully inside the window; then call `node.scrollIntoView({block: 'center', inline: 'center', behavior: 'instant'})`.
3. `position.vertical` comes from the node's center in the whole document height, in thirds; `position.horizontal` from its center in the window width, in thirds. Document height is `Math.max(document.documentElement.scrollHeight, innerHeight)`.
4. Build the overlay: a `<div data-oz-spotlight popover="manual">` appended to `document.documentElement`, with a closed shadow root, then `showPopover()` so it is drawn above open modal dialogs. Reset the popover's default box on the host: `position: fixed; inset: 0; width: 100vw; height: 100vh; margin: 0; padding: 0; border: 0; background: transparent; overflow: visible; pointer-events: none`. The shadow root holds one `<style>` with `ozHelpStyle.css(ozHelpStyle.defaults)` and one `<div class="oz">` for the two pieces below. This file contains no colour and no size of its own.
5. The outline: `<div class="oz-ring">`, placed at the node's rectangle grown on every side by `ozHelpStyle.metrics(ozHelpStyle.defaults.step).grow` (10px at the standard size).
6. The card: `<div class="oz-card" dir="auto">` with `<p class="oz-name">` holding the label and, when `kind` is given, `<p class="oz-kind">` holding it. Both are set with `textContent`. A label longer than 120 characters is cut to 120 and ends with `…`. The card sits `cardGap` (16px) below the outline with class `below` when it fits in the window, otherwise 16px above with class `above`. Its left edge lines up with the outline and is kept at least 8px inside the window. `--oz-pointer` is set so the pointer points at the node's center, kept at least 16px from the card's corners. The card never overlaps the node.
7. `covered` is true when `document.elementFromPoint` at the node's center returns an element that is not the node, not inside it and not one of its ancestors.
8. One function `place()` sets the ring and card positions from the node's current rectangle. It runs now, on every `scroll` event (listener on `window`, capture phase, passive) and on `resize`. If the node is no longer connected to the document, `place()` calls `clear()`.
9. `keydown` with `key === 'Escape'` and any `pointerdown` (both on `window`, capture phase) call `clear()`. Neither listener calls `preventDefault` or `stopPropagation`.

`clear()` removes the overlay and all listeners and returns `{shown: false}`.

- [ ] **Step 4: Add the worker side (`extension/preview.js`, `extension/background.js`)**

In `background.js`, add `"locate_target"` and `"clear_locate"` to the list of message types handed to `queuePageWork`. In `preview.js`:
```js
/** Show or remove the packaged spotlight in the original document. Returns the page's receipt. */
async function handleLocate(message, requireCurrentTurn)
/** Remove any spotlight in one document. Returns {shown: false}; rejects if the document cannot be reached. */
async function clearSpotlight(page)
```
`handleLocate` follows `handlePageTarget`: `inspect(windowId)`, `samePage`, and for `locate_target` also `page.observationVersion === pageVersion`, else the existing `changed` and `inspectionReplaced` errors. For `locate_target` it injects `files: ["help-style.js", "spotlight.js"]` into the isolated world of that exact document (as `loadTextScale` does), then runs one function there that calls `ozPageCapture.requireScreenBinding(binding, true)` and returns `ozSpotlight.show({bindingId: binding.binding_id, label, kind})`, or `{error: error.message}`. An `error` result is thrown. For `clear_locate` it returns `clearSpotlight(page)`. In `queuePageWork`, the `inspection_screen` branch first awaits `clearSpotlight(page).catch(() => {})`, so a highlight is never part of the next page picture.

- [ ] **Step 5: Write the worker tests (`tests/browser/preview-worker.test.cjs`)**

Extend the fake `executeScript`: default `args = []`; when `files` is given, also push them onto `state.injected`; add to the fake page world
```js
ozSpotlight: { show: options => { state.spotlight = options; return state.receipt ?? { shown: true, element_id: "document:help" }; },
  clear: () => { state.spotlightClears = (state.spotlightClears ?? 0) + 1; return { shown: false }; } },
```
Tests:
```js
test("locate_target checks the binding, loads the packaged spotlight and returns its receipt", async () => {
  const { state, send } = worker();
  const screenBinding = { document_id: "document", page_version: page.observationVersion, view_id: "view",
    binding_id: "binding", targets: [{ element_id: "document:help", selector: "#help", owner_region_id: "article" }] };
  const receipt = await send("locate_target", { screenBinding, label: "Help", kind: "Link" });
  assert.equal(receipt.shown, true);
  assert.ok(state.injected.includes("help-style.js") && state.injected.includes("spotlight.js"));
  assert.deepEqual(state.bindingChecks.at(-1), { binding: screenBinding, allowLayoutChange: true });
  assert.equal(state.spotlight.bindingId, "binding");
  assert.equal(state.spotlight.label, "Help");
  assert.equal(state.spotlight.kind, "Link");
  state.bindingError = "The selected screen binding changed. Refresh the request.";
  assert.match((await send("locate_target", { screenBinding, label: "Help" })).error, /binding changed/);
});

test("clear_locate removes the highlight, and a new page capture removes it first", async () => {
  const { state, send } = worker();
  assert.equal((await send("clear_locate")).shown, false);
  assert.equal(state.spotlightClears, 1);
  await send("inspection_screen", { query: "Where is help?" });
  assert.equal(state.spotlightClears, 2);
});

test("a locate request for an older page observation is refused", async () => {
  const { state, send } = worker();
  const reply = await send("locate_target", { pageVersion: "inspection:3", screenBinding: {}, label: "Help" });
  assert.match(reply.error, /newer inspection replaced/i);
  assert.equal(state.spotlight, undefined);
});
```

- [ ] **Step 6: Write the real-Chrome tests (`tests/browser/native-locate.test.mjs`)**

Follow `tests/browser/native-screen-observation.test.mjs`: the same imports, the same `native` options object, and a `load(browser)` helper that evaluates `dom-map.js`, `visible-map.js`, `help-style.js` and `spotlight.js` into `browser.siteSession`. Every test opens its own browser and closes it in `finally`. Each test evaluates one expression, `(() => { ${setup} <the page script below> })()`, with `browser.evaluate(browser.siteSession, ...)` and compares its returned value. The shared start of every page script:
```js
const setup = `document.head.querySelectorAll('style,link').forEach(el => el.remove());
  let index, map; // built at the first bind, after the test has written its page
  globalThis.ozPageCapture = { screenTargetNodes: id => map.targetNodes(id) };
  const bind = (selector, intent = 'locate') => {
    index ??= ozDomMap.buildDomMap(document); map ??= ozVisibleMap.buildVisibleMap(document, index);
    const seen = map.observeVisible('find', { fullPage: true });
    return map.bindScreenTargets(seen.view_id, [index.elementId(document.querySelector(selector))], true, { intent }); };
  const box = el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; };
  const inside = r => r.x >= 0 && r.y >= 0 && r.x + r.width <= innerWidth && r.y + r.height <= innerHeight;
  const overlay = () => !!document.querySelector('[data-oz-spotlight]');`;
```

Native test 1, `a locate binding accepts a target below the screen, and the spotlight scrolls to it without clicking or focusing`:
```js
document.body.innerHTML = '<div style="height:2400px"></div><button id="book">Book appointment</button>';
const button = document.querySelector('#book'); let clicks = 0; button.addEventListener('click', () => clicks++);
let refused; try { bind('#book', 'action'); } catch (error) { refused = error.code; }
const receipt = ozSpotlight.show({ bindingId: bind('#book').binding_id, label: 'Book appointment' });
const r = box(button), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
const during = { inView: inside(r), hitsButton: hit === button, overlay: overlay(), clicks, focusMoved: document.activeElement === button };
const cleared = ozSpotlight.clear();
return { refused, shown: receipt.shown, scrolled: receipt.scrolled, covered: receipt.covered, vertical: receipt.position.vertical,
  during, cleared, left: overlay(), status: ozSpotlight.status() };
```
```js
assert.deepEqual(result, { refused: 'HIDDEN_TARGET', shown: true, scrolled: true, covered: false, vertical: 'bottom',
  during: { inView: true, hitsButton: true, overlay: true, clicks: 0, focusMoved: false },
  cleared: { shown: false }, left: false, status: { shown: false } });
```

Native test 2, `the spotlight is drawn above an open dialog, refuses a target the dialog blocks, and reports a covered target`:
```js
document.body.innerHTML = '<button id="behind">Behind</button>'
  + '<dialog id="d" style="position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;margin:0"><button id="ok">Accept all</button></dialog>';
document.querySelector('#d').showModal();
let blocked; try { bind('#behind'); } catch (error) { blocked = error.code; }
const inDialog = ozSpotlight.show({ bindingId: bind('#ok').binding_id, label: 'Accept all' });
const top = document.querySelector('[data-oz-spotlight]').matches(':popover-open');
ozSpotlight.clear(); document.querySelector('#d').close();
document.body.innerHTML = '<button id="under">Under</button><div style="position:fixed;inset:0;background:#fff"></div>';
const under = ozSpotlight.show({ bindingId: bind('#under').binding_id, label: 'Under' });
return { blocked, inDialog: [inDialog.shown, inDialog.covered], top, under: [under.shown, under.covered] };
```
```js
assert.deepEqual(result, { blocked: 'BLOCKING_DIALOG', inDialog: [true, false], top: true, under: [true, true] });
```

Native test 3, `the outline follows the target on scroll, and Escape, a press on the page, or removing the target clears it`:
```js
document.body.innerHTML = '<div style="height:900px"></div><button id="go">Continue</button><div style="height:3000px"></div>';
const button = document.querySelector('#go');
const show = () => ozSpotlight.show({ bindingId: bind('#go').binding_id, label: 'Continue' });
show(); scrollBy(0, 40); dispatchEvent(new Event('scroll'));
const ring = ozSpotlight.status().ring, r = box(button);
const follows = Math.abs(ring.y - (r.y - 10)) <= 1 && Math.abs(ring.height - (r.height + 20)) <= 1;
dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); const afterEscape = ozSpotlight.status().shown;
show(); const press = new PointerEvent('pointerdown', { bubbles: true, cancelable: true }); button.dispatchEvent(press);
const afterPress = ozSpotlight.status().shown, prevented = press.defaultPrevented;
show(); button.remove(); dispatchEvent(new Event('scroll'));
return { follows, afterEscape, afterPress, prevented, afterRemoval: ozSpotlight.status().shown, left: overlay() };
```
```js
assert.deepEqual(result, { follows: true, afterEscape: false, afterPress: false, prevented: false, afterRemoval: false, left: false });
```

Native test 4, `a long Hebrew name stays inside the window and beside the target`:
```js
document.body.innerHTML = '<button id="pay" style="position:fixed;right:0;bottom:0">שלם</button>';
ozSpotlight.show({ bindingId: bind('#pay').binding_id, label: 'שלם עכשיו '.repeat(40), kind: 'Button' });
const state = ozSpotlight.status(), r = box(document.querySelector('#pay')), c = state.card;
const apart = c.x + c.width <= r.x || c.x >= r.x + r.width || c.y + c.height <= r.y || c.y >= r.y + r.height;
return { cardInside: inside(c), apart, length: state.label.length };
```
```js
assert.deepEqual(result, { cardInside: true, apart: true, length: 121 });
```

- [ ] **Step 7: Run the browser suite and the native tests**

Expected: `node --test tests/browser/*.test.cjs` shows 174 pass and 1 skipped. With `CHROME_FOR_TESTING_BIN` set, `tests/browser/native-locate.test.mjs` shows 4 pass, and the other native files show the same result as the baseline recorded before this task.

- [ ] **Step 8: Commit**

```sh
git add extension/spotlight.js extension/visible-map.js extension/capture.js extension/preview.js extension/background.js tests/browser
git commit -m "Bind locate targets and show an on-page spotlight"
```

---

### Task 5: Panel: show the result and run the spotlight

**Files:**
- Modify: `extension/panel.js`, `extension/panel.html`
- Test: `tests/browser/context-panel.test.cjs`

**Interfaces:**
- Consumes: the `locate` reply of Task 2; the worker messages `locate_target` and `clear_locate` and the `Receipt` of Task 4.
- Produces: the saved panel entry gains `result.locate = {label, kind, role?, shown, covered?, position?}`. Nothing later depends on more.

- [ ] **Step 1: Accept the new reply (`validateReply`)**

- `kinds` stays as it is; it also checks `context_unavailable`, which never carries `locate`. The `complete` case accepts `locate` as a fourth kind.
- `need_screen_targets`: `intent` may be `'locate'`. For `locate`, a target ID is valid when it is in `run.screenAdaptationIds ?? run.screenIds`, the same set an adaptation may use, and there must be exactly one ID.
- `complete`: a new field check `locate`: an object with `element_id` equal to the one ID in `run.screenTargetIds`, a non-empty `label`, `kind` one of `heading`, `text`, `control`, `group`, `media`, and an optional non-empty `role`. A `locate` reply is invalid without `run.screenMode` or without `screen_binding`.

- [ ] **Step 2: Show the result (`display`, `render`, `panel.html`)**

`panel.html`: add `<button id="clear-highlight" type="button" hidden>Remove highlight</button>` directly after the `#focus-target` button.

`display()` for `kind === "locate"` returns `{message: "I found it.", result: {heading: "Found it", text: "Showing it on the page…", coverage, locate: {label, kind, role, shown: false}}}`.

Add two text builders:
```js
/** Return the short word for the kind of item, for the card and the sentence. Input: {kind, role?}. */
function kindWord(found)
/** Build the sentence that says where the found element is and what state its highlight is in. */
function locateText(found)  // found = entry.result.locate
```
`kindWord` looks at `role` first, then at `kind`:

| `role` | Word | | `kind` when no role matches | Word |
|---|---|---|---|---|
| `button` | Button | | `heading` | Heading |
| `link` | Link | | `text` | Text |
| `textbox`, `searchbox` | Text field | | `group` | Section |
| `combobox`, `listbox` | List | | `media` | Picture |
| `checkbox` | Checkbox | | `control` | Control |
| `radio` | Option | | | |
| `tab` | Tab | | | |
| `menuitem` | Menu item | | | |
| `heading` | Heading | | | |

- Name: `“${label}” (${kindWord(found).toLowerCase()})`.
- Place: `near the top of the page`, `around the middle of the page`, `near the bottom of the page`; then `on the left`, `in the center`, `on the right`.
- First sentence: `${name} is ${vertical place}, ${horizontal place}.`
- Second sentence: when `covered`: `Something on the page is covering it. Close what is in front of it, then send the request again.` Otherwise when `shown`: `It is highlighted on the page.` Otherwise: `The highlight is removed.`

`render()`: `#clear-highlight` is hidden unless `entry.result?.locate?.shown`, and disabled while a request is running.

- [ ] **Step 3: Run the spotlight without another click**

```js
/** Ask the page to highlight the found element, then put the checked result into the entry and save it. */
async function showLocated()
```
It follows `explainFocusTarget`: it reads `page`, `entry.result` and `entry.observation` first, sends `ask("locate_target", {page, pageVersion, screenBinding: result.screenBinding, label: result.locate.label, kind: kindWord(result.locate)})`, and ignores the answer if the panel closed, the page changed or the entry was replaced meanwhile. On a receipt with `shown: true` it stores `shown`, `covered` and `position` in `result.locate` and sets `result.text = locateText(result.locate)`. On `{error}` or a rejected call it sets `entry.error = true`, `entry.message` to the error text or `"Chrome could not highlight it. Send the request again."`, `entry.retry = Boolean(entry.task)`, and `result.text` to `` `${name} was found, but it could not be highlighted.` ``. Either way it then saves and renders.

In `continueInspection`, call `await showLocated()` after `await explainFocusTarget()`, and record the phase `"page highlight"` when `entry.result?.locate` exists.

The `#clear-highlight` click handler sends `ask("clear_locate", {page})`, sets `entry.result.locate.shown = false`, rebuilds `result.text` with `locateText`, saves and renders.

- [ ] **Step 4: Demonstrate end to end**

Start both services with Bedrock access, reload the extension, and show the user each line:

| Do | Expect |
|---|---|
| On `https://www.gov.uk/`, send "Where do I search?" | The page dims; the search field has the outline and a card with its name and the words "Text field"; the panel says where it is and "It is highlighted on the page." |
| Press Escape on the page | The highlight is gone and the page looks as before |
| Send a request for something near the end of the page, such as "Where is the cookies link?" | The page scrolls to it and highlights it |
| On a site showing a cookie pop-up, send "Where do I accept cookies?" | The outline is drawn on the button inside the pop-up |
| Send "Describe this page" while a highlight is showing | The highlight disappears first; the description arrives as before |
| Send "Move focus to the search box" | The "Move focus" button appears as before |
| Select "Remove highlight" after a new locate request | The highlight is gone; the panel says "The highlight is removed." |

Note for each line whether the right element was chosen. A wrong choice is a prompt problem (Task 2 Step 4), not a panel problem.

- [ ] **Step 5: Write the panel tests (`tests/browser/context-panel.test.cjs`)**

Extend the harness: a new option `locate = () => ({shown: true, element_id: 'document:help', scrolled: false, covered: false, enlarged: false, position: {vertical: 'top', horizontal: 'right'}})`; `sendMessage` answers `locate_target` with `locate(message)` and `clear_locate` with `{shown: false}`. A shared helper for the four tests:
```js
const helpBinding={document_id:initialPage.documentId,page_version:initialPage.observationVersion,view_id:'visible-view',
  binding_id:'binding',targets:[{element_id:'document:help',selector:'#help',owner_region_id:'article'}]};
/** Answer a locate exchange for the Help link; `intent`, `targetId` and `binding` can be changed per test. */
function locateExchange({intent='locate',targetId='document:help',binding=helpBinding}={}){
  let initial;
  return request=>{
    if(request.url.endsWith('/inspection-requests')){initial=request.payload;
      return {protocol_version,status:'need_screen_targets',intent,view_id:'visible-view',target_ids:[targetId],outcome:'Show Help',
        continuation:{...identity(initial),continuation_id:randomUUID(),resume_stage:'agent'}};}
    return {...identity(initial),protocol_version,status:'complete',kind:'locate',coverage,
      locate:{element_id:targetId,label:'Help',kind:'control',role:'link'},screen_binding:binding};
  };
}
const boundHelp=()=>({binding:helpBinding,regions:[],evidence:{document_id:initialPage.documentId,page_version:initialPage.observationVersion,results:[]}});
```
Tests:
```js
test('a locate reply highlights the element without another click, says where it is, and can be removed',async()=>{
 const app=await panel({capabilities:screenCapabilities,screen:screenFixture,respond:locateExchange(),
  screenTargets(message){assert.equal(message.intent,'locate');return boundHelp();}});
 app.edit('Where is the help page?');app.send();
 await waitFor(()=>/highlighted/.test(app.fields['result-text'].textContent));
 assert.equal(app.fields['result-title'].textContent,'Found it');
 assert.equal(app.fields['result-text'].textContent,'“Help” (link) is near the top of the page, on the right. It is highlighted on the page.');
 const shown=app.messages.filter(message=>message.type==='locate_target');
 assert.equal(shown.length,1);assert.equal(shown[0].screenBinding.binding_id,'binding');assert.equal(shown[0].label,'Help');assert.equal(shown[0].kind,'Link');
 assert.equal(app.ports.length,0); // no focus, preview or reading operation was started
 assert.equal(app.fields['clear-highlight'].hidden,false);
 app.fields['clear-highlight'].emit('click');
 await waitFor(()=>app.fields['clear-highlight'].hidden===true);
 assert.ok(app.messages.some(message=>message.type==='clear_locate'));
 assert.equal(app.fields['result-text'].textContent,'“Help” (link) is near the top of the page, on the right. The highlight is removed.');
});

test('locate may name an element that is not on screen; an action may not',async()=>{
 const screen={...screenFixture,elements:[...screenFixture.elements,
  {element_id:'document:footer',kind:'control',label:'Contact',visibility:'uncertain',in_viewport:false}]};
 const footer={...helpBinding,targets:[{element_id:'document:footer',selector:'#contact',owner_region_id:'article'}]};
 const asked=await panel({capabilities:screenCapabilities,screen,respond:locateExchange({targetId:'document:footer',binding:footer}),
  screenTargets:()=>({...boundHelp(),binding:footer})});
 asked.edit('Where do I contact you?');asked.send();
 await waitFor(()=>asked.messages.some(message=>message.type==='inspection_screen_targets'));
 const refused=await panel({capabilities:screenCapabilities,screen,respond:locateExchange({intent:'action',targetId:'document:footer'})});
 refused.edit('Move focus to Contact');refused.send();
 await waitFor(()=>/invalid or mismatched/.test(refused.fields.status.textContent));
 assert.equal(refused.messages.some(message=>message.type==='inspection_screen_targets'),false);
});

test('a covered element is reported as covered',async()=>{
 const app=await panel({capabilities:screenCapabilities,screen:screenFixture,respond:locateExchange(),screenTargets:boundHelp,
  locate:()=>({shown:true,element_id:'document:help',scrolled:false,covered:true,enlarged:false,position:{vertical:'bottom',horizontal:'center'}})});
 app.edit('Where is the help page?');app.send();
 await waitFor(()=>/covering it/.test(app.fields['result-text'].textContent));
 assert.equal(app.fields['result-text'].textContent,'“Help” (link) is near the bottom of the page, in the center. Something on the page is covering it. Close what is in front of it, then send the request again.');
});

test('a highlight that cannot be shown says so and offers no remove button',async()=>{
 const app=await panel({capabilities:screenCapabilities,screen:screenFixture,respond:locateExchange(),screenTargets:boundHelp,
  locate:()=>({error:'The highlighted item changed. Send the request again.'})});
 app.edit('Where is the help page?');app.send();
 await waitFor(()=>/could not be highlighted/.test(app.fields['result-text'].textContent));
 assert.match(app.fields.status.textContent,/highlighted item changed/);
 assert.equal(app.fields['clear-highlight'].hidden,true);
});
```

- [ ] **Step 6: Run the browser suite**

Expected: 178 pass and 1 skipped.

- [ ] **Step 7: Commit**

```sh
git add extension/panel.js extension/panel.html tests/browser/context-panel.test.cjs
git commit -m "Show located elements in the panel and highlight them on the page"
```

---

### Task 6: Enlarge the target in place

**Files:**
- Modify: `extension/spotlight.js`
- Test: `tests/browser/native-locate.test.mjs`

**Interfaces:**
- Consumes: `ozSpotlight.show`, `clear`, `place()` and the `Receipt` of Task 4.
- Produces: `Receipt.enlarged` is `true` only when the target measurably grew and passed the check below.

- [ ] **Step 1: Enlarge with a zero-motion effect, check it, and undo it when it fails**

In `show`, after the scroll and before `place()`:
1. `scale = Math.min(ozHelpStyle.defaults.enlarge, (innerWidth - 48) / rect.width, (innerHeight * 0.6) / rect.height)`. Do not enlarge when `scale < 1.15` or when the node's computed `transform` is not `none`.
2. Apply the enlargement with the Web Animations API, so the page's own markup and `style` attribute are never edited: `node.animate({transform: [value, value], ...}, {duration: 1, fill: 'both'})` with `value = 'scale(' + scale + ')'`. Start and end are the same, so nothing moves. When the node's computed `display` is `inline`, the same keyframes also set `display: ['inline-block', 'inline-block']`, because an inline box ignores `transform`.
3. `transform-origin` is part of the same keyframes: `center` by default; `left` or `right` when the centered enlargement would cross that edge of the window (with an 8px margin); the same rule for `top` and `bottom`.
4. Check: the node's rectangle must now be at least `0.95 * scale` times its earlier width, must lie inside the window, and at five points (the center, and the middle of each edge moved 2px inward) `document.elementFromPoint` must return the node or an element inside it. An ancestor does not count here; it means a parent box cut the node off.
5. When the check fails, call `cancel()` on the effect and report `enlarged: false`. When it passes, keep the effect, report `enlarged: true`, and let `place()` draw the ring around the larger rectangle.

`clear()` also calls `cancel()` on the effect.

- [ ] **Step 2: Demonstrate**

Repeat the first four lines of the Task 5 demonstration. Expected: small buttons and fields are visibly larger inside the outline, and return to their size when the highlight is removed. Note any target that was not enlarged and why (a link inside a line of text, a cut-off parent, a large section).

- [ ] **Step 3: Write the real-Chrome tests**

Native test 5, `a small control is enlarged without editing its markup and returns to its size`:
```js
document.body.innerHTML = '<p style="margin:200px">Text <button id="b" style="width:80px;height:24px;padding:0">Book</button> more</p>';
const b = document.querySelector('#b'), before = box(b), watch = new MutationObserver(() => {});
watch.observe(b, { attributes: true, childList: true, subtree: true });
const receipt = ozSpotlight.show({ bindingId: bind('#b').binding_id, label: 'Book' });
const during = box(b); ozSpotlight.clear();
return { enlarged: receipt.enlarged, gain: Math.round(during.width / before.width * 10) / 10, edits: watch.takeRecords().length,
  style: b.getAttribute('style'), widthAfter: box(b).width };
```
```js
assert.deepEqual(result, { enlarged: true, gain: 1.6, edits: 0, style: 'width:80px;height:24px;padding:0', widthAfter: 80 });
```

Native test 6, `enlargement is undone when a parent cuts the target off, and skipped for a large section`:
```js
document.body.innerHTML = '<div style="overflow:hidden;width:90px;height:28px;margin:200px"><button id="c" style="width:90px;height:28px;padding:0;border:0">Clip</button></div>'
  + '<section id="big" style="width:90vw;height:70vh">Big section</section>';
const clipped = ozSpotlight.show({ bindingId: bind('#c').binding_id, label: 'Clip' });
const clippedWidth = box(document.querySelector('#c')).width;
const big = ozSpotlight.show({ bindingId: bind('#big').binding_id, label: 'Big section' });
return { clipped: [clipped.shown, clipped.enlarged], clippedWidth, big: [big.shown, big.enlarged] };
```
```js
assert.deepEqual(result, { clipped: [true, false], clippedWidth: 90, big: [true, false] });
```

Native test 7, `a link inside a line of text reports enlargement only when it measurably grew`:
```js
document.body.innerHTML = '<p style="margin:200px">Go to <a id="l" href="#x">Book an appointment</a> now</p>';
const l = document.querySelector('#l'), before = box(l);
const receipt = ozSpotlight.show({ bindingId: bind('#l').binding_id, label: 'Book an appointment' });
const during = box(l); ozSpotlight.clear();
return { honest: receipt.enlarged === (during.width > before.width * 1.5), restored: Math.abs(box(l).width - before.width) < 0.5,
  style: l.getAttribute('style') };
```
```js
assert.deepEqual(result, { honest: true, restored: true, style: null });
```
Record in the commit message whether the link was enlarged. If Chrome does not apply `display` through the effect, links inside text stay at their size; Task 7 counts how often that happens.

- [ ] **Step 4: Run the native tests and the browser suite**

Expected: `tests/browser/native-locate.test.mjs` shows 7 pass; the browser suite still shows 178 pass and 1 skipped.

- [ ] **Step 5: Commit**

```sh
git add extension/spotlight.js tests/browser/native-locate.test.mjs
git commit -m "Enlarge the located element in place and undo it when it is cut off"
```

---

### Task 7: Real-site check, timing and documents

**Files:**
- Create: `docs/research/2026-12-14-where-is-it-live-check.md`
- Modify: `docs/roadmap.md`, `docs/product-direction.md`, `README.md`

**Interfaces:**
- Consumes: the finished feature. The panel already writes one `oz-inspection` line per stage, with `duration_ms`, to its console.
- Produces: measured numbers the user needs for the speed decision and the try-out.

- [ ] **Step 1: Run 10 requests on 5 public sites, with the real services and Bedrock**

Two requests on each of: `https://www.gov.uk/`, `https://en.wikipedia.org/wiki/Main_Page`, `https://www.mta.info/`, `https://developer.mozilla.org/`, `https://www.ikea.com/us/en/`. One request per site names a thing ("Where is the search box?"); the other names a task ("Where do I change the language?", "Where do I plan a trip?"). Use public pages only; do not sign in anywhere. For each request record: the site, the request, whether the right element was chosen, whether it was highlighted, whether it was enlarged, whether the page had to scroll, and the seconds from Send to the highlight (the sum of the stage lines for that request).

- [ ] **Step 2: Check that the older routes still work**

On one of the sites send one request of each older kind: "Make the main heading larger", "Describe this page", "Move focus to the search box". Record whether each still gives its usual result. A changed route means the prompt edit of Task 2 Step 4 needs adjusting.

- [ ] **Step 3: Write the results**

`docs/research/2026-12-14-where-is-it-live-check.md`: the date, the model IDs in use, one table row per request, then the totals: right element out of 10, highlighted out of 10, enlarged out of 10, and the median, fastest and slowest time. State plainly what failed and on which site.

Targets: the right element highlighted in at least 8 of 10; median time to highlight at most 6 seconds. The speed target is this plan's proposal and is not yet agreed with the user. If either target is missed, stop and report to the user with the numbers; do not start a fix inside this task.

- [ ] **Step 4: Update the documents**

- `docs/product-direction.md`, "Still open", the **Speed** line: replace it with the measured median, fastest and slowest time and a link to the results file.
- `docs/roadmap.md`: mark stages 0 and 1 as done with the date; add the two measured totals to stage 1.
- `README.md`, in the section about loading the extension: three sentences on asking where something is, what appears on the page, and how to remove the highlight.

- [ ] **Step 5: Run all suites one last time and commit**

Expected: unit 220 OK, http 32 OK, browser 178 pass and 1 skipped, `native-locate` 7 pass.

```sh
git add docs README.md
git commit -m "Record the real-site check for Where is it and update the roadmap"
```

---

## What this plan leaves out on purpose

- **Moving keyboard focus to the found element.** The older "Move focus" request still does that. Joining the two is a small later step.
- **A separate clean view for very crowded pages.** The spec allows it only for those pages; we first need to see in Task 7 how often the on-page highlight fails there.
- **Speaking the result automatically.** The existing "Read aloud" button reads it. Automatic speech comes with "What just happened?" in stage 2.
- **Choosing the size and the colour set.** Stage 1 always draws the yellow set at the standard size. The other sizes and sets exist in the style and its preview page; stage 4 connects them to the eyesight profile.
- **Speed work.** Decided after the Task 7 numbers.
