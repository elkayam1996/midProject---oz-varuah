# midProject---oz-varuah

> **Product direction (14 December 2026):** the project now centers on the five features in [docs/product-direction.md](docs/product-direction.md). The text below describes what is built today.

The extension now uses **full-page overview + readable viewport + hierarchical element map → original target regions → selected code/styles → reversible change → measured effects and correction**. The [full-page design](docs/superpowers/specs/2026-12-13-full-page-coverage-design.md) and [current implementation plan](docs/superpowers/plans/2026-12-13-full-page-coverage.md) extend the earlier viewport architecture. This increment's [real-site verification](docs/research/2026-12-13-full-page-coverage-verification.md) is complete, including broad Wikipedia, Geektime, GOV.UK and Walla-card changes with Undo; Walla's all-headlines input-capacity limit is accepted for now, and description claim recovery remains unfinished. See the earlier [architecture](docs/superpowers/specs/2026-12-12-visible-page-architecture.md) and [implementation plan](docs/superpowers/plans/2026-12-12-visible-page-workflow.md). The previous architecture verification passed 329 regression checks and covered 36 trials across 14 real sites. The subsequent [appearance-warning and dynamic-capture update](docs/research/2026-12-13-appearance-warnings-and-dynamic-capture.md) records the user-requested removal of visual blocks and its separate focused checks. The earlier [results and remaining limits](docs/research/2026-12-12-visible-page-verification.md) distinguish completed requests from reading alternatives, refusals and interruptions.

## Run both services locally

From the project directory, install the locked Python and Acorn dependencies with uv and npm. The Validation service uses Node.js to parse JavaScript.

```sh
uv sync --locked
npm ci
```

