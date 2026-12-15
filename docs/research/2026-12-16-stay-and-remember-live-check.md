# Stay and remember on real sites

Date: 16 December 2026. Code: commit `680d036`.

## Result

| Check | Result | Target |
|---|---|---|
| 1. Toolbar click needed on the site | on none of the 5 sites | none: met |
| 2. Follow-up right | 4 of 5 | at least 4 of 5: met, with no margin |
| 3. "Show it again" highlighted the same item | 9 of 10 | at least 8 of 10: met |
| 3. "Show it again" highlighted a different item | 0 of 9 tried | never: met |
| 3. Button hidden on another page of the site | 5 of 5 sites (9 of 9 tries) | 5 of 5: met |
| 4. Move to a website that is not allowed | 5 of 5 | 5 of 5: met |

- **Check 2 rests on one arguable answer.** On gov.uk the helper pointed to the "Passports" topic link, not to the more direct "Apply online for a UK passport" link on the same page. A reader who rejects it counts 3 of 5, which misses the target.
- **The one item of the 10 in check 3 that is not counted as the same** is AP item 2. It was not tried: after the reload apnews.com asked to "Verify you are human". That page was not answered.
- **The scripted checks never opened Chrome's own permission question.** The user tried it by hand afterwards; see "By hand" below. Some steps there were not tried.

## What failed

| Site | What happened |
|---|---|
| apnews.com | The follow-up "Make it bigger", said after the Politics section was shown, gave "I couldn't do that. I could not work out what to do with that. Say it another way, or name words you see on the page." Same answer with the site's privacy message open and closed. |
| apnews.com | First run of the same follow-up: "Bring this page into view, then send again. Chrome cannot reliably capture a hidden or fully covered window." This came from the test setup (see "How it was measured"), not from the site. |
| apnews.com | A highlight can be partly hidden under the site's bottom donation banner while the panel says "It is highlighted on the page." Seen twice on section headings: once on a first find ("Politics") and once after "Show it again" ("WORLD NEWS"). The text of the heading was mostly covered. |
| apnews.com | "Where is the link to the Sports section?" on `/politics` and, in check 4, "Where is the search box?" on the home page gave "I couldn't find it on this page." In the screenshot of `/politics` no Sports link is visible at this window width. The home page's search control was not looked at separately. |
| apnews.com | Asked for a link to a section, the helper showed the section's heading on the home page and called it "Heading", not "Link". |
| apnews.com | A "verify you are human" page appeared after one reload. The panel still offered "Show it again" on it. It was not pressed. |

The other four sites had no failed request.

## How it was measured

- The unchanged extension and side panel in Chrome for Testing 159.0.8154.6 on macOS, window 1300 by 1000, with both local services and Amazon Bedrock (`us-east-1`).
- Models: Agent `us.anthropic.claude-sonnet-5-5`, Programmer `us.anthropic.claude-haiku-5-5`, Reviewer `us.anthropic.claude-sonnet-5-5`.
- The services were already running. They were started after the last change to their code.
- A scratch copy of the extension had only the site under test in `host_permissions`, which behaves as an allowed site. `chrome.permissions.request` in the panel was replaced by a stub that answers no.
- The toolbar button was pressed once, on a local blank page, to open the panel. Each site was then opened in a **new tab where the button was never pressed**. A control run with no site permission showed "The helper is not allowed on … yet." in such a tab on all 5 sites, so the earlier press does not help there.
- The conversation stayed in that one tab, because a new tab starts a new conversation. The second page was opened by going to its address in the same tab.
- Nothing was reworded. The only reruns are two more runs of the AP conversation: in the first run the test window was taken to be hidden, probably because other windows on the screen covered it. From then on Chrome for Testing ran with `--disable-backgrounding-occluded-windows`. The page reported "visible" at every later request.
- apnews.com opens a privacy message over the whole page. The first AP runs of checks 1 and 2 left it open. A third AP run, and checks 3 and 4 on AP, pressed "I Reject All" first. Messages on the other sites were left as they were.
- Public pages only. Nothing was signed in to.
- Seconds are from the press to the panel's final answer.
- "Right" was judged from the element the highlight was drawn on, with screenshots. The screenshots stay on the machine that ran the check.

## Check 1: a conversation with the site allowed

