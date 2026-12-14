# Voice input and clearer panel implementation plan

> **For agentic workers:** Use superpowers:subagent-driven-development for this integrated task. Preserve the user's existing uncommitted work.

**Goal:** Add microphone dictation and reply playback while making the panel and its clarification choices easy to understand.

**Architecture:** Keep the existing request/continuation flow and consent. A new browser speech controller manages input/playback; a backend formatter supplies human-readable choice labels without changing original IDs. Restructure the panel with a response-first layout and an accessible composer.

**Tech Stack:** Plain JavaScript/HTML/CSS, Chrome SpeechRecognition and chrome.tts, existing Python/Pydantic services and Node/Python test runners.

**Spec:** `docs/superpowers/specs/2026-12-13-panel-voice-design.md`

## Global Constraints

- No new dependencies, credentials, backend speech service, or article summarization.
- Preserve current consent, request cancellation, original target IDs, navigation invalidation, preview and Undo behavior.
- Keep all existing uncommitted changes. Work locally on the existing feature branch; do not commit, reset, switch branches, or publish.
- Use implementation → manual browser demonstration → automated tests for new behavior.
- Document each new file and function in plain language.
- The coordinator owns docs and verification artifacts. The builder owns product code and later focused tests; no nested subagents.

## Review Focus

1. Late recognition results after navigation/cancel/restart must not write into another draft.
2. Permission prompts must be reachable from a side panel and every permission-check audio track must stop.
3. Questions and speech must never expose generated code or turn presentational labels into target authority.
4. Anonymous/duplicate groups must get meaningful, grounded choices without inventing article titles.
5. A narrow panel, enlarged text, keyboard navigation, and Hebrew must remain usable.

### Task 1: Integrate voice and a clear response-first panel

**Files:**
- Create `extension/voice.js`: speech lifecycle and callback interface, no backend requests.
- Create `extension/microphone.html` and `extension/microphone.js`: explicit permission setup with stopped tracks.
- Modify `extension/panel.html`, `extension/panel.css`: semantic responsive layout, voice controls, prominent question/choices, expandable sharing details.
- Modify `extension/panel.js`: speech integration, readable reply extraction, choice display, lifecycle cleanup. Preserve existing edits.
- Modify `extension/manifest.json`: add only `tts` permission.
- Create `services/agent/choice_labels.py`: names and plain relative locations derived from observed evidence.
- Modify `services/agent/context_workflow.py`: use formatter for screen clarification choices; retain IDs.
- Modify `services/agent/prompts.py`: short user-facing question instructions, observed titles/sections, no implementation jargon. Preserve existing edits.
- Later add `tests/browser/voice.test.cjs`, update `tests/browser/context-panel.test.cjs`, and add `tests/unit/test_choice_labels.py` with integration checks as needed.

**Interfaces:**
- Consumes current `entry`/`page`/`operation` state, existing `save()` and `startInspection()`, original `ScreenObservation` and choice IDs.
- Produces an explicit browser controller (start/stop dictation, speak/stop playback, dispose) with transcript/status callbacks; the panel owns whether an operation is eligible.
- Produces `screen_choices(observation, choice_ids, language)` returning `ScreenChoice` values with unchanged element IDs. Language is selected from the user's request/question using the established Hebrew detection convention.

- [ ] Implement speech controller with fresh-session guards, error recovery, language handling, bounded utterance chunks and native TTS voice matching. Starting either direction stops the other. No autoplay and no automatic Send.
- [ ] Implement microphone setup page for missing/denied permission; open it only from a user action, never start listening just because permission was granted.
- [ ] Integrate accessible buttons, clear listening/speaking state, and cleanup on new request/navigation/panel close. Only final recognition text updates the draft; interim text may be shown separately. Prevent stale callbacks from changing state.
- [ ] Reshape panel layout and copy. Reply/question appears before the composer. Choice buttons show readable titles and secondary context with explicit labels. Keep machine-generated code in collapsed optional details, with a human-readable result message by default.
- [ ] Format screen choices from observed names/headings/ancestry. Exclude code-like labels and generic tag descriptors; use honest readable fallback names and geometric location words, never raw coordinates. Distinguish duplicates without reassigning their IDs. Improve question instructions at their source.
- [ ] Report implementation and run syntax/existing focused regression checks. Pause additions of new automated tests until coordinator has manually exercised the UI.
- [ ] After the demonstration, add targeted tests for late speech events, start/stop/replay, permission denial/setup, English/Hebrew/no matching voice, preservation of drafts/consent, readable clarification labels and exact original choice IDs. Verify code exclusion and long reply chunking.
- [ ] Run `node --test tests/browser/voice.test.cjs tests/browser/context-panel.test.cjs` and `.venv/bin/python -m unittest tests.unit.test_choice_labels tests.unit.test_screen_workflow tests.unit.test_reliable_clarification -q`.
- [ ] Independent review, fixes, final relevant checks and documentation update.

## Roadmap

- Existing text description/request flow: implemented before this increment.
- Current step: voice controls, panel usability, readable clarification choices.
- After implementation: manual browser demonstration, regression coverage, independent review.
- Later work outside this step: semantic article summaries and fully hands-free command execution.
