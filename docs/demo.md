# Local integration record

## 9 December 2026

Chrome for Testing opened the native side panel in a fresh profile on public pages. The actual toolbar action supplied page access. Opening the panel and typing made no Agent requests. **Allow and send** began each public site request. The temporary local Agent and Validation services used the configured Bedrock models. Measurements record JSON body sizes, operation counts and the input tokens reported by ordinary model calls.

| Public case | Observed exchange | Result |
| --- | --- | --- |
| Wikipedia article text, initial run | 8,265-byte overview, four follow-up POSTs, 1,036,302 bytes sent by Chrome in total | The plan declared full stylesheet sources essential. The Agent reported missing required context before generation. |
| Wikipedia article text after the source requirement fix | 8,412-byte overview, four follow-up POSTs, 859,798 bytes sent in total | The Programmer proposed code three times. The Reviewer requested a revision on each attempt. The panel reported the attempt limit. |
| Wikipedia article text after narrowing the planning prompt | 8,265-byte overview, five follow-up POSTs, 808,064 bytes sent in total | Live selector resolution ran, and static checks passed on attempts two and three. The Reviewer still found font-size compounding, unrelated layout changes and a fixed pixel size that would bypass the site's text-size preference. |
| W3C WAI whole-page description, initial run | 5,115-byte overview, 104 region listings and nine HTML inspections. The final Agent input contained 161,243 JSON bytes and 92,213 input tokens. | The Agent returned an answer that failed its response contract. |
| W3C WAI whole-page description with the compact outline | 5,115-byte overview, 104 region listings and five HTML inspections. The final model input contained 41,228 JSON bytes, one detailed HTML fragment and 104 region summaries. | Bedrock returned JSON that failed the typed description contract. A subsequent plain-text retest reached the model's output limit. |

