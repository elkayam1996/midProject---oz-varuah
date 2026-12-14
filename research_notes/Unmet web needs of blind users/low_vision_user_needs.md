# Web needs of people with low vision that zoom, magnifiers, reader mode, high-contrast and font settings do not meet (as of December 2026)

Scope note: "low vision" means people who are not fully blind. Data years are labeled. Where a figure comes only from a search-result summary and not from a page I opened, it says so. Facts I could not check are listed under Gaps.

**Correction to the brief:** WebAIM ran two low-vision surveys: #1 in **March 2013** (N=216) and #2 in **September 2018** (N=248). The "2018 survey" in the brief is survey #2. My searches turned up no newer WebAIM survey that covers only low vision.

**Correction to the brief:** Billah et al., "Ubiquitous Accessibility for People with Visual Impairments: Are We There Yet?" (CHI 2017) is real. However, it studies screen-reader switching across platforms and remote access (N=21). It is **not** about magnifier users. The magnifier paper by the same group is **SteeringWheel** (CHI 2018), covered below.

---

## 1. WebAIM low-vision surveys (2013, 2018) and newer data: tools used and problems ranked worst

### Takeaway
Most low-vision web users combine two or more tools: 68–69% use two or more assistive-technology types. Screen magnification, browser zoom and screen readers are each used by roughly 40–50%. Custom style sheets and color overrides are used by only about 12–14%. Survey #1 (2013) ranked "complex page layouts" as by far the worst problem, followed by "content that becomes unreadable when enlarged" and "poor contrast". In survey #2 (2018), 42% said they give up reading at least weekly because the text is too hard to read comfortably.

### Cited Findings
**WebAIM Survey of Users with Low Vision #1 (March 2013, N=216, uncontrolled sample)** — [WebAIM 2013](https://webaim.org/projects/lowvisionsurvey/)
- Assistive technology used:
  - screen magnifier software 47%
  - browser zoom 47%
  - screen reader 39%
  - browser text sizing 38%
  - high-contrast modes 30%
  - customized page colors or custom style sheets 19%
- Tool combinations: 69% use several technologies, 15% use four or more, and 23% use both a screen reader and a screen magnifier.
- Magnification level most often used: none 12%, under 2× 24%, 2× 21%, 3× 17%, 4× or more 25%.
- 93% said text is too small without zoom.
- 67% rated color contrast "very important" (91% very or somewhat important).
- In-page text-resizing widgets: 27% very useful, 45% somewhat useful, 27% not useful. 78% want more pages to include them.
- Style/contrast/color controls: 28% very useful, 47% somewhat useful, 25% not useful.
- Problems ranked most to least frustrating (no numeric weights given):
  1. Complex page layouts ("by far" the worst)
  2. Content that becomes unreadable when enlarged
  3. Poor contrast
  4. CAPTCHA
  5. Pop-up windows or dialog boxes
  6. Complex or difficult forms
  7. Too many links or navigation items
  8. Missing or improper headings
  9. Poor keyboard accessibility
  10. Complex data tables
  11. Lack of skip links
- Data error on the page: the "never use keyboard" row reads 17% but the count is 14, which is about 7%. Treat that figure with caution.

**WebAIM Survey of Users with Low Vision #2 (September 2018, N=248, uncontrolled sample)** — [WebAIM 2018](https://webaim.org/projects/lowvisionsurvey2/)
- Impairment types (multiple selection allowed):
  - visual acuity 75.0%
  - **light/glare sensitivity 61.3%**
  - limited field of vision 48.8%
  - contrast sensitivity 46.8%
  - color vision 19.8%
- 75% reported more than one impairment type; 31% reported four or more.
- Assistive technology used:
  - screen magnification (software or OS) 48.4%
  - screen reader 45.2%
  - browser zoom 44.0%
  - browser text sizing 36.7%
  - high-contrast mode or settings 30.6%
  - browser settings to change colors 13.7%
  - **custom styles (Stylish, Stylus, user style sheets) 12.5%**
  - tools that highlight text as it is read 10.1%
- Tool combinations: 68% use two or more types; 23% use four or more.
- Custom styles people apply: font size 36.7%, background/text color 18.5%, font weight 13.3%, font family 12.5%, line height 7.7%, paragraph/heading spacing 7.3%, letter/word spacing 6.0%.
- High contrast: 51.4% use some high-contrast mode. Of those, **71.2% prefer light text on a dark background**, 25.6% dark on light, and 3.2% a low-contrast theme.
- Magnification level most often used: none 21.7%, under 200% 30.7%, 200–400% 29.7%, 400–600% 9.9%, 600–800% 4.2%, over 800% 3.8%. In total, **17.9% magnify to 400% or more**.
- Magnifier software: OS settings 45.1%, ZoomText 19.3%, none 28.8%.
- Primary device: desktop/laptop 82.3%. Browser: Chrome 37.5%.
- Keyboard use for navigation: always or often 60.4%, up from 47.5% in 2013.
- Heading navigation: 32.8% overall, but only 11.1% of people who don't use a screen reader.
- **How often people give up reading because text is too hard to read comfortably:**
  - every day 14.8%
  - a few times a week 27.6%
  - a few times a month 24.3%
  - a few times a year 21.0%
  - never 12.3%
  - Daily or weekly combined: 42.4%.
