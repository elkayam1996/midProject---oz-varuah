# Web needs of people with color vision deficiency (color blindness) and the tools they use (as of 14 December 2026)

Scope: websites and web apps used in a browser. Where evidence is about phone apps, AR headsets, TV or the physical world, it is marked.

How the evidence is labeled:
- **[Study]**: peer-reviewed paper, thesis or preprint. Year and N are given.
- **[Survey]**: questionnaire. Year and N are given.
- **[Forum]**: posts by individuals, with a count of separate people.
- **[Store]**: extension store listing or reviews, as fetched on 2026-12-14.
- **[Vendor]**: a company describing its own product.

Method limits (please read):
- **Reddit could not be opened directly in this session.** The fetch tool was blocked for reddit.com and old.reddit.com. Reddit voices come instead from:
  - the ASSETS 2023 paper, which coded 235 r/colorblind posts;
  - a BuzzFeed compilation of an AskReddit thread, with usernames;
  - other forums.
- The web-search budget ran out before I could search IEEE VIS/TVCG for 2023–2026 chart-recoloring papers. That area is listed as a gap.
- Some figures come only from search-result summaries of pages I could not open. Each one is flagged "(search summary only)".

---

## 1. Who is affected: types and prevalence

### Takeaway
About 8% of men and 0.5% of women have inherited red-green CVD. Most of them, about 5% of men, have the mildest common form, deuteranomaly. Blue-yellow (tritan) CVD and total color blindness (achromatopsia) are each roughly 1 in 30,000–50,000. The market is therefore overwhelmingly red-green, and mostly mild or moderate.

