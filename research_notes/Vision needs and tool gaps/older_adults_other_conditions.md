# Web needs of older adults with age-related vision decline, and of other vision-related conditions that affect screen use (as of 14 December 2026)

Scope and labels:
- Every finding is labeled **[study]**, **[survey]**, **[forum posts: N people]**, **[report/guidance]** or **[blog/vendor]**, with year and number of participants where known.
- **[app/phone]** means the evidence is about native phone apps or OS settings, not websites in a browser.
- "Search excerpt" means the claim comes from a search-result summary and the page itself was not opened. Treat those claims as weaker.
- This file builds on `research_notes/Unmet web needs of blind users/low_vision_user_needs.md`. Those findings are referred to, not repeated: WebAIM low-vision surveys 2013/2018, SteeringWheel, Legge reading-speed work, the W3C LVTF user stories, per-site zoom in Chrome, and forced-colors breakage.
- **Access problems:**
  - Reddit could not be fetched (both old.reddit.com and www.reddit.com were refused), and web search returned no Reddit threads. Forum voices here come from Hacker News (via the public Algolia API) and a blog. **The Reddit subreddits named in the brief were not covered.**
  - Several ACM and SAGE pages returned HTTP 403. Where a paper could not be opened, the note says so.

---

## 1. What goes wrong on websites for older adults with age-related vision decline, by task

### Takeaway
- **Near-vision loss is the type most tied to lower internet use:**
  - In US data (NHATS 2022, N=5,220), any vision impairment cut the odds of email/texting, online banking/shopping and online health tasks by 30–50%.
  - "Most of these associations were driven by near vision impairment."
- **Cross-task problems** documented for older users:
  - small and light-grey text
  - small, tightly packed links and buttons
  - error messages that are missed or misplaced
  - forms that reject formatting such as hyphens
  - CAPTCHAs, which get slower with every year of age
  - moving menus and carousels
  - redesigns that break the step-by-step notes people keep
- **Task-level web evidence is thin** for travel booking, news sites and cookie banners specifically (see Gaps).

### Cited Findings