If `.env` does not exist, copy `.env.example` to `.env`. Set `AWS_BEARER_TOKEN_BEDROCK` in `.env` to your Amazon Bedrock API key for live model calls. Set `AWS_EC2_METADATA_DISABLED=true` for this local API-key setup so the AWS SDK skips its EC2 instance metadata lookup. The local `.env` is ignored by Git. The defaults use AWS `us-east-1`, Claude Sonnet 5.5 for the Agent and Reviewer, and Claude Haiku 5.5 for the Programmer. Set `AWS_REGION` or the role-specific `BEDROCK_*_MODEL_ID` variables in `.env` to override them. [Amazon Bedrock API key setup](https://docs.aws.amazon.com/bedrock/latest/userguide/api-keys.html)

All three roles use Structured Outputs through Bedrock Converse. Choose models that support it when overriding the defaults. The first call using a new schema can take longer while Bedrock compiles it. [Bedrock Structured Outputs](https://docs.aws.amazon.com/bedrock/latest/userguide/structured-output.html)

Run Validation in the first terminal.

```sh
uv run --env-file .env uvicorn services.validation.validation_api:validation_api --host 127.0.0.1 --port 8004
```

Run Agent in the second terminal.

```sh
uv run --env-file .env uvicorn services.agent.agent_api:agent_api --host 127.0.0.1 --port 8005
```

With both services running, check them from another terminal.

```sh
curl -i http://127.0.0.1:8004/healthz
curl -i http://127.0.0.1:8005/healthz
curl -i http://127.0.0.1:8005/readyz
```

Both health endpoints return HTTP 200 with `{"status":"ok"}` without making external calls. Agent readiness calls Validation's health endpoint and returns HTTP 200 with `{"status":"ready"}` when Validation responds as expected.

If Validation is unreachable, times out or returns an unexpected status or body, Agent readiness returns HTTP 503 with error code `DEPENDENCY_UNAVAILABLE`. The error includes a message, a request ID and a next action. Agent's health endpoint still returns HTTP 200.

To use a different Validation address, set `VALIDATION_BASE_URL` in the Agent terminal before starting it. The default is `http://127.0.0.1:8004`, as shown in `.env.example`.

## Load the Chrome extension and preview a result

Use Chrome 135 or newer. Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and select this project's `extension` directory. On Chrome 138 or newer, open the extension's **Details** and enable **Allow user scripts**. On Chrome 135–137, Developer mode supplies that access. Reload the extension after changing its files or access settings. [Chrome userScripts setup](https://developer.chrome.com/docs/extensions/reference/api/userScripts)

With both local services running, open a normal web page and select **Accessible Page Assistant** from Chrome's toolbar. Enter a request and choose **Allow and send** on the first request for that site. After the panel displays **Validated adaptation received**, choose **Preview** to apply it. **Undo preview** reverses tracked changes without refreshing the page. Repeating the same preview does not add its effects twice. Undo the current preview before applying a different result.

The first time you send on a site, Chrome asks whether to allow the helper there. It asks once per site. After you allow it, the helper works on every page of that site while the panel is open, also in a new tab, and the button reads **Send**. If you say no, the helper still answers in that tab until you leave the site. On a new site where the helper cannot read the page yet, the panel offers **Allow on this site**. **Stop helping on this site** removes the access.

The extension can see the address of each tab, and Chrome says so when the extension is installed. The helper remembers the conversation of a tab, so a follow-up question works. The last few questions, answers and page titles are sent with each new request. The conversation is kept until **Start new request**, **Stop helping on this site**, a move to a different website, closing the tab or closing the browser. After the helper has found something, **Show it again** highlights it again, for example after the page reloaded. It is offered only on the page where the item was found.

To find something on the page, ask where it is, for example “Where is the search box?” or “Where do I change the language?”, and send the request. The page scrolls to the item, dims everything else, outlines it, makes it bigger when there is room, and shows its name on a card, while the panel says where it is. When something on the page, such as a site's message box or a bar fixed to the window, lies over the whole of the item, nothing is outlined, dimmed or enlarged: the panel says “It's under the site's message. Close the message, then ask again.” An item that is on screen under a bar fixed to the window is first scrolled to the middle, and the message is shown only if it is still covered there. A box that opens after the highlight is shown is not noticed. To remove the highlight, select **Remove highlight** in the panel, send another request, or press Escape while the keyboard is on the page, although some pages also act on that key; a press on the page also removes it, but that press reaches the page, so pressing a dimmed link follows it, and a press inside embedded content from another site, such as an ad, a video player or a map, leaves the highlight in place.

Every new request (except one that carries feedback about a preview) is first sent with only a short list of the names of the things on the page, with no picture; a request to find something is usually answered from that list. Images of the page are shared only when the list is not enough.

For measured text enlargement, try “The words in this story are too small for me to read” or “Can you make the headline a little bigger?” Answer any follow-up question using ordinary language. After **Text adaptation ready to preview** appears, select **Preview**. Chrome measures the result and reports appearance warnings while leaving the preview applied. **Undo preview** restores the tracked change. This path uses packaged operations and runs without **Allow user scripts**. Up to five automatic coverage corrections can replace a preview after tracked Undo; approval, saving and reuse remain later work.

Text previews stay applied even when the result clips, overlaps or otherwise looks wrong. The panel reports these appearance warnings and keeps **Undo preview** available. A warning does not mean the requested size or fit was verified. Target identity, runtime execution, control semantics and restoration checks remain enforced.

The initial map now has a 2,000-entry detail budget while retaining all structural groups; document overview and detail images have 4,000/6,000-pixel edge budgets and adapt to provider capacity without cropping. Code generation allows five attempts within the unchanged four-minute processing budget. General and descendant style helpers use inline important priority, and Undo restores original priorities.

The [general beta update](docs/research/2026-12-13-general-beta-behavior.md) permits selected containers and their original descendants, custom positive text factors, and combined changes such as size plus contrast. Initial supplementary layout details are optional, and useful clarification can continue until the current two-answer limit. General changes use the reversible JavaScript executor and require Chrome's **Allow user scripts** permission. Appearance concerns do not block preview.

The latest [real-site regression report](docs/research/2026-12-13-beta-real-site-regression.md) records 36 trials across 25 scenarios on 16 sites, including broad article and multi-region requests. It separates completed changes from clarification, partial results and failures. Broad scope selection and delayed descriptions still need reliability work. Capture now uses a temporary Chrome debugger session for the loaded document overview and readable viewport, with `chrome.tabs.captureVisibleTab` as fallback. Later DOM checks can continue when another window covers Chrome.

Clarification now resumes the original inspection, except for a question asked from the short list of names: that one is kept only in the panel, its buttons highlight the item without another send, and a typed answer sends the request again with the question and the answer. When the assistant offers named control choices, select a button or answer with its location; the browser checks the original control before moving focus. A map hash update preserves work in the same document. A new document or path/query change requires a fresh request. Text Preview and Reading view become available only after their separate browser checks. Clipping and other appearance warnings do not undo the preview. Recovery for an actual execution failure retains the same targets; reading view remains available for readable text. New previews retain the original target nodes and meaning while allowing their layout to move. An active measured preview rechecks its original elements when the viewport changes.

Capture permits changing tickers, ads and other unrelated page content. It checks the actual viewport and masks protected areas before and after capture; it does not require the entire visible map to remain identical. Debugger capture can read the original active page while another window covers it; the native-tab fallback still requires a visible page. Original document and coordinate checks remain in both paths. Browser capture stages have 15-second deadlines, and a stalled screenshot does not block the next request. An active turn has a 240-second deadline across capture, continuation and browser preflight; a pending question from the full request expires after 15 minutes. Human waiting does not consume active processing time; continuations and corrections share the remaining processing budget. Those questions are held in memory and expire on Agent restart. Safe stage timings are emitted without request text or page content.

The previous reliability increment’s [architecture research](docs/research/2026-12-10-reliable-browser-architecture.md), [completed plan](docs/superpowers/plans/2026-12-10-reliable-browser.md), and [verification report](docs/research/2026-12-11-reliability-verification.md) distinguish public-site outcomes from deterministic regression checks. Public-site tests require the live services above and Chrome for Testing:

```bash
CHROME_FOR_TESTING_BIN="/path/to/chrome" OZ_LIVE_ROUND=local node tests/live/public-reliability.mjs wai govuk mta osm ikea wikipedia mdn moma guardianWide ynet ap chart desmos
```

The runner opens fresh native profiles, uses the actual side panel and configured provider, and records JSON lines plus per-case results under `/tmp/oz-visible-journeys`. It waits for document/font loading and stable target geometry, accepts cookie consent as authorized for these public trials, and records target labels before the Agent result. Focus checks do not submit search forms. Public pages and browser grants can change; failures and access blocks are retained. These runs can incur provider charges.

## Use microphone input and spoken replies

Reload the unpacked extension after updating its files. The panel uses Chrome's
speech recognition and `tts` permission; no additional service keys are needed.

1. Open the assistant on a website and choose **English** or **עברית** under
   **Voice language**.
2. Select **Start microphone**, speak, then select **Stop microphone**. Recognized
   words appear in the editable request box. Select **Allow and send** or **Send**
   when the request is ready; dictation does not send automatically.
3. If Chrome requests setup, choose **Set up microphone**, then **Allow microphone**
   on the setup page and accept Chrome's permission prompt. Return to the website
   and start the microphone again. The setup page releases the microphone after
   checking access.
4. Select **Read aloud** on a reply or question. **Stop reading** stops playback;
   **Read aloud** starts it again. Questions include their offered choices in the
   spoken text. Generated JavaScript is kept in optional details and is not spoken.

Speech recognition may send audio to Chrome's speech service and need a network
connection. Playback uses available matching device voices; install a voice for
the selected language if the panel reports that none is available. Typed requests
and written replies remain available when speech is unavailable.
[Speech recognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition),
[Chrome text to speech](https://developer.chrome.com/docs/extensions/reference/api/tts).

Clarification questions now appear above the request box. Screen choices use
observed titles or readable section names and location hints while retaining their
original page target IDs. See the [panel and voice design](docs/superpowers/specs/2026-12-13-panel-voice-design.md)
and [implementation roadmap](docs/superpowers/plans/2026-12-13-panel-voice.md).

## Run local regression checks

```sh
.venv/bin/python -m unittest discover -s tests/unit -q
.venv/bin/python -m unittest discover -s tests/http -q
node --test tests/browser/*.test.cjs
```

Set `CHROME_BIN` to your Chrome executable to include the native input/CSS undo regression; that case is skipped when the variable is absent. It creates a temporary browser profile and makes no model calls.

```sh
CHROME_BIN='/path/to/chrome' node --test tests/browser/*.test.cjs
```

Run the actual toolbar and side panel with Hebrew news fixtures and scripted model replies using the Chrome for Testing executable. This command opens a disposable profile and uses the real local API contracts without Bedrock.

```sh
CHROME_FOR_TESTING_BIN='/path/to/chrome-for-testing' node --test --test-concurrency=1 tests/browser/native-reliability.test.mjs tests/browser/native-screen-observation.test.mjs tests/browser/native-review-regressions.test.mjs
```
