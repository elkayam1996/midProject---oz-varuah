# Web barriers blind screen-reader users still face (as of December 2026), with emphasis on barriers a better screen reader cannot fix

Scope note: All figures are labelled with the year the data was collected or published. "SR" = screen reader; "BLV" = blind and low vision. Where a figure comes from a search-result summary or a secondary source rather than a page I read directly, that is flagged. Relevance notes for the planned product (Chrome extension + AI backend that relabels elements, injects ARIA and scripts, describes screens, and reapplies saved fixes) are kept to the Inferences sections.

---

## 1. WebAIM Screen Reader User Survey: what users rank as most problematic, how they navigate, mobile vs desktop, perceived progress, AI and overlays

### Takeaway
The newest edition is **Survey #11 (fieldwork July–August 2026, n=1,780)**. It **did not repeat the "problematic items" question**, so the latest ranking is still **Survey #10 (Dec 2023–Jan 2024)**. In that ranking CAPTCHA was first "by a notable margin," followed by misbehaving interactive widgets, links or buttons that don't make sense, and unexpected screen changes. WebAIM says the order has been "largely unchanged over the last 14 years." Users strongly attribute the problem to websites rather than to their screen readers: 83.9% said better websites would matter more than better assistive technology (2026), while about 95% are satisfied with their own screen reader. Perceived progress is getting worse: 22.9% said the web became *less* accessible in the past year (2026), up from 18.6% (2024). In 2026, 91.8% reported using AI in at least one listed way, mostly for image descriptions.

### Cited Findings

