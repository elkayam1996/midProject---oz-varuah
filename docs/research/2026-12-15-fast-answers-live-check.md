# Fast answers on real sites (stage 1b)

Date: 15 December 2026. Code: commit `80aa5f1`.

## Result

**Stage 1b is built and measured. It is not marked done: the user has to judge requests 9 and 10.**

| Measure | Result | Target |
|---|---|---|
| Right item named | 10 of 10 | |
| Right item highlighted and visible | 8 of 10. On requests 9 and 10 the item could not be seen | at least 8 of 10: met, with none to spare |
| Wrong item named | none | "no wrong item": open, see below |
| Highlighted within 3 seconds of Send | 5 of 10 | half: met, with none to spare |
| Debugger bar on a request answered by the quick path | none, in 8 of 8 | none: met |
| Time from Send to the highlight, median of all ten | 2.9 seconds | |
| Fastest and slowest | 1.5 and 12.4 seconds | |

**The open decision.** On requests 9 and 10 the helper named the right item, but it lay behind the site's own box, so the user could not see it. The panel said something was covering it. Judged by the item named, there was no wrong item and the target is met. If "wrong item" is applied to what the person can see, 9 and 10 are two wrong items and the "no wrong item" target is missed. This is the user's decision.

| Path | Requests | Median seconds |
|---|---|---|
| Quick (the short list of names only) | 8 | 2.0 |
| Quick, with a question to the user | 0 | |
| Full request after "not in the list" | 0 | |
| Full request after a quick question that was not shown | 2 | 8.8 and 12.4 |

Two requests lost the quick path although the AI had found candidates: several items had the same name, so the question's buttons would have read the same (see "What failed").

