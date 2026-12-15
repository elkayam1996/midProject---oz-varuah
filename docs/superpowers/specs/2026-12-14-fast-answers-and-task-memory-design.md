# Fast answers and task memory: design

**Status: approved by the user on 14 December 2026.** Part 1 is built (stage 1b, 15 December 2026). Part 2 is built (stage 1c, 16 December 2026); its details marked "15 December" were corrected when its plan was checked against the built code. The build plans are [fast answers](../plans/2026-12-14-fast-answers.md) (stage 1b) and [stay and remember](../plans/2026-12-14-stay-and-remember.md) (stage 1c).

**Changed by the user on 16 December 2026.** Read the rest with these two decisions. The statements they changed are corrected below.

1. "Show it again" works only on the page where the item was found. It is not shown on any other page. It sends only the quick request, never the full one.
2. Every different website starts a new conversation, for now. "Continue here" no longer exists. On a site that is not allowed, the panel offers "Allow on this site".

Results on real sites: [live check](../../research/2026-12-16-stay-and-remember-live-check.md).

This document covers two changes that the architecture review of 14 December 2026 found necessary before stages 2 to 5 of the [roadmap](../../roadmap.md). The product they serve is described in [product-direction.md](../../product-direction.md).

- **Part 1, fast answers.** An answer takes 5 to 14 seconds today. It should take about 3.
- **Part 2, task memory.** The helper forgets everything when the page changes. It should stay with the user across clicks and pages, and remember the conversation of one website.

## Why

**Speed.** For every question the extension sends the AI one or two pictures of the page and a long list of everything on it, with the size and position of each item (64 to 533 KB of text in the last real-site run). The model call alone took 4.4 to 12.2 seconds. The product needs a model call for nearly every interaction, so a three-step task would mean a long wait at every step.

**Memory.** Today a request belongs to one page at one moment. When the user clicks something, or a new page opens, the work is dropped and the helper stops looking. The helper only has access to a tab after a toolbar click, and loses it when the tab moves to another site. Nothing is kept past the current answer. The product is a helper that gets a person through a whole task, so "What just happened?", "Walk me through it" and "Same way every time" cannot be built on this.

The user asked on 14 December 2026 whether this gives the helper memory for continued use: ask something, the page changes, ask again or continue. **Yes. That is the purpose of part 2.**

## Evidence for part 1

A throwaway trial on 14 December 2026 replayed the 13 real-site questions saved from the stage 1 demo (gov.uk, Wikipedia, mta.info, MDN, IKEA, ynet, AP News; 5 of them asked in Hebrew). Instead of pictures and the full map, the model got a short text list: one line per named item with its type, its name, the section it is in, and whether it is on screen.

| | Full request (today) | Short list |
|---|---|---|
| Text sent | 64 to 533 KB, plus 1 or 2 pictures | 6 to 70 KB, no picture |
| Model call | 4.4 to 12.2 s | 1.0 to 2.1 s, half of them within 1.3 s |

Results on the 10 questions where the full request had found an item:

| Model setting | Same item | Sensible question back | Different but reasonable item | Wrong item |
|---|---|---|---|---|
| Sonnet 5.5, thinking as today | 6 | 3 | 1 | 0 |
| Haiku 5.5, thinking on (2.4 s) | 7 | 0 | 3 | 0 |
| Haiku 5.5, thinking off (1.2 s) | 5 | 0 | 2 | 3 |

On the other 3 questions (MDN twice, IKEA) the item had no name in the list. Every setting answered "not in the list". The full request had found no item for those three either.

Limits of the trial: one run per question; it timed the model call only, not the page capture; the "is this a find request at all?" answer described below was not tried.

## Goals

1. A "Where is it?" request is highlighted within 3 seconds for half of the requests on the stage 1 sites, measured from Send to the highlight. (Target agreed by the user on 14 December 2026.)
2. No picture is taken and no debugger bar appears on the normal path.
3. Once the user allows a site, the helper works on every page of that site without a toolbar click. On another site that is not allowed, one "Allow on this site" button allows it.
4. The helper remembers the conversation: what was asked, what it answered, what it found, and which page that was on. A follow-up such as "and where do I pick the day?" or "no, the other one" works after a click and on the next page of the same website.
5. An item the helper found can be found again on the same page after it reloads, by fixed code and, when the code is sure, without a model call.
6. Stages 2, 3 and 5 can be built on the same pieces without redesigning them.