Sources for the public test pages are [Wikipedia's Accessibility article](https://en.wikipedia.org/wiki/Accessibility) and the [W3C Web Accessibility Initiative homepage](https://www.w3.org/WAI/).

The first Wikipedia round that reached Validation presented 42 evidence entries across six Programmer and Reviewer calls. Thirty-five entries repeated an identical earlier entry. The first Programmer input in that round contained approximately 823 KB of JSON and Bedrock reported 451,029 input tokens. These observations are specific to this request and browser observation.

The panel suppressed a stale request when the page changed before upload. The sampled Wikipedia article font sizes remained 16px during the tests. The live integration is still open. No checked Wikipedia adaptation or completed W3C description was displayed in these runs. The next live verification can follow an offline check of target scope, evidence selection, and the description reply path.

## Failure boundaries

| Stage | Evidence | Open question |
| --- | --- | --- |
| Planning | The first Wikipedia plan marked complete stylesheet sources essential. A later Wikipedia reply had valid JSON and was rejected before Chrome received an inspection batch. | The later run used the same error code for a schema error and an invalid page reference. Its saved record does not identify which check failed. |
| Evidence selection | A local reproduction with a selected parent region and a targeted element owned by a child region produced independent HTML requests for both. Both model roles start from the same planned evidence. The live trace confirms repeated identical entries across role calls. | Measure how much live HTML overlaps by region ancestry and which details each role needs. The existing hashes measure identical results rather than overlap within different fragments. |
| Adaptation review | The browser returned a live selector match. Static validation passed on attempts two and three. The Reviewer rejected the CSS behavior, including nested font scaling, layout changes beyond the request and a fixed pixel size. | Trace whether each proposal interpreted the same target elements, protected areas and required CSS behavior as the plan. |
| Description reply | One W3C reply was unusable as JSON. Another was a JSON object with the expected kind and failed the typed contract. A later response reached the model's output limit. | Retain the exact rejected field or stop reason with the stage. Reproduce each failure separately from evidence retrieval. |

The shared hypothesis is that the request's target scope and required facts are insufficiently explicit at the handoffs between planning, inspection, generation and review. The code-level duplication is reproducible. The full cause of each rejected model reply still needs a minimal offline case.

The browser protocol already validates the exact issued batch and consumes its continuation once. An offline replay would use sanitized fixture evidence and fresh local request identifiers. It would record each stage's accepted input, the first rejected field or reference, and the final validation findings. This allows a repeatable check of scope and evidence selection without another live model call.

## 10 December 2026

### Local replay

The offline replay used a real local Agent API and LangGraph workflow with scripted provider replies and exact browser operations. It distinguished an output limit, malformed JSON, a wrong field type, and an unknown issued reference. It also checked invalid follow-up references, refinement-stage diagnostics, reply correlation, and reuse of an already consumed continuation. A completed plain-text excerpt returned as a typed whole-page description while the same shape from a truncated provider reply failed. The scoped workflow tests exercised the real Validation API, exact target sets and proposal attempts.

### Public whole-page description

Chrome for Testing loaded [W3C WAI](https://www.w3.org/WAI/). The extension capture modules ran in the browser's isolated world. A local verification driver sent the exact issued batches to the Agent with live Bedrock. The native side-panel toolbar check is tracked separately in Task 7.

| Observed result | Measurement |
| --- | --- |
| Agent result | HTTP 200 with a typed description of the main sections, links and controls. |
| Browser exchange | 104 region listings, zero HTML inspections and 188,596 total request-body bytes. The 4,862-byte overview is part of the start request. |
| Coverage | 104 covered regions, zero pending regions and two unavailable boundaries. |
| Final Agent call | 39,831 input JSON bytes, 21,375 reported input tokens, 669 output tokens, and a completed provider reply. |
| Sampled page | Text stayed at 14px throughout inspection. |

The previous compact-outline run still fetched five HTML fragments and failed the reply contract. This run produced its description from the outline without requesting HTML. The 104 region listings remain part of the exchange.

### Native Chrome panel on Wikipedia

The user opened Accessible Page Assistant from the toolbar in the isolated Chrome for Testing window on [Wikipedia's Accessibility article](https://en.wikipedia.org/wiki/Accessibility). The side panel used **Allow and send** on its first request for that origin. The successful retry used **Send** with the same instruction to enlarge main article paragraphs, preserve the site's text-size setting and leave headings, lists, sidebars, menus and controls as they were.

| Observed result | Measurement |
| --- | --- |
| Native panel | Displayed **Validated adaptation received** and the JavaScript proposal. The code addressed article paragraphs and used relative font sizing. The panel displayed the available coverage limits. |
| Browser exchange | 765,318 request-body bytes across the start request and six follow-ups. Chrome returned four region listings, one computed-style result, one HTML fragment and five read-only selector results. |
| Programmer | One proposal. The input contained one style observation and one HTML fragment, with 710,446 input JSON bytes and 396,657 reported input tokens. |
| Reviewer | Two requests for context and a final pass on the same proposal. Its three input sizes were 17,729, 28,774 and 39,082 JSON bytes. The last call used 21,307 reported input tokens. The Reviewer's input included scope, styles, region summaries and selector observations. |
| Step 3 boundary | Static validation and the Reviewer passed. The panel displayed code for later preview and execution in Step 4. |

An earlier verification attempt stopped in the temporary measurement driver because it expected an object where refinement supplies a list. After that instrumentation was corrected, another attempt reached planning but never chose an explicit primary region. Chrome's overview already had a named `main` region, so the planning prompt now explains that an issued container can bound an explicitly named group of ordinary descendants. The first native run with the revised prompt rejected an invalid JSON reply. The successful retry shows the complete path through capture, Bedrock, both validation checks and panel display. The Programmer input remained large for this article.

### Verification and self-test

All 51 browser assertions, 85 Python unit tests and 22 HTTP tests passed locally. Independent review covered the scoped changes and the combined handoffs, including unique read preconditions, all write matches and incomplete listing under an excluded wrapper.

The isolated Chrome for Testing window is open on Wikipedia with the checked result. To try another request there, enter it in Accessible Page Assistant and press **Send**. For a different public site, open the extension from that site's toolbar and choose **Allow and send** on first use. The panel shows checked code, a description or a specific failure. For the regular Chrome setup, use the [local service and extension instructions](../README.md).

### Planner reply recovery

After the demo, two self-test requests reached Bedrock and failed the initial plan's schema check. The Agent now gives a completed malformed planning or refinement reply one corrective call using the same input, the required JSON schema and a sanitized explanation of the failure. The backend validates the corrected reply and its browser references before asking Chrome for evidence. Offline replay checked successful recovery, persistent formatting errors and rejection of unissued references. The same user draft then reached **Validated adaptation received** in the native Wikipedia panel.

### Bedrock Structured Outputs

The Agent, Programmer and Reviewer now send their reply schemas through Bedrock Converse. The service derives each schema from the existing reply contract, including the typed `description` field for a direct page description. The backend still checks completion, reply shape, observation IDs and write scope. The planning correction reuses the same provider schema and original input.

Live Bedrock probes accepted all eight schema shapes used by the scoped and legacy routes. The initial scoped fixture returned a formatted but unhelpful clarification. After preserving decision-field order and clarifying when to inspect the page, the Chrome fixture returned an adaptation that passed both checks after three evidence exchanges. A whole-page description on the same fixture covered 12 regions and used zero HTML inspections. The legacy adaptation example also returned checked code.

The SDK read timeout is 120 seconds to accommodate Bedrock's first-use schema compilation. Each model call and its enclosing Validation call have 125 and 130 seconds respectively. The existing four-minute inspection deadline still covers the full browser request, including successive model calls. Several unusually slow compilations can use that entire window. [Bedrock schema compilation and timeouts](https://docs.aws.amazon.com/bedrock/latest/userguide/structured-output.html)

### Direct target selection in the live panel

The Agent can describe a target group with a selector. Chrome resolves the live matches before retrieving more detail. The Programmer sees the verified targets, and Validation checks that the declared writes cover the group. The panel uses the same Send flow for both a selector group and a request scoped to a known region.

| Site | Request | Result |
| --- | --- | --- |
| Wikipedia Accessibility | `all buttons.make them 20% bigger` | The native side panel returned validated code after one target lookup and one style inspection. |
| GOV.UK | Make all footer links 15% larger and preserve the rest of the page. | The extension panel returned validated code in an isolated Chrome test tab. |
| W3C WAI | Enlarge the main content headings by 15% and preserve navigation and menus. | The extension panel returned validated code in an isolated Chrome test tab. |

An earlier Wikipedia run reached generation but exhausted its proposal attempts. It exposed proxy inputs in the button selector and conflicting instructions about fixed sizes and future matches. Another run stopped when the Programmer requested a fact it already had. The target, generation and review changes addressed those cases. The final panels displayed code after both Validation checks passed. Browser application and rendered-layout verification belong to Step 4.

### Named controls in the overview and lookup

Chrome for Testing returned named examples in the overview and found named controls by role on Wikipedia, GOV.UK and W3C WAI. On W3C WAI, the lookup found **Submit Search**, whose name comes from an SVG icon. A local fixture verified that a text field's value stays out of the overview and lookup even when the page gives it a button role.

The lookup uses supported HTML and ARIA naming rules in the top document's light DOM. It reports partial evidence when a candidate name cannot be computed or when frame or shadow content is outside the map.

On Wikipedia, the extension panel handled “Make just the button named Search 20% bigger. Keep the search field and other controls the same.” The **Search** button was absent from the overview examples. The live Agent first issued `find_by_role`. Chrome returned the match, the Agent selected it explicitly, and Chrome gathered the selected styles and markup. Validation verified the exact DOM selector and the panel displayed **Validated adaptation received**. An earlier run reached Agent refinement but failed its reply contract. The planning prompt was updated to call for the lookup before collecting details about a named control absent from the overview.

On the same Wikipedia page at a 780 px viewport, Chrome exposed **Search** as a link. The panel asked whether the link was the intended target when given the button request at a narrow viewport.

On GOV.UK, the extension panel also returned checked code for a request to enlarge only the **Search GOV.UK** button text. Earlier runs found the named button and then failed scope verification after the Agent listed areas to preserve as layout changes. The planning prompt now records those preservation requirements in the expected outcomes. The Agent can still request read-only layout evidence about neighboring controls.

## Step 4 — first apply-and-undo piece, 10 December 2026

Chrome for Testing 159 ran the installed extension in an isolated headless profile against `tests/fixtures/context-page.html`. The actual panel ran in an inactive extension test tab while the fixture remained active; this run did not verify the native side-panel presentation. Chrome's **Allow user scripts** setting was enabled, and Preview executed through the real `chrome.userScripts.execute` API in `USER_SCRIPT` world.

The local fixture adaptation passed the actual Validation HTTP application and Acorn checks. The Reviewer was a local stand-in, and a controlled Agent reply delivered that artifact through the panel's ordinary Send/result flow. No live model calls were made. This check demonstrates browser execution and cleanup, not the model's ability to produce a suitable adaptation.

| Check | Observed result |
| --- | --- |
| Preview | Article text changed from 17px to 32px; padding and a label changed, one note was inserted, and a heading was removed. |
| Repeat Preview | No duplicate note or listener; a single click produced one tracked event-handler update. |
| Reopen panel | The active preview and Undo control were recovered from the current document. |
| Undo | Original font, styles, label and heading were restored; the note, event update and listener were removed. Typed input remained intact. |
| Later site edits | After the site changed the font to 40px, added a color, changed the label and updated the input, Undo preserved those later values. |
| Failed application | An intentional exception after a style edit and insertion displayed an error and cleaned both tracked changes. |
| Navigation | An apply request for the previous document was rejected; the replacement document stayed unchanged. |
| Tab switch during preparation | The final panel-context check was deliberately delayed while another tab was activated. The apply request was rejected and the original tab stayed unchanged. |
| Panel closes during preparation | The active-tab check was deliberately delayed while the requesting panel closed. The request was rejected before execution and the page stayed unchanged. |
| Native input sanitization | Changing a populated text field to a number field temporarily cleared its value. Undo and failure cleanup restored the text; a later user-entered number survived Undo. |
| CSS declaration order | Overlapping physical and logical margins computed 20px before, 40px during and 20px after preview. Later site changes to the logical margin were retained. |

The input and CSS cases use the actual executor against Chrome's native DOM/CSSOM. These checks exposed defects during independent review and passed after the fixes. Final verification passed: 102 Python unit tests, 22 HTTP tests and 82 browser checks, with `CHROME_BIN` set and zero skips. Independent review approved the increment after the fixes. Without `CHROME_BIN`, the native DOM regression is explicitly skipped.

### Native Chrome side panel follow-up

A user trial exposed a failure before apply. Chrome 159 reproduced **The panel closed before the preview started** inside its open native side panel. Chrome identified the panel's URL in the message but omitted the sender document ID that the worker required. The earlier extension test tab supplied this ID, so it missed the failure.

Each Preview click now opens a dedicated connection to the worker. The worker checks that the requesting connection is still open before applying. In Chrome 159, the toolbar opened the actual side panel on the local fixture. The checked fixture response produced a visible 17px to 32px change, and Undo restored 17px. Repeat application, later page edits and cleanup after an intentional failure passed. Closing the native panel while the final tab query was pending cancelled the request and left the page unchanged. The same checks passed on `localhost`, which requires the toolbar action's temporary site access. The demonstration used local stand-ins for model responses, as above.

The updated browser suite passed all 84 checks, including the native DOM regression with `CHROME_BIN` set. Actual service-worker suspension was not separately demonstrated. Feedback, preview replacement/recovery, responsive acceptance, approval, saving and reuse remain pending. Undo covers changes made through its helpers. Arbitrary side effects outside those helpers may remain.

## Step 4 — measured text preview

The native Chrome side panel used the ordinary Send, Preview and Undo buttons with both local APIs. The panel retained the original request when the user answered the homepage clarification with just “The lead headline and summary.” The Agent and Programmer used the exact reviewed target IDs and a supported enlargement. Chrome ran packaged operations with **Allow user scripts** off. [Architecture research](research/2026-12-10-adaptation-reliability.md), [Native regression](../tests/browser/native-text-scale.test.mjs)

The Hebrew fixtures passed at 1,000 px and 390 px widths and at 125% Chrome zoom. “The words in this story are too small for me to read” changed sample article text from 16 px to 24 px. “אפשר להגדיל קצת את הטקסט בגוף הכתבה?” changed the same text from 16 px to 20 px. Protected headings, nearby controls, and a typed comment survived verification and Undo. Unknown APIs, stale and duplicate matches, empty or unapproved programs, CSS that prevented scaling, and clipping all produced specific failures. A clipping report was sent on a fresh Send and the reviewed wrapping correction then passed. The fixtures used scripted model replies and real browser measurement.

| Live page with Bedrock | Outcome in the native side panel |
| --- | --- |
| [Wikipedia Accessibility](https://en.wikipedia.org/wiki/Accessibility) | “The words at the beginning of the article are too small. Could you make the lead paragraphs before Legislation easier to read?” resolved four lead paragraphs. Representative prose changed from 16 px to 24 px. The measurement found 40 changed text-owning elements within the selected paragraphs, including links and citations. Undo restored the measurements. |
| [GOV.UK accessibility guidance](https://www.gov.uk/guidance/accessibility-requirements-for-public-sector-websites-and-apps) | “I am having trouble reading the title at the top. Could you make that heading a little bigger?” changed the title from 48 px to 60 px. It was the only changed text sample, and Undo restored it. |
| [Ynet homepage](https://www.ynet.co.il/home/0,7340,L-8,00.html) | The original intent prompted a choice between homepage text and the full story. Answering that the lead headline and summary should be a little bigger produced a checked proposal for those two elements. The lead-card layout still clipped the enlarged text with wrapping enabled. Chrome undid the preview, leaving the sampled text sizes unchanged. |
| [Ynet full article](https://www.ynet.co.il/news/article/hyr3gndeme) | The extension could inspect the readable main document while embedded resources were still loading. The first run failed to ground the requested body text. With revised instructions the Agent offered a proposal for a header wrapper that still missed the requested text. Chrome rejected that container before writing any styles. |

The measured checks cover changes to the selected top-document text and sampled preservation conditions. They use rendered text rectangles and bounded hit testing. They do not establish complete accessibility compliance across arbitrary sites. Saved approval, replacement of an active preview, and saved reuse remain later work.

### Live accessibility journeys

The native panel names a browser-checked control before offering focus. Chrome verifies the exact element and page keyboard focus. The panel can also show the selected text in a local reading view before or after a preview. It preserves heading order, language, and text direction, and the reader can change its text size independently of the page. A canceled or interrupted inspection can be retried with the original request and its clarification answers.

| Live page | Observed result |
| --- | --- |
| [OpenStreetMap](https://www.openstreetmap.org/) | The named directions link received actual page keyboard focus. In a separate Search run, typing went into the named field. The search stayed unsubmitted. |
| [W3C WAI](https://www.w3.org/WAI/) | The panel named **Test & Evaluate** before moving focus. Chrome verified that the original page held keyboard focus on that link after the panel handoff. |
| [MTA](https://www.mta.info/) and [IKEA](https://www.ikea.com/us/en/) | The elevator-outages request moved keyboard focus to MTA’s **Check elevator and escalator status** link. An empty, collapsed dialog wrapper had caused an earlier attempt to stop. IKEA’s search request moved keyboard focus to **Search by product**. |
| [Ynet](https://www.ynet.co.il/home/0,7340,L-8,00.html) | The short Hebrew clarification resolved the headline and summary. At 125% browser zoom the page clipped the proposed enlargement, so Chrome rolled it back. The reading view then opened with the same Hebrew headline and summary, with right-to-left text and focus on the reading heading. |
| [MoMA](https://www.moma.org/) | The reading view displayed the selected welcome heading. One in-page preview enlarged just the heading from 32 px to 40 px and Undo restored it. A separate clipped preview rolled back and the reading view stayed available. |
| [AP News](https://apnews.com/) and [BBC News](https://www.bbc.com/news) | The orientation requests returned answers from the bounded inspection. On BBC News, Cancel stopped the pending request and Try again submitted the same question. |
| [The Guardian](https://www.theguardian.com/international) | The story-description request stopped before Preview when the Agent could not verify the requested text. |

These checks exercised the actual Chrome panel and local Agent with live public pages. Screen-reader listening and participant checks remain open.