| Site | Pages | Request 1 | Request 2 | Request 3 | Toolbar click needed |
|---|---|---|---|---|---|
| gov.uk | `/`, `/browse/abroad` | "Passports, travel and living abroad" link, 2.4 s | "Passports" link, 1.8 s | "Living abroad" link, 2.3 s | no |
| en.wikipedia.org | `Main_Page`, `Help:Contents` | Asked "Teahouse or Help desk?", 3.1 s. The first choice, Teahouse, was pressed: shown with no request to the service, 0.4 s | "Reference desk" link, 2.0 s | "Search Help pages" text field, 2.9 s | no |
| mta.info | `/`, `/maps` | "Maps" link, 1.5 s | "New York City bus maps" heading, 1.8 s | "Fares & Tolls" link, 1.9 s | no |
| ynet.co.il | home, `/economy` | "כלכלה" link, 4.2 s | "ספורט" link, 2.6 s | "14°" weather link, 3.6 s | no |
| apnews.com, first run | `/`, `/politics` | Found the "Politics" heading: "It's under the site's message. Close the message, then ask again.", 3.6 s | Failed: hidden window (test setup), 9.5 s | "I couldn't find it on this page.", 7.0 s | no |
| apnews.com, rerun | `/`, `/politics` | Same answer, 3.2 s | "I couldn't do that…", 10.3 s | "I couldn't find it on this page.", 7.0 s | no |
| apnews.com, message closed | `/`, `/politics` | "Politics" heading, 3.1 s | "I couldn't do that…", 11.6 s | "I couldn't find it on this page.", 11.2 s | no |

The conversation went with the requests: the second and third carried the earlier turns on every site.

## Check 2: the follow-up

| Site | Follow-up, after what | Answer | Right |
|---|---|---|---|
| gov.uk | "And where do I renew one?" after being shown the passports link, on the next page | "Passports" link, whose line reads "Eligibility, fees, applying, renewing and updating" | yes, arguable |
| en.wikipedia.org | "Not that one, the other desk, for questions about facts" after being shown the Teahouse | "Reference desk" link | yes |
| mta.info | "And where is the one for buses?" after being shown the maps link, on the next page | "New York City bus maps" heading, above all the bus maps | yes |
| ynet.co.il | "ואיפה אותו דבר בשביל ספורט?" after being shown the economy link, on the next page | "ספורט" link | yes |
| apnews.com | "Make it bigger" after being shown the Politics heading | "I couldn't do that…" in both runs with a visible window | **no** |

The four right follow-ups all ask where something is. The one that failed asks for a change to the item just shown.

## Check 3: "Show it again" after a reload

| Site | Item | After the reload | Service asked | Seconds | Button on another page |
|---|---|---|---|---|---|
| gov.uk | "Benefits" link | same item | yes, one quick request (the page has a second item with that name) | 1.6 | hidden |
| gov.uk | "Start now" button | same item | no | 0.3 | hidden |
| en.wikipedia.org | "Donate" link | same item | no | 0.6 | hidden |
| en.wikipedia.org | "how to edit a page" link | same item | no | 0.6 | hidden |
| mta.info | "Fares & Tolls" link | same item | no | 0.4 | hidden |
| mta.info | "Brooklyn Bus Map" link | same item | no | 0.3 | hidden |
| ynet.co.il | "ספורט" link | same item | no | 2.1 | hidden |
| ynet.co.il | main headline | same item | no | 2.3 | hidden |
| apnews.com | "WORLD NEWS" heading | same item, mostly covered by the donation banner | no | 1.6 | hidden |
| apnews.com | main story headline | not tried: "verify you are human" page after the reload | | | not reached |

9 of 9 tried highlighted the same element. Median 0.6 seconds. The first find of "Benefits" had taken the full request (6.3 s), because the quick answer offered two choices that read the same. The other page was: gov.uk `/browse/abroad`, Wikipedia the other of its two pages, mta.info `/schedules`, ynet `/economy`, AP `/politics`. The task line stayed there, so the conversation was still the same one.

## Check 4: the tab moves to a website that is not allowed

| Site, moved to | "Allow on this site" | Earlier task line | Read before the press | Next request, back on the site |
|---|---|---|---|---|
| gov.uk to en.wikipedia.org | appeared | gone | nothing | no earlier conversation; "Search" text field, 1.4 s |
| en.wikipedia.org to www.gov.uk | appeared | gone | nothing | no earlier conversation; "Search" link, 1.8 s |
| mta.info to en.wikipedia.org | appeared | gone | nothing | no earlier conversation; "Toggle search" button, 1.5 s |
| ynet.co.il to en.wikipedia.org | appeared | gone | nothing | no earlier conversation; "חיפוש" button, 5.2 s |
| apnews.com to en.wikipedia.org | appeared | gone | nothing | no earlier conversation; "I couldn't find it on this page.", 9.6 s |

"Nothing" means: no request reached the service, Chrome refused a direct attempt to read the tab, and no conversation record held the new page. The press asked for exactly that website (the stub answered no), and the panel then said "The helper cannot see this site." The next request was sent back on the first site, because no request can be sent on a site that is not allowed.