## Not in this design

- Remembering between visits on different days. That is stage 5. This design only fixes the shape of what will be remembered.
- Building the page watcher and the "What just happened?" output. That is stage 2. This design says what the watcher reports, so the memory has a place for it.
- Steps and "Walk me through it" (stage 3).
- Rules for banking, health and government sites. They need their own design session, postponed by the user for the demo (15 December 2026). This design prepares one place in the code where they will apply.
- Content inside frames and web components. It stays invisible to the helper. It is listed in the roadmap as its own item.
- Removing the `debugger` and `userScripts` permissions, hosting the service, and deleting the old planning path.
- A new look for the panel. The user said on 14 December 2026 that the panel's buttons and layout will be redesigned later into one coherent design. Until then, new controls are added plainly, with the existing classes and no layout work.

## What must never happen

- The helper reads or changes a page while its panel is closed.
- Anything is sent to the AI without a request from the user.
  (This holds in stages 1b and 1c. Stage 2 widens it in one way, described in section 2.4.)
- "Find again" highlights a different item from the one it was asked for. It must say it cannot find the item instead of guessing.
- A name shown or spoken to the user comes from the model instead of the page.
- The helper clicks, types or moves keyboard focus.
- The address of a tab is used for anything except offering "Allow on this site", noticing that the tab moved to another website or page, and naming the pages of the current conversation. Addresses are not sent anywhere on their own and are not kept after the conversation ends.

## Constraints

- Fixed architecture: a browser extension, and an agent, a programmer and validators on Amazon Bedrock.
- The rules in [product-direction.md](../../product-direction.md) and the project rules in `.agents/skills/guided-project-work/SKILL.md`: implementation first, then a demonstration on real sites, then few tests (only promises to the user and safety); no new dependencies; development stays local; every file states its purpose and every function documents its input, work and output.
- Chrome 135 or newer, Manifest V3, plain JavaScript with no build step.
- Anything drawn on a page or in the panel uses the approved help style. A new look needs the user's approval on a rendered sample first.
- Stage 1 was still being built when this design was written. Both parts of this design are built after stage 1, because they use its highlight and its panel text.

## Part 1: fast answers

### How it works

1. **The page makes a short list.** The page script builds a list of the named things on the whole page. One entry holds:

   | Field | Meaning | Example |
   |---|---|---|
   | `n` | Line number, counted from 1 | `14` |
   | `type` | The item's role, or its kind when it has no role | `link`, `button`, `heading`, `text` |
   | `name` | The item's name, with extra spaces removed, cut to 80 characters | `Book appointment` |
   | `inside` | Line number of the nearest named section around it, or none | `9` |
   | `place` | `screen` (visible now), `scroll` (the page must be scrolled) or `covered` (something lies in front of it) | `scroll` |

   Headings and text are always listed. Sections, controls and pictures are listed only when they have a real name. Sizes, positions and pictures are not sent. The browser keeps a table from line number to the page's own element ID; the service never sees that ID.

2. **One small question to the AI.** The panel sends the user's request, the list, and the recent conversation (part 2) to a new route of the Agent service. The service makes one Sonnet call with text only, and remembers nothing afterwards.

3. **Four possible answers.**

   | Answer | Meaning | What the panel does |
   |---|---|---|
   | `found` + line number | This is the item | Confirms it on the page and highlights it |
   | `ask` + a question + two or more line numbers | Several items fit equally well | Shows the question and one button per item. Pressing a button highlights that item with no further model call |
   | `missing` | This is a find request, but the item is not in the list | Sends today's full request, with pictures |
   | `other` | This is not a find request (for example "describe this page" or "make the text bigger") | Sends today's full request |

   When the user types or says an answer to an `ask` question instead of pressing a button, it is sent as a new quick request together with the question it answers, so the AI sees both. After two answers, a third question is not asked; the full request is sent instead.

4. **The page confirms before highlighting.** The browser looks up the element behind the line number, checks that it is still on the page and still has the same name, and only then shows the highlight. This uses the binding and the highlight from stage 1 (Tasks 4 and 5). The name and the type word shown to the user are taken from the list, never from the model.

### Checks

- The service rejects an answer that names a line number that is not in the list, an `ask` with fewer than two different items, or an `ask` without a question.
- If the model's answer is unusable, or the quick call takes longer than 10 seconds, the panel sends the full request instead and the failure is written to the timing log.
- If the service cannot be reached, the panel shows the error as it does today.

