# "Where is it?" on real sites

Date: 15 December 2026. Code: commit `b49d32b`.

## Result

| Measure | Result | Target |
|---|---|---|
| Right item highlighted | 9 of 10 | at least 8 of 10: met |
| Something highlighted | 9 of 10 | |
| Item enlarged | 4 of 10 | |
| Time from Send to the highlight, median | 7.3 seconds | at most 6 seconds: **missed** |
| Fastest and slowest | 5.4 and 10.2 seconds | |

The times cover the nine requests that ended in a highlight. One request ended in an error instead of a highlight. No wrong item was highlighted, if requests 8 and 10 are accepted as right. The 6-second target was proposed by the stage 1 plan and never agreed; the agreed target is 3 seconds for half of the requests, which stage 1b builds.

Two of the nine "right" judgements can be argued (requests 8 and 10, explained below). A reader who rejects both would count 7 of 10, which is below the target.

## How it was measured

- The unchanged extension and side panel in Chrome for Testing 159 on macOS, with both local services and Amazon Bedrock (`us-east-1`).
- Models: Agent `us.anthropic.claude-sonnet-5-5`, Programmer `us.anthropic.claude-haiku-5-5`, Reviewer `us.anthropic.claude-sonnet-5-5`. A "Where is it?" request uses only the Agent.
- Window 1280 by 1000. Beside the side panel the page area was 894 by 717.
- Each request had a new Chrome profile and a freshly loaded page, and was sent 4 seconds after the page was ready.
- The ten sentences were written down before the first run. Each was sent once. None was rerun or reworded. No site or service failed to load.
- Public pages only. Nothing was signed in to, and no button on a site was pressed. Cookie messages were left as they were.
- The time is the sum of the panel's `oz-inspection` stage lines for the request.
- "Right item" was judged from a screenshot of the highlight: is it what a person would want for that sentence? The screenshots are kept on the machine that ran the check, not in the repository.

## The ten requests

| # | Site | Request | What was highlighted | Right item | Highlighted | Enlarged | Page scrolled | Seconds |
|---|---|---|---|---|---|---|---|---|
| 1 | gov.uk | Where is the search box? | "Search" text field | yes | yes | no | yes | 7.9 |
| 2 | gov.uk | Where do I renew my passport? | "Apply for a passport" link | yes | yes | yes | yes | 5.9 |
| 3 | en.wikipedia.org | Where is the donate link? | "Donate" link | yes | yes | yes, only slightly | no | 8.2 |
| 4 | en.wikipedia.org | Where do I change the language? | "349 languages" at the end of the page | yes | yes | no | yes | 7.3 |
| 5 | mta.info | Where is the subway map? | "Maps" link | yes | yes | no | no | 6.2 |
| 6 | mta.info | Where do I plan a trip? | nothing: an error | no | no | no | no | (error after 8.1) |
| 7 | developer.mozilla.org | Where is the link to the blog? | "Blog" link at the end of the page | yes | yes | yes | yes | 6.0 |
| 8 | developer.mozilla.org | Where do I learn CSS? | "CSS" link in the first sentence | yes, arguable | yes | no | no | 5.4 |
| 9 | ikea.com/us/en | Where is the shopping cart? | "Shopping bag" link | yes | yes | yes | no | 9.4 |
| 10 | ikea.com/us/en | Where do I find a store near me? | "Select store" button | yes, arguable | yes | no | no | 10.2 |

The arguable ones:

- Request 8. Seen on a separate visit with no saved record: the link leads to MDN's CSS page, which has a "Beginner's tutorials" section, and the home page also holds a hidden "CSS styling basics module" link and a "Learn web development" link at the end.
- Request 10. "Select store" is the store picker at the top. Seen on a separate visit with no saved record: the page also has an "IKEA Store Locator" link at the very end. The picker was not opened during this check.

Cookie messages: gov.uk's sits above the page and pushes the content down, and IKEA's covers the lower left of the window. Neither covered a highlighted item.

## Where the time goes

The one AI call took 4.3 to 7.5 seconds (median of the ten requests: 6.3). Reading the page took 0.8 to 1.7 seconds. Everything else together took under 1.1 seconds.

## What failed

**mta.info, "Where do I plan a trip?"** The AI chose an item, and Chrome's confirmation of that item failed. The panel showed "The selected visible target changed. Refresh the request." and highlighted nothing. The check refuses the answer if the page has replaced the item, or if details such as its name, text, link or place in the page's structure differ a few seconds later. Its position and visibility are recorded but not compared. The helper does not look for the item again. What changed was not found. A similar sentence, "Where do I plan my trip?", failed the same way during the enlargement task.

Smaller things seen in the screenshots:

- "Maps" (mta.info) and "Select store" (IKEA) sit at the top edge of the window, so the top side of the outline is off screen.
- Wikipedia's language control shows an icon, the words and an arrow. The helper outlined only the words and called them "Text".

## The older requests

One of each, on gov.uk, in one session.

| Request | Result | Seconds |
|---|---|---|
| Make the main heading larger | Usual result: a preview was offered, it made the heading taller (177 to 353 pixels), and Undo restored it | 14.1 |
| Describe this page | Usual result: the cookie message, the main heading and the menu buttons were described | 7.0 |
| Move focus to the search box | **Not the usual result:** "I couldn't do that. Try again." and no "Move focus" button | 5.4 |

The third request was still understood as a request to move the keyboard, not as "Where is it?". The service refused the item the AI chose, as not available in the window. Which item that was, and why it was not available, were not recorded. That check is older than this feature. The panel's sentence does not say what to do.

## Limits of this check

Ten requests, sent once each, on home pages, in English, on one day. The AI's choice can differ between runs, and public pages change.