- Font preference for large blocks of text: sans-serif 53.5%, serif 12.0%, no preference 34.6%.
- Detected browser text-size settings (JavaScript measurement, excludes zoom): 90.5% default, 7.9% increased. Most increases were under 125%.
- Survey #2 does **not** rank problems. It reports no data on reflow or horizontal scrolling.
- It does note: "WCAG 2.1 now generally requires that pages reflow without horizontal scrolling up to 400% zoom."
- Large cursor/pointer and dark mode were not offered as answer options in either survey.

**Granquist et al. 2018 (online survey Oct 2015–Jul 2017; 125 participants, 75 analyzed)** — [Optom Vis Sci 95:711–719](https://legge.dl8.umn.edu/sites/legge.psych.umn.edu/files/2020-08/Granquist%20et%20al%202018%20How_People_with_Low_Vision_Achieve_Magnification.5%20%281%29.pdf)
- Field loss: 48% none, 40% peripheral, 9.3% central.
- 42 of 75 reported nystagmus.
- 54 of 75 got their magnification mainly by enlarging letters on screen rather than by moving closer.

### Inferences
- Browser zoom and OS magnification are already the default tools for this group. A feature that only "makes selected text bigger" duplicates what about half of users already do, so the mentor's critique fits the survey data.
- The worst-ranked problems are not about text size. They are layout complexity, content that breaks when enlarged, contrast, pop-ups/dialogs and dense navigation: things that **appear or get worse because of** enlargement.
- Only 12.5–13.7% use custom styles or color overrides, even though 61% report glare sensitivity and 47% contrast sensitivity. Fine-grained restyling exists in principle (Stylus, user CSS) but is little used. A likely reason is that these tools need technical skill. That last point is my inference; the survey gives no reason.
- 60% use the keyboard always or often. This makes focus visibility and focus tracking central needs (see Q4 and Q7).

### Gaps
- No WebAIM low-vision-only survey after 2018 was found. WebAIM's screen reader surveys (latest #10, 2024) include low-vision respondents, but I did not open them, so no figures are given.
- No survey with numbers on large-cursor use, dark-mode use or reader-mode use by low-vision users was found.
- No survey of low-vision users from RNIB, AFB or Vision Australia with web-specific quantitative data was found in my searches.

---

## 2. Peer-reviewed studies on magnifier and zoom users' web problems

### Takeaway
Studies agree on five main problems:
- A narrow magnified window hides the page overview.
- Spatial relationships (label to field, item to its attributes) are broken.
- Panning is slow and disorienting.
- Content appears or changes outside the view.
- Adjusting the magnifier mid-task is disruptive.

Tools that keep context in view (semantic segments, overview plus detail, packing related items together) cut task time by roughly 20–73% in lab studies. When a page offers both an overview and the magnified view, the time penalty from hard-to-predict layouts disappears.

### Cited Findings
- **Szpiro, Hashash, Zhao, Azenkot, "How People with Low Vision Access Computing Devices: Understanding Challenges and Opportunities," ASSETS 2016, pp. 171–180, DOI 10.1145/2982142.2982168** — [researchr](https://researchr.org/publication/SzpiroHZA16); [Unpaywall/DOI](https://unpaywall.org/10.1145%2F2982142.2982168)
  - Method: contextual inquiry with 11 participants on their own phones, tablets and computers.
  - Findings, from summaries of the abstract and paper:
    - existing low-vision tools did not meet participants' needs
    - magnifiers were hard to pan, especially with multi-finger gestures
    - the small field of view made users **lose context and miss items**
    - screen readers clashed with participants' wish to use their remaining vision
    - many participants did not know the tools existed on their own devices
  - Caveat: the ACM full text returned 403, so these points are from search-result summaries, not the paper itself. Check against the ACM version before quoting.

- **Billah, Ashok, Porter, Ramakrishnan, "SteeringWheel: A Locality-Preserving Magnification Interface for Low Vision Web Browsing," CHI 2018, DOI 10.1145/3173574.3173594** — [PDF](https://www.cs.unc.edu/~porter/pubs/pn1132-billahA.pdf)
  - Problems stated in the abstract:
    - "magnifiers occlude significant portions of the webpage, thereby making it cumbersome to get the webpage overview and quickly locate the desired content."
    - "magnification causes loss of spatial locality and visual cues that commonly define semantic relationships in the page; reconstructing semantic relationships exclusively from narrow views dramatically increases the cognitive burden."
    - "dynamic customization in extant magnifiers is disruptive to users' browsing."
  - Further problems from the paper:
    - magnifiers enlarge whitespace along with content, so a label ("From") gets separated from its field ("City or Airport")
    - a dropdown can look like a plain field when seen in isolation
    - to change settings in ZoomText, the user opens a separate window and nested menus, then returns to check the effect
  - Study: 15 low-vision participants at Lighthouse Guild, NYC, all preferring ZoomText; ages 26–70.
  - Results (mean task completion time):

    | Task | SteeringWheel | ZoomText | Reduction |
    |---|---|---|---|
    | T1 | 148.53 s | 243.47 s | 40% |
    | T2 | 242.20 s | 515.33 s | paper says 23%; the means imply about 53% (internal inconsistency in the paper) |
    | T3 | 475.33 s | 596.67 s | 20% |

  - At 15×–25× zoom, users "spent considerable time searching for the form itself."
  - At more than 20× zoom, users "failed to recognize the target even if it was in their direct line of sight." They moved back and forth between target and context 5.6 times on average before realizing they had found it.

- **Bruggeman & Legge, "Psychophysics of Reading XIX. Hypertext Search and Retrieval With Low Vision," Proc. IEEE 90(1):94–103, 2002** — [PDF](https://legge.dl8.umn.edu/sites/legge.psych.umn.edu/files/2020-08/psychophysics_of_reading._xix._hypertext_search_and_retrieval_with_low_vision_bruggeman_legge_2002.pdf)
  - Experiment 2 (N=5): browse time rose from 65 s to **106 s** when links were placed unpredictably rather than in a left-aligned column.
  - Adding an overview window with a locator box **brought browse time back to 65 s**, with no significant difference from the predictable layout.
  - Conclusion: "low-vision users of hypertext benefit from simultaneous access to two types of information display: a magnified view of local information … and an overview of the global characteristics of page layout."
  - The authors also warn that reformatting a page into a single column "forecloses any possible advantages of having direct access to the original page layout."

- **Tang, Manduchi, Chung, Prado, "Screen Magnification for Readers with Low Vision: A Study on Usability and Performance," ASSETS 2023** — [PMC10923554](https://pmc.ncbi.nlm.nih.gov/articles/PMC10923554)
  - Participants: N=20, median age 68, 8 with central vision loss.
  - Finding nine titles on a web-page screenshot took **42–562 s (mean 132 s)**.
  - Full-screen versus lens magnification made no significant difference.
  - Full-screen mode "provides no contextual cues about the location of the center of magnification." Lens mode "obscures a substantial portion under the lens window."
  - Participants found full-screen magnification easier for text than for web pages.

- **Sechayk, Rave, Rädler, Colley, Zhou, Shamir, Igarashi, "Improving Low-Vision Chart Accessibility via On-Cursor Visual Context," CHI 2026** — [arXiv 2603.02498](https://arxiv.org/abs/2603.02498)
  - Formative study with 5 low-vision participants; main study N=22.
  - Magnification or partial field loss makes it hard to keep global context (axes, legend, grid lines, overview) in view.
  - "Dynamic Context" (focus plus context) had a significant positive effect on access but increased visual load.
  - "Mini-map" (overview plus detail) improved spatial understanding but was less preferred.
  - The abstract gives no numeric results.

- **TableView** — [PMC7936724](https://pmc.ncbi.nlm.nih.gov/articles/PMC7936724)
  - Packs more data records into the magnifier's view.
  - With 16 low-vision participants, panning time on web data records fell by **72.9% on average** compared with a plain magnifier.
  - Caveat: from a search-result summary. Exact title and venue not confirmed.
- **MagDocs (Lee et al., HT '22)** — [par.nsf.gov](https://par.nsf.gov/servlets/purl/10337567)
  - A browser extension that moves the magnified view to collaborators' comments and changes in Google Docs, one at a time.
  - Caveat: from a search-result summary. The fetch timed out, so outcome numbers were not checked.
- A related paper reports magnifier users' problems in online collaborative editors: content occlusion, "large empty space patches, and frequent loss of context." — [search-result summary of par.nsf.gov 10337567](https://par.nsf.gov/servlets/purl/10337567) (unconfirmed)
- **Gallardo, Wu, Mazauric, Kornprobst, Di Meo, Baillif, Calabrese, "Quantifying the Cost of Manual Navigation: A Comparison of Gesture-Based Magnification versus Direct Access Reading in Digital Layout-based Documents," IMX 2026** — [arXiv 2604.27010](https://arxiv.org/abs/2604.27010)
  - Large-print edition versus pinch/pan magnification of the original newspaper layout:
    - **reading speed 18% better**
    - **finding a target article 30% faster**
    - lower NASA-TLX workload
    - higher preference
  - Large print "restored the natural reading strategy that gesture-based magnification interaction disrupts."
  - The abstract does not state N or whether participants had low vision.

### Inferences
- Zoom and magnifiers enlarge **everything uniformly**, including whitespace and decoration. What the evidence says is missing is **selective, meaning-aware** presentation: keeping a label next to its field, packing related items together, giving an overview with a "you are here" marker, and jumping to a named region.
- An AI that picks exact elements from a natural-language request maps closely onto SteeringWheel's "logical segments" and Bruggeman's overview plus locator. Examples of such requests: "show me the filters," "where's the checkout button," "pull the price and departure time next to each result."
- The gains in these studies (20–73%) come from **cutting navigation and search**, not from making text larger.
- Caveat for real-time use: SteeringWheel and TableView act instantly. A 30-second to 4-minute delay per request suits **persistent page reshaping** (done once, reused) better than moment-to-moment navigation help.

### Gaps
- No peer-reviewed study I found directly measures **pop-ups, toasts or error messages that appear outside the magnified area**. Evidence for that comes from W3C use cases (Q3), not empirical studies.
- Szpiro et al. 2016 full text was not accessible. Its specific quotes and design recommendations are unconfirmed.
- I found no study that measures **sticky headers or fixed overlays** taking up the magnified viewport.

---

## 3. W3C "Accessibility Requirements for People with Low Vision": which needs existing tools support poorly

### Takeaway
The W3C Low Vision Task Force document is still a **First Public Working Draft dated 17 March 2016** at /TR/. It lists user needs across seven areas:
- brightness and color
- tracking
- perceiving
- spacing
- identifying elements
- point of regard and proximity
- working with user settings

Browsers and OS tools support several of these needs poorly:
- reflow to one column without horizontal scrolling
- per-element customization (headings vs body vs lists)
- keeping your place (point of regard) when zooming or reformatting
- being told about new content outside the view
- user settings reaching tooltips, pop-ups and images

### Cited Findings
All from [W3C Low Vision Needs, FPWD 2016](https://www.w3.org/TR/low-vision-needs/) unless noted.
- Needs listed:
  - users can set background and text colors from the full color spectrum (3.1)
  - rewrap for one-direction scrolling; reflow to a single column; line length; hyphenation (3.2)
  - text size for all text without zooming the whole interface (3.3)
  - leading, letter spacing and word spacing (3.4)
  - **element-level customization**: headings, lists and paragraphs styled differently, at minimum size, colors, font, style, leading, margins and borders (3.5.1)
  - **maintain point of regard** when zooming or reformatting (3.6.1)
  - **related information**: labels near controls, feedback near focus, and **notice of new content outside the view** (3.6.2)
- How tools and pages fail, in the draft's words:
  - "they sometimes have to scroll horizontally several screens to read a single line of text" (3.2.1)
  - moving from the bottom of one column to the top of the next "can take considerable attention" (3.2.2)
  - with zoom, "considerable information may be moved outside of their field of vision" (2.5)
  - with text-only zoom, "the space between lines disappears, lines of text become too long, or text disappears" (3.7.1)
  - in tooltips, pop-ups, images and maps, text settings "don't increase the text" (3.3.1)
  - a pop-up larger than the view "loses focus and disappears" when the user scrolls (3.6.1)
  - after a text-size change it can be "very difficult to find their place again"
  - enlarged mouse pointers "should not obscure tooltip text" (3.7.1)
  - section 3.7.3 on user settings is still a placeholder
- Task Force user stories and use cases — [W3C LVTF wiki](https://www.w3.org/WAI/GL/low-vision-a11y-tf/wiki/User_stories_-_use_cases):
  - "Content outside of the viewport is not perceivable." (field loss, "The Soda Straw Problem")
  - "When changes occur outside the perceptual area, they are not actionable."
  - "Pages opening in new browser windows or tabs are not perceivable."
  - "Tooltips (menus, other popups) do not remain visible when hover moves."
  - "Difficulty reading tooltips for icons, which are obscured under the screen magnifier's large cursor."
  - "Browser does not maintain point of regard when user zooms."
  - "Screen Magnification requires two dimensions of scrolling to navigate web content."
  - "Users sometimes forgets the exact wording of the left part of the line when they read a latter fragment."
  - fixed panels: "a fixed position top panel that occupies 3/4 of the page"
  - "Some inverted high contrast color schemes fail to provide user customization."
  - "Glare from white space in large borders … produces discomfort."
  - "High Contrast Increases Both Legibility and Fatigue for Readers who are Light Sensitive."
  - The wiki has **no** user stories on saving settings per site, decluttering, nystagmus or keyboard-focus tracking.
- WCAG 2.2 "Understanding Reflow" — [W3C](https://www.w3.org/WAI/WCAG22/Understanding/reflow):
  - horizontal scrolling means users "lose their place and can significantly increase both physical and cognitive effort."
  - "sticky or fixed content can make reading content difficult if not impossible."
  - "It is strongly suggested that at smaller viewport sizes that such components are modified to have static positioning."
  - 320 CSS px is "equivalent to a starting viewport width of 1280 CSS pixels wide at 400% zoom."

### Inferences
- The needs that **browser zoom and OS magnifiers do not provide by design**:
  - element-level styling (for example, only body text light-on-dark while images stay as they are)
  - turning sticky or fixed panels into static ones
  - notice of changes outside the view
  - keeping tooltips and pop-ups visible
  - keeping one's place during reformatting
- These fit an AI that selects elements and injects scripts. Examples: "make the header stop following me," "tell me when an error appears," "keep this tooltip open."
- Reader mode partly covers reflow and spacing, but only for article-style pages. It drops forms, interactive controls and layout. That is my inference; I found no study of reader-mode use by low-vision users.

### Gaps
- Whether a later Working Group Note replaced the 2016 FPWD was not confirmed. The /TR/ URL still serves the 2016 draft.
- No empirical prevalence data for each listed need was found.

---

## 4. How often websites fail reflow (1.4.10), text spacing (1.4.12), contrast (1.4.3) and focus visibility (2.4.7/2.4.11)

### Takeaway
- **Contrast** failures are close to universal and getting worse: low-contrast text on 83.9% of the top 1 million home pages in 2026, averaging 34 instances per page.
- **Focus indicators**: 67% of sites remove the default outline in their CSS (2025).
- **Zoom**: about 1 in 5 sites restricts it on some level.
- **Reflow and text spacing**: no large-scale prevalence data exists. Automated tools cannot detect them, and the only crawl-scale signal is a 91-site study finding word overflow or wrapping problems on about 90% of sites at high magnification.

### Cited Findings
- **WebAIM Million 2026** (1,000,000 home pages, crawled February 2026) — [WebAIM Million](https://webaim.org/projects/million/)
  - 95.9% have detected WCAG 2 failures, up from 94.8% in 2025.
  - Average detected errors per page: 56.1, up 10.1%.
  - **Low-contrast text on 83.9%** of pages (79.1% in 2025), averaging **34 instances per page** (up 15%).
  - The report does not cover reflow or focus visibility. "Absence of detected errors does not indicate that a page is accessible or conformant."
- **HTTP Archive Web Almanac 2025, Accessibility chapter** (crawl of about 17 million sites) — [Web Almanac 2025](https://almanac.httparchive.org/en/2025/accessibility)
  - **21% of desktop and 19% of mobile sites restrict zoom** through `user-scalable=no` or a restrictive maximum scale. 15% desktop and 13% mobile disable scaling outright.
  - **67% of sites explicitly remove default focus outlines** (`outline: 0`), up 14% from 2024.
  - `:focus-visible` appears on about 25% of pages.
  - About 30% of sites have sufficient text contrast across all text.
  - `prefers-contrast` media query used on about 1% of sites; `forced-colors` on about 16% desktop and 19% mobile; `prefers-color-scheme` on about 13%.
  - Font units on desktop: px 67%, rem 9%, em 16%.
  - The chapter has no data on reflow or text spacing.
- **Sandnes (OsloMet), Universal Access in the Information Society, 2023** (DOI 10.1007/s10209-023-01066-y) — [Springer](https://link.springer.com/article/10.1007/s10209-023-01066-y); [OsloMet record](https://oda.oslomet.no/oda-xmlui/handle/11250/3105682?show=full)
  - 91 responsive websites tested with the HYPHERSPACE tool at viewport widths matching high magnification.
  - "Excessive wrapping of words and overflowing words were the most notable problem on about 90% of the websites."
  - Caveat: abstract-level only, via search results. The full text redirected to a login.
- **BrowserStack Web Accessibility Coverage Report 2025** — [PDF](https://browserstack.wpenginepowered.com/wp-content/uploads/2025/05/BrowserStack-Web-Accessibility-Coverage-Report-2025.pdf)
  - 2.4.7 Focus Visible made up 12.50% of issues found; 1.4.10 Reflow made up 1.23%.
  - The denominator and method are unclear (search-result excerpt). Use with caution.
- **Focus-visible claim that conflicts with WebAIM:** a secondary blog (TestParty) says WebAIM found "78% with detectable focus indicator issues" in 2024. This conflicts with the WebAIM Million's actual failure categories, which have no focus-indicator category ([WebAIM Million](https://webaim.org/projects/million/)). Treat it as **unverified and probably wrong**.
- **Ad elements:** focus visible was the most common violation in ads, with 54.1% of ad elements failing — [Amjad et al., arXiv 2409.18590](https://arxiv.org/html/2409.18590v1) (search-result summary).

### Inferences
- Low contrast is the most common measurable barrier. Because it is per-element and per-site, OS high-contrast and forced-colors modes fix it bluntly by recoloring everything and sometimes break icons (see Q5). Per-element contrast repair that persists per site addresses a failure present on about 84% of home pages.
- Focus outlines are removed on 67% of sites, and 60% of low-vision users navigate by keyboard always or often (Q1). So "where is my focus?" goes unmet on most of the web. No zoom setting fixes it; a page-level style injection does.
- Reflow problems are common but rarely audited. An on-demand "fix this broken layout at my zoom level" feature targets a failure that automated testing does not catch.

### Gaps
- **No large-scale prevalence data for 1.4.10 Reflow, 1.4.12 Text Spacing or 2.4.11 Focus Not Obscured** was found.
- The WCAG reflow page lists a 2017 study, "Operational Overhead Caused by Horizontal Scrolling Text," which a search summary said shows a 40–100× effort increase. That figure is **not on the W3C page I fetched** and is unconfirmed.

---

## 5. How needs differ by condition, and whether current tools allow per-site or per-element settings that persist

### Takeaway
- **Central field loss**: magnification helps poor central acuity.
- **Peripheral field loss** (glaucoma, retinitis pigmentosa): magnification adds little and shrinks how much is visible at once.
- **Glare/light sensitivity** (61% in WebAIM 2018): users favor dark backgrounds, but high contrast can raise fatigue.
- **Contrast sensitivity**: some readers slow down with *any* reduction from maximum contrast.
- **Nystagmus**: once acuity is accounted for, no distinct reading behavior was found in one survey.

Tools persist settings mostly **per site for zoom only** (Chrome) or **globally for color** (OS contrast themes). There is no mainstream way to keep a per-element fix for each site, and forced-colors modes can make icons disappear.

### Cited Findings
- **Field loss:** "Magnification is effective for problems with poor resolution in central vision, but has little value for addressing peripheral vision problems caused by restricted fields." — [Rubin, Eye (2001), via search-result excerpt](https://www.nature.com/articles/eye2001148.pdf) (exact title not checked)
- **Magnification vs window size:** for most magnifiers, magnification trades off against how many characters fit in the field. — [search-result excerpt on reading-speed limits with magnifiers](https://eclass.uniwa.gr/modules/document/file.php/OPT110/reading%20speed%20limitations-magnifiers.pdf)
- **On-screen trade-off:** "On a fixed-size computer screen, the magnification of text trades off against the proportion of the entire screen visible." — [Bruggeman & Legge 2002](https://legge.dl8.umn.edu/sites/legge.psych.umn.edu/files/2020-08/psychophysics_of_reading._xix._hypertext_search_and_retrieval_with_low_vision_bruggeman_legge_2002.pdf)
- **Contrast:** "normal reading speed is little affected by text contrast until it drops below 10% of maximum … but some people with low vision have diminished reading speed for any reduction from maximum text contrast." — [Bruggeman & Legge 2002, mini-review of Legge series](https://legge.dl8.umn.edu/sites/legge.psych.umn.edu/files/2020-08/psychophysics_of_reading._xix._hypertext_search_and_retrieval_with_low_vision_bruggeman_legge_2002.pdf)
- **Line length under magnification:** 59 of 75 users could not fit a 96-character line. Among them the mean was **46.9 characters per line (SD 23)**, down to **6 characters per line** for one subject, and fewer characters per line went with worse acuity. — [Granquist et al. 2018](https://legge.dl8.umn.edu/sites/legge.psych.umn.edu/files/2020-08/Granquist%20et%20al%202018%20How_People_with_Low_Vision_Achieve_Magnification.5%20%281%29.pdf)
- **Total magnification:** a typical user at logMAR 1.0 (20/200) moves 2.8× closer and uses 6× larger print, about **16.8× total**. Digital enlargement's advantage is "offset in part by the need for horizontal scrolling when print size is large." — [Granquist et al. 2018](https://legge.dl8.umn.edu/sites/legge.psych.umn.edu/files/2020-08/Granquist%20et%20al%202018%20How_People_with_Low_Vision_Achieve_Magnification.5%20%281%29.pdf)
- **Nystagmus:** 42 of 75 reported nystagmus. They had worse acuity (mean 1.02 vs 0.79 logMAR) but "did not differ in any of the other reading measures" once acuity was accounted for. — [Granquist et al. 2018](https://legge.dl8.umn.edu/sites/legge.psych.umn.edu/files/2020-08/Granquist%20et%20al%202018%20How_People_with_Low_Vision_Achieve_Magnification.5%20%281%29.pdf)
- **Glare and contrast:**
  - light/glare sensitivity 61.3% and contrast sensitivity 46.8% of respondents
  - among high-contrast users, 71.2% prefer light on dark
  - [WebAIM 2018](https://webaim.org/projects/lowvisionsurvey2/)
- **Light sensitivity and fatigue:** "High Contrast Increases Both Legibility and Fatigue for Readers who are Light Sensitive"; large white borders cause glare discomfort. — [W3C LVTF wiki](https://www.w3.org/WAI/GL/low-vision-a11y-tf/wiki/User_stories_-_use_cases)
- **No single setting works for everyone:** Christen et al. found "no 'one-size-fits-all' accessibility solution for the spectrum of eye conditions," and SteeringWheel's own study reinforced this. — [SteeringWheel, CHI 2018](https://www.cs.unc.edu/~porter/pubs/pn1132-billahA.pdf)
- **Age and print size:** preferred angular print size and age both significantly lowered reading speed (−70.0 wpm per logMAR; −0.95 wpm per year of age). — [Tang et al. 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10923554)
- **Persistence:** Chrome page zoom is saved per site: "The chosen zoom level will be saved for this specific site and won't affect other sites." Chrome also offers "Force enable zoom" for sites that block zooming. — [Chrome Help (Android page)](https://support.google.com/chrome/answer/96810?hl=en)
- **Forced colors and contrast themes:**
  - dark, transparent images "may disappear" under a dark contrast theme — [Harvard Digital Accessibility, May 2026](https://accessibility.huit.harvard.edu/news/2026/05/deep-dive-contrast-themes)
  - pages with SVG icons that were readable in high-contrast mode now have broken icons that don't follow `currentColor` — [CSSWG issue via search results](https://github.com/w3c/csswg-drafts/issues/6310)
  - Chromium's forced-colors mode works only on Windows, through the Windows high-contrast feature — [blink-dev Intent to Ship](https://groups.google.com/a/chromium.org/g/blink-dev/c/hkjRPJ1-Ruk)
- **Customizing magnifiers mid-task:** in ZoomText the user opens a separate configuration window and nested menus, then returns to check the result, and repeats until it looks right. Customization is "tedious and often disrupts users' browsing flow." — [SteeringWheel, CHI 2018](https://www.cs.unc.edu/~porter/pubs/pn1132-billahA.pdf)

### Inferences
- Zoom is already **per site and persistent** in Chrome. So "enlarge text and remember it for this site" adds little; this backs the mentor's critique.
- What does **not** persist per site in mainstream tools:
  - per-element recoloring (for example, dark mode only for the article body while keeping photos)
  - removing glare sources (big white panels)
  - un-sticking headers
  - relabeling or re-grouping controls
- These differ by condition and by site, which fits "approved fixes reapplied on later visits."
- Peripheral-field-loss users (40% in Granquist's sample) may gain more from **condensing and decluttering**, bringing related items into a smaller area, than from enlarging. That is the opposite of zoom. SteeringWheel's space reduction and TableView's packing are evidence this works.

### Gaps
- No study found compares web tool preferences directly by diagnosis (RP vs AMD vs glaucoma vs albinism vs nystagmus) for web pages.
- No evidence found on per-element contrast tools that persist (for example, Stylus adoption by low-vision users beyond the 12.5% custom-style figure).
- Desktop Chrome help on per-site zoom was not fetched; the Android page was. Desktop behavior is assumed to be the same but is unconfirmed here.

---

## 6. Reading speed, comprehension and fatigue with magnified reading

### Takeaway
- Low-vision readers in lab studies read prose at roughly 30% of normal speed: 61 vs 201 wpm (2002), and a mean of 82 wpm (2023, median age 68).
- Going back over lines under magnification costs about 18% of reading speed.
- Skimming or searching web content is much worse than plain reading: about 5× slower.
- Direct-access, reflowed or large-print layouts beat pan-and-zoom on speed (+18%), search (+30%) and workload.
- One study found less nausea with responsive (wrapping) layouts than with magnification.

Legge's group also found that for **continuous** reading, visual limits rather than navigation mostly set speed. So the gains from better presentation are largest for **search, skimming and finding things**.

### Cited Findings
- **Bruggeman & Legge 2002, Experiment 1** — [Proc. IEEE 2002](https://legge.dl8.umn.edu/sites/legge.psych.umn.edu/files/2020-08/psychophysics_of_reading._xix._hypertext_search_and_retrieval_with_low_vision_bruggeman_legge_2002.pdf)
  - Low-vision prose reading: 61 wpm vs 201 wpm for normal vision (30%).
  - Hypertext retrieval took **3.2× longer**.
  - Skimming an end node was **5× slower** (about 20% of normal).
- **Bruggeman & Legge 2002, mini-review** — [same source](https://legge.dl8.umn.edu/sites/legge.psych.umn.edu/files/2020-08/psychophysics_of_reading._xix._hypertext_search_and_retrieval_with_low_vision_bruggeman_legge_2002.pdf)
  - "visual limitations, not the demands of page navigation with magnifiers, limit reading speed for most people with low vision."
  - "text-presentation methods that reduce the demands on page navigation do not provide major benefits for low-vision reading speed" (for continuous text).
- **Tang et al. 2023 (ASSETS, N=20)** — [PMC10923554](https://pmc.ncbi.nlm.nih.gov/articles/PMC10923554)
  - Total reading speed: mean **82 wpm** (range 20–175).
  - **Reading speed lost to going back over lines: mean 18%** (range 3–49%); "retracing is responsible for a substantial portion of reading speed reduction."
  - Mean magnification 5.67× (median 3.47×).
  - Line skips occurred: 3 half-line and 2 whole-line.
  - Horizontal scrolling is "notoriously poorly accepted."
  - No formal fatigue measure; no one reported motion sickness.
- **Hallett et al., as cited by Tang et al.** — [PMC10923554](https://pmc.ncbi.nlm.nih.gov/articles/PMC10923554)
  - [ref 20] 16 normally sighted people read **more slowly and less accurately** with screen magnification than with responsive web design.
  - [ref 21] 8 low-vision participants: no significant difference in task time, but **higher usability and less nausea with responsive design**.
  - Secondary citation; the original papers were not checked.
- **Gallardo et al., IMX 2026** — [arXiv 2604.27010](https://arxiv.org/abs/2604.27010)
  - Large print with direct access vs gesture magnification: reading speed **+18%**, finding a target **+30%**, lower NASA-TLX workload, higher preference.
- **Granquist et al. 2018** — [Optom Vis Sci](https://legge.dl8.umn.edu/sites/legge.psych.umn.edu/files/2020-08/Granquist%20et%20al%202018%20How_People_with_Low_Vision_Achieve_Magnification.5%20%281%29.pdf)
  - Some users read close to their acuity limit (acuity reserve near 1.0, vs about 2.5 for normal vision).
  - "It is possible that reading with a low acuity reserve would lead to fatigue or eye strain."
- **WebAIM 2018:** 42.4% give up reading at least weekly because the text is too hard to read comfortably. — [WebAIM 2018](https://webaim.org/projects/lowvisionsurvey2/)
- **Springer chapter, DOI 10.1007/978-3-319-60492-3_63 (2017)**
  - Studied comprehension and visual fatigue when adults with low vision read for long periods with two enlargement methods.
  - It states that, before it, no performance comparison of horizontal scrolling vs word wrapping with low-vision users had been published.
  - [Springer chapter](https://springerlink.bibliotecabuap.elogim.com/10.1007/978-3-319-60492-3_63)
  - Caveat: results and authors were not retrieved (access redirect).

### Inferences
- For long reading, the binding limit is vision itself. Reflow and reader mode help but cannot close the gap.
- The biggest gains are in **finding**: locating a field, a link, a price or a changed message. This is where an AI that "selects exact elements from a request" and "moves focus to a specific control" has the clearest evidence-based value.
- Fatigue is reported (42% give up weekly) but rarely measured. Cutting navigation steps is a reasonable proxy target, and the extension's "measured" previews could record panning or scroll distance before and after a fix.

### Gaps
- No controlled study found that measures **fatigue over a session** for magnifier web use.
- Hallett et al. originals and the 2017 Springer comprehension and fatigue results were not checked.
- GazePrompt (Wang et al., CHI 2024, gaze-aware reading help for low vision) was identified by title only; its findings were not checked.

---

## 7. What low-vision users say they want but don't have

### Takeaway
The studies and W3C materials point to these unmet needs:
- an overview of the page while magnified, with a "you are here" marker
- related things kept together, such as a label and its field or a result and its attributes
- being told about changes and messages outside the view
- keyboard focus that stays visible and that the view follows
- tooltips and pop-ups that stay visible and are not hidden by the large cursor
- glare-free, per-element color control without broken icons
- customization that doesn't break browsing flow
- settings that reach all content

Users' own words on **decluttering** and **per-site memory of fixes** are thin in the primary literature I found.

### Cited Findings
- **Overview plus local magnification at the same time.** — [Bruggeman & Legge 2002](https://legge.dl8.umn.edu/sites/legge.psych.umn.edu/files/2020-08/psychophysics_of_reading._xix._hypertext_search_and_retrieval_with_low_vision_bruggeman_legge_2002.pdf); [Sechayk et al. CHI 2026](https://arxiv.org/abs/2603.02498): contextual elements identified with low-vision users were axes, legend, grid lines and overview.
- **Quick navigation between page sections without manual panning, and customization during the task.** — [SteeringWheel CHI 2018](https://www.cs.unc.edu/~porter/pubs/pn1132-billahA.pdf)
- **Notice of new information outside the view; feedback near focus; labels near controls.** — [W3C Low Vision Needs 3.6.2](https://www.w3.org/TR/low-vision-needs/)
- **Changes outside the view are not actionable.** "When changes occur outside the perceptual area, they are not actionable." — [W3C LVTF use cases](https://www.w3.org/WAI/GL/low-vision-a11y-tf/wiki/User_stories_-_use_cases)
- **Persistent tooltips and pop-ups** not hidden by the large cursor. — [W3C LVTF use cases](https://www.w3.org/WAI/GL/low-vision-a11y-tf/wiki/User_stories_-_use_cases); [W3C Low Vision Needs 3.7.1](https://www.w3.org/TR/low-vision-needs/)
- **In-page text and style controls are wanted:**
  - 78% want more pages to offer text-resize widgets
  - 75% rate style/contrast controls at least somewhat useful
  - [WebAIM 2013](https://webaim.org/projects/lowvisionsurvey/)
- **Using remaining vision, not being pushed to a screen reader; finding out which tools exist.** — [Szpiro et al. 2016, abstract-level](https://researchr.org/publication/SzpiroHZA16)
- **Dynamic UI changes are hard to follow.** BLV screen-reader users need "gists" of interface state changes to avoid "time-consuming and cognitively demanding" manual checking. The study had 11 interviews and an 8-person evaluation, with no breakdown for low vision. — [Coral, Kanchi, So, Gajos, arXiv Sept 2026](https://arxiv.org/abs/2609.22799)
- **Keyboard focus:** 60.4% of low-vision respondents use the keyboard always or often ([WebAIM 2018](https://webaim.org/projects/lowvisionsurvey2/)), while 67% of sites remove focus outlines ([Web Almanac 2025](https://almanac.httparchive.org/en/2025/accessibility)). The W3C wiki has no dedicated focus-tracking user story; the closest is "Browser does not maintain point of regard when user zooms" ([W3C LVTF](https://www.w3.org/WAI/GL/low-vision-a11y-tf/wiki/User_stories_-_use_cases)).

### Israel and Hebrew evidence (flagged separately)
- **Israeli State Comptroller, 2023 report on government digital services:** websites of 13 of 23 government bodies surveyed (57%) did not meet accessibility requirements. — [State Comptroller 2023 PDF](https://library.mevaker.gov.il/sites/DigitalLibrary/Documents/2023/2023.5-Cyber/EN/2023.5-Cyber-102-Hangasha-Taktzir-EN.pdf) (search-result summary; not opened)
- **University of Haifa evaluation of an Israeli institution's web content:** all examined pages had barriers. The most common errors were contrast and missing alt text. — [Haifa CRIS](https://cris.haifa.ac.il/en/publications/evaluation-of-web-content-accessibility-in-an-israeli-institution/) (search-result summary; not opened)
- **Legal context:** Israeli sites and apps serving the public must be accessible, with some exemptions. — [Kol Zchut](https://www.kolzchut.org.il/ru/Доступность_веб-сайтов_и_приложений_для_людей_с_ограниченными_возможностями)
- **No Hebrew- or Israel-specific study of low-vision magnifier or zoom users was found.**
- The CHI 2026 chart paper's co-author list includes Ariel Shamir. I believe he is at Reichman University, Israel, but the fetched page does not confirm the affiliation. The study itself is not Hebrew-specific.

### Inferences (fit with the planned extension)
Strongest evidence-backed directions, none of which zoom provides:
1. **Context and overview while magnified**: element-level "take me to X," mini-maps, keeping a label next to its field. Evidence: Bruggeman & Legge (overview removes the layout penalty), SteeringWheel (20–40%+ faster), Sechayk et al. 2026.
2. **Alerts for changes outside the view**: errors, toasts, cart updates, new content. Evidence: W3C need 3.6.2 and use cases. A one-time AI-written listener (MutationObserver plus announcement or focus move), saved per site, fits the 30 s–4 min delay because the cost is paid once.
3. **Restoring focus visibility**: a strong, persistent focus ring for sites that remove outlines (67%), and scrolling or magnifying to follow focus.
4. **Per-element contrast and glare fixes** that persist per site and avoid forced-colors breakage (lost icons, transparent images). Evidence: 84% low-contrast prevalence, 61% glare sensitivity, 71% light-on-dark preference.
5. **Un-sticking or collapsing fixed headers and overlays at high zoom**, and fixing word overflow and broken reflow. Evidence: WCAG Understanding Reflow on sticky content; about 90% of 91 sites with overflow problems at high magnification.
6. **Decluttering and condensing** for field-loss users. This is inferred from SteeringWheel and TableView; I found no direct user-voice survey asking for it.

Per-site memory of fixes addresses a real gap: mainstream tools persist only zoom per site, or colors globally. However, I found **no primary user study in which low-vision users explicitly ask for "per-site memory"**. That need is inferred.

### Gaps
- No primary source quotes low-vision users asking for **decluttering** or **per-site saved fixes** in those words.
- No RNIB, AFB or Vision Australia publication with web-specific low-vision unmet needs was found in my searches (not exhaustively searched).
- No data found on low-vision users' attitudes toward **AI-generated page modifications** or accessibility overlays specifically.
- No evidence found on Hebrew or right-to-left issues under magnification, such as panning direction or reflow of mixed-direction text.