### What changes in the code

| Where | Change |
|---|---|
| `extension/visible-map.js`, `extension/capture.js` | A function that maps the whole page without taking a picture and returns the short list plus the table of element IDs. It reuses the existing page scan. This function is the one place that decides what leaves the browser on this path. |
| `extension/preview.js`, `extension/background.js` | One new worker message that runs it. No debugger session. |
| `extension/panel.js` | Try the quick request first; handle the four answers; fall back to the existing request flow. New timing stages: list capture, quick answer. |
| `services/agent/` (a new small module and one route in `agent_api.py`), `services/common/` (its contracts), `services/agent/prompts.py` | The quick route: one model call, the checks above, no stored state. It does not go through `InspectionWorkflow`. |

The existing full request path stays as it is. It remains the path for page changes, for descriptions, and for the cases the short list cannot answer.

### Known costs

- A request that is not a find request pays for one extra quick call (about 1.3 seconds) before the full request starts.
- The quick path asked a question in 3 of 10 cases where the full request picked an item. The prompt should prefer one item when it is the more direct match; this is tuned on real sites.
- A control with only an icon and no name cannot be found by the quick path. It goes to the full request through `missing`.

## Part 2: task memory

### 2.1 Staying on a site

Decided by the user on 14 December 2026: **the helper asks once per site, and it may see the address of every tab.**