**Problematic items (Survey #10, Dec 2023–Jan 2024; the latest edition to ask)**
- Method: respondents picked their most, second-most and third-most problematic items, and the picks were weighted. In order: (1) CAPTCHA; (2) "Interactive elements like menus, tabs, and dialogs do not behave as expected"; (3) "Links or buttons that do not make sense"; (4) "Screens or parts of screens that change unexpectedly"; (5) "Lack of keyboard accessibility"; (6) "Images with missing or improper descriptions (alt text)"; (7) "Complex or difficult forms"; (8) "Missing or improper headings"; (9) "Too many links or navigation items"; (10) "Complex data tables"; (11) "Inaccessible or missing search functionality"; (12) lack of skip links — [WebAIM SR Survey #10](https://webaim.org/projects/screenreadersurvey10/)
- "The order and indicated difficulty for the items in this list are largely unchanged over the last 14 years." "CAPTCHA remains the most (by a notable margin) problematic item." Respondents with disabilities were "twice as likely to rank CAPTCHA as a problematic item" as respondents without — [WebAIM SR Survey #10](https://webaim.org/projects/screenreadersurvey10/)
- The page text gives **only ordinal ranks, with no numeric scores or percentages per item**. An independent commentator also found only the ranking and noted that low contrast is absent from the list, "perhaps because the majority of participants are unaffected" — [Adrian Roselli, Feb 2024](https://adrianroselli.com/2024/02/my-webaim-10th-sr-user-survey-takeaways.html)
- Survey #11 (2026) has no problematic-items, CAPTCHA or overlay question. Its sections run from Demographics through PDF/Word document issues to AI Usage — [WebAIM SR Survey #11](https://webaim.org/projects/screenreadersurvey11/)

**Sample (Survey #11, 2026)**
- n=1,780 valid responses, collected July–August 2026. 94.8% use a screen reader because of a disability. 83.2% report blindness (up from 76.6% in 2024) and 18.0% low vision. Windows is the primary OS for 90.7% — [WebAIM #11](https://webaim.org/projects/screenreadersurvey11/); [WebAIM #10](https://webaim.org/projects/screenreadersurvey10/)
- Primary desktop screen reader in 2026: JAWS 55.0%, NVDA 32.9%, VoiceOver 6.5% (2024: JAWS 40.5%, NVDA 37.7%, VoiceOver 9.7%). WebAIM notes the sample is not controlled — [WebAIM #11](https://webaim.org/projects/screenreadersurvey11/)
- Satisfaction with one's primary screen reader in 2026: very satisfied 66.3%, somewhat satisfied 28.8%, slightly satisfied 4.1%, not satisfied 0.8%. In 2024 the figures were 63.8%, 31.4%, 3.7% and 1.2% — [WebAIM #11](https://webaim.org/projects/screenreadersurvey11/); [WebAIM #10](https://webaim.org/projects/screenreadersurvey10/)

**Better websites vs. better assistive technology (trend)**
- "Better (more accessible) web sites": 83.9% in 2026, 85.9% in 2024, 85.3% in 2021 and 68.6% in 2009. "Better assistive technology": 16.1% in 2026. Users who were slightly or not satisfied with their screen reader chose better AT 29.8% of the time, versus 15.2% of satisfied users — [WebAIM #11](https://webaim.org/projects/screenreadersurvey11/)

**Perceived progress over the previous year (trend)**
- 2021: more accessible 39.3%, unchanged 42.3%, less accessible 18.5% — [WebAIM #9](https://webaim.org/projects/screenreadersurvey9/)
- 2024: 34.6% / 46.8% / 18.6% — [WebAIM #10](https://webaim.org/projects/screenreadersurvey10/)
- 2026: 32.2% / 44.9% / 22.9%. WebAIM: "Perception of the state of web accessibility decreased slightly from 2021 to 2024 and again from 2024 to 2026." Among respondents with disabilities, only 31.8% said "more accessible," against 41% of those without — [WebAIM #11](https://webaim.org/projects/screenreadersurvey11/)

**How users find information (first strategy on a lengthy page)**
- 2026: headings 67.8%, Find feature 12.5%, reading through 9.7%, links 6.7%, landmarks 3.4% — [WebAIM #11](https://webaim.org/projects/screenreadersurvey11/)
- 2024: headings 71.6%, find 13.6%, reading 6.4%, links 4.8%, landmarks 3.7% — [WebAIM #10](https://webaim.org/projects/screenreadersurvey10/)
- 2021: headings 67.7%, find 13.9%, reading 8.1%, links 7.1%, landmarks 3.2% — [WebAIM #9](https://webaim.org/projects/screenreadersurvey9/)
- Frequent landmark use ("whenever available" or "often"): 43.8% in 2014, 25.6% in 2021, 31.8% in 2024 and 28.3% in 2026 — [WebAIM #9](https://webaim.org/projects/screenreadersurvey9/); [WebAIM #11](https://webaim.org/projects/screenreadersurvey11/)
- Heading levels rated very or somewhat useful: 88.3% (2026). Skip links used "always" or "often": 37.7% (2026), up from 31.2% (2021) — [WebAIM #11](https://webaim.org/projects/screenreadersurvey11/)

**Mobile vs. desktop**
- 2026: desktop/laptop used most by 42.6%, both about equally by 49.0%, mobile used most by 8.3%. WebAIM reports "little change over 7 years." 91.8% use a screen reader on mobile (93.4% of respondents with disabilities). iOS is the primary mobile platform for 73.3%, Android for 24.0% — [WebAIM #11](https://webaim.org/projects/screenreadersurvey11/)
- Preference for a mobile app over the website for common tasks: 46% (2017), 50.8% (2019), 51.8% (2021), 58% (2024), 54.8% (2026) — [WebAIM #9](https://webaim.org/projects/screenreadersurvey9/); [WebAIM #10](https://webaim.org/projects/screenreadersurvey10/); [WebAIM #11](https://webaim.org/projects/screenreadersurvey11/)

**Documents**
- 85.6% (2026) said PDFs are "very" or "somewhat likely" to pose significant accessibility issues, up from 75.1% in 2019. Advanced users flagged PDF issues more often than beginners. Word documents: 31.1% — [WebAIM #11](https://webaim.org/projects/screenreadersurvey11/)

**AI use (first asked in 2026)**
- Question: "In what ways do you commonly use AI to improve your online experience?" (multiple answers allowed). Image descriptions/alt text 60.1%; in-depth analysis or description of complex images 49.7%; **guidance in performing an online task 40.6%**; summaries of webpages or documents 37.1%; text or other alternatives for multimedia 28.7%; accessibility evaluations of content 19.5%; audio alternatives of text 17.9%; other 16.3%. "Only 8.2% of respondents did not indicate usage of AI in any of these ways." — [WebAIM #11](https://webaim.org/projects/screenreadersurvey11/)

**Contacting site owners (2024)**
- Never 21.7%; not very often 44.3%; somewhat often 24.8%; very often 9.2% — [WebAIM #10](https://webaim.org/projects/screenreadersurvey10/)

### Inferences
- The top five WebAIM problem items are all properties of site code or site design: a CAPTCHA challenge, widget behaviour, link or button names, update announcements and keyboard operability. None is a gap in the screen reader's own features. The 95% satisfaction figure and the stable 84–86% "better websites" preference point the same way.
- "Guidance in performing an online task" (40.6%) and "summaries of webpages" (37.1%) map directly onto the extension's "describe the screen" and "find and activate the control" features. Users already do this with AI, probably through general-purpose tools such as chatbots and Be My AI.
- Because #11 dropped the problem ranking, any claim about "2026 rankings" would be wrong. The latest ranking is from data collected Dec 2023–Jan 2024.
- The shift in the 2026 sample (more blind respondents, more JAWS, more Windows) means trend comparisons between 2024 and 2026 should be made with caution.

### Gaps
- WebAIM does not publish per-item numeric scores for the problematic-items ranking in its page text. I found no source with numbers.
- No WebAIM screen-reader-user survey asks about accessibility overlays (#9, #10 and #11 checked). I believe WebAIM practitioner surveys have asked about overlays, but I did not verify this.
- WebAIM did not ask about trust in AI accuracy, AI agents or chatbots beyond the usage list.

---

## 2. WebAIM Million: how common detectable errors are on home pages, and the trend

### Takeaway
In the **2026 WebAIM Million (data from February 2026)**, **95.9% of the top 1,000,000 home pages had detectable WCAG 2 failures**, with **56.1 errors per page on average**. This reverses six years of slow improvement: the 2025 figures were 94.8% and 51. Six error types make up 96% of all errors: low contrast, missing alt text, missing form labels, empty links, empty buttons and missing document language. The same types have dominated for seven years. Pages are getting more complex (1,437 elements per page) and use more ARIA, and pages that use ARIA average more errors.

### Cited Findings
- 2026: 95.9% of home pages had detected WCAG 2 failures (2025: 94.8%; 2019: 97.8%). Average errors per page were 56.1, up 10.1% from 51 in 2025 (2024: 56.8). Over 56 million errors in total. Only 20.5% of pages had 5 or fewer errors. The failure rate "had been improving for six years before reversing in 2026" — [WebAIM Million 2026](https://webaim.org/projects/million/)
- Most common failures, share of home pages in 2026 (2025 in brackets): low-contrast text 83.9% (79.1%); missing alt text 53.1% (55.5%); missing form input labels 51.0% (48.2%); empty links 46.3% (45.4%); empty buttons 30.6% (29.6%); missing document language 13.5% (15.8%). Together these account for 96% of detected errors — [WebAIM Million 2026](https://webaim.org/projects/million/)
- Images: 66.6 images per page. 16.2% of images lacked alt text (about 10.8 per page; 18.5% in 2025). **45% of images missing alt text were links**, and about one in four linked images lacked alt text. 10.8% of images that did have alt text had questionable or repetitive alt text, such as "image," file names, or text duplicating nearby content — [WebAIM Million 2026](https://webaim.org/projects/million/)
- Forms: 6.9 inputs per page (up 36% in three years). **33.1% of inputs were not properly labelled** — [WebAIM Million 2026](https://webaim.org/projects/million/)
- Headings: about 29.9 per page. 41.8% of pages skipped heading levels, 18.1% had more than one h1, and 7.5% had no headings — [WebAIM Million 2026](https://webaim.org/projects/million/)
- Landmarks: 84.3% of pages had at least one landmark, but only 46.1% had a `main` landmark. 17.1% had a skip link, and about one in ten of those was broken — [WebAIM Million 2026](https://webaim.org/projects/million/)
- Links: 15.2% of pages had ambiguous link text, averaging 5.3 instances (23.2% in 2020) — [WebAIM Million 2026](https://webaim.org/projects/million/)
- Complexity and ARIA: 1,437 elements per page (2019: 782). 3.9% of elements had a detected error. ARIA attributes averaged over 133 per page, about six times the 2019 level. 82.7% of pages used ARIA. **Pages with ARIA averaged 59.1 errors vs. 42 without.** `role="button"` averaged 4.8 per page and `tabindex` 30.4 per page. 5.7% of pages had an ARIA menu, and **22% of those introduced barriers** — [WebAIM Million 2026](https://webaim.org/projects/million/)
- Correlates: pages with reCAPTCHA averaged 7.7 more errors, and pages with YouTube embeds 9.4 more. Ads were among the strongest predictors of errors. Government sites were the best category (42.4 errors) and .gov the best TLD (18.5). English-language pages averaged 46.0 errors. WebAIM attributes the rise partly to "automated or AI-assisted coding practices" and to dependence on frameworks, though it did not measure AI-generated code directly — [WebAIM Million 2026](https://webaim.org/projects/million/)

### Inferences
- Four of the six dominant error types (missing alt, missing labels, empty links, empty buttons) mean that **the accessible name is absent from the DOM**. A screen reader can only announce "button," "link," or a file name. These are also the errors an AI with a screenshot plus a DOM map can most plausibly repair, by inferring the name from the visual icon, nearby text or the link target. On a typical home page the volume is large: about 10.8 unlabelled images and about a third of form fields unlabelled.
- The rising use of ARIA and custom widgets, together with the 22% barrier rate for ARIA menus, matches users' #2 complaint about widgets that "do not behave as expected." Fixing behaviour (key handling, focus management) is harder than fixing names and requires injected event listeners, which the extension already supports.
- Low contrast (83.9% of pages) mostly affects low-vision rather than blind users. That is consistent with it being absent from the screen-reader users' ranking.
- These are automated detections on home pages only. They undercount barriers deeper in user flows such as checkout, forms and dialogs.

### Gaps
- The WebAIM Million measures only automatically detectable issues on home pages. It says nothing about widget behaviour, focus management, dynamic announcements, or task flows.
- The fetched page did not give exact failure rates for 2020–2024 (only the 2019, 2025 and 2026 rates).

---

## 3. Peer-reviewed and other task-based evidence: what blind users struggle with in real tasks, with failure rates and time costs

### Takeaway
Task studies consistently show **2–4.5× longer task times and substantially lower success rates** for blind screen-reader users than for sighted users. Examples: data visualizations, 211% more time and 61% lower accuracy (2021); desktop tasks, 2.28× longer (2026); Google search subtasks, 2.2–4.5× longer (2007); online job applications, 55.6% success (2023). The problems cluster in a few areas: CAPTCHA, dynamic or unannounced updates (which users tend to avoid entirely), custom widgets and missing feedback after an action, unclear link and button purpose, forms, PDFs and charts, and "finding things." The landmark CHI 2012 study found that **only about half of blind users' problems were even covered by WCAG 2.0**, and that sites implementing the WCAG technique for link purpose still left users confused about where links lead.

### Cited Findings

**Historical baselines**
- *Lazar et al. 2007, "What Frustrates Screen Reader Users on the Web: A Study of 100 Blind Users" (IJHCI 22:3).* 100 blind users kept time diaries. Participants lost about **30.4% of their computer time to frustrating situations**. They tended to keep trying rather than give up — [abstract via Scilit](https://www.scilit.net/publications/a08181204217186d5dcc10651a8baabf)
- *Power, Freire, Petrie & Swallow, CHI 2012, "Guidelines are Only Half of the Story."* 32 blind users worked through tasks on 16 websites and hit **1,383 problem instances, a mean of 86.4 per website**. Only **50.4% of user problems were covered by WCAG 2.0 success criteria**; the discussion section says 49.6%, a small internal inconsistency. Where a relevant SC existed, sites had implemented it for only 16.7% of problems. Meeting WCAG 2.0 Level A did **not** significantly reduce the number of user problems — [Power et al. 2012 PDF](https://www.firah.org/upload/notices3/2012/2207676-2207736.pdf); [DOI](https://www.doi.org/10.1145/2207676.2207736)
  - Problem categories *not covered* by WCAG 2.0, with counts: "content found in pages where not expected" 99; "content not found in pages where expected" 88; pages too slow to load 27; "no alternative to document format (e.g. PDF)" 17; information architecture too complex 15; broken links 10. — [Power et al. 2012](https://www.firah.org/upload/notices3/2012/2207676-2207736.pdf)
  - Other large categories, with the share covered by WCAG 2.0 in brackets: **"no/insufficient feedback to inform that action has had an effect" 72 (68.1%)**; "irrelevant content before task content" 86 (45.3%); "users cannot make sense of content" 65 (67.6%); **"functionality does not work (as expected)" 50 (26.0%)**; "expected functionality not present" 29 (34.5%); organisation inconsistent with web conventions 39 (35.9%) — [Power et al. 2012](https://www.firah.org/upload/notices3/2012/2207676-2207736.pdf)
  - "Link destination not clear" accounted for 117 problems (8.5% of all). In **35.0% of these the site had correctly implemented SC 2.4.4 (link purpose)** and users were still confused — [Power et al. 2012](https://www.firah.org/upload/notices3/2012/2207676-2207736.pdf)
  - Critics, including WCAG Working Group reviewers and a WebAIM list thread, argued that several uncovered categories are usability issues outside WCAG's scope, and one reviewer questioned the methodology — [W3C WCAG WG review](https://www.w3.org/WAI/GL/wiki/Review:_Guidelines_are_only_half_of_the_story)
- *Bigham et al., ASSETS 2007, "WebinSitu."* 10 blind and 10 sighted users were observed remotely in natural browsing for one week. Blind vs. sighted mean time to issue a Google query was **74.66 s vs. 34.54 s**, and to choose a result **155.06 s vs. 34.81 s**. Leaving a comment took 104.60 s vs. 68.74 s. Blind users "probed" (followed a link and came back) more: 0.34 vs. 0.12 probes per page. **Blind users interacted with only 0.04 dynamically introduced or altered elements per page vs. 0.77 for sighted users, and the pages they visited had 1.44 dynamic changes vs. 21.65.** The authors concluded that blind users "generally avoided dynamic content altogether." Blind users clicked 5.60% of the skip links they encountered. Only 41.73% of pages with inputs had at least one `<label>` — [WebinSitu paper](https://webinsight.cs.washington.edu/papers/webinsitu.pdf)

**Recent studies (2021–2026)**
- *Mohanbabu et al., "A11y-CUA Dataset," CHI 2026.* 8 sighted and 8 BLV users did 60 everyday computer tasks. **BLV users took 2.28× longer (211.18 s vs. 92.35 s average). Success was about 85% for BLV users (reported variously as 84.6–86.9%) vs. 99.16% for sighted users.** No BLV participant completed a screen-recording task that required unfamiliar keyboard shortcuts, while all 8 sighted users completed it with drag-and-drop. Switching apps reset focus and landmarks, so BLV users had to rebuild context. A computer-use AI agent succeeded on 78.3% of tasks by default but only 41.67% when restricted to keyboard-only operation — [arXiv HTML](https://arxiv.org/html/2602.09310v1); [abstract](https://arxiv.org/abs/2602.09310)
- *Sharif et al., ASSETS 2021 (data visualizations).* 36 screen-reader and 36 non-screen-reader users. Screen-reader users were **61.48% less accurate and spent 210.96% more time** extracting information from online charts. In interviews, **33% of 27 sample visualizations were undiscoverable** by screen readers. Source: abstract as reported in search results; I did not read the full text — [Sharif et al. 2021 PDF](https://faculty.washington.edu/wobbrock/pubs/assets-21.01.pdf)
- *Bigham & Cavender, CHI 2009 (CAPTCHA).* **89 blind participants solved 10 popular audio CAPTCHAs only 43% of the time.** An interface optimized for non-visual use raised success by 59% without changing the CAPTCHAs. Prior work cited: 6 blind users had 46% success on reCAPTCHA audio — [Bigham & Cavender 2009](https://www.cs.cmu.edu/~jbigham/pubs/pdfs/2009/audio-captchas.pdf). A later paper (SOUPS 2020) cites audio CAPTCHAs as taking about 51 s with about 50% success — [Fanelle et al. 2020](https://www.usenix.net/system/files/soups2020-fanelle_0.pdf)
- *Reuschel et al. 2023 (AFB), online job applications at 30 Fortune 500 companies.* 3 blind testers used NVDA+Chrome, JAWS+Chrome and VoiceOver+Safari, for 90 sessions. **Only 50/90 attempts succeeded (55.6%).** 76.7% of applications had at least one critical issue for at least one screen reader/browser pair. **Only 23.3% could be completed independently by all three testers.** 694 issues were recorded, 73 of them critical. Average time was **46 minutes** (range 20 min to 2 h 15 min). Earlier comparable studies found 28.1% (2011) and 25% (2005) success, with different methods. Screen-reader-specific site features made things *worse* about a third of the time — [AFB AccessWorld, Spring 2024](https://afb.org/aw/spring2024/job-applications-research-accessibility)
- *Wang et al., CHI 2021, "Revamp" (online shopping).* A formative study with 20 participants found "significant barriers on online shopping websites due to inadequate image descriptions and screen readers' inability to filter out a large amount of information on a product page." The evaluation had 8 BLV users — [arXiv](https://arxiv.org/abs/2102.00576)
- *Yu et al., arXiv 2025, LLM-restructured HTML for screen reader navigation.* A Chrome extension sent page HTML to GPT-4o to fix heading structure, ordering and labels; 15 screen-reader users tested it on a shopping site. Finding the product description was significantly faster with restructured HTML (Friedman χ²(2)=30.00, p<0.001). Mean browsing-experience rating was 5 (full regeneration) and 4.57 (tags-only) vs. 3.14 for the original. Risks: **the LLM sometimes dropped content (e.g., product links on Amazon search pages), which had to be reinserted programmatically.** Semantic similarity fell to about 91.6% on Nordstrom — [arXiv 2502.18701v2](https://arxiv.org/html/2502.18701v2)
- *Kanchi, So & Gajos, arXiv Sept 2026, "Coral" (dynamic UIs).* 11 BLV interviewees and an 8-user evaluation. BLV users build mental models of UIs through incremental screen reader interaction, which is "time-consuming and cognitively demanding," and modern interfaces "may not convey dynamic content accessibly." According to a search summary of the HTML version, *silent* updates left participants unaware the interface had changed at all, while *disruptive* updates interrupted their flow. With a browser extension narrating "gists" of state changes, participants reported spending less time verifying the outcomes of their actions — [arXiv abstract](https://arxiv.org/abs/2609.22799); [HTML](https://arxiv.org/html/2609.22799v1)
- *TIMESTUMP, ICSE 2025 (mobile apps, not web).* When a live-region attribute is absent, dynamic changes "remain unknown to screen reader users." Validated with 15 user studies with blind participants — [TIMESTUMP paper](https://seal.ics.uci.edu/projects/timestump/2025_ICSE_TIMESTUMP.pdf)
- *Adnin & Das, ASSETS 2024 (generative AI).* 19 blind interviewees use ChatGPT, Copilot, Gemini, Claude and Be My AI in everyday life and work around "accessibility issues, inaccuracies, hallucinations, and idiosyncrasies," often with flawed mental models of how the tools work — [paper PDF](https://maitraye.github.io/files/papers/BLV_GenAI_ASSETS24.pdf)
- *Kodandaram et al., CHI 2026 (support needs).* 14 blind interviewees. GenAI tools gave "verbose or fragmented guidance, fabricated information, and contradictory suggestions," which raised users' need to verify answers. Accessibility forums were cluttered and fragmented — [arXiv 2602.18623](https://arxiv.org/abs/2602.18623)

**Forms and error messages (weak evidence base)**
- A practitioner study (UXPA 2023 poster; 5 blind participants per study) reported qualitative findings such as participants asking "Did anything happen?" when an error appeared silently. This comes from a search summary; I did not read the poster — [UXPA 2023 poster](https://www.slideshare.net/UXPA/uxpa-2023-poster-5-key-findings-from-moderated-accessibility-testing-with-screenreader-users)
- Power et al.'s "no/insufficient feedback that an action has had an effect" category (72 problems) is the closest peer-reviewed quantification of the "silent error or silent update" problem — [Power et al. 2012](https://www.firah.org/upload/notices3/2012/2207676-2207736.pdf)

**Banking and government**
- *Banking on Rights (Pakistan; Internet Society blog, 15 July 2026).* 120 BLV respondents plus 18 interviews. About 17% (mostly low-vision) could use an ATM without help. **Fewer than half could fully operate their bank's mobile app independently**, and only a quarter rated their app truly accessible. Barriers included unlabelled buttons, authentication screens that screen readers could not navigate, and "visual CAPTCHAs that no blind user could solve alone." Relying on helpers exposed PINs, balances and spending — [Internet Society](https://www.internetsociety.org/?p=250823)
- *AFB diary study (Nov 2023).* **"People who used government websites lost 68 minutes for each accessibility barrier."** — [AFB Barriers to Digital Inclusion 2](https://afb.org/node/18526)
- USAGov (2024) usability sessions included 10 legally blind screen-reader users. The post says most participants interacted successfully but reports no rates — [USAGov blog](https://www.usa.gov/blog/2024/07/designing-for-people-with-disabilities)

### Inferences
- Across eras and methods the gap is consistently about 2× to 4.5× in time. The time gap is largest for *skimming and choosing* tasks (search results: 4.5×), which points to orientation and efficiency rather than hard blockers.
- Dynamic content is a doubly hidden problem. Users avoid it (WebinSitu), so they may not report it as often as they experience it. It ranks #4 in WebAIM, and the Coral work says silent updates leave users unaware anything changed. An extension that can only act 30 s to 4 min after a request cannot announce updates in real time *unless* a saved fix injects `aria-live` or focus management that then runs without the AI. This argues for the planned "save and reapply" feature as the main delivery path for dynamic-content fixes.
- Power et al. show that even "correct" fixes, such as the WCAG link-purpose technique, often fail users. A label generated by AI must actually help the user understand the destination or effect, not just satisfy a checker. User verification (preview and Undo) matters.
- The Yu et al. study is the closest analogue to this product (an extension that rewrites DOM structure with an LLM). Users rated it strongly positive and were faster, **but the LLM dropped content**. That supports the product's choice to make targeted edits with automated and AI review rather than regenerate whole pages.
- The job-application data (46 minutes average, 55.6% success, multi-page forms) shows where a "find, verify, and activate the right control" capability has real value: long, high-stakes form flows.

### Gaps
- I found no 2023–2026 controlled study measuring blind users' task success on **web form error recovery**, **date pickers or comboboxes** specifically, **online checkout**, or **data tables**. Only older or practitioner evidence turned up.
- I could not verify the full Lazar 2007 list of top frustration causes from the paper's text. It is often cited from memory as starting with confusing page layout and screen reader/application conflicts, but this is unconfirmed here.
- Search snippets claimed one e-commerce study found blind users took "30.4% longer" than sighted users and another "4.5 times longer." I could not trace either to a primary peer-reviewed source, so they are excluded.
- Sharif et al. 2021 numbers come from the abstract only. I did not read the full PDF.
- Coral (Sept 2026) and Yu et al. (2025) are arXiv preprints with no peer-reviewed venue listed.

---

## 4. Which barriers come from site code or visual-only information (no screen reader can fix them), and which are about efficiency or orientation

### Takeaway
Most of the top-ranked barriers are **information or behaviour that is absent from what the site exposes to assistive technology**: no accessible name, information only in pixels, widgets without keyboard or focus logic, updates without announcements, CAPTCHA by design. No screen reader can recover information that is not in the accessibility tree. These are "site-code" barriers, and only the site or an intermediary that rewrites the page can fix them. A second group concerns **efficiency and orientation**: sequential audio access, clutter, content not where expected, and building a mental model of the page. These persist even on technically compliant sites. WCAG largely does not cover them (Power et al.: about half of user problems fall outside WCAG), and users increasingly turn to AI summaries and guidance for them (WebAIM 2026).

### Cited Findings

**A. Site code or visual-only information. A better screen reader cannot fix these, because the data or behaviour is missing from the DOM and accessibility tree:**
- **CAPTCHA:** #1 problem (2024). It is visual by design, and the audio alternatives fail about half the time: 43% success for 89 blind users (2009) and about 50% success in about 51 s (as cited in 2020) — [WebAIM #10](https://webaim.org/projects/screenreadersurvey10/); [Bigham & Cavender 2009](https://www.cs.cmu.edu/~jbigham/pubs/pdfs/2009/audio-captchas.pdf); [Fanelle et al. 2020](https://www.usenix.net/system/files/soups2020-fanelle_0.pdf). reCAPTCHA pages also carry 7.7 more detectable errors on average (2026) — [WebAIM Million](https://webaim.org/projects/million/)
- **Unnamed controls (empty links 46.3% and empty buttons 30.6% of pages; 33.1% of inputs unlabelled; 16.2% of images without alt, 45% of those being links; 2026):** the screen reader can only say "button," "link," or read a file name — [WebAIM Million 2026](https://webaim.org/projects/million/). Ranked #3 ("links or buttons that do not make sense") and #6 (alt text) by users — [WebAIM #10](https://webaim.org/projects/screenreadersurvey10/)
- **Custom widgets that don't behave as expected (#2):** ARIA menus introduced barriers on 22% of the pages that had them, and pages with ARIA average 59.1 vs. 42 errors (2026) — [WebAIM Million 2026](https://webaim.org/projects/million/). Power et al.: "functionality does not work (as expected)" 50 problems, only 26.0% covered by WCAG — [Power et al. 2012](https://www.firah.org/upload/notices3/2012/2207676-2207736.pdf)
- **Lack of keyboard accessibility (#5):** if a control only responds to mouse events, the screen reader cannot operate it. In A11y-CUA, a drag-and-drop-only path blocked all 8 BLV users — [WebAIM #10](https://webaim.org/projects/screenreadersurvey10/); [A11y-CUA](https://arxiv.org/html/2602.09310v1)
- **Unannounced dynamic changes (#4):** without live regions or focus management, changes "remain unknown to screen reader users" — [TIMESTUMP 2025](https://seal.ics.uci.edu/projects/timestump/2025_ICSE_TIMESTUMP.pdf); blind users avoid dynamic content — [WebinSitu](https://webinsight.cs.washington.edu/papers/webinsitu.pdf)
- **Charts and visualizations:** 33% of sampled charts were undiscoverable, and users were 61% less accurate (2021) — [Sharif et al. 2021](https://faculty.washington.edu/wobbrock/pubs/assets-21.01.pdf)
- **PDFs:** 85.6% expect significant issues (2026). "No alternative to document format (e.g. PDF)" was a category not covered by WCAG 2.0 in the 2012 study — [WebAIM #11](https://webaim.org/projects/screenreadersurvey11/); [Power et al. 2012](https://www.firah.org/upload/notices3/2012/2207676-2207736.pdf)
- **Missing or wrong document language:** 13.5% of pages lack it (2026). Screen readers "typically do not handle language switching within a single label," which causes mispronunciation — [WebAIM Million 2026](https://webaim.org/projects/million/); [Bhuiyan et al. 2025](https://arxiv.org/html/2508.18328)
- **No feedback after an action:** 72 problems in Power et al. — [Power et al. 2012](https://www.firah.org/upload/notices3/2012/2207676-2207736.pdf)

**B. Efficiency and orientation. These persist even when the code is "compliant"; better structure, summarization or navigation aids would help:**
- Content not where expected, or found where not expected: 187 problems, **0% covered by WCAG 2.0**. Irrelevant content before task content: 86. IA too complex: 15 — [Power et al. 2012](https://www.firah.org/upload/notices3/2012/2207676-2207736.pdf)
- "Too many links or navigation items" (#9) and "inaccessible or missing search" (#11) — [WebAIM #10](https://webaim.org/projects/screenreadersurvey10/)
- Sequential listening makes skimming slow: 155 s vs. 35 s to pick a search result (2007); more probing — [WebinSitu](https://webinsight.cs.washington.edu/papers/webinsitu.pdf). Product pages contain too much to filter (2021) — [Revamp](https://arxiv.org/abs/2102.00576). Context is lost when switching apps — [A11y-CUA](https://arxiv.org/html/2602.09310v1). Building a mental model incrementally is "time-consuming and cognitively demanding" — [Coral](https://arxiv.org/abs/2609.22799)
- Headings are the main way users get oriented (67.8% use them first, 2026), but 41.8% of pages skip heading levels and 7.5% have none — [WebAIM #11](https://webaim.org/projects/screenreadersurvey11/); [WebAIM Million 2026](https://webaim.org/projects/million/)

**C. Partly screen-reader or AT-side issues (minority):**
- In the job-application study, results differed by screen reader/browser combination for the same site, and 2 of 3 testers found screen-reader-specific site features that made things *worse* about a third of the time (2023) — [AFB 2024](https://afb.org/aw/spring2024/job-applications-research-accessibility)
- Users who are dissatisfied with their screen reader are twice as likely to prioritise better AT (29.8% vs. 15.2%, 2026) — [WebAIM #11](https://webaim.org/projects/screenreadersurvey11/)

**Automated "fix-it" overlays: regulatory signal**
- In January 2025 the FTC announced a proposed order, finalised in April 2025, requiring accessiBe to pay $1M for deceptive claims that its AI tool could make any website WCAG-compliant. The order bars such claims and requires compliance reports for 20 years. The FTC also said accessiBe paid $1,900 for a review that was formatted to look independent — [FTC Jan 2025](https://www.ftc.gov/news-events/news/press-releases/2025/01/ftc-order-requires-online-marketer-pay-1-million-deceptive-claims-its-ai-product-could-make-websites); [FTC final order Apr 2025](https://ftc.gov/news-events/news/press-releases/2025/04/ftc-approves-final-order-requiring-accessibe-pay-1-million)
- Commentary on the 2024 WebAIM results argued that the 85.9% "better websites" preference suggests auto-fix efforts "aren't necessarily going to work" — [Adrian Roselli 2024](https://adrianroselli.com/2024/02/my-webaim-10th-sr-user-survey-takeaways.html)

### Inferences
- **Fit for this product:** The extension acts as a user-side intermediary that edits the page. That is the *only* kind of intervention short of the site owner that can address group A without the site's cooperation. The strongest evidence-backed targets, combining ranking and prevalence:
  1. Unnamed links, buttons and images (very common, user-ranked #3 and #6), which an AI can name from screenshot and context.
  2. Unlabelled form fields (33% of inputs).
  3. Widget behaviour and keyboard access (#2 and #5): inject roles, states and key handlers, or "activate this control for me."
  4. Unannounced changes (#4): inject live regions or focus moves, best as saved fixes that persist.
  5. Charts and images: describe them from verified claims.
- **CAPTCHA is #1 but ethically and contractually fraught** for an AI to solve. The evidence supports *detecting and explaining* it, for example "this is a CAPTCHA; the audio option is here." That a CAPTCHA blocks the task is itself useful orientation.
- Group B (orientation and efficiency) fits the "describe the current screen" and "find X" capabilities. 40.6% already use AI for task guidance and 37.1% for page summaries (2026).
- The FTC case is a caution about *claims* ("makes the site compliant") rather than about user-controlled tools. A user-initiated, previewed, undoable fix scoped to that user's own browser differs from a site-installed overlay. Messaging should avoid compliance claims.
- Latency of 30 s to 4 min is acceptable for one-off repairs, but it competes with a sighted baseline of about 92 s for a whole task (A11y-CUA). Reapplying saved fixes instantly on later visits is what turns the cost of one slow request into lasting value.

### Gaps
- I found no study that quantifies how much of blind users' lost time comes from group A versus group B.
- I found no published user study of blind users' trust in or acceptance of *persistent* AI-applied DOM modifications. Yu et al. 2025 is the closest.
- I found no peer-reviewed user test of overlay products with blind users in this session. The FTC action concerns advertising claims, not user outcomes.

---

## 5. Workarounds: sighted help, abandoning tasks, switching to phone, and time and money lost

### Takeaway
Blind users absorb barriers mostly through **time** (AFB 2023 diary: 12 barriers and 2.4 hours lost per participant per week; 68 minutes per barrier on government sites), **sighted help** (24.3 minutes of sighted help per week; about 64% use remote sighted-assistance apps at least monthly), and **abandonment** (UK 2019: 69% of disabled users with access needs click away; only 8% complain). They prefer human help for high-stakes tasks and are cautious about AI accuracy. Relying on human helpers has privacy costs, for example in banking.

### Cited Findings
- **AFB diary study (Nov 2023; 20 BLV participants, 10 days).** "The average participant had 12 digital barriers during the week" and "spent 2.4 hours in total dealing with those 12 barriers." On average they "used 24.3 minutes of help from a sighted person." **Tasks took more than twice as long when they included barriers.** Kiosk tasks spent 74% of task time on barriers. Government websites cost 68 minutes per barrier. One participant spent three hours trying to book a flight online and then "had to call the airline for help." (The source mixes "week" and "10 days.") — [AFB Barriers to Digital Inclusion 2](https://afb.org/node/18526)
- **Lazar et al. 2007:** about 30.4% of computer time lost to frustrating situations. Blind users "were likely to repeatedly attempt to solve a frustration, not give up" — [abstract via Scilit](https://www.scilit.net/publications/a08181204217186d5dcc10651a8baabf)
- **Remote sighted assistance (AFB 2023 Access Technology in the Workplace Study, published Fall 2024; n=325 BLV):** about 64% use remote-assistance apps at least monthly. Among app users (n=193), 83.1% use Be My Eyes and 66.3% Aira. Frequency (n=194): several times a week 26.3%, about daily 10.3%, multiple times a day 9.3%. 45.4% rate the apps "very important" or "essential." Preference: "depends on the task" 69.2%, human 28.2%, AI 2.6%. 46.9% of Be My Eyes users had tried Be My AI, and 98.7% of 76 commenters were positive. 14.5% noted negatives such as inconsistency, and 3.9% did not trust its accuracy. One participant: "I don't feel that I can rely on the service for crucial tasks." The article does not break out web or computer tasks — [AFB AccessWorld Fall 2024](https://www.afb.org/aw/fall2024/ai-usage-research)
- **Job applications (2023):** the study had an accessibility engineer help testers past critical blockers. The authors advise job seekers to "arrange sighted assistance in advance" and to budget substantial time (average 46 min) — [AFB 2024](https://afb.org/aw/spring2024/job-applications-research-accessibility)
- **Abandonment and money (UK Click-Away Pound 2019, published Feb 2020; all disabilities with access needs, not blind-specific).** 69% "will simply click away" from sites they find difficult. 83% limit their shopping to sites they know are accessible. **86% have paid more for a product from an accessible site rather than buy it cheaper from a harder-to-use site.** Only 8% contact the site owner. 72% hit barriers on more than a quarter of the websites they visit for the first time (73% in 2016). The estimated lost UK online spend is £17.1bn (2018 basis), up from £11.75bn in the 2016 survey — [Click-Away Pound 2019 press release](https://www.clickawaypound.com/downloads/CAP2019PR2.pdf); [AbilityNet summary](https://abilitynet.org.uk/news-blogs/research-shows-businesses-lose-17-billion-ignoring-accessibility-needs)
- **Reporting barriers:** 66% of screen-reader users "never" or "not very often" contact site owners (2024) — [WebAIM #10](https://webaim.org/projects/screenreadersurvey10/)
- **Privacy cost of sighted help (Pakistan, 2026):** helpers learn PINs, balances, salary timing and spending patterns, and loan requests and attempts to become a permanent intermediary followed — [Internet Society 2026](https://www.internetsociety.org/?p=250823)
- **Pandemic-era dependence (AFB Flatten Inaccessibility survey, April 2020; n=1,921):** 30% used telehealth, and 21% of them found the platform inaccessible. 38% of employed respondents had accessibility problems with at least one job technology tool. 60% of parents said their child's required tech was not accessible. 72% used online shopping apps — [AFB Flatten Inaccessibility executive summary](https://www.afb.org/research-and-initiatives/flatten-inaccessibility-survey/executive-summary)
- **Switching channel to apps:** 54.8% prefer a mobile app over the website for common tasks (2026; 58% in 2024) — [WebAIM #11](https://webaim.org/projects/screenreadersurvey11/)

### Inferences
- A per-barrier cost of about 68 minutes on government sites (2023) and about 2.4 hours a week makes a 30 s to 4 min AI request economical. This holds especially if the fix is saved and reapplied, so the cost is paid once per site rather than per visit.
- Users prefer humans for high-stakes tasks (69.2% "depends on task," and the quote about "crucial tasks"), and GenAI shows hallucination and verification burdens (Adnin & Das 2024; Kodandaram 2026). Both support the product's fact-checked claims, explicit verification of the target control, and preview with Undo. For high-stakes actions such as payments or submissions, the extension should probably confirm before activating.
- Human sighted help carries privacy costs (banking evidence). A redacted-screenshot AI assistant can partly replace a human helper while exposing less, which is a differentiator worth testing with users.
- The low complaint rate (8% in the UK; 66% of screen-reader users rarely or never contact site owners) means site owners rarely hear about barriers. Fixes on the user's side do not depend on owners acting.

### Gaps
- I found no study reporting the *share of Be My Eyes or Aira calls* that involve websites or computer screens.
- I found no blind-specific data on how often users switch to phone calls instead of websites, beyond anecdotes (AFB airline example).
- The Click-Away Pound figures cover all disabled users with access needs, not screen-reader users specifically. I found no newer edition after 2019 in this session.
- I found no monetary estimate of time lost specifically for blind users.

---

## 6. Israel- and Hebrew-specific evidence

### Takeaway
**Rigorous Israel- or Hebrew-specific evidence on blind users' web barriers is very thin.** I found no peer-reviewed user study of Hebrew screen-reader users, right-to-left (RTL) issues, or Israeli government services. The available material consists of one multilingual measurement study (Israel has relatively low language mismatch between visible and accessibility text), a vendor scan of Israeli sites with automated tools only, and legal and vendor descriptions of the Israeli regulations.

### Cited Findings
- *Bhuiyan et al., arXiv Aug 2025, "Not All Visitors are Bilingual."* 120,000 websites in 12 languages. Israel is among the countries where "fewer than 10% of websites" show mismatch between the language of visible text and accessibility text. 4.03% of Israeli accessibility texts were "too short" to be informative. Screen readers "typically do not handle language switching within a single label," which causes mispronunciation. No RTL-specific analysis — [arXiv 2508.18328](https://arxiv.org/html/2508.18328)
- *OnePageAudit / Palavir, March 2026 (vendor; automated axe-core and Lighthouse only).* 459 Israeli sites against IS 5568. 87.1% scored below the vendor's "failing" threshold of 70. A vendor-defined "IL RTL Support" check was violated on 141 sites (about 31%). Common issues: landmark regions and contrast (~81%), link names (~56%), image alt (~49%), button names (~31%). **Caveats:** commercial interest, unclear sampling, internal inconsistencies, and no manual or user testing — [OnePageAudit Israel report](https://onepageaudit.com/blog/israel-web-accessibility-report)
- Israeli regulations (Equal Rights for Persons with Disabilities, service accessibility regulations) require periodic review of web content and services. ISOC-IL recommends user testing by people with disabilities, "with emphasis on blind people using screen readers and Braille displays" (Hebrew source) — [ISOC-IL](https://www.isoc.org.il/freedom-of-internet/accessibility/all-about-accessibility)
- Israeli plugin and vendor sources acknowledge that widgets "do not fix underlying code" and do not replace semantic HTML fixes or IS 5568 review. An Israeli accessibility firm argues that most free plugins don't meet IS 5568 AA. These are commercial sources — [user-a.co.il](https://user-a.co.il/en/website-accessibility/why-free-website-accessibility-plugins-fall-short)
- A commercial Israeli guide claims Hebrew speech in NVDA requires an external engine (it names "Carmel," about €90) — [user-a.co.il](https://user-a.co.il/en/assistive-technologies/what-screen-reader-software-do-blind-users-choose). **Unverified** against NVDA documentation.

### Inferences
- For Hebrew users, the documented risks most relevant to this product are language and direction correctness:
  - AI-generated labels and descriptions must be in the page's language, or carry correct `lang` markup.
  - Mixed Hebrew/English labels can be mispronounced.
  - RTL attributes affect reading order.
  The product should generate Hebrew labels on Hebrew pages, and probably set `lang` on any inserted elements.
- Accessibility widgets and overlays are widely marketed to Israeli businesses, so Israeli blind users may already associate "AI fixes the page" with such widgets. The extension may need to differentiate itself clearly (user-controlled, previewed, undoable). This is an inference; I found no data on how common such widgets are.

### Gaps
- I found no peer-reviewed or NGO study (e.g., from Access Israel or the Center for the Blind in Israel) quantifying Israeli blind users' web barriers, Hebrew screen-reader quality, or Israeli government (gov.il) service usability for screen-reader users.
- I found no data on how common accessibility plugins or overlays are on Israeli sites.
- I found no evidence on Hebrew speech-recognition accuracy for voice-driven requests by blind users.
- WebAIM survey regional breakdowns lump Israel into "Africa/Middle East" (4.8% of respondents in 2024), so they offer no Israel-specific signal — [WebAIM #10](https://webaim.org/projects/screenreadersurvey10/)