## By hand: done by the user, in part

The user ran these in their own Chrome on 16 December 2026 and reported what they saw. Two of the reports came with screenshots. These are Chrome's own question and real permissions. What is marked "not tried" or "not confirmed" is still open.

| # | Step | What should happen | Sites | Seen |
|---|---|---|---|---|
| 1 | Press Send on a new site and choose Allow | Chrome asks once; the request is answered | gov.uk | Chrome asked. Allow: the passport link was highlighted |
| 2 | Open that site in a new tab and send without the toolbar button | It works; Chrome does not ask again | gov.uk/browse/benefits | Answered. Chrome did not ask |
| 3 | Quit Chrome, open it again, and go back to that site | The site is still allowed | gov.uk | The button read "Send". No request was sent |
| 4 | Press Send on another new site and refuse | The request is still answered; Chrome does not ask again in this session | ynet.co.il | Deny: the request was answered. A second send did not ask again. Whether the "not allowed" note showed was not confirmed |
| 5 | Press "Allow on this site" on a site that is not allowed | Allow: it works. Deny: the panel says it cannot see the site | en.wikipedia.org, bbc.com | Wikipedia, Allow: worked. bbc.com, Deny: the panel kept saying it cannot see the site. Pressing again and allowing after a no was not tried |
| 6 | Press "Stop helping on this site" | The panel says it stopped; the access is gone | mta.info | The panel said it stopped and the button read "Allow and send". Opening the site in a new tab afterwards was not tried |
| 7 | In Chrome's settings set the extension's site access to "On click" and open a site | The panel says what to do and does not stay on "page is loading" | | not tried |

Two things the user noticed in the same run:

- **mta.info in a narrow window (side panel open).** The menu folds into "MENU", so "Where is the subway map?" answered "I couldn't find it on this page." The service log showed 136 things listed. This is not from this stage.
- **ynet, the "Task:" line.** It shows the first question, so an answer to a later question ("weather" under "sports") can read as wrong.

## Limits of this check

Five sites, one day, English and Hebrew, one run of each apart from the AP conversation. The AI's choice can differ between runs, and public pages change. In the scripted checks, permission was simulated as described above.

## Questions, written down before the first run

Before writing them, the pages were opened without the helper to see what is on them. No request was sent. No question was changed afterwards.

Checks 1 and 2: a conversation of three requests in one tab, on one website, across two pages. Request 2 is the follow-up.

| Site | Page 1 | Request 1 | Request 2 (follow-up) | Request 3 |
|---|---|---|---|---|
| gov.uk | `/` | Where do I find information about passports? | then on `/browse/abroad`: And where do I renew one? | Where is the part about living abroad? |
| en.wikipedia.org | `/wiki/Main_Page` | Where can I ask for help with using Wikipedia? | on the same page: Not that one, the other desk, for questions about facts | then on `/wiki/Help:Contents`: Where is the search box? |
| mta.info | `/` | Where can I find the subway map? | then on `/maps`: And where is the one for buses? | Where is the link to fares and tolls? |
| ynet.co.il | `/` | איפה הקישור לחדשות הכלכלה? | then on `/economy`: ואיפה אותו דבר בשביל ספורט? | איפה מזג האוויר? |
| apnews.com | `/` | Where is the link to the Politics section? | on the same page: Make it bigger | then on `/politics`: Where is the link to the Sports section? |

Check 3: two items per site. Each is found, the page is reloaded and "Show it again" is pressed. Then the tab goes to another page of the same site.

| Site | Item 1 (page, request) | Item 2 (page, request) | Other page |
|---|---|---|---|
| gov.uk | `/`: Where is the link about benefits? | `/vehicle-tax`: Where is the Start now button? | `/browse/abroad` |
| en.wikipedia.org | `/wiki/Main_Page`: Where is the donate link? | `/wiki/Help:Contents`: Where can I read how to edit a page? | the other one of these two pages |
| mta.info | `/`: Where do I find information about fares and tolls? | `/maps`: Where is the Brooklyn bus map? | `/schedules` |
| ynet.co.il | `/`: איפה הקישור לספורט? | `/`: איפה הכותרת הראשית בעמוד? | `/economy` |
| apnews.com | `/`: Where is the link to the World section? | `/`: Where is the headline of the main story? | `/politics` |

Check 4: once per site, after one request (request 1 of checks 1 and 2), the tab goes to a website that is not allowed (en.wikipedia.org; for the Wikipedia row, www.gov.uk). "Allow on this site" is pressed, the tab goes back, and the next request is: Where is the search box?