- On the first request on a site, the existing "Allow and send" button also asks Chrome for access to that site. Chrome shows its own question once. The text that says what is sent to the AI is shown before it, as today.
- If the user agrees, the helper can read any page of that site while its panel is open, with no toolbar click. Chrome remembers the answer between browser sessions.
- If the user declines, the helper works as it does today, only in this tab and only until the user leaves the site, and the panel says so in one line. (15 December: Chrome keeps the toolbar click's access while the tab stays on the same site, so "on this page only" was not exact.)
- The panel gets a "Stop helping on this site" button. It removes the access and ends the task on that site.
- A move to a different website ends the conversation, for now (16 December). When that site is not allowed yet, the panel says "The helper is not allowed on (site name) yet." with one button, "Allow on this site". The button asks Chrome for that site. Nothing on the new site is read before the user agrees.
- **Why the helper needs to see tab addresses.** Chrome does not tell an extension which site a tab is on unless the extension is allowed on that site or has Chrome's `tabs` permission. Without it the panel could not name the new site or offer the button. The user chose to add the `tabs` permission. It lets the helper see the address and title of each tab, not the content of any page. When the extension is installed, Chrome warns that it can read the browsing history. The alternative, a toolbar click or a keyboard shortcut on every new site, was rejected by the user.

Access is per exact site name. A task that moves from `www.example.com` to `login.example.com` asks once more.

**The helper is active only while its panel is open.** Nothing of the helper runs on a page when the panel is closed. When the panel is open and the tab loads a page on an allowed site, the panel asks the worker to put the page script in, the same way it does today after a toolbar click. No script is registered to load by itself.

### 2.2 The conversation record

The extension keeps one record per tab, in the browser's session storage. It survives page loads on one website. It ends when the tab moves to a different website (16 December), when the user presses "Start new request" or "Stop helping on this site", closes the tab, or closes the browser.

| Field | Holds |
|---|---|
| `task` | The text of the first request, for the line that names the task |
| `turns` | The conversation, oldest first, at most 20 entries. A found item's lasting description (2.3) is in its entry |

Fields that only later stages need (an identity, the language, the sites, steps) are added by those stages. The record lives only until the browser closes, so nothing has to be converted. (15 December.)

One entry in `turns` is one of:

| Kind | Holds | Added by |
|---|---|---|
| Request | The page (address without the part after `?`, and title), what the user asked, the kind of answer, the text the panel showed, and the found item's description if there was one | This design |
| Page | "The user is now on (page title)" with the address | This design, when the user asks something on a page that is new to the conversation. Pages the user only passes through are not kept. (15 December) |
| Change | What changed after the user's own click (2.4) | Stage 2 |

**Every request to the AI carries the last 6 entries** in a short form: what was asked, what was answered, the name, type and section of the found item, the page title. This is how "the other one" or "and after that?" can be understood. The Agent service keeps nothing between requests; the extension is the only place the conversation lives. The full request path gets the same field.

The record holds names and the helper's own sentences. It never holds what the user typed into a page, and never a picture.

### 2.3 Finding an item again

Today each item gets an ID that is valid for one look at one page. A lasting description is added:

| Field | Meaning |
|---|---|
| `type`, `name` | As in the short list |
| `sections` | Names of the named sections around it, nearest first, at most 3 |
| `page` | Site and address path where it was seen, and a short number for the part after `?` and for a page route after `#`. It stays in the browser |

To find it again, the page builds a fresh short list, and fixed code looks in it for the same type and name:

| Result | What happens |
|---|---|
| Exactly one match in the same nearest section, and the item had no twin when it was first found | Found. No model call. |
| Anything else that matches: several in that section, or one only in another section | Not decided by code: a "Read more" in another section can be a different item (15 December). The question that first found the item is sent again as one quick request, with the conversation; it may come back as a question to the user. |
| No match | The same quick request is sent, because the name may have changed. If that finds nothing, the panel says the item is not on this page. |
| The user is now on another page | The button is not shown (16 December). Nothing is looked for and nothing is sent. |

Its first use is a **"Show it again"** button in the panel: after the highlight is gone, or after the page reloaded, the last found item is highlighted again, only on the page where it was found (16 December). It sends at most the quick request, never the full one. Stage 3 uses the same function for each step, and stage 5 for remembered tasks.

### 2.4 What the watcher will report (built in stage 2)

So that the record and the page script are ready for it, the shape is fixed here:

- **When it starts:** only after the user's own click, form send or changed field, and only while the panel is open.
- **What it collects for a short time:** new messages, error text beside a field, a field marked as wrong, an opened or closed box, a new page address or title. On a new page, it collects the title, the main heading and the visible messages.
- **What it hands to the panel:** a change entry: what the user used (as a lasting description, never a typed value), whether it is the same page or a new one, and the texts it found, each with the item it belongs to.
- **Texts go through the same privacy rules as the page map.**

**When the AI may be asked without a new request.** Chosen on 14 December 2026; the user left the choice to the planner. Only while a task is running: from the user's first request until "Start new request", moving to a different website (16 December), closing the tab or closing the browser. During a task the watcher's change entry may be sent to the AI to be summed up. Outside a task nothing is sent unless the user asks. These limits hold in every case:

- Nothing happens while the panel is closed, and only on sites the user allowed.
- Only after the user's own click or form send. Never on a timer, and never because the page changed by itself.
- Only the texts that changed. Never a picture, never anything the user typed, and private fields stay hidden.
- When a message can be shown as written, the AI is not asked.
- The panel shows that the helper is following the task, with one button that stops it.
- The text shown before the first send says that the helper also sends what changed after the user's clicks during a task.

Two other options were considered and not chosen: a switch per site ("Tell me what happens after I click"), which adds a setting the person must understand; and sending whenever the panel is open on an allowed site, which sends the most. Because texts after a click can be private, the sensitive-site design was planned before stage 2; the user postponed it for the demo on 15 December 2026.

How a change is shown and said is decided in stage 2's own plan.

### What changes in the code

| Where | Change |
|---|---|
| `extension/manifest.json` | Add Chrome's `tabs` permission. |
| `extension/panel.js`, `extension/panel.html` | Ask Chrome for the site on "Allow and send"; "Stop helping on this site"; "Allow on this site"; keep the conversation record; send the recent entries with each request; "Show it again". |
| `extension/background.js` | Nothing new for access: with the site allowed, the existing page check works without a toolbar click. Mark the error for a page without access, so the panel can offer "Allow on this site". Remove the record of a closed tab. |
| A new small file in `extension/` | The conversation record: create, add an entry, read the recent entries, end. |
| A new small file in `extension/` | Build a lasting description of an item; find it again in a fresh list. |
| `services/common/` contracts, `services/agent/prompts.py` | The optional recent-conversation field on the quick request and on the full request, and one paragraph about using it, added to each prompt only when there is a conversation, so that a first request is asked exactly as before. |

## Approaches considered

### Speed

| Approach | Result |
|---|---|
| **A short text list first, the full request as the fallback** | **Chosen.** About 1.3 seconds in the trial, no wrong items, and the full request still covers what the list cannot. |
| Keep the full request and use a smaller model | Rejected. In the trial Haiku was either slower than Sonnet on the short list or picked wrong items, and the pictures and the debugger bar would stay. |
| Match the user's words to names in the browser, with no AI | Rejected. It fails when the request is in another language or uses other words than the page. In the demo, 3 of the 13 questions were Hebrew on English pages, and others used different words (for example "trip planner" for "Plan a Trip"). |
| Two calls: first the outline, then one section | Rejected. Two calls are slower than one small call. |

### Where the memory lives

| Approach | Result |
|---|---|
| **In the extension; the service remembers nothing** | **Chosen.** The browser is the first to know that the page changed, the record survives a service restart, and a service without memory is simple to host later. |
| In the Agent service, by extending today's stored runs | Rejected. A stored run is tied to one page, is lost on restart, and would force every later request to reach the same server process. |
| No record; send only the last answer | Rejected. Follow-ups, steps and stage 5 all need more than the last answer. |

### How the helper stays

| Approach | Result |
|---|---|
| **Ask once per site; put the page script in when a page loads while the panel is open; see tab addresses so a new site can be offered with one button** | **Chosen.** The user picked per-site access and the `tabs` permission. Nothing runs with the panel closed, and it uses the way scripts are put in today. |
| Ask once per site, without seeing tab addresses: a toolbar click or a keyboard shortcut on every new site | Rejected by the user. No install warning, but one more action on every new site, and the panel cannot name the site. |
| Ask once per site; register a script that loads by itself on allowed sites | Rejected. It would run with the panel closed, and adds a second way of loading scripts. |
| Ask once for all sites at install | Rejected by the user. The helper would be present on sites the user never invited it to. |
| Keep the toolbar click on every page | Rejected. The helper cannot follow a click this way. |

## My calls, not the user's decisions

These are choices made while writing this design. Each can be changed without changing the rest.

- Scripts are put in on page load while the panel is open; no registered script.
- The record is kept in the browser's session storage; at most 20 entries are kept and the last 6 are sent.
- An unusable quick answer falls back to the full request; an unreachable service is shown as an error.
- The quick route is separate from `InspectionWorkflow`.
- The panel keeps its current look until its redesign. It gains three buttons ("Stop helping on this site", "Allow on this site", "Show it again") and one line naming the current task.

## Left to the builder

- Names of the new files, functions, the route and the storage key.
- The largest list size and what is dropped first when a page has more (proposed: 1,200 entries; text that is off screen goes first, from the end of the page).
- The exact prompt wording, tuned on real sites. The trial prompt is the starting point and is included in the build plan.
- Before building on it, the builder checks in Chrome's documentation that a site permission asked from the side panel behaves as described here.

## Order and done-when

Both parts come after stage 1. Part 1 comes first because part 2's requests use the short list.

**Stage 1b, fast answers.** First step: measure how long the short list takes to build on the 7 stage 1 sites, and try `other` on requests that are not find requests. The target for building the list is 1.0 second; up to 1.5 seconds is accepted; above 1.5 seconds on a page, stop and report (the user's limits of 15 December 2026). Done when, on 10 requests across 5 real sites, the right item is highlighted at least 8 times and never a wrong one, half of the requests are highlighted within the agreed target, and no debugger bar appears on the quick path.

**Stage 1c, stay and remember.** Done when, on 5 real sites:
- after the site is allowed once, a conversation of three questions across at least two pages works with no toolbar click;
- a follow-up that only makes sense with the earlier answer is answered correctly on at least 4 of the 5 sites;
- "Show it again" after a reload highlights the same item in at least 8 of 10 tries, and never a different one;
- a move to a site that is not allowed shows "Allow on this site", nothing is read before it is pressed, and the earlier conversation is over (changed 16 December).

Each of the two stages gets its own detailed build plan, written after this design is approved.

## Decided by the user on 14 December 2026

1. **Speed target.** Half of the "Where is it?" requests are highlighted within 3 seconds. This replaces the roadmap's earlier proposal of 6 seconds.
2. **Earlier answers in the panel.** The panel shows only the latest answer and one line naming the task. The helper still remembers the earlier ones.
3. **How long a conversation lasts.** Until "Start new request", closing the tab, or closing the browser.
4. **Site access.** Once per site.
5. **Moving to a new site.** The helper may see tab addresses (Chrome's `tabs` permission), so it can offer the site button by itself ("Allow on this site" since 16 December).
6. **Panel look.** Not part of this work; it will be redesigned later.

## Decided by the user on 16 December 2026

1. **"Show it again" is for the same page only.** It does not need to work between pages.
2. **A new website starts a new conversation, for now.** This also holds when the user goes back to the first website. "Continue here" is removed; "Allow on this site" stays.