### Cited Findings
- **Overall rates.** "Worldwide 8% of men" and "0.5% of women" have a red/green deficiency — [Colour Blind Awareness, Types of colour blindness](https://www.colourblindawareness.org/colour-blindness/types-of-colour-blindness/)
- **Breakdown of the 8% of men** — [Colour Blind Awareness](https://www.colourblindawareness.org/colour-blindness/types-of-colour-blindness/):

  | Type | Share of men |
  |---|---|
  | Deuteranomaly | ~5% |
  | Deuteranopia | ~1% |
  | Protanopia | ~1% |
  | Protanomaly | ~1% |

- **Rare types and acquired CVD** — [Colour Blind Awareness](https://www.colourblindawareness.org/colour-blindness/types-of-colour-blindness/):
  - Tritan types and achromatopsia: "perhaps 1 in 30-50,000 people".
  - Monochromacy: "approximately 1 person in 33,000".
  - Acquired deficiency: "as many as 3% of the population could be affected". The page itself says reliable statistics are hard to find.
- **NEI (US National Eye Institute) type descriptions.** The page gives no prevalence numbers — [NEI, Types of color vision deficiency](https://www.nei.nih.gov/learn-about-eye-health/eye-conditions-and-diseases/color-blindness/types-color-vision-deficiency):
  - Deuteranomaly is "the most common type of red-green color vision deficiency". NEI calls deuteranomaly and protanomaly mild and says deuteranomaly "usually doesn't interfere with daily activities".
  - Protanopia and deuteranopia: the person cannot tell red from green at all.
  - Tritanomaly: trouble telling blue from green and yellow from red.
  - Tritanopia: trouble telling blue from green, purple from red and yellow from pink, and colors look less bright.
  - Complete CVD (monochromacy, also called achromatopsia): no color at all. Depending on the type, vision may also be less clear, with more light sensitivity. In other words, these users overlap with low-vision users.
- **Other prevalence sources:**
  - A 2012 review gives about 8% of men and about 0.4% of women among European Caucasians — [PubMed 22472762](https://pubmed.ncbi.nlm.nih.gov/22472762/) (search summary only).
  - A 2025 Ophthalmology meta-analysis covers children and adolescents from 1932 to 2022 — [PubMed 40769301](https://pubmed.ncbi.nlm.nih.gov/40769301/). The page would not load, so I could not extract its numbers.
- **Worldwide count.** One paper puts people living with CVD at "over 300 million" — [Jamil & Denes 2024, arXiv 2401.10357](https://arxiv.org/pdf/2401.10357v2)

### Inferences
- Roughly 6 in 7 affected men have an "anomalous" (partial) form, not a total loss of red or green. Many therefore see some difference that is too small to trust. This fits the ASSETS 2023 finding (section 3) that people use recoloring mainly to *confirm* a difference they suspect.
- Achromats see only lightness. Recoloring filters cannot help them. Only non-color cues help: text, symbols, patterns and lightness contrast.
- Tritan users are rare. Tools often skip them; for example, ClearColorVision removed tritan testing (section 3).

### Gaps
- I could not open the 2025 Ophthalmology meta-analysis or any NEI page that gives US prevalence numbers.
- I found no reliable prevalence for Israel or for Hebrew-speaking users.
- Acquired, age-related tritan-like loss (from diabetes, glaucoma or cataract) may be more common than inherited tritan CVD. I found no figure I could cite.

---

## 2. What goes wrong on websites, by task, and how badly it hurts

### Takeaway
The best quantitative source is a 2024 survey of 381 people with CVD. About 80% of those who shop or bank online report at least some difficulty there. The top problems are:
- identifying colors that have no label;
- reading colored text on colored backgrounds;
- matching colors that have no label.

Color-coded diagrams, maps and graphs dominate at work and school. Red/green up/down in trading is the most-cited single high-stakes case. Most evidence describes **friction and slowdown** ("a bit annoying") rather than being locked out. The exceptions are trading charts and color-only product choices, where people describe it as "impossible".

### Cited Findings
**Mazur 2024, University of Waterloo MSc thesis [Survey, 2024, N=381 people with red-green CVD, 280 male, Canada and US]** — [UWSpace record](https://uwspace.uwaterloo.ca/handle/10012/20713). Full text read from the PDF.
- **Share reporting at least a little difficulty, by area:**

  | Area | Share | Count |
  |---|---|---|
  | Online shopping/banking | 80.3% | 200/249 |
  | Social media | 88.2% | 283/321 |
  | Gaming and eSports | 88.0% | 212/241 |
  | School | 96.0% | 145/151 |
  | Work/volunteering | 77.2% | 166/215 |
  | Travelling (lowest) | 54.1% | 138/255 |

- **Online shopping/banking tasks**, by number of respondents reporting difficulty:

  | Task | Respondents |
  |---|---|
  | Identifying colours without labels | 114 |
  | Reading coloured letters on various backgrounds | 106 |
  | Selecting colours that match without labels | 105 |
  | Perceiving the colour described on labels | 91 |
  | Coordinating colour selection | 90 |
  | Detecting patterns in items | 81 |
  | Reading text or numbers | 46 |
  | Reading charts | 43 |

- **Online shopping/banking by sub-group** (Table 10.2):
  - Men: "identifying colours without labels" 61.0%, "selecting colours that match without labels" 50.0%, "reading coloured letters on various backgrounds" 49.4%.
  - Adults: identifying colours without labels 58.1%, reading coloured letters 58.1%.
- **Top tasks in other areas:**
  - Social media: "reading coloured text" (204) and "interpreting coloured images" (177).
  - Gaming: "reading coloured letters on various backgrounds" (136), "matching colours" (132), "identifying targets/objects" (117).
  - School, work and hobbies: "colour-coded diagrams", "colour-coded plans/instructions", "maps" and "graphs". At school, colour-coded diagrams were hard for 61.7% of men and 81.3% of women.
- **More than one device.** 66.0% (140/212) of online shoppers reported trouble on more than one display (phone, laptop and so on).
- **Severity caveat:** the survey's threshold is "at least a little difficulty". That is a low bar.

**Geddes, Flatla & Connelly, "30 Years of Solving the Wrong Problem", ASSETS 2023 [Study, 2023: 235 r/colorblind posts plus 1,442 comments; observation study with N=21 people with CVD doing 14 color tasks]** — [Semantic Scholar record](https://api.semanticscholar.org/graph/v1/paper/DOI:10.1145/3597638.3608407?fields=title,authors,year,venue,abstract); details from a secondary review — [a11ybob summary](https://a11ybob.com/writing/reviews/69b0a4e4c492cf9b0ae5e7b5). I could not open the ACM full text (HTTP 403).
- The 14 tasks fell into three groups: naming colours, telling colours apart, and identifying colour-based characteristics.
- One coping strategy observed: using lightness to tell visited links from unvisited ones.

**Banking, finance and trading (red/green up/down):**
- **[Vendor]** Futubull, a trading app with 19 million users, says red-green colour-blind investors "find it impossible to identify upward and downward price movements". It also says they must interpret "symbols or data" as a workaround. Futubull shipped two fixes:
  - a pink-green scheme;
  - hollow vs. solid candlesticks, so up and down no longer depend on color.
  It planned to bring these to its web version — [Android Developers story](https://developer.android.com/stories/apps/futu)
- **[Forum, 2025, 1 person]** On the Trading 212 community forum, user johann221173 wrote (8 Dec 2025): "I'm colour-blind so the red/green candles all look the same to me. ... On TradingView I am able to modify the colours, but i am unable to on the T212 charts." Staff replied: "There's currently no option to change the colours" — [Trading 212 Community](https://community.trading212.com/t/change-candle-colour-on-chart/89105). The same page lists related threads, which may not all be about CVD:
  - "Colour Blind option" (7 replies, 347 views)
  - "How do i change the colour of candles sticks?" (596 views)
  - "Candle stick colours" (1,116 views)
- **[Vendor]** Some apps now have their own fixes:
  - Robinhood has an "Accessible colors" toggle "for red-green colorblindness" in its app — [Robinhood support](https://robinhood.com/us/en/support/articles/accessibility-options/).
  - Stock Events swaps red for magenta-pink on mobile and web. The setting "is saved locally on each device or browser and does not sync across devices" — [Stock Events help](https://stockevents.app/en/help/use-accessible-colors).

**Shopping (swatches and product colors):**
- **[Forum, 2021, 1 relevant person]** In an AskReddit thread (over 5,500 responses), u/blipsman wrote: "Shopping for clothes. ... So I hate when clothing store tags or website color options either have number codes or non-descriptive names..." — [BuzzFeed compilation of the thread, 2021](https://www.buzzfeed.com/alexalisitza/issues-color-blind-people-face?origin=spl); original thread at reddit.com/r/AskReddit/comments/lfrdjo
- **Forms (required fields and errors shown only by color):**
  - **[Audit data]** The Government of Canada's audit database lists these WCAG 1.4.1 failures: "Identifying required or error fields using color differences only", "Links must be distinguished from surrounding text in a way that does not rely on color", and "Creating links that are not visually evident without color vision" — [Canada Digital Accessibility Toolkit, WCAG issues grouped by criterion](https://a11y.canada.ca/wcag-issues/en/grouped/)
  - The W3C user story "Lexie" (an older online shopper who "cannot see all colors equally well") is an **illustrative persona, not a real person** — [W3C WAI](https://www.w3.org/WAI/people-use-web/user-stories/story-four/)

**Links, email and web apps:**
- **[Forum, 2020, 1 person]** Dimitri Merejkowsky wrote: "it's not a big thing but I'm color-blind and some websites render links only by a change of the foreground color ... It's a bit annoying and it's one of the reasons I use the 'reader view' feature of Firefox." — [dev.to comment, 23 Jul 2020](https://dev.to/dmerejkowsky/comment/12d5o)
- **[Forum, 2021, 2 relevant people]**:
  - u/egoalter: "Getting emails from colleagues telling me their comments can be found below in red."
  - u/Apoc-kha-lypse: "I play Among Us, and sometimes I would vote myself or the wrong person out because I couldn't differentiate colors." This is a game, not the web.

  — [BuzzFeed/AskReddit 2021](https://www.buzzfeed.com/alexalisitza/issues-color-blind-people-face?origin=spl)
- **[Vendor]** GitHub offers "light and dark colorblind themes". This suggests its red/green diffs and status colors were a known problem — [GitHub Docs, theme settings](https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-personal-account-on-github/managing-user-account-settings/managing-your-theme-settings)

**Charts and figures:**
- **[Study, 2022 (older but key)]** Angerbauer et al., CHI 2022: 1,710 figures from visualization papers were shown under 4 simulated CVDs and rated by 200 crowdworkers (30,000 ratings). About 60% were rated accessible, so roughly 40% were not. The authors found "accessibility issues are subjective and hard to detect". Caveat: the ratings were of simulations, not by people with CVD — [paper page](https://visvar.github.io/pub/angerbauer2022accessibility.html)
- **[Study, 2025, N=18 men with CVD: 10 deuteranopia, 5 protanopia, 3 tritanopia]** Sajek et al., Journal of Imaging, built 12 color schemes for a real healthcare homepage (Helsi):
  - Red complementary schemes averaged 1.79/5 for deuteranopes.
  - Blue-primary schemes scored best for red-green users (deuteranopia 4.51, protanopia 4.44).
  - Tritanopes rated blue-primary lowest (3.98) and red-primary highest (4.42).
  - Contrast alone did not explain the ratings.

  — [PMC12387176](https://pmc.ncbi.nlm.nih.gov/articles/PMC12387176/)

**How badly it hurts:**
- NEI calls the most common type "mild" — [NEI](https://www.nei.nih.gov/learn-about-eye-health/eye-conditions-and-diseases/color-blindness/types-color-vision-deficiency).
- A web developer calls color-only links "not a big thing ... a bit annoying" — [dev.to](https://dev.to/dmerejkowsky/comment/12d5o).
- A trading vendor uses "impossible" — [Futubull](https://developer.android.com/stories/apps/futu).
- The Mazur survey (2024, N=381) found difficulty is almost universal across areas of life, but its threshold is "at least a little" — [Mazur 2024](https://uwspace.uwaterloo.ca/handle/10012/20713).

### Inferences
- **Ranking of web tasks by harm.** This weighs frequency (Mazur) against stakes (finance, purchases):
  1. **Unlabeled product colors and swatches.** This is the top online-shopping task in N=381, and wrong purchases cost money.
  2. **Red/green up/down and gain/loss** in trading and banking dashboards. High stakes, and vendors themselves use the word "impossible".
  3. **Color-coded charts, maps and diagrams** (legends, heatmaps, multi-line charts). Most frequent at work and school.
  4. **Colored text on colored backgrounds**, including status text.
  5. **Required or error fields, links and status dots shown only by color.** Common, but usually a mild annoyance that users get around.
- I found no evidence for travel seat maps or availability calendars, nor for news election or weather maps on the web (see Gaps).
- Most CVD users are not blocked. They are slowed down, unsure, and occasionally wrong. In a pitch, the honest wording is "removes uncertainty and errors in specific color-dependent tasks", not "makes the web usable".

### Gaps
- No data on task abandonment, wrong purchases or financial losses caused by CVD on websites.
- No first-person evidence found for:
  - airline seat maps;
  - booking availability calendars;
  - election or weather maps on news sites;
  - Google Calendar or Gmail label colors;
  - status dots in SaaS dashboards.

  These are plausible, but I could not cite them.
- I could not read the full Mazur tables of online-shopping difficulty by severity level (moderate vs. extreme). The PDF text extraction was partial.

---

## 3. What people do today, and where each option fails

### Takeaway
About two-thirds of people with CVD modify their displays somehow. Only 25% rate any aid as highly effective.

| Option | What it does well | Where it fails |
|---|---|---|
| OS color filters | Widely available | Whole-screen, always-on; distort photos and familiar colors; never name a color; users toggle them on and off |
| Browser extensions | Free | Almost all are filters or simulators. Google's Color Enhancer (about 200K users) has not been updated since Feb 2024 and draws "must re-enable on every page" complaints. Newer ones have 1–18 users. Two have disappeared |
| Phone color-identifier apps | Name a color | Aimed at another screen, so clumsy for the web |
| Color-correcting glasses | Some lab gains for some users | Fail to restore normal color vision in most controlled studies |

### Cited Findings
**What people actually use [Survey, 2024, N=381]** — [Mazur 2024](https://uwspace.uwaterloo.ca/handle/10012/20713)
- 64.6% (246) made changes or modifications to their displays; 35.2% (134) made none.
- Aids most often rated effective:

  | Aid | Men | Women |
  |---|---|---|
  | Trial-and-error changes to display color and brightness | 51.0% (79) | 52.3% (34) |
  | "Colour contrast enhancing apps, such as Windows Colour Filters" | 45.2% (70) | 38.5% (25) |
  | "Cell phone apps that identify the colours of objects on other digital displays" | 27.7% (43) | 41.5% (27) |

- About 90% of those who tried an aid found at least one at least a little effective. Fewer than 3% found one ineffective. **Only 25% rated modifications highly effective.**
- The author suggests a reason: software "improves discrimination by moving the colours off the lines of confusion ... but distorts the colours within the scene". The thesis recommends aids be "more accommodating and customizable".

**OS color filters (all apply to the whole screen):**
- **Windows** colour filters were the tool used in the ASSETS 2023 study. 15 of 21 participants did not use them always-on as designed. Many toggled them with keyboard shortcuts to compare colors — [a11ybob summary of ASSETS 2023](https://a11ybob.com/writing/reviews/69b0a4e4c492cf9b0ae5e7b5)
- **macOS** Color Filters offer Grayscale, Red/Green (protanopia), Green/Red (deuteranopia), Blue/Yellow (tritanopia) and Color Tint, with an intensity slider — [Apple Mac User Guide](https://support.apple.com/guide/mac-help/change-display-settings-for-accessibility-unac089/mac)
- **Android** Color correction offers Deuteranomaly, Protanomaly, Tritanomaly and Grayscale, with an Intensity slider. "Lower values keep colors more natural, while higher values provide more color separation". It applies "across your device, including apps, photos, and media" — [Google Android Accessibility Help](https://support.google.com/accessibility/android/answer/6151850)
- **iOS** Color Filters (Settings → Accessibility → Display & Text Size → Color Filters) have "preset filters, color intensity, and color tint" — [Robinhood support page describing iOS settings](https://robinhood.com/us/en/support/articles/accessibility-options/)

**Where filters fail [Study, 2023, 235 posts + N=21]** — [ASSETS 2023 record](https://api.semanticscholar.org/graph/v1/paper/DOI:10.1145/3597638.3608407?fields=title,authors,year,venue,abstract); [a11ybob summary](https://a11ybob.com/writing/reviews/69b0a4e4c492cf9b0ae5e7b5)
- They are useful mainly to confirm a suspected difference ("turning it up to 11").
- They are "universally" unhelpful for naming colors.
- They destroy learned coping cues, such as the lightness difference between visited and unvisited links.
- Users describe them as "ugly" and "unnatural".
- Most participants did not want their vision "fixed".
- Some found a filter for a *different* CVD type worked better than the one for their diagnosis.

**Browser extensions, verified on the stores on 2026-12-14 [Store]:**

| Extension | Store | What it does | Users | Rating | Last updated | Status / notes |
|---|---|---|---|---|---|---|
| [Color Enhancer](https://chromewebstore.google.com/detail/color-enhancer/ipkjmjaledkapilfdigkgfmpekpfnkih) (Google) | Chrome | Correction filter (SVG feColorMatrix, star-row calibration) | ~200K | 4.3 (2.6K ratings; 1.2K five-star, 245 one-star) | **29 Feb 2024** (v1.14.1) | Available; not updated for ~2.8 years |
| [Colorblindly](https://chromewebstore.google.com/detail/colorblindly/floniaahmccleoclneebhhmnjgdfijgg) | Chrome | **Simulator for developers**, not correction | not shown | 3.5 (51 ratings; 16 one-star) | 24 Apr 2025 (v2.5) | Many reviews say it is broken: "Doesn't work on any website" (Jul 2024), "very broken" (Sep 2024), "Currently doesn't work as of 2026 May 22nd", then "Appears to be working again as of 6/8/2026" |
| [ClearColorVision](https://chromewebstore.google.com/detail/chacgoakfpcpnpbiaibbjpmajabbfama) | Chrome | LMS daltonization + "Perceptual Contrast Rebalancing"; built-in test | not shown | 5.0 (33) | 6 Apr 2026 (v4.0.0) | Tritan testing removed (protan/deutan only); English only |
| [Colorblind-Tune](https://chromewebstore.google.com/detail/ghdoiddilcoaelbhjppkojdafnmmojbl) | Chrome | Pseudo-Ishihara test + simulate/correct filter | 18 | 4.8 (6) | 3 Aug 2026 | Tiny |
| [ColorBlind Viewer](https://chromewebstore.google.com/detail/colorblind-viewer/pfceoaabobbiljpcekccogdcidcingmh) | Chrome | Protan/deutan/tritan filters; **remembers mode per site** | 11 | none | 8 Apr 2025 | Tiny |
| [Color Blind Helper](https://chromewebstore.google.com/detail/color-blind-helper-color/opdncfnhpbjcfoamheenmnegdpjjccdj) (color-blind.org) | Chrome | **Click to name a color**, recolor, simulate | 9 | none | 27 Nov 2026 (v0.2.0) | Brand new; no labels or patterns |
| [Name That Color](https://chromewebstore.google.com/detail/name-that-color/ngalenggcncgpmjeglgjpjndodbakmlj) | Chrome | Click a pixel → plain-English name (~950 xkcd names); "designed first for colorblind users" | 18 | 5.0 (1) | 4 Dec 2026 | Tiny |
| ColorBlindClick (click to get color NAME) | Chrome | — | — | — | — | **"This item is not available"** ([listing](https://chromewebstore.google.com/detail/pojjmgampeacjoidbmlokipkmcjgmama/reviews?hl=en)) |
| Colorblind – Dalton for Chromium | Chrome | — | — | — | — | **"This item is not available"** ([listing](https://chromewebstore.google.com/detail/colorblind-dalton-for-chr/hjhmkoefmbbhepifdpbclgfikpeahkib/reviews)) |
| [Let's get color blind](https://addons.mozilla.org/firefox/addon/let-s-get-color-blind) (Nullbrains) | Firefox | Simulation + daltonization filter | 1,494 daily | 4.72 (18) | 25 Apr 2024 | Largest CVD add-on on Firefox |
| [OpenSight](https://addons.mozilla.org/en-US/firefox/addon/opensight/) | Firefox | SVG-filter correction, per-site toggle | 1 daily | 2.0 (1) | 2 Mar 2026 (v1.0.0) | Protan/deutan/tritan |
| Color Enhancer for Edge | Edge | — | — | — | — | Listing would not load. A search summary says it shows "not compatible with your browser version" with a Jan 2021 update; **unverified** |

- **Firefox search context.** An AMO search for "color blind" returned 113 results. The top result by users is unrelated (a PDF dark mode). Users and ratings for the Firefox rows come from the AMO API — [AMO API search](https://addons.mozilla.org/api/v5/addons/search/?q=color%20blind&app=firefox&type=extension&sort=users&page_size=25); [OpenSight via AMO API](https://addons.mozilla.org/api/v5/addons/addon/opensight/)
- **Color Enhancer reviews [Store, 9 separate reviewers with substantive text, 2023–2026]** — [Color Enhancer reviews](https://chromewebstore.google.com/detail/ipkjmjaledkapilfdigkgfmpekpfnkih/reviews?hl=en):
  - "It definitely increases the contrast, but not between the colors which I have most problems differentiating." (Feb 2023)
  - "I have to manually toggle it on every single time I go to a different page ... the color filter itself is great. It's just unusable." (Dec 2024)
  - "have to refresh it every single time I enter a new page, should just be automatic" (Feb 2025)
  - "Doesn't work for html <dialog> elements." (Dec 2024)
  - "In Google Docs, it shows the web page for a split second and then goes completely white." (Jul 2023)
  - "Literally does nothing at all." (Jan 2025)
  - "Works amazingly well on my Acer Vero Chromebook Plus." (May 2025)

**Site-specific settings.** Robinhood, Stock Events and Futubull/moomoo let users switch colors, GitHub has colorblind themes, and TradingView lets users recolor (according to the Trading 212 poster). Each is per-site, and Stock Events' setting is also per-device — [Robinhood](https://robinhood.com/us/en/support/articles/accessibility-options/); [Stock Events](https://stockevents.app/en/help/use-accessible-colors); [Futubull](https://developer.android.com/stories/apps/futu); [GitHub Docs](https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-personal-account-on-github/managing-user-account-settings/managing-your-theme-settings); [Trading 212 forum](https://community.trading212.com/t/change-candle-colour-on-chart/89105)

**Glasses (EnChroma and similar):**
- **[Study, 2018, N=48]** Gómez-Robledo et al., Optics Express: EnChroma Cx glasses did not significantly improve results on recognition, arrangement or discrimination tests. The glasses change how colors look but add no new color perception — [University of Granada news](https://canal.ugr.es/noticia/scientists-from-the-university-of-granada-debunk-the-effectiveness-of-glasses-for-color-blind-people); [Phys.org](https://phys.org/news/2018-10-scientists-debunk-effectiveness-enchroma-glasses.amp). The N comes from press coverage (search summary). I could not open the abstract.
- **[Study, 2022, systematic review of 16 studies]** Male et al., Health Science Reports: current devices "such as 'EnChroma Glasses, Chromagen filters, and EnChroma Cx-14'" showed "no clinical significance in enhancing the perception of colours". I read this as quoted in the Mazur thesis literature review — [Mazur 2024](https://uwspace.uwaterloo.ca/handle/10012/20713); [DOAJ record](https://doaj.org/article/b6b3c476d3154fdea1ffe6c3bd52d9c9)
- **[Study, 2022]** Patterson et al., Optics Express, on EnChroma and VINO glasses: both had a statistically significant effect, but "only that of VINO could be considered functionally meaningful" — [ADS abstract](https://ui.adsabs.harvard.edu/abs/2022OExpr..3031182P) (search summary only)
- **Further results seen only in search summaries:**
  - Pattie, Aston & Jordan 2022 (N=86): "no overall improvement".
  - A 2025 PLOS ONE study (Trevino et al.): no improvement.

**Phone color-identifier apps.** These are rated effective by 27.7% of men and 41.5% of women who tried aids. They are phone apps pointed at another screen, not browser tools — [Mazur 2024](https://uwspace.uwaterloo.ca/handle/10012/20713)

**Workarounds:**
- Firefox Reader View to get around color-only links — [dev.to](https://dev.to/dmerejkowsky/comment/12d5o)
- Interpreting "symbols or data" when red/green is ambiguous — [Futubull](https://developer.android.com/stories/apps/futu)

### Inferences
- **The free tool landscape is thin and decaying.**
  - The only extension with real reach (Color Enhancer, about 200K users) is a 2024-frozen Google filter with page-by-page re-enable complaints.
  - Colorblindly, often recommended, is a simulator for designers, not an aid.
  - Every extension created in 2025–2026 has fewer than about 20 users.
  - No extension found adds text, symbols, underlines, patterns or chart labels. All are filters, simulators or pixel color-pickers.
- **Filters fix the wrong problem for most tasks.** They cannot:
  - name a color (needed for shopping);
  - tell you which legend entry a line belongs to after recoloring changes both;
  - help achromats at all.

  They also change photos and brand colors that users have learned to recognize.
- **Site-by-site toggles prove demand,** since businesses built them after user requests. They are also fragmented: each site has its own setting, sometimes stored only per device.
- **"Asking someone" is clearly common** (several AskReddit anecdotes concern asking others), but I have no number.

### Gaps
- Could not verify:
  - the Edge store listing for Color Enhancer;
  - user counts for Colorblindly and ClearColorVision (the store pages fetched showed none).
- I did not verify Safari extensions for CVD.
- I could not check the user count, rating and update date of phone apps such as Color Blind Pal or Color Grab, so they are not covered here.
- No data on how many CVD users know Color Enhancer exists.

---

## 4. Does daltonization or recoloring actually help? (evidence with N and effect)

### Takeaway
Recoloring measurably improves **discrimination**: test plates, color thresholds and spotting that two colors differ. It does **not** help **naming or recognition**. People use it on demand, not always-on. Users rate it moderately: about 90% say it is a little effective and 25% say highly effective. Evidence on web tasks specifically is very thin.

### Cited Findings
- **ASSETS 2023 [Study, N=21 + 235 Reddit posts]**: recoloring is "rarely used as their designers intended". It helps confirm suspected differences, fails at naming, and can break coping strategies — [ASSETS 2023 record](https://api.semanticscholar.org/graph/v1/paper/DOI:10.1145/3597638.3608407?fields=title,authors,year,venue,abstract); [a11ybob summary](https://a11ybob.com/writing/reviews/69b0a4e4c492cf9b0ae5e7b5)
- **Mazur 2024 [Survey, N=381]**: about 90% rate at least one aid at least a little effective; only 25% rate modifications highly effective — [Mazur 2024](https://uwspace.uwaterloo.ca/handle/10012/20713)
- **Hue4U [Study, 2025 preprint (IWOAR 2025 per search summary), N=10, Meta Quest AR headset, not web]**: personalized daltonization gave a large improvement in distinguishing colors (Cohen's d > 1.4). The search summary adds that this was measured on Ishihara-test performance — [arXiv 2509.06776](https://arxiv.org/abs/2509.06776)
- **Computational Trichromacy Reconstruction, Zhu et al., UIST 2024 [Study, N=16 CVD for psychophysics (2 protanopia, 2 protanomaly, 3 deuteranopia, 8 deuteranomaly); 8 in a 9-day longitudinal study; 6 in application tasks]** — [arXiv 2408.01895](https://arxiv.org/html/2408.01895v1); [ACM DOI](https://dl.acm.org/doi/fullHtml/10.1145/3654777.3676415):
  - Rotating color shifts significantly lowered discrimination thresholds for blue, green and gray bases in deutans. The red base was not significant.
  - Recall scores were 18.25–19.125 out of 20 (chance is 10).
  - LEGO sorting: 4 of 6 struggled without the app, and all 4 succeeded with it.
  - The authors state that recoloring methods do not help color recognition, a "common complaint" in user studies.
  - Platform: a JavaScript web app using the phone camera (60 fps on an iPhone 11). It is aimed at the physical world, not at web pages.
- **Color Enhancer store reviews [Store, mixed, see section 3]**: one reviewer says it raises contrast "but not between the colors which I have most problems differentiating" — [reviews](https://chromewebstore.google.com/detail/ipkjmjaledkapilfdigkgfmpekpfnkih/reviews?hl=en)
- **Jamil & Denes 2024 [Study, simulated CVD on 20 popular websites, rated by people without CVD; N not stated in the abstract]**: an OS-wide high-contrast mode can reduce both aesthetics and functionality. No people with CVD took part — [arXiv 2401.10357](https://arxiv.org/abs/2401.10357)

### Inferences
- For our product, recoloring is a **supporting tool, not the core value**. It makes sense as an on-demand, element-scoped boost (for example, "separate these two chart lines"). Keep the rest of the page untouched, in line with the ASSETS finding that people want unmodified colors and help only when needed.
- No study found measures daltonization on real website tasks (shopping, charts, forms) with people who have CVD. A small study of ours would be new evidence.

### Gaps
- No 2023–2026 controlled study of a daltonization *browser extension* with users who have CVD.
- Could not open the ASSETS 2023 full text for per-task numbers.

---

## 5. What color-blind people say they want and don't have (own words)

### Takeaway
In their own words, people ask for:
- **color names and text labels** instead of color-only choices;
- **a choice of colors** on sites that use red/green (trading);
- **underlines or other non-color link cues**;
- aids that are **on-demand and customizable**, not always-on filters, and that **persist** without re-enabling on each page.

Direct Reddit access failed, so the quotes below come from 6–8 separate people plus the 235-post ASSETS analysis.

### Cited Findings
- **Color names, not codes [Forum, 2021, 1 person]:** "I hate when clothing store tags or website color options either have number codes or non-descriptive names..." (u/blipsman) — [BuzzFeed/AskReddit](https://www.buzzfeed.com/alexalisitza/issues-color-blind-people-face?origin=spl)
- **Option to change red/green [Forum, 2025, 1 person]:** "red/green candles all look the same to me ... On TradingView I am able to modify the colours, but i am unable to on the T212 charts. Is there a way?" (johann221173) — [Trading 212 Community](https://community.trading212.com/t/change-candle-colour-on-chart/89105)
- **Underlined links [Forum, 2020, 1 person]:** "please make sure to use a text decoration for your links (underline is good)" — [dev.to](https://dev.to/dmerejkowsky/comment/12d5o)
- **Don't say "in red" [Forum, 2021, 1 person]:** "Getting emails from colleagues telling me their comments can be found below in red." (u/egoalter) — [BuzzFeed/AskReddit](https://www.buzzfeed.com/alexalisitza/issues-color-blind-people-face?origin=spl)
- **Persistent, automatic aid [Store, 2 separate reviewers]** — [Color Enhancer reviews](https://chromewebstore.google.com/detail/ipkjmjaledkapilfdigkgfmpekpfnkih/reviews?hl=en):
  - "should just be automatic"
  - "I have to manually toggle it on every single time I go to a different page"
- **Help only when needed, not a "fix" [Study, 2023, N=21 + 235 posts]:** most participants did not want their vision "fixed". They preferred unmodified colors with help only when needed. Recoloring was described as "ugly" and "unnatural" — [a11ybob summary of ASSETS 2023](https://a11ybob.com/writing/reviews/69b0a4e4c492cf9b0ae5e7b5)
- **Customizable aids [Survey, 2024, N=381]:** "Software developers should focus on making aids more accommodating and customizable to individual preferences." This is the author's conclusion drawn from respondents — [Mazur 2024](https://uwspace.uwaterloo.ca/handle/10012/20713)
- **[Vendor]** Futubull reports it "learned through various channels" that users had trouble, and got "surprising" amounts of positive feedback after adding an accessible scheme — [Futubull](https://developer.android.com/stories/apps/futu)

### Inferences
- What users ask for lines up with the **label/annotate** approach (words, names, symbols, underlines), not the **recolor** approach. Recoloring is wanted only as an on-demand "turn it up" check.
- "Should just be automatic" plus "per-site memory" (ColorBlind Viewer offers per-site modes) point to a need for fixes that persist per site.

### Gaps
- I could not count separate r/ColorBlind posters directly; Reddit was blocked. The best proxy is ASSETS 2023, which coded 235 posts and 1,442 comments.
- I could not reach the Copilot Money "accessibility for color blind" feature request; the URL returns 404. A search summary says Copilot added accessible chart colors after a user request (unverified).
- No Colour Blind Awareness survey with web-specific percentages was found.

---

## 6. Testing the specific ideas: is there a need, and does an existing tool already do it?

### Takeaway
| Idea | Need | Existing tool? | Verdict |
|---|---|---|---|
| (a) Words/symbols where color is the only signal (sold out, ▲/▼, Required, errors, status dots) | **Strong.** Top survey tasks; audit failures; trading | **None found.** All extensions are filters or pickers. Only individual sites fix their own pages | **Real gap, good fit for an AI agent** |
| (b) Underline links that differ only by color | **Real but mild** ("a bit annoying"); 9–39% of sites fail it | Reader View, or a one-line user stylesheet (Stylus, user CSS) does it already | **Low differentiation. Do it, but don't lead with it** |
| (c) Label, recolor or pattern chart series that differ only by color | **Strong at work and school** (colour-coded diagrams, maps, graphs are top tasks) | Filters recolor the whole page, legend included, and don't connect line to legend. No tool adds direct labels or patterns | **Real gap, hardest technically** (canvas or image charts) |
| Name a product's color | **Strongest single online-shopping task** (114 respondents; 61% of men in that area) | Pixel-pickers exist (Name That Color, 18 users; Color Blind Helper, 9 users; phone apps) | **Partly solved.** Gap: reading the *site's own* color name or variant data and attaching it to each swatch |
| Red/green up/down and status | **High stakes** in trading and finance | Some apps have toggles (Robinhood, Stock Events, Futubull); generic: none | **Gap for sites without a toggle** (e.g., Trading 212) |

### Cited Findings
- **(a) Need:**
  - Mazur 2024 [Survey, N=381]: "reading coloured letters on various backgrounds" (106) and "identifying colours without labels" (114) are top online-shopping problems — [Mazur 2024](https://uwspace.uwaterloo.ca/handle/10012/20713)
  - Canada audit database: "Identifying required or error fields using color differences only" — [Canada WCAG issues](https://a11y.canada.ca/wcag-issues/en/grouped/)
  - Futubull: users had to interpret "symbols or data"; the company added hollow vs. solid candles as a non-color cue — [Futubull](https://developer.android.com/stories/apps/futu)
- **(a) Existing tools:**
  - None of the verified extensions adds text or symbols. Color Blind Helper's listing does not mention labels or patterns — [listing](https://chromewebstore.google.com/detail/color-blind-helper-color/opdncfnhpbjcfoamheenmnegdpjjccdj)
  - ClearColorVision and OpenSight are filters — [ClearColorVision](https://chromewebstore.google.com/detail/chacgoakfpcpnpbiaibbjpmajabbfama); [OpenSight](https://addons.mozilla.org/api/v5/addons/addon/opensight/)
- **(b) Need:**
  - "it's not a big thing ... a bit annoying" — [dev.to](https://dev.to/dmerejkowsky/comment/12d5o)
  - Recoloring destroys the visited/unvisited lightness cue that users rely on — [a11ybob summary of ASSETS 2023](https://a11ybob.com/writing/reviews/69b0a4e4c492cf9b0ae5e7b5)
  - Baymard: 9% of 33 top-grossing e-commerce sites lack visually distinctive link styling (2021). It says users with color blindness will have "difficulty interpreting their meaning" — [Baymard](https://baymard.com/research-articles/links-accessibility)
- **(b) Existing tools:**
  - Firefox Reader View (workaround) — [dev.to](https://dev.to/dmerejkowsky/comment/12d5o)
  - Firefox add-ons such as Link Control (344 daily users) and visited-color-picker (415) change link colors. Per their summaries they recolor rather than underline — [AMO API search](https://addons.mozilla.org/api/v5/addons/search/?q=color%20blind&app=firefox&type=extension&sort=users&page_size=25)
- **(c) Need:**
  - Colour-coded diagrams, graphs and maps are the top school, work and hobby tasks (61.7% of men, 81.3% of women at school) — [Mazur 2024](https://uwspace.uwaterloo.ca/handle/10012/20713)
  - About 40% of visualization-paper figures were rated not accessible under simulated CVD [Study, 2022, 1,710 figures, 200 raters] — [Angerbauer et al. CHI 2022](https://visvar.github.io/pub/angerbauer2022accessibility.html)
- **(c) Existing tools:** whole-page filters, which change legend and lines together. I found no tool that adds direct labels or patterns to web charts. The 2022 CHI paper by Geddes et al. ("Improving Colour Patterns...") compared colour-pattern overlays against ColourMeters using hypothetical scenarios. I could not open its abstract to confirm details — [Semantic Scholar listing](https://www.semanticscholar.org/paper/Improving-Colour-Patterns-to-Assist-People-with-Geddes-Flatla/29f8d90c42add73b845c10dd03f6d2e2459d96ff)
- **Color naming, need:**
  - "identifying colours without labels" is the #1 online-shopping task (114 respondents; 61.0% of men in that area) — [Mazur 2024](https://uwspace.uwaterloo.ca/handle/10012/20713)
  - Recoloring "universally" fails at naming — [a11ybob summary of ASSETS 2023](https://a11ybob.com/writing/reviews/69b0a4e4c492cf9b0ae5e7b5)
- **Color naming, existing tools:** [Name That Color](https://chromewebstore.google.com/detail/name-that-color/ngalenggcncgpmjeglgjpjndodbakmlj) (18 users, updated Dec 2026); [Color Blind Helper](https://chromewebstore.google.com/detail/color-blind-helper-color/opdncfnhpbjcfoamheenmnegdpjjccdj) (9 users); ColorBlindClick (now unavailable).

### Inferences
- **(a) and (c) are where an AI agent adds real value.** Deciding that a red badge means "sold out", that a green cell means "available", or that the orange line is "2025 revenue" requires understanding the page. A static CSS filter cannot do that.
- **(b) is trivially solvable** with one CSS rule. Bundle it as a default fix, but it will not differentiate the product.
- **Naming product colors:** a pixel-picker reading a product *photo* is unreliable, because lighting and fabric shift the pixel color. The better approach is to read the site's own data (variant names, alt text, `aria-label`, data attributes, JSON-LD) and show it next to every swatch. A pixel-based name is only a fallback. This is an inference; I did not test it.
- **Achromatopsia:** only (a), (b) and (c) help. Recoloring cannot. These users also need low-vision features (see the separate low-vision notes).

### Gaps
- No study tests automatic text or symbol annotation of color-only web signals with users who have CVD.
- No data on how often product pages expose color names in the DOM versus only in images.

---

## 7. Research prototypes, 2023–2026

### Takeaway
Recent work is mostly in **AR and the physical world** (Hue4U, Computational Trichromacy Reconstruction), or it **diagnoses** problems (ASSETS 2023, Mazur 2024, Sajek 2025, Mizutani 2026). The one **web-extension** prototype, SightGlow (2024), has no reported N, no numbers and no public release. **None of the prototypes found can be used on websites today.**

### Cited Findings
| Work | Type and venue | What it did | N and benefit | Usable today? |
|---|---|---|---|---|
| Geddes, Flatla, Connelly, "30 Years of Solving the Wrong Problem" | [Study, ASSETS 2023](https://api.semanticscholar.org/graph/v1/paper/DOI:10.1145/3597638.3608407?fields=title,authors,year,venue,abstract) | Reddit thematic analysis + observation of Windows filter use | 235 posts / 1,442 comments; N=21. Recoloring helps confirm differences; fails naming; used on/off | Not a tool |
| Zhu et al., Computational Trichromacy Reconstruction | [Study, UIST 2024](https://arxiv.org/html/2408.01895v1) | Phone-camera web app; user rotates color shifts to learn to tell confused colors apart | N=16 / 8 / 6. Significant threshold reduction for blue, green, gray in deutans (not red); LEGO 4/4 succeeded with the app | No public release linked; physical-world focus |
| Hue4U | [Study, arXiv 2025 (IWOAR 2025 per search summary)](https://arxiv.org/abs/2509.06776) | Personalized daltonization on Meta Quest AR | N=10; Cohen's d > 1.4 on color discrimination | No code linked; headset only |
| SightGlow (Paudel) | [Prototype, arXiv Dec 2024](https://arxiv.org/abs/2412.11004) | Web extension: personalized color balance, selective zoom | N not stated; qualitative only ("most participants" liked the flexibility) | No store or GitHub link found |
| Jamil & Denes | [Study, MDPI Computers 2024](https://arxiv.org/abs/2401.10357) | Simulated CVD on 20 popular websites; proposes an AAA–A rating | People with CVD not tested | Not a tool |
| Sajek, Korotenko, Kyrychok | [Study, J. Imaging 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12387176/) | Rated 12 color schemes for a health site | N=18 with CVD; triadic schemes best; red complementary 1.79/5 for deutans | Design guidance only |
| Mazur | [Survey, MSc thesis 2024](https://uwspace.uwaterloo.ca/handle/10012/20713) | Tasks and aids across areas of life | N=381 (section 2) | Not a tool |
| Mizutani, Nakayama, Tsunoda | [Study, arXiv Jun 2026](https://arxiv.org/abs/2606.22095) | Model predicts which web pages are low-accessibility for CVD | 21 pages; max AUC 0.76 | Not released |
| Hye, McNutt, Isaacs | [Study, VisXVision workshop @ IEEE VIS 2026](https://arxiv.org/abs/2608.24789) | Replicated two color-discrimination studies | N=144 and 394; CVD status not reported | Not about CVD |

Older but key:
- ColorBless (TOCHI 2015) — [PDF](https://www.dgp.toronto.edu/~karan/papers/colorbless_TOCHI_15.pdf)
- Geddes et al. CHI 2022, colour patterns compared with ColourMeters — [listing](https://www.semanticscholar.org/paper/Improving-Colour-Patterns-to-Assist-People-with-Geddes-Flatla/29f8d90c42add73b845c10dd03f6d2e2459d96ff)
- Angerbauer et al. CHI 2022, 1,710 figures — [paper page](https://visvar.github.io/pub/angerbauer2022accessibility.html)

### Inferences
- Academic work since 2023 has moved toward the ASSETS conclusion: stop trying to "fix the user" and fix content with redundant cues. An AI that adds labels, patterns and names to real pages puts that conclusion into practice. I found no prototype that does this automatically on live web pages.

### Gaps
- **IEEE VIS/TVCG/EuroVis 2023–2026 chart-specific CVD prototypes were not searched,** because the web-search budget ran out. Examples would be automatic palette repair or pattern fills for web charts. A follow-up search is needed before claiming "no prior art" for chart labeling.
- I could not confirm whether the Computational Trichromacy Reconstruction web app is publicly hosted.

---

## 8. How common are color-only signals on real websites?

### Takeaway
"Links signaled by color alone" is one of the most common WCAG failures in recent automated scans: **39% of US higher-education sites** and about **29% of US government sites**. The government figure comes from a search summary only. Low contrast is far more common: over 75% of homepages per WebAIM, and only 28–29% passing in Lighthouse. Most color-only problems (1.4.1) cannot be detected automatically, so these figures are floors, not ceilings.

### Cited Findings
- **Silktide, higher education:** "Links signaled by color alone | Use of Color (A) | 39%", ranked third of 17 failures. The page does not state sample size or method. A search summary says it covers 1,838 US higher-education sites scanned in May 2026 (unverified) — [Silktide](https://silktide.com/higher-education-wcag/how-often-each-failure-shows-up-across-higher-education/)
- **Silktide, US government:** "Links signalled by color alone 1.4.1 A 29%", ranked fourth of 15 — [Silktide PDF](https://silktide.com/app/uploads/2026/06/15-Most-Common-Ways-Government-Websites-Fail-WCAG-2.1-AA.pdf) (search summary only; the PDF text could not be extracted)
- **Deque:** 1.4.1 Use of Color accounted for 3,713 issues across over 2,000 audits (3,261 found manually, 452 automatically, about 12% automatable), ranking tenth by issue count — [Deque coverage report](https://www.deque.com/automated-accessibility-coverage-report/) (search summary only)
- **Baymard:** 9% of 33 top-grossing e-commerce sites lack visually distinctive link styling (2021) — [Baymard](https://baymard.com/research-articles/links-accessibility)
- **Contrast** (related, not 1.4.1):
  - HTTP Archive Web Almanac 2024: only 29% of mobile and 28% of desktop sites pass Lighthouse color-contrast — [Web Almanac 2024](https://almanac.httparchive.org/en/2024/accessibility)
  - Vaughan & Ortiz Suarez (Common Crawl, Feb 2026): 40.9% of 4,327 color pairings on 240 top homepages failed 4.5:1. They cite WebAIM Million as finding contrast errors on "over 75%" of homepages — [arXiv 2602.24067](https://arxiv.org/html/2602.24067)
- **WebAIM Million:** I found **no** published WebAIM Million metric for links distinguishable only by color, or for 1.4.1 in general.

### Inferences
- Color-only signals that need meaning to detect, such as red = error, green dot = online or a colored swatch, are mostly invisible to automated scanners (Deque: about 12% automatable). Real prevalence is therefore higher than scans show. This is an opening for an AI agent that understands meaning, which rule-based scanners do not.

### Gaps
- No large-scale count of color-only *non-link* signals: status dots, required fields, chart legends, swatches without names.
- Silktide's sample size and method were not confirmed on the fetched page.

---

## 9. Hebrew / right-to-left pages and maintenance

### Takeaway
No color-blindness tool I checked mentions Hebrew or RTL support. Filter-based tools (SVG or CSS color matrices) do not depend on language, so they *should* work on Hebrew pages; I did not test this. Color-naming tools give **English names only**. Maintenance is poor:
- Google's extension was last updated in Feb 2024.
- The main Firefox add-on was last updated in Apr 2024.
- Colorblindly has repeated "broken" reports.
- Two extensions were removed.

### Cited Findings
- **Color Enhancer** works by injecting an SVG feColorMatrix filter into pages (search summary). Its listing shows a last update of 29 Feb 2024 — [Chrome Web Store](https://chromewebstore.google.com/detail/color-enhancer/ipkjmjaledkapilfdigkgfmpekpfnkih)
- **OpenSight** applies correction "through an SVG filter" — [AMO API](https://addons.mozilla.org/api/v5/addons/addon/opensight/)
- **ClearColorVision** lists "Languages: English" — [Chrome Web Store](https://chromewebstore.google.com/detail/chacgoakfpcpnpbiaibbjpmajabbfama)
- **Name That Color** uses about 950 English xkcd color names — [Chrome Web Store](https://chromewebstore.google.com/detail/name-that-color/ngalenggcncgpmjeglgjpjndodbakmlj)
- **Maintenance:**
  - Let's get color blind: last updated 2024-04-25 — [AMO](https://addons.mozilla.org/firefox/addon/let-s-get-color-blind)
  - Colorblindly: reviews from Jul 2024 to May 2026 report it not working — [reviews](https://chromewebstore.google.com/detail/floniaahmccleoclneebhhmnjgdfijgg/reviews?hl=en)
  - ColorBlindClick and Colorblind – Dalton: "This item is not available" — [ColorBlindClick](https://chromewebstore.google.com/detail/pojjmgampeacjoidbmlokipkmcjgmama/reviews?hl=en); [Dalton](https://chromewebstore.google.com/detail/colorblind-dalton-for-chr/hjhmkoefmbbhepifdpbclgfikpeahkib/reviews)

### Inferences
- An AI approach that **adds Hebrew text** ("אזל מהמלאי" for out of stock, "שדה חובה" for required field, Hebrew color names) has no competitor among the tools checked. It must place labels correctly in RTL layouts, for example badges on the inline-start side.
- Hebrew color naming needs its own vocabulary. No tool found supplies it.

### Gaps
- No tool was tested on actual Hebrew sites in this session.
- I found no Israeli user forum evidence on color blindness and websites.

---

## 10. Concrete websites named in complaints or fixes (demo candidates)

### Takeaway
The strongest demo targets with real, cited complaints are:
- **Trading 212 web charts:** red/green candles with no color option.
- **Clothing stores whose color options carry only codes or vague names.**
- **Email or document threads that say "see my comments in red".**
- **Google Docs:** Color Enhancer breaks there.

Sites that already fix themselves (TradingView, Robinhood, Stock Events, Futubull, GitHub) serve as "before and after" references, not targets.

### Cited Findings
- **Trading 212 charts.** Candles look the same; there is no option to change colors (Dec 2025) — [Trading 212 Community](https://community.trading212.com/t/change-candle-colour-on-chart/89105)
- **TradingView.** A user can change candle colors there, so it is a positive contrast — [Trading 212 Community](https://community.trading212.com/t/change-candle-colour-on-chart/89105)
- **Robinhood, Stock Events, Futubull/moomoo.** They offer their own accessible-color toggles — [Robinhood](https://robinhood.com/us/en/support/articles/accessibility-options/); [Stock Events](https://stockevents.app/en/help/use-accessible-colors); [Futubull](https://developer.android.com/stories/apps/futu)
- **GitHub.** Colorblind themes exist — [GitHub Docs](https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-personal-account-on-github/managing-user-account-settings/managing-your-theme-settings)
- **Google Docs.** Color Enhancer "goes completely white" there (Jul 2023 review) — [Color Enhancer reviews](https://chromewebstore.google.com/detail/ipkjmjaledkapilfdigkgfmpekpfnkih/reviews?hl=en)
- **Clothing store websites.** Color options are shown as "number codes or non-descriptive names" (2021; no specific store named) — [BuzzFeed/AskReddit](https://www.buzzfeed.com/alexalisitza/issues-color-blind-people-face?origin=spl)
- **Helsi**, a Ukrainian healthcare homepage, was used as the test site for color-scheme accessibility — [Sajek et al. 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12387176/)

### Inferences
- **A good demo flow:**
  1. A Trading 212-style or generic stock chart: add ▲/▼ and "up/down" text, plus hollow vs. solid candles.
  2. A clothing product page: show the color name next to every swatch, taken from the page's variant data.
  3. A form: add "Required" and "Error:" text where only red is used.
  4. A multi-line chart: add direct labels or patterns to each series.

  Steps 1–3 map directly to cited needs. Step 4 maps to the survey's top work and school task.

### Gaps
- No complaints found that name specific retailers, airlines (seat maps), or news, election or weather map pages.