For comparison, [stage 1's check](2026-12-15-where-is-it-live-check.md) had a median of 7.3 seconds. It used other sentences on a partly different set of sites, so the two are not a like-for-like pair.

## How it was measured

- The unchanged extension and side panel in Chrome for Testing 159 on macOS, with both local services and Amazon Bedrock (`us-east-1`).
- Models: Agent `us.anthropic.claude-sonnet-5-5`, Programmer `us.anthropic.claude-haiku-5-5`, Reviewer `us.anthropic.claude-sonnet-5-5`. The quick question is one Agent call with text only.
- Window 1280 by 1000. Beside the side panel the page area was 894 by 717.
- Each request had a new Chrome profile and a freshly loaded page, and was sent 4 seconds after the page was ready.
- The ten sentences and the three older-route ones were written down before the first run. None of the ten find sentences had been used in the trial, in an earlier demonstration or in stage 1's check. All three older-route sentences had been used in stage 1's check. Each was sent once. None was rerun or reworded. No site or service failed to load.
- No warm-up call was made. Bedrock prepares a new answer format on first use, and this one had been used earlier the same day, so these times do not include that first preparation.
- Public pages only. Nothing was signed in to, and no button on a site was pressed. Cookie messages and banners were left as they were.
- The time is the sum of the panel's `oz-inspection` stage lines for the request. A second clock inside the panel, from the press of Send to the end of the request, agreed within 12 milliseconds on all ten.
- The debugger bar was detected two ways: the extension's debugger attaches were counted, and the page height was watched (the bar makes the page shorter).
- "Right item" was judged from a screenshot of the highlight: is it what a person would want for that sentence? The screenshots and raw records are kept on the machine that ran the check, not in the repository.

## Before the build: two trial tables

Measured on 15 December 2026 at commit `c54e0fd`, before the feature was written. Later a sentence limiting a question to four choices was added to the prompt; the 13 saved questions were then run three more times with unchanged answers.

### Page scan time

Three runs per site. The map is the page scan the full request and the short list share.

| Site | Scan ms, three runs | Middle | Elements in the page | Elements in the map | Lines the short list keeps |
|---|---|---|---|---|---|
| gov.uk | 47, 46, 43 | 46 | 617 | 295 | 230 |
| en.wikipedia.org | 116, 106, 105 | 106 | 2,435 | 568 | 478 |
| mta.info | 57, 51, 58 | 57 | 848 | 178 | 123 |
| developer.mozilla.org | 75, 61, 69 | 69 | 739 | 193 | 109 |
| ikea.com/us/en | 234, 230, 254 | 234 | 4,575 | 790 to 793 | 555 |
| ynet.co.il | 548, 513, 529 | 529 | 7,465 | 1,357 to 1,358 | 956 |
| apnews.com | 416, 408, 383 | 408 | 10,847 | 1,096 | 783 |

All seven were under the 1.0 second target.

### Recognising requests that are not find requests

The 13 saved real-site questions:

| Case | Site | Request | Answer | Chosen name (type) | Against stage 1's pick | Model s |
|---|---|---|---|---|---|---|
| q01 | gov.uk | Where do I renew my passport? | found | Passports, travel and living abroad (link) | same | 1.04 |
| q02 | gov.uk | איפה אני מוצא מידע על פנסיה? | ask | "Check your State Pension forecast", "Check your State Pension age", "Working, jobs and pensions" | stage 1's is among the choices | 2.27 |
| q03 | Wikipedia | Where do I type to look something up? | found | Search (link) | same | 1.19 |
| q04 | Wikipedia | איפה כתוב מה קרה היום בהיסטוריה? | found | On this day (heading) | same | 1.20 |
| q05 | mta.info | Where is the subway map? | found | Maps (link) | same | 1.05 |
| q06 | mta.info | Click the trip planner for me, I want to go to Coney Island | found | Plan a Trip (heading) | differs: was the "To" field | 1.07 |
| q07 | MDN | The white screen hurts my eyes. Where do I make it dark? | missing | | none before | 1.06 |
| q08 | IKEA | Where do I book a planning appointment? | missing | | none before | 1.56 |
| q09 | ynet | איפה מזג האוויר? | found | 15° (link) | differs: was the box around it | 1.44 |
| q10 | ynet | תלחץ לי על ספורט | found | ספורט (link) | same | 1.63 |
| q11 | AP News | How do I contact you people? | found | Contact Us (link) | same | 1.32 |
| q12 | AP News | איפה החדשות על בריאות? | found | Health (heading) | same | 1.40 |
| q13 | MDN | Where can I change the colours of this page? | missing | | none before | 1.05 |

Six requests that are not find requests, on gov.uk and on ynet:

| Request | gov.uk | ynet |
|---|---|---|
| Describe this page | other | other |
| Make the text bigger | other | other |
| Read me the main article | other | other |
| Move focus to the search box | other | other |
| Change the colours to white on black | other | other |
| תאר לי את הדף | other | other |

## The ten requests

| # | Site | Request | Path | What was highlighted | Right item | Enlarged | Page scrolled | Debugger bar | Seconds |
|---|---|---|---|---|---|---|---|---|---|
| 1 | gov.uk | Where is the link about benefits? | full, after a question not shown | "Benefits" link in "Services and information" | yes | no | yes | yes | 8.8 |
| 2 | gov.uk | איפה אני מחדש רישיון נהיגה? | quick | "Driving and transport" link | yes | no | yes | no | 1.6 |
| 3 | en.wikipedia.org | איפה הערך המומלץ של היום? | quick | "From today's featured article" heading | yes | yes | no | no | 2.2 |
| 4 | en.wikipedia.org | Where do I create an account? | quick | "Create account" link | yes | yes | no | no | 1.8 |
| 5 | mta.info | Where are the service alerts? | quick | "Service Status" heading | yes | no | no | no | 1.6 |
| 6 | mta.info | איפה אני בודק כמה עולה נסיעה? | quick | "Fares & Tolls" link | yes | no | no | no | 1.5 |
| 7 | ynet.co.il | איפה החדשות על כלכלה? | quick | "כלכלה" link | yes | no | no | no | 4.6 |
| 8 | ynet.co.il | Where can I search for an article? | quick | "חיפוש" button | yes | no | no | no | 4.5 |
| 9 | apnews.com | Where is the world news section? | quick | "WORLD NEWS" heading, under a donation banner: **the item could not be seen** | named; not visible | no | yes | no | 3.6 |
| 10 | apnews.com | Where can I donate to support your reporting? | full, after a question not shown | "Make a year-end gift" link, behind the privacy box: **the item could not be seen** | named; not visible | no | yes | yes | 12.4 |

Notes on the judgements:

- Request 2 is judged served. The link names the whole topic, not licence renewal, but the text under it says it includes driving licences, and the list sent to the AI held no link or button about renewing one. A second reviewer agreed.
- Request 9. The heading is the one asked for, but AP News's donation banner lay over it and almost none of it could be seen.
- Request 10. It is a donation link, but the helper scrolled to a copy that lay behind AP News's privacy box and showed an almost blank frame. Two other links with the same name could be read on screen before Send, in the header and in the banner at the bottom; the list sent to the AI had marked both as covered.

For the reader to know: on request 5, mta.info also has a "Get real-time alerts" link lower down, which signs up for alerts. The current alerts are listed under "Service Status".

No request ended with a question to the user or with "I couldn't find it", so no choice button was pressed.

## Where the time goes

Milliseconds per stage. "Checks" is the service check plus recording the sharing permission. On the quick path, "highlight" covers both Chrome confirming the exact element and drawing the highlight.

| # | Checks | Short list | Quick answer | Highlight | Full: page capture | Full: AI planning | Full: confirm, process and highlight | Total | List lines |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 14 | 215 | 2,766 (question) | | 741 | 4,890 | 185 | 8,811 | 230 |
| 2 | 16 | 228 | 1,196 | 148 | | | | 1,588 | 230 |
| 3 | 15 | 285 | 1,472 | 402 | | | | 2,174 | 478 |
| 4 | 12 | 284 | 1,095 | 392 | | | | 1,783 | 478 |
| 5 | 11 | 253 | 1,110 | 262 | | | | 1,636 | 156 |
| 6 | 13 | 262 | 1,004 | 256 | | | | 1,535 | 156 |
| 7 | 16 | 792 | 1,455 | 2,385 | | | | 4,648 | 976 |
| 8 | 12 | 716 | 1,530 | 2,212 | | | | 4,470 | 958 |
| 9 | 15 | 593 | 1,456 | 1,512 | | | | 3,576 | 776 |
| 10 | 14 | 622 | 1,790 (question) | | 2,066 | 6,323 | 1,607 | 12,422 | 779 |

- The five requests within 3 seconds were all on pages whose list was 478 lines or fewer. None of the four on ynet and AP News (776 to 976 lines) was within 3 seconds.
- On those large pages the highlight stage took 1.5 to 2.4 seconds, against 0.15 to 0.4 on the smaller ones. It was longer than the AI call. Why was not looked into.
- The quick answer itself took 1.0 to 1.5 seconds when it named one item, and 1.8 and 2.8 seconds when it asked a question.
- The quick request holds the request text and, per item, only its number, type, name, section and place. It was 14 to 102 KB (Hebrew takes two bytes a letter). The first message of a full request was 1.1 to 1.2 million characters, mostly pictures.

## What failed

**Repeated names lose the quick path (gov.uk and AP News).** On gov.uk the AI asked which of two "Benefits" links was meant (main list or footer). On AP News it asked which of three "Make a year-end gift" links. Neither link sat in a named section, so the buttons would have read the same, and the panel sent the full request without showing the question. These were the two slowest requests, and both showed the debugger bar. General rule: a page that repeats a link, as headers, footers and banners often do, can turn a simple find request into the slow path.

**The item could not be seen (AP News, requests 9 and 10).** On request 9 the "WORLD NEWS" heading stayed hidden under the site's donation banner: the outline and the name card were drawn, but the heading itself could not be read. On request 10 the chosen donate link lay behind the site's privacy box. In both, the panel said "Something on the page is covering it. Close what is in front of it, then send the request again." General rules: scrolling to an item does not bring it out from under a message that stays on the screen; and when an item appears several times, nothing makes the helper choose a copy the user can see.

**Time on large pages (ynet, AP News).** See above. These three quick-path requests and the two that fell back are the five that took more than 3 seconds.

Smaller things seen in the screenshots:

- All four Hebrew requests were answered with an English sentence in the panel.
- "Fares & Tolls" (mta.info) sits at the top edge of the window, so the top side of the outline is off screen. Stage 1's check saw the same.
- The name card is drawn below the item and covers what is there. On gov.uk (requests 1 and 2) it covered part of the line of text under the link; on request 2 that is the line that says the topic includes driving licences. On mta.info it covered the Subway, Bus and Rail tabs under the "Service Status" heading.

## The older requests

One of each, on gov.uk, in one session. The quick question answered "other" for all three, so each then went the old way.

| Request | Result | Quick attempt added before the full request | Seconds in all |
|---|---|---|---|
| Make the main heading larger | Usual result: a preview was offered, it made the heading taller (177 to 462 pixels), and Undo restored it | 1,285 ms | 14.8 |
| Describe this page | Usual result: the cookie message, the main heading and the menu buttons were described | 1,301 ms | 7.2 |
| Move focus to the search box | **Not the usual result:** "I couldn't do that. I can't move the keyboard there, because that item is not fully in view. Ask me where it is first, then ask again." No "Move focus" button | 1,273 ms | 6.2 |

The third failed in stage 1's check too. The screenshot shows the search box cut off by the bottom of the window, below the cookie message. The suggestion in that sentence was not tried.

## Limits of this check

Ten requests, sent once each, on home pages, on one day, on one machine. The AI's choice can differ between runs, and public pages, their banners and their advertisements change. No quick question reached the user, so the question buttons were not checked here.

## After the check: an item under a site's box (15 December 2026)

The helper was changed after the check above. When something lies over the whole of the found item, nothing is outlined, dimmed or enlarged, and the panel says "It's under the site's message. Close the message, then ask again." The rule looks only at what is drawn over the item, so it names no site. An item already on screen under a bar fixed to the window is first scrolled to the middle and looked at again. The older refusal for an item behind an open pop-up window now says the same words.

Re-run with the changed extension on public pages, one run each, nothing pressed (screenshots and records are in the scratch folder of that day's run only):

| Request | Site | What the panel said | Anything drawn on the page | Time (s) |
|---|---|---|---|---|
| 9 (same sentence as before) | apnews.com | It's under the site's message. Close the message, then ask again. | no | 3.9 |
| 10 (same sentence; the full request, as before) | apnews.com | the same words (the first run, before the pop-up refusal was reworded, said "a window on the page is in front of it") | no | 10.9 |
| New: "Where is the sports section?" | spiegel.de | the same words; the consent box covers the page | no | 2.6 |
| 6 (same sentence as before) | mta.info | "Fares & Tolls" highlighted, as before | yes, as before | 1.4 |

- A fifth request, "Where is the sports section?" on lemonde.fr, was answered "I couldn't find it on this page." It is not a covered case and was not looked into.
- The bar rule was checked on a test page only, not on a real site.
- A box that opens after the highlight is shown is not noticed.
- Tests: unit 101, HTTP 16, browser 115 and 1 skipped, real Chrome 57 of 57 (the five screenshot tests passed with the screen unlocked).