**Size of the online-use gap**
- **[study] Mumby et al., GSA 2024 abstract** (NHATS round 12, data 2022, N=5,220, US adults 65+, objective acuity and contrast tests). Older adults with any vision impairment had lower odds of:
  - internet use: OR 0.59 (95% CI 0.47–0.73)
  - email and texting: OR 0.52 (0.40–0.68)
  - "online household activities (e.g., banking, grocery shopping)": OR 0.69 (0.57–0.84)
  - social networking: OR 0.64
  - "online health activities (e.g., prescription refills, telehealth)": OR 0.64 (0.50–0.82)
  - "Most of these associations were driven by near vision impairment."
  - Source: [Innov Aging 2024 suppl., PMC11689262](https://pmc.ncbi.nlm.nih.gov/articles/PMC11689262/)
- **[survey] Suzuki et al., medRxiv preprint June 2026** (HINTS 2024, N=3,149 US adults 60+; 7.1% (n=223) self-reported vision impairment). [medRxiv 10.64898/2026.06.09.26353388](https://www.medrxiv.org/content/10.64898/2026.06.09.26353388v1.full.pdf)
  - Among those with vision impairment, 65.6% used the internet daily.
  - Vision impairment was associated with lower odds of daily internet use (OR 0.60, 95% CI 0.37–0.99) and lower digital self-efficacy.
  - In the vision-impaired group, older age lowered the odds of "using the internet to send a message to a healthcare provider" (OR 0.87 per year).
  - Not peer reviewed.
- **[survey] Takesue et al. 2024** (Japan, JAGES 2016, N=19,452 aged 65+). 13% of people with poor self-rated vision used the internet almost daily, vs 31% with excellent vision. 66% vs 45% did not use the internet at all. [JMIR Form Res 2024](https://formative.jmir.org/2024/1/e58729)

**Usability testing with older users (cross-task)**
- **[study] NN/g senior usability, 2013 round** (31 seniors 65+ on 29 sites; 2002 round 44 seniors on 17 sites; US, Australia, Germany, Japan, UK). [NN/g 2013](https://www.nngroup.com/articles/usability-seniors-improvements/)
  - Success rate: 55.3% for seniors vs 74.5% for ages 21–55.
  - Errors: 2.4 vs 1.1.
  - Seniors were about twice as likely to give up.
  - Named problems:
    - tiny type and tightly clustered links
    - all links in one colour, so people could not tell which pages they had visited
    - search and forms that penalize typos, hyphens or parentheses in phone and card numbers
    - error messages "often missed or couldn't understand … due to unclear wording or poor placement"
    - pull-down and "walking" menus and moving elements
    - 45% had trouble with tabs and windows
- **[study] NN/g 2019 report.** Users 65+ are 43% slower at using websites than users 21–55. This is from a search excerpt of NN/g pages; the paid report was not opened. [NN/g report page](https://www.nngroup.com/reports/senior-citizens-on-the-web/)
- **[survey] Hudson, Hindmarsh & Weakley 2011** (Australia, people over 60; online survey n=124 plus interviews). [usability.com.au](https://usability.com.au/2011/01/older-web-users-and-text-size/)
  - Text size was a problem "often" for 13%, "sometimes" for 46% and "never" for 41%.
  - In interviews, more than 50% raised text size unprompted. When asked directly, "nearly all said text was sometimes too small", including people who had earlier said they had no concerns.
- **[study] W3C WAI, "Older Users and Web Accessibility"** (updated 20 Nov 2025). Age-related decline includes "reduced contrast sensitivity, color perception, and near-focus, making it difficult to read web pages." The page does not mention glare. [W3C WAI](https://www.w3.org/WAI/older-users/)
- **[study] Piepenbrock et al. 2013, Ergonomics** (abstract and citing summaries only). Light scatter in the ageing lens and vitreous, and falling retinal illuminance with age, are the optical mechanisms behind older adults' contrast and glare problems. [Ergonomics abstract](https://informahealthcare.com/doi/abs/10.1080/00140139.2013.790485)

**By task**
- **Banking and shopping:**
  - [study] NHATS OR 0.69 for online banking and grocery shopping (above).
  - [report] Age UK's June 2025 parliamentary briefing says digital banking plus branch closures make it hard to manage money for people who "do not trust online banking or have the necessary skills" (search excerpt). [Age UK briefing June 2025](https://www.ageuk.org.uk/siteassets/documents/reports-and-publications/reports-and-briefings/age-uk-parliamentary-briefing---protecting-older-people-from-digital-exclusion-june-2025.pdf)
  - [study] A usability study of two Greek bank websites reported "small text, inadequately contrasting colours, very small icons" (search excerpt; year and N not verified). [Annals CSIS](https://annals-csis.org/Volume_11/drp/pdf/57.pdf)
- **Health portals and GP booking:**
  - [study] NHATS OR 0.64 for online health activities.
  - [report] Age UK's "Offline and Overlooked" (2024): booking a GP appointment "is now difficult without having a smartphone app or being able to use an online system". Some people put off GP visits or give up (search excerpt). [Age UK 2024 PDF](https://www.ageuk.org.uk/siteassets/documents/reports-and-publications/reports-and-briefings/offline-and-overlooked-report.pdf)
- **Government and public services:** [survey] Age UK, March 2025, over-60s (pollster and N not stated). [Age UK press release, 18 Mar 2025](https://www.ageuk.org.uk/latest-press/articles/one-in-three-31-over-60s-say-life-is-harder-than-five-years-ago-because-more-services-are-now-online/)
  - 31% (about 5.1 million) say life is harder than five years ago because services moved online.
  - 53% felt frustrated when steered online.
  - 38% call online-by-default ageist.
  - **Vision is not mentioned**; the barriers are framed as skills and trust.
- **Email:** [study] NHATS OR 0.52 for email and texting (above). No web-mail-specific study was found.
- **News:**
  - [survey] Ofcom: among UK adults 75+, "only four in ten get their news from online providers and just two in ten use social media for news" (search excerpt). [Ofcom news trends](https://www.ofcom.org.uk/media-use-and-attitudes/attitudes-to-news/top-trends-from-our-latest-look-at-the-uks-news-habits)
  - [study, app/phone] Liu & Qu 2025 (China, eye-tracking, elderly users of mobile **news apps**). The visual complexity of a news interface significantly raised cognitive load, and "keyword color" changed the effect. This is an app study, not a website study. [Behav Sci 2025, PMC12837220](https://pmc.ncbi.nlm.nih.gov/articles/PMC12837220/)
- **CAPTCHAs:**
  - [study] Searles et al., USENIX Security 2023: "all types of CAPTCHAs take longer for older participants", about +0.09 s per year of age across types, vs +0.03 s per year for text CAPTCHAs in earlier work. [USENIX 2023](https://www.usenix.net/system/files/usenixsecurity23-searles.pdf)
  - [study] A 2016 study (N=212, five CAPTCHA types) found older users more irritated, slower and less successful (search excerpt). [Informing Science 2016](https://www.informingscience.org/Publications/3468)
  - **Conflicting:** [study] Bursztein et al. 2010 (Mechanical Turk) found people become "slightly slower and slightly more accurate with age." [Bursztein 2010](https://www.stanford.edu/~jurafsky/burszstein_2010_captcha.pdf)
- **Cookie banners and consent dark patterns:** [study] An arXiv reanalysis (2023) found some dark patterns lead older adults to disclose **more** data than younger adults, while they also report higher privacy concerns (search excerpt; N not verified). [arXiv 2310.03830](https://arxiv.org/pdf/2310.03830)
- **Redesigns:** [study] NN/g 2013: "Half of seniors kept written step lists for frequently used sites", so drastic redesigns made those notes useless. Participant quote: "I give up. As I say, I hate it when they change a steady information piece." [NN/g 2013](https://www.nngroup.com/articles/usability-seniors-improvements/)

### Inferences
- The NHATS finding that **near acuity** drives the gap fits presbyopia and reduced contrast, not low vision in the clinical sense. These people mostly do not identify as "low vision", which ties into Q2.
- Many of the documented failures are **not text size**, so zoom does not fix them:
  - visited-link colour
  - error-message placement
  - form formatting
  - CAPTCHAs
  - moving menus and carousels
  - consent banners
  - redesigns
  These fit an agent that understands the page: for example, move or restate an error next to the field, mark visited links, accept a phone number with hyphens by cleaning it before submit, or pause a carousel.
- Health and banking are where online-by-default policy pushes older adults hardest (Age UK). They are also logged-in, high-stakes flows, where changes to the page must not break forms. That makes the validators central.

### Gaps
- No 2023–2026 peer-reviewed study was found that tests real **banking, government, health-portal, travel or web-mail websites** with older adults and reports vision-specific failures by task. Most recent work is surveys (NHATS, HINTS, Age UK) or app studies.
- **Travel booking:** no older-adult evidence found.
- **Cookie banners and pop-ups:** no older-adult-specific usability study found. WebAIM's 2013 low-vision ranking (pop-ups #5) is in the prior notes.
- The NN/g 2019 third-round data (87 guidelines) is paywalled. Only the 43%-slower headline was seen, via excerpt.
- **Glare, slower light adaptation and lens yellowing:** no web-specific evidence was found. For example, no study measured discomfort when switching from a dark app to a white page, or blue/purple link discrimination in older eyes.

---

## 2. Do older adults know about and use browser zoom, OS text size and reading mode? Stigma, fear of breaking things, reliance on family

### Takeaway
- Awareness of built-in enlargement is very low among older adults:
  - **1 of 50 people over 55 could say how to make browser content bigger** (Bigham 2014).
  - Only about one-tenth of over-50s knew what "accessibility" means (Wu et al. 2021).
  - 3 of 14 older adults knew their phones had accessibility features (Franz et al. 2019).
- Many older adults with ability changes **do not see themselves as disabled**. They avoid trial and error, blame themselves for failures, and rely on younger relatives.
- Even when features are on, difficulty stays high: 68% of older low-vision smartphone owners still reported moderate or extreme difficulty.
- No data was found on **reading mode** use.

### Cited Findings
- **[survey] Bigham 2014, UIST.** "we asked 50 Google Survey respondents over the age of 55 to tell us (without looking) how to make content in their web browser bigger. Only one wrote ctrl+, whereas the rest wrote some variant of 'I don't know.'" Bigham's framing: older users "may prefer lower-resolution monitors on which content appears bigger, move their head closer to the screen … Most are unaware that specialized software or features of their existing software exist, and many do not want (or would find it too complicated) to learn how to use it." [Bigham, UIST 2014 PDF](https://www.cs.cmu.edu/~jbigham/pubs/pdfs/2014/oppaccess.pdf)
- **[survey + study, app/phone] Wu, Reyes, White, Zhang & Bigham 2021, "When Can Accessibility Help?"** (CMU and Apple; survey N=100 including 25 over age 50; prototype recommenders tested with 20 older adults). [Wu et al. 2021 PDF](https://www.cs.cmu.edu/~jbigham/pubs/pdfs/2021/recommending-accessibility.pdf)
  - "one-fifth of users knew what 'accessibility' means … and even lower among adults over the age of 50 (one-tenth)."
  - Older adults "may not consider themselves as having a disability, but may nevertheless benefit".
- **[study, app/phone] Franz, Wobbrock, Cheng & Findlater, ASSETS 2019** (interviews with 14 older adults and 6 family members; abstract and secondary citation only, full text not readable). [NSF PAR record](https://par.nsf.gov/biblio/10134436); 3-of-14 figure as cited by [Wu et al. 2021](https://www.cs.cmu.edu/~jbigham/pubs/pdfs/2021/recommending-accessibility.pdf)
  - Features "were difficult for participants to find and configure … compounded by a reluctance to use trial-and-error."
  - Some participants adopted features they had been shown, at a 4–6-week follow-up.
  - People who already used accessibility features had usually experienced disability **earlier in life**, so those with gradual age-related change were less aware.
  - The authors recommend technology that detects abilities and recommends or applies changes.
  - Only 3 of the 14 knew their mobile devices came with accessibility features.
- **[study, app/phone] Ávila-Muñoz, Alonso-González & Arias-Astray 2026, Frontiers in Communication** (Spain; 2 focus groups, N=16, mean age 73). [Frontiers 2026](https://www.frontiersin.org/journals/communication/articles/10.3389/fcomm.2026.1808537/full)
  - Most did not know accessibility options existed or where to find them.
  - Some phones had text size increased "without them having configured it", meaning someone else set it.
  - Text enlargement "often broke layouts" and "did not reach third-party apps."
  - The authors call this a "paradox of accessibility": features are rarely used and mostly limited to text enlargement.
  - 12 of 16 (75%) felt frustration or anger when things went wrong.
  - Failures were internalized: "a little bit dumb" (V_S07).
  - Younger relatives were the main support for setup and for recovering after updates.
  - Quotes: "I go in, I say, let us see, accessibility, and then I get lost" (Ch_S05). "I touch it and see what happens" (V_S04).
- **[study, app/phone] Malkin et al. 2026, Optom Vis Sci** (BeST-AID trial; n=231 aged 55+ with low vision, mean acuity 0.64 logMAR). [PubMed 42810988](https://pubmed.ncbi.nlm.nih.gov/42810988/)
  - 90.5% had a smartphone.
  - **82% of them used smartphone accessibility features, yet 68% reported moderate or extreme visual difficulty with smartphones.**
  - The odds of that difficulty were higher for non-users of accessibility features (OR 3.0).
- **[study] Richards & Hanson, WWW 2004, IBM Web Adaptation Technology** (client-side page transformation used for nearly a year by organizations serving seniors). [WWW 2004 PDF](https://archives.iw3c2.org/www2004/proceedings/docs/1p72.pdf)
  - "By and large these older adults would not consider themselves disabled."
  - "approximately 40% of our users elect to turn on the speak text functionality."
  - Changing a Windows keyboard accessibility setting took "a minimum of 10 steps", which motivated **inferring** settings from typing samples.
  - "Very few users have discovered the help button on their own."
- **[survey] Hudson et al. 2011** (Australia, over-60s). [usability.com.au 2011](https://usability.com.au/2011/01/older-web-users-and-text-size/)
  - "less than half of the participants knew that they could change the size of the text on the page."
  - Workarounds people described:
    - Ctrl+ or browser settings
    - moving closer
    - asking someone else
    - printing and enlarging on a photocopier
    - copying text into a word processor
    - leaving the site
  - Only one participant noticed the in-page text-size icons.
  - The authors suggest older users blame themselves, and that gradual decline makes them "less aware they have accessibility needs."
  - Quote: "I wouldn't know how to change the size."
- **[study] NN/g 2013.** "seniors blamed themselves 90% of the time" vs 58% of younger users. 45% "appeared uncomfortable trying new things or hesitant to explore." [NN/g 2013](https://www.nngroup.com/articles/usability-seniors-improvements/)
- **[survey] Age UK, March 2025.** 64% of over-60s (about 10.5 million) say family and friends help them at least some of the time. [Age UK 2025](https://www.ageuk.org.uk/latest-press/articles/one-in-three-31-over-60s-say-life-is-harder-than-five-years-ago-because-more-services-are-now-online/)
- **[survey] Age UK 2024.** "More than 1 in 3 over 65s (4.7 million) lack the basic skills to use the internet successfully." Another Age UK page says 4.9 million, a conflicting figure. [Age UK 2024 press release](https://ageuk.org.uk/latest-press/articles/2024/more-than-1-in-3-over-65s-4.7-million-lack-the-basic-skills-to-use-the-internet-successfully)
- **[forum posts: 1 person] Hacker News, DanBC, 2016.** Self-described "(slightly) older person": "reading large blocks of light grey text on a light grey background is hard going … they may wear glasses, but their nowhere near meeting requirements to be counted as disabled." [HN item 11649090](https://news.ycombinator.com/item?id=11649090)
- **[forum posts: 1 person] Hacker News, __z, 2015.** Workaround: "For me, I open up firebug and change the text to black." This is a developer-tool workaround that ordinary older users would not have. [HN item 9719768](https://news.ycombinator.com/item?id=9719768)
- **[study] Costela et al. 2018** (hemianopia survey; relevant to age). Older participants "tended to be less likely to use assistive technologies with the computer" (z=1.93, p=0.05). [PMC5930067](https://pmc.ncbi.nlm.nih.gov/articles/PMC5930067/)

### Inferences
- "Zoom already does this" holds only for people who know zoom exists. The evidence suggests most older adults with presbyopia **don't**:
  - 1/50 could name the shortcut (2014)
  - fewer than half knew text could be resized (2011)
  - about 10% of over-50s know what "accessibility" means (2021)
- A product that **applies the help itself** fills a real discovery gap that browser settings leave open. This is distinct from the capability gap.
- **Naming matters.** The word "accessibility" is both unknown and stigmatized for this group ("I go in … accessibility, and then I get lost"; "would not consider themselves disabled"). Onboarding should talk about comfort and reading ease, not disability.
- **Trial and error is a barrier**: reluctance to explore, self-blame, family as the safety net. That favours reversible, previewed changes ("see it, keep it or undo it"), which is the pattern Hanson's tool used ("the ability to see results of changes on a current Web page").
- Malkin 2026 shows that **turning features on is not enough**. Most users of built-in features still struggle. That is direct evidence of needs beyond what built-in settings cover, though it is phone-based.

### Gaps
- No study was found measuring **reading-mode** (Safari Reader, Firefox Reader View, Chrome reading mode) awareness or use among older adults.
- No 2023–2026 study was found measuring **browser zoom** awareness among older adults. The best web-specific data is from 2011 and 2014, and smartphone studies dominate recent work.
- The Franz 2019 full text could not be opened: the PDF text layer could not be extracted. Verbatim quotes from it were not obtained.
- No quantitative measure of "fear of breaking things" specific to browser settings was found.

---

## 3. What older adults say they want, in their own words

### Takeaway
In their own words, older adults ask for:
- text that is big and dark enough by default, especially "when there is plenty of space"
- an end to light-grey text
- stability: sites that don't keep changing
- help that is offered rather than imposed ("If there is something that could help me … I want to know about it" vs "I might find it confusing")

Several also say they need only *larger text*, not whole-page magnification.

### Cited Findings
- **[survey] Hudson et al. 2011** (Australia, over-60s). Verbatim answers: [usability.com.au 2011](https://usability.com.au/2011/01/older-web-users-and-text-size/)
  - "This is sometimes a problem – sites are designed by young people with good vision"
  - "Text is very often too small (but I can increase it with the browser)"
  - "Small text is particularly annoying when there is plenty of space"
  - "I wouldn't know how to change the size"
- **[study, app/phone] Wu et al. 2021** (20 older adults testing feature recommenders). [Wu et al. 2021](https://www.cs.cmu.edu/~jbigham/pubs/pdfs/2021/recommending-accessibility.pdf)
  - P2: "If there is something that could help me use [my device], I want to know about it."
  - P6: "I might find it confusing" (she preferred not to get automatic recommendations).
  - P8: "Not necessarily... Once I learn [how to do something], I'll be set in my ways."
  - The authors note that observed signals "did not always align with participants' ratings." P4 watched video at maximum volume but disliked captions.
- **[study] NN/g 2013 participants:** "I give up. As I say, I hate it when they change a steady information piece." and "Contrary to what many people believe, older people don't have vast amounts of time to waste." [NN/g 2013](https://www.nngroup.com/articles/usability-seniors-improvements/)
- **[study, app/phone] Ávila-Muñoz et al. 2026:** "I go in, I say, let us see, accessibility, and then I get lost" (Ch_S05); "They tell me so many things that I get saturated with information" (V_S07), about family help; and a helper responding "What do you want that for?" (V_S04). [Frontiers 2026](https://www.frontiersin.org/journals/communication/articles/10.3389/fcomm.2026.1808537/full)
- **[forum posts: 4 separate people, Hacker News, all tech-literate, not representative]**
  - m463 (2025): "I have older eyes … Light mode is lower contrast for me, and is more difficult to read text, especially at the end of the day. Dark mode is a relief … I miss it in the situations when it is not available, like PDFs with small grey text on a white background, more so on a small screen like a phone." [HN 46027235](https://news.ycombinator.com/item?id=46027235)
  - tornadron (2023): "as a person getting a bit older...I'm now having to (somewhat painfully) admit that physical screen size is more important to me than pixel density... don't get me started with text using tiny fonts on low contrast backgrounds" [HN 38166384](https://news.ycombinator.com/item?id=38166384)
  - __z (2015): "the misuse of grey text has a real world effect on people who are older and/or people with bad eyesight … I am baffled by designers … discounting the people who say 'this is hard to read for me'" [HN 9719768](https://news.ycombinator.com/item?id=9719768)
  - DanBC (2016), quoted in Q2: "not … counted as disabled" [HN 11649090](https://news.ycombinator.com/item?id=11649090)
- **[blog: 1 person] Kay Rhodes, "Some of us need bigger text", Dec 2020** (age and diagnosis not stated). [masukomi.org](https://weblog.masukomi.org/2020/12/04/some-of-us-need-bigger-text/)
  - Zoom "magnifies the whole page without changing the layout, so content often runs off the side."
  - Zooming forces a mode "meant for people who are legally blind" when the author "only needs larger text."
  - Boxes don't grow with their text, so content overlaps or is cut off.
  - Chart libraries force their own font sizes.

### Inferences
- Users' own words point at **selective** changes:
  - darken grey text
  - enlarge small text "when there is plenty of space"
  - keep the layout familiar
  - don't impose help
  These are things page-level zoom cannot do.
- The split between P2 and P6/P8 suggests **opt-in suggestions with a light touch** rather than automatic changes: offer, preview, let the user decline, and remember the decision.
- Light vs dark preference varies even within "older eyes" (m463 prefers dark; the polarity research in Q6 favours light). A single "senior mode" theme would fail some users.

### Gaps
- **Reddit** (r/AgingParents, r/eldercare, r/lowvision) could not be accessed, so caregiver voices about parents and websites are missing.
- No AARP or Age UK quotes from older people specifically about **website text, contrast or layout** were found. Age UK's 2025 release quotes only its charity director.
- The Hacker News sample skews toward software professionals. No forum of non-technical older adults was reached.

---

## 4. Evidence for and against four product ideas

### Takeaway
- **Remember each fix per site:**
  - Strongest prior-art support: Hanson stored preferences across sessions, and Bigham stored a per-page zoom.
  - Strong indirect support: half of seniors keep written step lists per site.
  - No user was found asking for it in those words.
- **Enlarge only tiny elements:**
  - Supported by evidence that whole-page zoom introduces horizontal scrolling, overlap and broken layouts.
  - Users complain about small text "when there is plenty of space."
- **Describe your vision once:**
  - Supported by very low discoverability and by researchers explicitly recommending detection plus recommendation.
  - Weakened by evidence that self-reports under-state needs, that preference and best performance diverge, and that needs fluctuate.
- **Calm a busy page:**
  - Strong support from CVI and, more weakly, from older adults and vestibular users.
  - Users do not want everything stripped, and older users dislike layout changes.

### Cited Findings

**(a) "The user describes their vision once, and the product suggests the right help on every site"**
- FOR:
  - [study, app/phone] Franz et al. 2019 recommend "technologies that can detect older adults' abilities and recommend or enact interface changes to match"; features were adopted once made visible (abstract-level). [NSF PAR](https://par.nsf.gov/biblio/10134436)
  - [survey + study, app/phone] Wu et al. 2021: awareness is very low, and the prototype recommenders were mostly rated useful. Some participants wanted suggestions surfaced in ways "that did not interrupt their current task." [Wu et al. 2021](https://www.cs.cmu.edu/~jbigham/pubs/pdfs/2021/recommending-accessibility.pdf)
  - [study] Richards & Hanson 2004: users set preferences once in a settings band, saw the effect live, and had them reapplied at every login. Users who "were not able to read the text on the panel buttons … understood … that they could click on the buttons to see the effect … and, thus, were able to determine for themselves which settings were most beneficial." [WWW 2004](https://archives.iw3c2.org/www2004/proceedings/docs/1p72.pdf)
- AGAINST / CAUTION:
  - [survey] Hudson et al. 2011: surveys under-report problems compared with interviews, so asking people to "describe their vision" may get "no problem" from people who do have one. [usability.com.au](https://usability.com.au/2011/01/older-web-users-and-text-size/)
  - [study] While & Sarvghad, IEEE VIS 2024 (N=134 crowdsourced; 69 under 60, 66 aged 60+). The polarity (dark or light mode) giving better performance "differed from person to person" and "did not always match the participant's preferred polarity." Polarity changed completion time about as much as chart type (about 36%). Age did not noticeably change the effect. So neither age nor self-report predicts the best setting; measuring does. [arXiv 2409.10841](https://arxiv.org/abs/2409.10841)
  - [study, app/phone] Wu et al. 2021: P6 "I might find it confusing"; P8 "set in my ways"; observed signals didn't match ratings.
  - [study] Tosta et al. 2026 (N=325 with persistent post-traumatic headache). Wavelengths that triggered photosensitivity were "highly individually variable" (coefficient of variation 94.7%). A one-time diagnosis label would not predict the right tint. [Brain Sci 2026, PMC13511620](https://pmc.ncbi.nlm.nih.gov/articles/PMC13511620/)
  - Fluctuating needs (Part 2: diabetic blur that changes day to day, episodic migraine, VSS that changes over time) mean a one-time description will sometimes be wrong. A search excerpt of the IBM work also describes needs that fluctuate "within and across sessions" ("dynamic diversity"), but that wording was not found in the text opened.

**(b) "Remember each fix for that site and apply it again on later visits"**
- FOR:
  - [study] NN/g 2013: "Half of seniors kept written step lists for frequently used sites"; redesigns broke them; "I hate it when they change a steady information piece." This shows people want consistency per site. [NN/g 2013](https://www.nngroup.com/articles/usability-seniors-improvements/)
  - [study] Richards & Hanson 2004: preferences "saved for the next session … stored on a server, users are not tied to a particular machine. This is essential for shared machines". [WWW 2004](https://archives.iw3c2.org/www2004/proceedings/docs/1p72.pdf)
  - [study] Bigham 2014: oppaccess.js "uses a page-specific cookie to remember the optimal zoom level for the given web page, so that it can be magnified immediately next time." [UIST 2014](https://www.cs.cmu.edu/~jbigham/pubs/pdfs/2014/oppaccess.pdf)
  - [study, app/phone] Ávila-Muñoz 2026: relatives were needed for "recovering after updates", which shows how fragile settings are.
- AGAINST / CAUTION:
  - Chrome already remembers **zoom** per site (prior notes), so persistence adds value only for fixes **other than zoom**.
  - Redesigns that break users' notes (NN/g) will also break stored element-level fixes. This is an inference, not measured.

**(c) "Calm a busy page while forms and buttons keep working"**
- FOR:
  - [study] Gamage et al., ASSETS 2024 (focus groups with 7 adults with CVI). [arXiv 2505.22983](https://arxiv.org/html/2505.22983v1)
    - Clutter and complexity, not acuity, were the main problems.
    - P4 already "uses browser extensions to declutter content."
    - Participants wanted "dimming or blurring unneeded items" and scenes built "one item at a time."
  - [study] Richards & Hanson 2004: "fewer visual distractions" was a stated benefit for older adults. Clutter-reducing features were used by groups with cognitive and visual difficulty. Adaptations included page linearization and stopping animations (search summary for the full list). [WWW 2004](https://archives.iw3c2.org/www2004/proceedings/docs/1p72.pdf)
  - [study, app/phone] Liu & Qu 2025: interface visual complexity significantly raised elderly users' cognitive load (news apps). [PMC12837220](https://pmc.ncbi.nlm.nih.gov/articles/PMC12837220/)
  - [study] VSS participant (Thompson 2026): visual snow "adds a lot of clutter and can make it hard to focus" (see Part 2).
- AGAINST / CAUTION:
  - [report] Head 2015 (vestibular): "Not one person I spoke with said that they want to see all interface animation eliminated." [A List Apart](https://alistapart.com/article/designing-safer-web-animation-for-motion-sensitivity/)
  - [study] Gamage 2024: a phone text-to-speech app failed on newsletter-style columns ("It just reads across the whole page at once"). Linearizing a layout must respect reading order.
  - [study] NN/g 2013: older users depend on stable, familiar layouts, and heavy restructuring risks breaking their learned routes.

**(d) "Enlarge only tiny buttons, not the whole page"**
- FOR:
  - [study] Bigham 2014: graphical zoom "introduces horizontal scrolling"; responsive layouts give "overlapping content as magnification grows too large"; text grows "too large relative to its container" so lines become "undesirably thin." Limiting magnification to what avoids these effects made the Web "on average 60% larger" across 50 sampled pages. [UIST 2014](https://www.cs.cmu.edu/~jbigham/pubs/pdfs/2014/oppaccess.pdf)
  - [survey] Hudson 2011: "Small text is particularly annoying when there is plenty of space."
  - [blog] Rhodes 2020: "only needs larger text", not whole-page magnification.
  - [study, app/phone] Ávila-Muñoz 2026: system text enlargement "often broke layouts."
  - [study] NN/g 2013: links and buttons should be large with white space between them; seniors' dexterity was 73% vs 95% for younger users.
  - [study, app/phone] Older adults make more "miss" errors on small touch targets (McGill thesis, search excerpt). [McGill](https://escholarship.mcgill.ca/downloads/6108vh322)
  - [study, app/phone] An ASSETS 2019 study found adults 60+ were better than younger adults at choosing their own optimal target size; younger adults underestimated the smallest size they could hit by almost 6 mm (search excerpt). [ASSETS 2019 PDF](https://faculty.washington.edu/wobbrock/pubs/assets-19.06.pdf)
- AGAINST / CAUTION:
  - No direct test of "enlarge only small controls" on websites with older adults was found.
  - Enlarging individual elements can still overlap neighbours, the same failure Bigham measured for zoom. This is an inference.

### Inferences
- The best-supported version of idea (a) is **not** "describe once, then auto-apply". It is "describe once, then **offer and preview** a short list of changes per site, and remember the yes/no." That matches Hanson's live-preview design, Wu's P2/P6 split, and the finding that preference and performance diverge.
- Idea (b) is more valuable once fixes go beyond zoom: darkening grey text, a visited-link colour, calming a carousel, moving an error message. Its main risk is site redesigns. Validators that re-check a stored fix on each visit are the natural safeguard.
- Ideas (c) and (d) both answer "zoom already does this." Bigham's data shows exactly what zoom breaks, and users' own words ask for *selective* enlargement.

### Gaps
- No study was found where older adults explicitly ask for **per-site memory** of fixes, or try a "describe your vision once" profile **on websites**. All recommender evidence is from phones.
- No study was found that measures whether **decluttering** helps older adults without CVI complete web tasks.
- The Hanson ASSETS 2004 and UAIS 2005 user-study data were not opened. A search excerpt says text enlargement was used by about 41% of users, with most choosing the smallest level; this is unverified.

---

## 5. Size of the group

### Takeaway
- **US:** about 22–23% of adults 65+ report trouble seeing even with glasses (13.6 million in 2024), and objective testing finds 27.8% of adults 71+ with vision impairment (near acuity 22.3%).
- **US internet use:** 89% of adults 65+ use the internet (Pew 2026).
- My rough inference is that **on the order of 10 million US adults 65+ are online with self-reported vision trouble**. This is not a sourced figure.

### Cited Findings
- **[survey] NHIS via AFB**, "trouble seeing, even when wearing glasses or contact lenses", adults 65+: [AFB NHIS estimates](https://afb.org/research-and-initiatives/statistics/older-vision-loss/estimates-nhis)
  - 2024: 13.6 million (22.8%)
  - 2023: 12.4 million (23.1%)
  - 2022: 13.2 million (23.3%)
  - Blind or significant low vision 65+: 1.6 million (2.7%) in 2024.
  - Excludes people in institutions.
- **[study] Killeen et al., JAMA Ophthalmology, Feb 2023** (NHATS 2021, 3,026 analyzed, objective tests with usual correction). 27.8% of US adults 71+ had vision impairment: distance 10.3%, **near 22.3%**, contrast sensitivity 10.0%. [JAMA Ophthalmol abstract](https://jamanetwork.com/journals/jamaophthalmology/article-abstract/2800246)
- **[survey] Pew, 2026.** 89% of US adults 65+ use the internet; 71% have home broadband (survey Jan 30–Jun 18, 2026). [Pew fact sheet](https://www.pewresearch.org/internet/fact-sheet/internet-broadband/)
- **[survey] HINTS 2024:** 7.1% of adults 60+ self-reported vision impairment on a single item, and 65.6% of them used the internet daily. This is a narrower definition than NHIS. [medRxiv 2026](https://www.medrxiv.org/content/10.64898/2026.06.09.26353388v1.full.pdf)
- **[survey] UK, Age UK 2024–2025:** roughly 1 in 6 older people not online (ITV coverage of the March 2024 report, search excerpt); 4.7 million over-65s lack basic skills. [Age UK 2024](https://ageuk.org.uk/latest-press/articles/2024/more-than-1-in-3-over-65s-4.7-million-lack-the-basic-skills-to-use-the-internet-successfully)

### Inferences
- Rough estimate (my calculation, not a source): 13.6 million US adults 65+ with trouble seeing, times roughly 65–89% online, gives about **9–12 million US older adults online with vision trouble**.
  - The lower bound uses HINTS daily use among the vision-impaired.
  - The upper bound uses Pew's all-65+ rate. That rate is too high, because vision impairment lowers the odds of internet use.
- The *presbyopic but not impaired* group (glasses fix acuity, but contrast and glare still suffer) is larger still and is not captured by "trouble seeing" items.

### Gaps
- No figure was found for the share of **older internet users** who report difficulty reading websites specifically.
- No Ofcom figure linking vision to internet use for 65+ or 75+ was retrieved; the age breakdowns are in Ofcom's interactive tables, which were not opened.
- No Israeli figure was found.

---

## 6. Other vision-related conditions that affect screen use

### Takeaway
- The evidence is uneven:
  - **Good** for photosensitive epilepsy (a regulated, legislated harm), concussion screen limits (an RCT) and CVI clutter (qualitative).
  - **Moderate** for hemianopia (surveys and reading trials, mostly not web).
  - **Mostly qualitative or anecdotal** for visual snow, migraine and screens, vestibular reactions to web animation, and astigmatism halation.
  - **Weak or negative** for visual-stress tints.
  - **Absent** for web-specific diabetic fluctuating vision.
- Across conditions, the needs **conflict** with each other and with older adults' needs (see Q7).

### Cited Findings

#### Hemianopia / visual field loss after stroke
- **[survey] Costela, Sheldon, Walker & Woods 2018, Optom Vis Sci** (hemianopia N=91 vs normal vision N=192; 22 items). [PMC5930067](https://pmc.ncbi.nlm.nih.gov/articles/PMC5930067/)
  - **26% with hemianopia reported at least "sometimes" having difficulty with details on a computer screen, vs 7% of normal-vision participants.**
  - At least "some" difficulty watching video on a computer: 16/62.
  - Complaints included missing things on the blind side and difficulty with "text, particularly scrolling text."
  - 14/62 used assistive technology at least sometimes: moving closer (n=3), "increasing mouse icon visibility" (n=3), large font (n=2), zoom software (n=2), reading software (n=1).
  - The authors: "We are not aware of assistive technologies designed specifically to assist people with hemianopia in the use of computers."
- **[study] Kuester-Gruber et al. 2020** (RCT, N=21). Training reading on single lines of on-screen text improved speed in the trained orientation. Vertical training helped only right-sided hemianopia; horizontal training helped left-sided more. [PubMed 33146831](https://pubmed.ncbi.nlm.nih.gov/33146831/)
- **[study] Follow-up eye-tracking study, Sci Rep 2024.** On-screen reading speed was "highly correlated with" print reading speed, and the training effect was specific to reading direction. [Sci Rep 2024](https://www.nature.com/articles/s41598-024-52618-y)
- **[study] Rotated text** (N=13). Rotation slowed reading overall. Vertical (90°) rotation "may be beneficial" for right-sided but not left-sided hemianopia. [PubMed 27350288](https://pubmed.ncbi.nlm.nih.gov/27350288/)
- **[study] Brain Sciences 2024** (N=27). A computerized therapy combining floating-line text, rapid serial visual presentation and a moving window improved reading on paper and on screen. [doi:10.3390/brainsci14030259](https://doi.org/10.3390/brainsci14030259)

#### Cerebral/cortical visual impairment (CVI), adults
- **[study] Gamage et al., ASSETS 2024** (focus groups, 7 adults with CVI aged 18–24 to 55–64, onset from birth to age 57). [arXiv 2505.22983](https://arxiv.org/html/2505.22983v1)
  - **What goes wrong:**
    - Clutter and complexity are the main problem: "You cannot find what you're looking for, even though it's right in front of you." (P2)
    - Low contrast between figure and background makes things "blend in" (P2).
    - Visual stamina falls as complexity rises.
    - Audio plus visual input together is "too much information overload" (P1).
    - Small or stylised text is hard (P1).
  - **What they do today:**
    - P4 uses browser extensions to declutter.
    - P5 reads only on a computer screen and uses phone voice control to avoid looking at the screen.
    - Plain fonts.
    - A CCTV magnifier set to black on white.
    - Audiobooks.
  - **What fails:** phone text-to-speech on columns: "It just reads across the whole page at once" (P5).
  - **What they want:**
    - highlighting on request (bright borders or arrows)
    - dimming or blurring unneeded items
    - outlines only when figure and background colours are similar
    - glare control
    - standardised text
    - "vision-first" output rather than audio
    - detection of fatigue or overload
- **[survey] McDowell & Ravenscroft 2026, British Journal of Visual Impairment** (online survey, N=27 adults in 7 countries; search excerpt only, the page returned 403).
  - Symptoms "intensify in environments that are visually complex, cluttered, crowded and/or busy."
  - Anxiety 83.3%; "CVI meltdowns" 72.7%.
  - [SAGE](https://journals.sagepub.com/doi/10.1177/02646196261428921)
- **[study] Chandna et al. 2026, PLoS One** (abstract only). Higher visual function deficits persist into adulthood in early-onset CVI (n=29), compared with late-onset brain injury (n=22) and neurotypical adults (n=67). [PMC13497256](https://pmc.ncbi.nlm.nih.gov/articles/PMC13497256/)

#### Visual snow syndrome (VSS)
- **[study] Prevalence.** VSS is estimated to affect about 2% of the population (Frontiers in Neurology narrative review 2026, abstract). [Frontiers 2026](https://www.frontiersin.org/journals/neurology/articles/10.3389/fneur.2026.1961508/epub)
- **[survey] Thompson et al. 2026, Frontiers in Neurology** (qualitative, N=49 adults recruited partly via Reddit and Facebook; 40 reported photophobia). [PMC13686838](https://pmc.ncbi.nlm.nih.gov/articles/PMC13686838/)
  - "It makes reading, especially on screens difficult and effortful."
  - "Distracting, distressing, difficulty focusing on things in front of me (screens, text)."
  - "I always have to take my sunglasses with me. I can't read texts with high contrasts."
  - "I have found ways to cope like painting my walls dark at home, using dark mode with gray text and using tinted glasses. Still, I find it difficult to read because I see lines as wavy and text is doubled."
  - "It adds a lot of clutter and can make it hard to focus on what I'm trying to look at."
  - A participant also described being unable to read after "an 8-hour day working at a computer."
- **[survey] Portuguese general-population surveys 2022, PLoS One** (Study 1 N=564; trigger question answered by 78). [PLoS One 2022](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0276971)
  - Reported triggers: "Looking at tv or computer for a long time" (4 people), darkness or dim light (7), changes in luminosity (7), passing from dark to bright (5), intense lights (8).
  - Computer-screen hours did **not** correlate with how often visual snow was seen.
  - These are general-population "visual snow" counts, not diagnosed VSS.
- **[study] Retrospective analysis, 40 patients:** "bright and dark surfaces … along with the viewing of computer screens" were the most provocative conditions (search excerpt). [ResearchGate](https://www.researchgate.net/publication/370104029_Historical_Diagnostic_and_Chromatic_Treatment_in_Visual_Snow_Syndrome_A_Retrospective_Analysis)

#### Migraine and light sensitivity (photophobia)
- **[study] Prevalence of photophobia in migraine:**
  - Interictal photophobia (between attacks) in "up to 74%" of people with migraine (crossover fMRI study, from its introduction). [PMC9367056](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9367056/)
  - Over 80% of youth with migraine report photophobia (pilot study). [PMC12247752](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12247752/)
- **[survey] Triggers:** light was a trigger for 38.1% of 1,207 patients with migraine (search excerpt). [PubMed 17403039](https://pubmed.ncbi.nlm.nih.gov/17403039/)
- **[study] Routine questioning misses light sensitivity:** 24% denied light and sound sensitivity on routine questions, but 93% were aware of it after further questioning (search excerpt). Relevant to "describe your vision once": self-report under-states. [PubMed 17868350](https://pubmed.ncbi.nlm.nih.gov/17868350/)
- **[study] Pattern glare:** "Visual stimuli are common triggers of migraine and are associated with pattern glare" (title only; striped patterns such as dense lines of text). [PubMed 17040340](https://pubmed.ncbi.nlm.nih.gov/17040340/)
- **[study] Light colour:** Sharp, Fani & Schwedt 2026 (randomized crossover, N=21 during untreated attacks). The abstract cites evidence that blue and red light worsen pain and green may relieve it; it tested blue-, cyan-, green- and red-enriched white light. Results not retrieved. [doi:10.1007/s40120-026-00975-3](https://doi.org/10.1007/s40120-026-00975-3)
- **[blog/vendor] Dark mode for migraine:** the claim that 52% of dark-mode users switch for migraine appears only on a vendor blog with an untraceable source. **Not verified; do not use.** (Reported by search; no reliable URL.)
- **[forum posts: 1 person]** DoreenMichele (HN 2020): "Some people use it because they have migraines and bright lights trigger their headaches … Some people are photophobic … and just favor darker websites generally." This is a third-party statement, not first-person. [HN 23200163](https://news.ycombinator.com/item?id=23200163)

#### Post-concussion screen sensitivity
- **[study] Macnow et al. 2021, JAMA Pediatrics** (RCT, N=125, ages 12–25). [PMC8424526](https://pmc.ncbi.nlm.nih.gov/articles/PMC8424526)
  - Permitting screens in the first 48 hours after concussion gave a median recovery of 8.0 days, vs 3.5 days with screen abstinence (HR 0.51).
  - Median screen time was 630 vs 130 minutes.
  - The authors call this "preliminary".
- **[study] AJNR 2021** (12 people with post-concussion visual motion sensitivity vs 10 controls). Patients had more symptoms while viewing provocative videos, and greater fMRI activation in visual-vestibular regions. [AJNR 42(5):930](https://www.ajnr.org/content/42/5/930)
- **[study] Brain Sciences 2026:** visually induced dizziness "in complex visual environments" is common after concussion (abstract). [doi:10.3390/brainsci16070719](https://doi.org/10.3390/brainsci16070719)
- **[report] Canadian Concussion Centre webinar, Jan 2026** (not peer reviewed). Describes a study in which reading on a non-LCD screen produced fewer symptoms than an LCD screen. A clinical article says symptoms are "especially common with scrolling, busy visual environments, fast-moving videos". [UHN slides](https://www.uhn.ca/Krembil/Canadian-Concussion-Centre/Education/Documents/CCCWebinar-Winter2026-Screens.pdf)
- **[study] Tosta et al. 2026** (N=325 persistent post-traumatic headache; uncontrolled clinical cohort). Light sensitivity is highly individual by wavelength. Among people whose photosensitivity was nearly eliminated by matched tinted lenses, 92.6% reported fewer headaches. [PMC13511620](https://pmc.ncbi.nlm.nih.gov/articles/PMC13511620/)

#### Visual stress (Meares-Irlen)
- **[study] Suttle & Conway, Clin Exp Optom 2024/2025** (randomized double-masked crossover, N=29, ages 11–72). [T&F](https://www.tandfonline.com/doi/full/10.1080/08164622.2024.2302822)
  - Reading speed was higher and discomfort lower **with a tint than without**.
  - There was **no difference between the "optimal" and a sub-optimal (placebo) tint**: "precision tints are no more helpful than sub-optimal, placebo tints."
  - 47% preferred the optimal tint and 39% the placebo tint.
  - Note: some search summaries called this simply "not effective", which is incomplete.
- **[study] Systematic reviews** find most visual-stress trials at high risk of bias. Pattern glare is a hypothesized mechanism (search excerpt). [ResearchGate review](https://www.researchgate.net/publication/305219365_A_systematic_review_of_controlled_trials_on_visual_stress_using_intuitive_overlays_or_colorimeter)

#### Diabetic retinopathy and diabetes (fluctuating vision)
- **[report/guidance] RNIB:** diabetes-related blur "can change during the day or from day to day, depending on your blood sugar level"; wait until vision is stable before buying glasses (search excerpt). [RNIB](https://www.rnib.org.uk/eye-health/eye-conditions/diabetes-related-eye-conditions)
- **[report/guidance] MedlinePlus:** high or rapidly changing blood sugar "often causes blurred vision that is usually brief and temporary." [MedlinePlus](https://medlineplus.gov/ency/article/001212.htm)
- **[report/guidance] AARP:** as retinopathy worsens, vision "may fluctuate between clear and blurry" (search excerpt). [AARP](https://www.aarp.org/health/conditions-treatments/info-2019/diabetic-retinopathy)
- No web- or screen-specific study was found.

#### Astigmatism and keratoconus (halation in dark mode)
- **[study] Piepenbrock et al. 2013:** dark-on-light (positive polarity) gave better acuity and proofreading for **both younger and older adults**; "strongly recommended independent of observer's age." The authors attribute this to higher luminance causing pupil constriction and less blur. A citing commentary notes that cataract patients were not tested. [Ergonomics abstract](https://informahealthcare.com/doi/abs/10.1080/00140139.2013.790485)
- **[forum posts: 1 first-person + 2 third-party, Hacker News]**
  - aasasd (2020, has astigmatism): "light-on-dark is terrible if the person has astigmatism: the edges get very blurry and doubled … For reading, dark mode is torture—both with bright white text and low-contrast dark … I like dark mode for the OS interface". [HN 23496286](https://news.ycombinator.com/item?id=23496286)
  - _g0xr (2026): light-on-dark can be "a blurry, uncomfortable mess … many people use their computer or phone without their glasses." [HN 49302539](https://news.ycombinator.com/item?id=49302539)
- **[blog/vendor]** Several blogs claim halation in dark mode for astigmatism and suggest #CCCCCC–#D4D4D4 text instead of pure white. One concedes "direct studies on astigmatism and dark mode specifically are limited." [colorcontrast.org blog](https://www.colorcontrast.org/blog/why-dark-mode-text-hard-to-read/)
- No keratoconus-specific screen study was found.

#### Digital eye strain
- **[study] JOGH 2026 meta-analysis:** pooled asthenopia prevalence 51% (95% CI 50–52%); 90% among digital device users; 77% among computer workers. Commonest symptoms: eye tiredness (65%), strain (47%), burning (43%) (search excerpt). [JOGH 2026](https://jogh.org/2026/jogh-16-04053)
- **[study] Sheppard & Wolffsohn 2018, BMJ Open Ophthalmology review:** prevalence "may be 50% or more among computer users." [PubMed 29963645](https://pubmed.ncbi.nlm.nih.gov/29963645/)
- No web-design-specific evidence was found, such as which page features worsen strain.

#### Vestibular disorders and motion sensitivity (animation, parallax)
- **[report, 2 interviewees] Head 2015/2020, A List Apart.** [A List Apart](https://alistapart.com/article/designing-safer-web-animation-for-motion-sensitivity/)
  - Interviewees: Greg Tarnoff ("experiences vertigo and migraines") and Craig Grannell ("experiences dizziness").
  - Triggers named:
    - large areas of motion and parallax-like effects
    - the Apple.com carousel with no pause control
    - parallax backgrounds and scrolljacking on the iPhone product page
    - a horizontal scroll on wired.co.uk ("a nasty surprise")
    - iOS 7 3D zoom transitions
  - Tarnoff (comment): "Sometimes even the allusion to motion can be enough." He built a prototype site-wide motion toggle.
  - "Not one person I spoke with said that they want to see all interface animation eliminated."
  - iOS "reduce animation" "leaves much to be desired" (secondhand).
- **[report/guidance] web.dev:** parallax can trigger vestibular reactions because "background elements move at a different rate than foreground elements"; reactions include "dizziness, nausea, and migraine headaches." [web.dev](https://web.dev/articles/prefers-reduced-motion)
- **[report/guidance] WCAG 2.3.3 Animation from Interactions** is Level **AAA**, so it is rarely required. [W3C](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)
- **[study] PPPD and vestibular migraine:** heightened sensitivity to "visually complex environments" (PPPD review 2026); interictal "visually induced dizziness" in vestibular migraine (2026 review). [Frontiers Neurol 2026 PPPD](https://doi.org/10.3389/fneur.2026.1938453); [Frontiers Neurol 2026 VM](https://doi.org/10.3389/fneur.2026.1800235)
- **[forum posts: 1 person]** wackget (HN 2023), about a site: "inaccessible to anyone with vertigo, visual processing or balance disorders … doesn't respect the browser's `prefers-reduced-motion` preference." [HN 38195980](https://news.ycombinator.com/item?id=38195980)
- **[survey, informal]** An iMore reader poll found about 28% reported mild or serious motion sickness with iOS 7. Not a formal study; app/phone (search excerpt; URL not retrieved).

#### Photosensitive epilepsy (flashing)
- **[report] Epilepsy Foundation Twitter attack, November 2019.** At least 30 accounts tweeted strobing GIFs and videos at the Foundation's followers during Epilepsy Awareness Month; no account was hacked. [TIME](https://time.com/5752038/epilepsy-foundation-cyberattack-cause-seizures); [CyberScoop](https://www.cyberscoop.com/epilepsy-foundation-twitter-strobe-light-videos-gifs-cybercrime/)
  - Twitter then banned APNGs, but autoplay stays on by default (search excerpt).
- **[report] UK Online Safety Act 2023, s.183 ("Zach's Law").** Sending or showing flashing images to a person with epilepsy with intent to cause harm is an offence, punishable by up to 5 years. The communications offences came into force on 31 January 2024, according to press coverage of that date and the GOV.UK release titled "…from today". The Act's text on legislation.gov.uk was not checked. [GOV.UK](https://www.gov.uk/government/news/cyberflashing-epilepsy-trolling-and-fake-news-to-put-online-abusers-behind-bars-from-today); [Epilepsy Society](https://www.epilepsysociety.org.uk/zachslaw)
- **[report/guidance] WCAG 2.3.1** (Level A): no more than three flashes in any one-second period. [W3C](https://www.w3.org/WAI/WCAG21/Understanding/three-flashes-or-below-threshold)
- **[study] Trace Center:** a spinning-beacon GIF was not hazardous at native size, but a triple-size version exceeded the flash thresholds. **Hazard depends on rendered size**, so zoom can make safe content unsafe. [Trace Center](https://trace.umd.edu/?p=1669)
- **[study]** South et al. 2021, "Detecting and defending against seizure-inducing GIFs in social media" (title only; findings not retrieved). [Northeastern](https://vis.khoury.northeastern.edu/pubs/South2021DetectingDefendingSeizure)

### Inferences (per condition: fit with a client-side AI page modifier)
- **Hemianopia:**
  - Today's workarounds are generic (zoom, a bigger cursor). Researchers know of no computer AT for hemianopia.
  - Plausible page-level helps, all untested on the web:
    - side-aware layout: shift content into the seeing hemifield
    - single-column, short lines
    - a visible line-start marker for left-sided loss
    - stopping scrolling or marquee text, which users already complain about
- **CVI:**
  - This is the strongest case for "calm the page".
  - CVI users want *selective* suppression plus highlighting-on-request. That fits an agent that finds "the thing the user asked for" and dims the rest.
  - Highlighting must not flash (see Q7).
- **VSS, migraine and photophobia, post-concussion:**
  - They share needs:
    - lower overall luminance
    - avoiding pure-white backgrounds and maximum contrast
    - less motion and scrolling
    - possibly fewer high-contrast stripes (pattern glare)
  - Because wavelength sensitivity is individual (Tosta 2026) and preference differs from performance (While 2024), **user-tunable tints with live preview** beat preset themes.
  - For concussion, the evidence favours *limiting* screen exposure early. A product cannot claim to make screens safe after concussion.
- **Visual stress:** the evidence supports "some tint helps comfort" but not "precise colour matters." A simple tint option is defensible; a diagnostic colour-matching feature is not.
- **Diabetic fluctuation and migraine episodes:** these need **quick, temporary "today" adjustments** on top of any saved profile. This challenges "describe once."
- **Vestibular:**
  - WCAG 2.3.3 is AAA, so the motion triggers users name are common on the web: carousels without pause, parallax, scrolljacking.
  - A per-site "freeze motion" fix that keeps controls working directly fills a gap left by sites that ignore `prefers-reduced-motion`.
- **Photosensitive epilepsy:**
  - Protection must be **pre-emptive**. If the extension needs 30 s–4 min to build a fix, a flashing GIF will already have played.
  - The safe design is a default rule (pause autoplay GIFs and videos until clicked) rather than an AI repair after the fact.
  - The Trace Center result means enlarging media can push it over thresholds, so validators should check flash risk after any enlargement.

### Gaps
- No web- or screen-specific study was found for **diabetic retinopathy**, **keratoconus**, or **digital eye strain by page design**.
- No peer-reviewed survey of people with **vestibular disorders** about website animation was found (no CHI or ASSETS hits). The evidence is 2 interviewees plus guidance pages.
- No controlled study was found that tests **dark mode or screen brightness** against migraine, VSS or concussion outcomes. Those recommendations come from patients and clinicians.
- No study was found that tests **hemianopia-specific web layout changes**.
- Visual Snow Initiative, Stroke Association, CVI Society/Perkins and migraine charity sources were **not reached**. Searches surfaced journal papers instead.
- **Reddit** voices (r/visualsnow, r/migraine, r/Photophobia, r/concussion, r/astigmatism, r/stroke) were not accessible, so first-person web complaints for these conditions are under-represented.
- The prevalence of photosensitive epilepsy among people with epilepsy (often quoted as about 3–5%) was not verified against a primary source.

---

## 7. Conflicts between groups' needs

### Takeaway
- The needs collected here directly contradict each other:
  - **polarity** (dark text on light vs light on dark)
  - **contrast level** (maximum vs reduced)
  - **luminance** (brighter vs dimmer)
  - **motion and flashing** (attention cues vs triggers)
  - **layout change** (declutter vs keep familiar)
- Polarity effects vary by individual, not by age. A single "accessible theme" will harm some users. Per-person, per-site, previewed settings are the evidence-backed answer.

### Cited Findings
- **Polarity:**
  - [study] Positive polarity (dark on light) is better for younger and older adults (Piepenbrock 2013) and is favoured by people with astigmatism (forum: aasasd).
  - **But** in WebAIM 2018, 71.2% of high-contrast low-vision users preferred light on dark (prior notes), and some older users find dark mode "a relief" (HN m463).
  - [study] While & Sarvghad 2024: the polarity that performs best is individual, not age-based, and often differs from what people prefer.
  - Sources: [Piepenbrock abstract](https://informahealthcare.com/doi/abs/10.1080/00140139.2013.790485); [HN 23496286](https://news.ycombinator.com/item?id=23496286); [WebAIM 2018](https://webaim.org/projects/lowvisionsurvey2/); [HN 46027235](https://news.ycombinator.com/item?id=46027235); [arXiv 2409.10841](https://arxiv.org/abs/2409.10841)
- **Contrast level:**
  - Older adults complain about low-contrast grey text and need **more** contrast (W3C; HN __z, DanBC).
  - A VSS participant "can't read texts with high contrasts" and uses "dark mode with gray text" (Thompson 2026).
  - The W3C LVTF wiki notes that high contrast raises both legibility **and** fatigue for light-sensitive readers (prior notes).
  - Sources: [W3C WAI](https://www.w3.org/WAI/older-users/); [PMC13686838](https://pmc.ncbi.nlm.nih.gov/articles/PMC13686838/); [W3C LVTF](https://www.w3.org/WAI/GL/low-vision-a11y-tf/wiki/User_stories_-_use_cases)
- **Luminance:**
  - Brighter displays help offset falling retinal illuminance in older eyes (Piepenbrock's luminance hypothesis).
  - People with photophobia (up to 74% of people with migraine between attacks; 40 of 49 in the VSS sample; post-traumatic headache) need **less** light.
  - Sources: [Piepenbrock abstract](https://informahealthcare.com/doi/abs/10.1080/00140139.2013.790485); [PMC9367056](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9367056/)
- **Motion and flashing:**
  - CVI participants asked for "flashing, bright-colour borders, arrows" to locate objects (Gamage 2024).
  - Flashing is exactly what photosensitive epilepsy (WCAG 2.3.1) and vestibular users (Head 2015) need removed.
  - Sources: [arXiv 2505.22983](https://arxiv.org/html/2505.22983v1); [W3C 2.3.1](https://www.w3.org/WAI/WCAG21/Understanding/three-flashes-or-below-threshold); [A List Apart](https://alistapart.com/article/designing-safer-web-animation-for-motion-sensitivity/)
- **Declutter vs stability:**
  - CVI users want items removed or dimmed (Gamage 2024).
  - Older users depend on familiar layouts and written step lists, and abandon redesigned sites (NN/g 2013).
  - Sources: [arXiv 2505.22983](https://arxiv.org/html/2505.22983v1); [NN/g 2013](https://www.nngroup.com/articles/usability-seniors-improvements/)
- **Enlargement vs field loss:** enlargement shrinks how much is visible at once, which works against peripheral or hemianopic field loss (prior notes: Bruggeman & Legge 2002). Hemianopia users already report missing things on the blind side (Costela 2018). [PMC5930067](https://pmc.ncbi.nlm.nih.gov/articles/PMC5930067/)
- **Tint precision:**
  - Post-traumatic photosensitivity is highly wavelength-individual (Tosta 2026), which argues for personal tuning.
  - In visual stress, a precisely chosen tint was no better than a placebo tint (Suttle & Conway), which argues that a simple tint is enough.
  - The populations differ, so these do not directly contradict each other. Each condition may need different defaults.
  - Sources: [PMC13511620](https://pmc.ncbi.nlm.nih.gov/articles/PMC13511620/); [T&F](https://www.tandfonline.com/doi/full/10.1080/08164622.2024.2302822)

### Inferences
- These conflicts are a strong argument **against** one-size "accessibility modes" (overlays or presets) and **for** the extension's model:
  - a per-user profile
  - per-site fixes
  - previews the user accepts or rejects
  - validators that check each fix against the user's own constraints, for example "never introduce flashing", "keep luminance below X", "keep layout order"
- A profile should carry **hard constraints** as well as preferences. Examples: "photosensitive: never animate or flash"; "vestibular: no motion"; "photophobic: cap background luminance".
- Validators can then reject AI-written changes that fix one problem while creating another, such as a CVI "flash to locate" highlight for a user who is also photosensitive.

### Gaps
- No study was found that tests a personalized, conflict-aware web adaptation across mixed conditions, for example an older adult who also has migraine.
- No data was found on how often these conditions co-occur in older adults' web use, such as presbyopia plus migraine or post-stroke hemianopia plus age-related contrast loss.
