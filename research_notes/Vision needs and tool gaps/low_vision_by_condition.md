# Web problems of low-vision users, broken down by eye condition and by task (as of 14 December 2026)

**Scope.** These notes cover websites and web apps in desktop and mobile browsers. Evidence about native apps is marked as such. They build on [prior notes: low_vision_user_needs.md](../Unmet%20web%20needs%20of%20blind%20users/low_vision_user_needs.md), cited below as **[Prior notes §N]**. I did not repeat that work. It already covers the WebAIM 2013/2018 rankings, SteeringWheel, Bruggeman & Legge, Tang 2023, Granquist 2018, the W3C Low Vision Task Force use cases, WebAIM Million, Web Almanac, and contrast themes breaking icons.

**Source labels used throughout:**
- **[Study, year, N=…]**: peer-reviewed research
- **[Survey, year, N=…]**: survey data
- **[First-person, year, 1 person]**: one named person describing their own vision
- **[Persona]**: a government composite built from user research, not a real person
- **[Practitioner]**: accessibility consultants or standards guidance, not user data
- **[Search summary]**: I saw only a search-engine summary and did not open the page

**Research limits. Read these first:**
- **Reddit could not be reached at all.** The search tool refused every query with `allowed_domains: reddit.com` ("domains are not accessible to our user agent").
- **AppleVis and Perkins returned HTTP 403.**
- **The shared web-search budget ran out partway through**, so later work used only direct page fetches.
- **As a result, there are no forum post counts from r/lowvision, r/glaucoma, r/RetinitisPigmentosa, r/MacularDegeneration, r/nystagmus, r/Photophobia or r/astigmatism.** The user's-own-words material comes instead from named first-person accounts on blogs and government blogs, interview quotes in peer-reviewed papers, and one government persona. A follow-up pass with Reddit access is the main open task.

---

## Q1a. Blurry vision / reduced acuity: what goes wrong on websites, by task

### Takeaway
Reduced acuity alone is the case browser zoom handles best. The problems that remain appear *because of* enlargement:
- edges blur at high zoom
- legends, axes and labels drift out of view
- users must memorize what they saw
- there is no overview
- the zoom level cannot be changed mid-task without opening settings

Even users with a full visual field sometimes want things **smaller** so they can see the whole object at once.

### Cited Findings
- **Who was studied (CHI 2024).** [Study, CHI 2024, N=11 legally blind low-vision adults, ages 25–78, interviewed over Zoom for about 70 min each.] Stimuli were real charts from **nytimes.com** and **usa.gov**.
  - Acuity ranged from 20/150 to 20/800.
  - 8 of 11 reported light sensitivity and 5 of 11 colour blindness.
  - Field: 4 had central loss; P7 had <10° and P11 had 2°.
  - [Wang, Zhao & Kim, "How Do Low-Vision Individuals Experience Information Visualization?", CHI '24](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf)
- **Lost context and missed corners.** P6 (20/400, 20° field plus central loss): "It's just that sometimes when you magnify like I did, I missed out the bottom left-hand corner." The authors report that "Important context … is often lost in viewers' zoomed-in view. Specifically, they had no access to 1) legend, 2) axis, 3) unit, and 4) other data points beyond the view." — [Wang et al. CHI '24](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf)
- **Memorizing because the legend is out of view.**
  - P1 (20/200, full field): "[I need to] memorize what number each one of these lines is. So that I don't have to keep going back and forth…"
  - P4 (20/200, 45° field): "Especially in a situation like this, where I can't see the legend. So what I actually am doing is I'm memorizing all the information … constructing a mental map."
  - [Wang et al. CHI '24](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf)
- **Wanting smaller, not bigger, even with a full field.** "Several participants wished for a smaller size of the visualization so that they could see the entire chart at once." P1 (full field): "a little bit smaller image is actually an advantage." — [Wang et al. CHI '24](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf)
- **Changing zoom mid-task is disruptive.** P7 wanted to change zoom "without having to go back into my accessibility [setting], increasing it from 300% to 500%." — [Wang et al. CHI '24](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf). This matches the SteeringWheel finding that customizing ZoomText disrupts browsing flow [Prior notes §2].
- **Blur at high zoom (bar charts).** [Study, ASSETS 2024, N=25 regular magnifier users, ages 17–37]
  - 80% said blurred edges at high zoom made bar heights hard to judge.
  - Some squeezed both bars into one view to avoid panning, which made blur worse.
  - Repeated zooming and panning caused fatigue.
  - [Prakash et al., "Understanding Low Vision Graphical Perception of Bar Charts", ASSETS '24, via a lab blog summary (secondary)](https://ws-dl.blogspot.com/2025/12/2025-12-17-paper-summary-understanding.html)
- **Phones: labels can't be linked to data.** [Study, IEEE VIS 2024 / TVCG 2025; interview N=14 with "different eye conditions", then a usability study N=26]
  - "all participants stated that it was arduous and tedious to interact with charts on smartphones."
  - They "could not easily associate axis labels with data points."
  - It was "mentally taxing to compare data points, especially if these points were distant."
  - The tool was built as an **Android mobile browser**, so it concerns charts on web pages.
  - [Prakash et al., "Towards Enhancing Low Vision Usability of Data Charts on Smartphones" (GraphLite)](https://cs.odu.edu/~sampath/publications/conferences/2024/vis_2024_yash.pdf)
- **Coping by moving closer or squinting.** The CHI '24 authors list these as common acuity strategies, noting that squinting may be "detrimental to their vision health." — [Wang et al. CHI '24](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf)
- **Scale of the group.** 75% of WebAIM 2018 respondents reported reduced acuity. 17.9% magnify to 400% or more. [Prior notes §1]

### Inferences
- For acuity loss, the unmet need is **context while enlarged**, not enlargement. Examples: keeping the legend, axis or label next to whatever is being read; a downsized overview on demand; changing zoom inside the task.
- The "make it smaller so I see all of it" wish suggests a reversible "fit this component to my view" command could be valuable. Zoom cannot apply different scales to different elements.

### Gaps
- I found no acuity-only study on shopping, banking, government forms or travel beyond what the prior notes cover (SteeringWheel's flight form; TableView's data records).
- The Prakash ASSETS '24 figures come from a secondary blog summary. The paper itself was not opened.

---

## Q1b. Central vision loss (AMD, Stargardt): what goes wrong

### Takeaway
I found **no web-specific study limited to AMD or Stargardt**. What evidence exists comes from mixed-condition studies:
- Central-loss participants show the same lost-context and memorizing patterns.
- Central loss does **not** change the effect of light-versus-dark contrast polarity on reading. A dark theme is a glare or cloudy-media question, not a central-loss one.
- Search for scattered items is slow.

The Macular Society's own site offers text enlargement, background change, image hiding and read-aloud. That is indirect evidence of what its members use.

### Cited Findings
- **Central-loss participants in the chart study.** CHI '24 P3, P5, P9 (and P6) had central loss.
  - P3 relied on memory: "So I depend a lot on memory."
  - P3 also used the magnifier only for short, large titles and switched to the screen reader for longer, smaller text: "I have my screen reader function, so I'm just going to go ahead and use it."
  - P9 (central loss, light-sensitive, colour-blind) on a chart that colour inversion turned pale: "the charts came across to me in a very light gray. With a light background, which for a visually impaired person is perhaps one of the hardest backgrounds to read on."
  - [Wang et al. CHI '24, N=11](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf)
- **Polarity does not matter for central loss.** [Study, 1985, small N] Per NN/g's summary of Legge et al. 1985, participants with impaired central vision "were not affected by contrast polarity," while "each of the 7 participants with cloudy ocular media had better reading rates with dark modes." — [NN/g, Budiu 2020 (secondary)](https://www.nngroup.com/articles/dark-mode/); original: [Legge, Rubin, Pelli, Schleske 1985 (scanned PDF; I could not extract its text)](https://legge.dl8.umn.edu/sites/legge.psych.umn.edu/files/2020-08/Psychophysics%20of%20Reading%20II%20Low%20Vision%20Legge%20Rubin%20Pelli%20Schleske%201985.pdf)
- **Mini-map preference (CHI 2026).** [Study, N=22] P11, who has central loss, preferred the mini-map (overview-plus-detail) condition. Another participant with a 10° field (P7) preferred neither. — [Sechayk et al., CHI 2026, arXiv 2603.02498](https://arxiv.org/html/2603.02498v1)
- **Macular Society website.** It offers an on-page panel to "Enlarge text", "Change the page background", "Hide images" and read the page aloud. It avoids PDFs and uses plain English. — [Macular Society accessibility page](https://www.macularsociety.org/accessibility)
- **Earlier central-loss data.** 8 of 20 participants in Tang et al. (ASSETS 2023) had central loss. Finding nine titles on a web-page screenshot took a mean of 132 s. [Prior notes §2] A Europe PMC fetch for a central-loss breakdown failed (HTTP 500), so no per-group numbers are given here.
- **AMD information websites.** [Search summary] A 2022 study of 31 sites returned for "macular degeneration" found accessibility features on 10 of 31. — [PMC9954772 (search summary; not opened)](https://pmc.ncbi.nlm.nih.gov/articles/PMC9954772)

### Inferences
- A reasonable reading of the mixed evidence: central-loss users rely heavily on **memory, read-aloud and hybrid magnifier-plus-speech**. Help that keeps related items together (legend next to data, label next to field) and offers read-aloud of a selected region may fit better than recolouring.
- The two things AMD forums typically report are distortion (metamorphopsia) and missing letters or words from the blind spot. **I could not verify either for web use**, so neither is claimed here.

### Gaps
- No AMD- or Stargardt-specific web or e-commerce study was found. I could not reach r/MacularDegeneration or the MD Support forums.
- Ru Wang et al., "Understanding How Low Vision People Read Using Eye Tracking" (CHI 2023) and GazePrompt (CHI 2024) are probably relevant to line-switching with central loss. **I did not verify them** because the search budget ran out.

---

## Q1c. Tunnel vision / peripheral loss (glaucoma, retinitis pigmentosa): what goes wrong

### Takeaway
Field loss makes **finding** things slow and cluttered pages costly:
- glaucoma patients searched dense text 57% more slowly
- search slowed further as field loss worsened

People with peripheral loss often want **smaller, condensed** layouts to keep more in view. Magnification works against them.

Several RP accounts also report **glare sensitivity and a preference for white-on-black**. So tunnel vision often comes bundled with photophobia.

### Cited Findings
- **Slower text search (TVST 2017).** [Study, 2017, 49 glaucoma patients vs 45 controls in the results; the abstract says 50 patients]
  - Task: find a company's number in a paper Yellow Pages excerpt.
  - Glaucoma patients took **about 57% longer** (95% CI 26–96%).
  - **Each 5 dB worse field (mean deviation) added about 21% to search time.**
  - Worse contrast sensitivity added about 12% per 0.1 logCS, and worse reading acuity about 13% per 0.1 logMAR.
  - The authors suggest "automated search-and-find features" might help.
  - Caveat: this was paper, not web.
  - [Sun, Rubin, Akpek, Ramulu, "Impact of Glaucoma and Dry Eye on Text-Based Searching", TVST 6(3):24](https://www.ebi.ac.uk/europepmc/webservices/rest/PMC5491118/fullTextXML)
- **Eye movements in glaucoma.** [Search summary] 40 glaucoma patients vs 40 controls searched computer-displayed scenes. Patients made fewer saccades, and more saccades went with better performance. — [Smith, Glen & Crabb 2012, BMC Ophthalmology (search summary)](https://bmcophthalmol.biomedcentral.com/track/pdf/10.1186/1471-2415-12-45)
- **Narrow field, chart reading (CHI 2024).**
  - P7 (<10° field): "It's a struggle because I'm using a magnifier, so I can only see a small portion of the chart at a time."
  - P7 again: "Perhaps my magnifier needed to be larger, or the chart needed to be a little smaller."
  - [Wang et al. CHI '24](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf)
- **Formative interviews (CHI 2026).** [Study, N=5]
  - F3 (RP with night blindness): "With my field of vision, I need to focus on different sections, so I cannot see everything together."
  - F2 had juvenile glaucoma plus cataracts.
  - In the main study (N=22), P6 (peripheral loss and double vision) said the mini-map is "not for me because it's just so small." The focus-plus-context aid "did get a little overwhelming at times, especially with my double vision, but it was still worth it."
  - [Sechayk et al. CHI 2026](https://arxiv.org/html/2603.02498v1)
- **WCAG note on control size.** "Users with visual field loss may prefer a more condensed layout with smaller sized controls," while "users with other forms of low vision may prefer large controls." — [W3C Understanding SC 2.5.8 Target Size (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) [Practitioner]
- **RP professor (Willenbring).** [First-person, 2022 update, 1 person: UW-Milwaukee mathematics professor with RP, about 5° field]
  - Uses Fusion (ZoomText magnification plus JAWS) with high-contrast magnification.
  - Prefers "text which is white on a black background."
  - "In bright light, I experience a great discomfort"; "Since I have serious sensitivity to glare, I really struggle to use a whiteboard."
  - [Willenbring, "A Brief Comment about My Visual Impairment"](https://sites.uwm.edu/jw/?p=138)
- **Andrew Leland on RP.** [First-person, 2023, 1 person] He describes about "6 percent of what a fully sighted person sees." Objects he sets down "disappear" and must be searched for. Not web-specific, but it shows the "out of field = gone" mechanism. — [Leland, Nautilus 2023](https://nautil.us/blindness-is-a-strange-country-357584/)
- **GOV.UK "Claudia" persona.** [Persona, GOV.UK 2017; partially sighted "due to glaucoma and diabetes"; ZoomText user]
  - Forgets to scroll horizontally.
  - Misses form fields or help text placed **side by side**.
  - Pop-ups that open **off screen** are hard to find and close, and she "hates it."
  - Is confused when the part of the screen she was magnifying is **blank on the next page**.
  - "I just wish more companies kept their websites simple."
  - [GOV.UK, Claudia: partially sighted screen magnifier user](https://www.gov.uk/government/publications/understanding-disabilities-and-impairments-user-profiles/claudia-partially-sighted-screen-magnifier-user)
- **Background.** "Magnification … has little value for addressing peripheral vision problems caused by restricted fields" (Rubin 2001). In Granquist 2018, 40% had peripheral field loss. [Prior notes §5]

### Inferences
- For field loss, the product direction is the **opposite of zoom**: condense, declutter, pull related items together, and point to things that appear outside the field ("an error appeared top-right"). A "find this for me" command matches the Sun et al. authors' own suggestion of search-and-find help.
- Page clutter likely hurts field-loss users disproportionately. Sun et al. tie search time directly to field loss, but on paper. That link is evidence-based for print; for the web it is an inference.

### Gaps
- No peer-reviewed web-browsing study limited to glaucoma or RP was found.
- No RP forum data. Reddit was blocked, and the AppleVis thread "High-functioning Apple workflows with peripheral vision loss" (May 2026) returned 403. A search snippet from it mentions Cmd +/−, dark mode, Dark Reader, screen zoom and a larger pointer, and says Option+scroll zoom felt awkward ([AppleVis comment 208441, search summary](https://applevis.com/comment/208441)). It was not verified.

---

## Q1d. Reduced contrast sensitivity: what goes wrong

### Takeaway
Low-contrast text and graphics are the most common measurable failure on the web: 84% of home pages in 2026 [Prior notes §4]. People with low contrast sensitivity hit:
- faint grid lines and separators that magnification blurs further
- pale or grey charts
- legends and segments that merge together

Fixing contrast by inverting the whole page often produces new failures. Contrast sensitivity also makes text search slower.

### Cited Findings
- **Faint grid lines (CHI 2024).**
  - "gridlines were one of the important visual aids participants had."
  - P10: "The gridlines are so far apart." P1: "I am lack of gridlines."
  - An inverted chart produced by one participant's filter "was not compliant with WCAG," showing "the challenging nature of resolving inaccessible issues when multiple visual conditions (e.g., light sensitivity vs. contrast sensitivity) interact."
  - [Wang et al. CHI '24](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf)
- **Grid-line contrast (CHI 2026).** [Study, N=5 formative] Grid lines "often lacked contrast," and magnification made tracking harder. F1 had reduced contrast sensitivity (with strabismus and Chiari malformation). — [Sechayk et al. CHI 2026](https://arxiv.org/html/2603.02498v1)
- **Faint separators read as one block.** [Study, ASSETS 2024, N=25] Divided bars had the highest error (0.91). Segments were read as one unit "especially when separator lines were faint or blurred by magnification." — [Prakash et al. ASSETS '24, blog summary](https://ws-dl.blogspot.com/2025/12/2025-12-17-paper-summary-understanding.html)
- **Search time.** Each 0.1 logCS worse contrast sensitivity added about 12% to text search time. — [Sun et al. TVST 2017](https://www.ebi.ac.uk/europepmc/webservices/rest/PMC5491118/fullTextXML)
- **Shopping survey (UK).** [Survey, 2019 (published Feb 2020), UK, self-selected disabled online shoppers. I could not find the total N in the text I extracted; it is not broken down by low vision.]
  - "Poor legibility (colour contrast and text layout)" was a problem for **55%**, up from 44% in 2016.
  - Magnification users made up 27% of assistive-technology users.
  - [Click-Away Pound Report 2019](https://www.clickawaypound.com/downloads/cap19final0502.pdf)
- **Earlier work.** Some low-vision readers slow down with *any* contrast drop from maximum (Legge). 46.8% of WebAIM 2018 respondents reported contrast-sensitivity loss. [Prior notes §1, §5]
- **Claudia persona.** Low colour contrast (for example, on her husband's tablet) makes content hard to read. — [GOV.UK persona](https://www.gov.uk/government/publications/understanding-disabilities-and-impairments-user-profiles/claudia-partially-sighted-screen-magnifier-user)

### Inferences
- The need is **per-element contrast repair**: darken grey text, thicken and darken grid lines and separators, keep data colours distinct. Global inversion, as the CHI '24 evidence shows, can create new failures.
- Grid lines and separators are "non-text" elements. Zoom makes them bigger but not darker, and blur at magnification makes them fainter.

### Gaps
- I could not reach users' own words about "thin grey text" (Reddit or forums). The well-known Wired essay "How the Web Became Unreadable" (2016) could not be fetched ("unable to fetch from www.wired.com").

---

## Q1e. Glare and light sensitivity (photophobia): what goes wrong

### Takeaway
Light sensitivity is very common among low-vision web users:
- 61% in WebAIM 2018
- 8 of 11 in CHI '24
- typical of albinism, many RP accounts and cataract

The main web problem is **large bright (white) areas**. The main workaround is inversion or dark-mode extensions, and those break charts, legends, images and diagrams. Some people with photophobia need **lower** contrast, which conflicts with contrast-loss users.

### Cited Findings
- **Inversion tools (CHI 2024).** "Participants used various kinds of inversion software operated at the OS or browser level to address for their light sensitivity, contrast sensitivity, and color blindness."
  - P3: "I have found that the Firefox dark theater extension usually gets a superior result for my needs."
  - P4 stacked "multiple plug-ins." When the legend did not show up properly, "he turned one filter off to make the color in the legend show up."
  - "The inversion results do not always deliver the preferred result or provide coherent results across participants."
  - [Wang et al. CHI '24](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf)
- **Marian Foley, GDS.** [First-person, 2016, 1 person: GDS staff member, partially sighted since age 9]
  - Needs "large text and low-contrast colours." High-contrast material gives her headaches and motion sickness after a few minutes.
  - Uses Firefox to override page colours.
  - Diagrams break her scheme: "If they're on a fixed colour background (usually white) my colour scheme won't apply to them."
  - [GDS blog, "Accessibility and me: Marian Foley"](https://accessibility.blog.gov.uk/2016/05/26/accessibility-and-me-marian-foley/)
- **Willenbring (RP).** Glare discomfort; prefers white on black. — [Willenbring](https://sites.uwm.edu/jw/?p=138)
- **Albinism (NOAH).** "People with albinism are sensitive to glare, but they do not prefer to be in the dark." They "usually have astigmatism," and some "prefer to use screen magnification products on computers." — [NOAH, "What is Albinism?"](https://www.albinism.org/information-bulletin-what-is-albinism/)
- **Microsoft Inclusive Tech Lab.** [Practitioner, 2024] Lists the barrier "Emittance of light from a device." Facilitators: brightness control; "Alternate methods of increasing screen visibility without increasing brightness (such as high contrast mode, color inversion)"; colour temperature; removing flashes. Names glaucoma and cataracts as causes. — [Microsoft Learn, Photophobia](https://learn.microsoft.com/en-us/surface/inclusive-tech-lab/vision-photophobia-light-sensitivity)
- **BOIA.** [Practitioner, 2021] Dark modes can cause readability problems "when they are required rather than optional." Users who rely on OS high-contrast settings may not use a site's dark mode. — [BOIA](https://www.boia.org/blog/web-design-mistakes-that-impact-light-sensitive-users)
- **W3C use cases.** "High Contrast Increases Both Legibility and Fatigue for Readers who are Light Sensitive"; "Glare from white space in large borders … produces discomfort." Among high-contrast users in WebAIM 2018, 71.2% prefer light-on-dark and 3.2% prefer a low-contrast theme. [Prior notes §3, §1]

### Inferences
- Light-sensitive users need the **bright area reduced**: background panels, white image backgrounds, white chart backgrounds. Data colours, photos and legends must survive, and contrast should be tunable (not always maximum). Whole-page inversion fails on exactly these points.
- Because light sensitivity co-occurs with RP, albinism and cataract, a "glare-safe" mode has a large overlapping audience.

### Gaps
- No direct data on how light-sensitive users rate specific websites. Reddit r/Photophobia was unreachable.
- No study quantifies how often inversion or dark-mode extensions break pages for low-vision users. The evidence is qualitative (CHI '24, Foley).

---

## Q1f. Cataract: what goes wrong

### Takeaway
Cataract scatters light. People read faster with **light text on a dark background**, but bright text on dark spreads into **halos**, so they want dark backgrounds with not-too-bright text, plus very large text that leaves few characters per line. White image backgrounds and sudden brightness changes hurt.

### Cited Findings
- **Polarity and cloudy media.** [Study, 1985, 7 participants with cloudy media] "each of the 7 participants with cloudy ocular media had better reading rates with dark modes." Legge attributed this to "abnormal light scatter." NN/g notes the original used CRT displays, which may have biased results. — [NN/g 2020 summarizing Legge et al. 1985](https://www.nngroup.com/articles/dark-mode/)
- **A contrary result.** [Search summary] A 1998 Virginia Tech thesis found white-on-black worsened performance in its sample. — [VT thesis (search summary only)](https://vtechworks.lib.vt.edu/bitstream/handle/10919/36939/lowvision.pdf)
- **Matthew Lam's account.** [First-person, 2021–22, 1 person: serious cataracts in both eyes, heavy computer user]
  - Recommends "dark background colours and lighter foreground."
  - Warns: "Light foregrounds on dark backgrounds create localized glare in the form of halos." Tightly spaced text makes halos overlap.
  - Uses Dark Reader in the browser.
  - Text "may need to be very large for readability," leaving very few characters per line, so he narrows the window.
  - Avoids flashing or sudden brightness changes and scrolls slowly.
  - Asks sites to use `prefers-color-scheme`, dark or transparent image backgrounds, no tables as images, and a customizable cursor.
  - Rates PDF "mediocre."
  - [Lam, reservedbits.ca/other/cataracts](https://reservedbits.ca/other/cataracts)
- **Juvenile glaucoma plus cataracts.** CHI 2026 formative participant F2. — [Sechayk et al.](https://arxiv.org/html/2603.02498v1)

### Inferences
- Cataract users need a dark theme with **controlled foreground brightness** (off-white or grey text rather than pure white), wider spacing, and images whose white backgrounds are darkened too. Standard high-contrast modes (pure white on pure black) may cause halos.

### Gaps
- No modern web-specific cataract study was found. The Legge evidence is from 1985, on CRTs, and reported through NN/g because the original is a scanned PDF.

---

## Q1g. Nystagmus and albinism: what goes wrong

### Takeaway
Evidence is thin. One survey found nystagmus did not change reading measures once acuity was accounted for (Granquist 2018, 42 of 75 with nystagmus) [Prior notes §5]. Charity guidance (unverified snippets) highlights:
- crowding
- keeping one's place
- a preferred head position (null point)
- sitting straight in front of the screen
- adjustable brightness and character size

Albinism combines low acuity, nystagmus, glare sensitivity and usually astigmatism. In the CHI 2026 study, two people with albinism had trouble finding legends.

### Cited Findings
- **Albinism participants (CHI 2026).** [Study, N=5 formative] F4 and F5 had albinism, nystagmus and astigmatism with light sensitivity. F4: "[The legend] wasn't always where I was expecting it to be." — [Sechayk et al. CHI 2026](https://arxiv.org/html/2603.02498v1)
- **NOAH.** Albinism brings low vision (often about 20/200), nystagmus, glare sensitivity, and "usually … astigmatism." Advice: place reading lights over a shoulder. — [NOAH](https://www.albinism.org/information-bulletin-what-is-albinism/)
- **Guide Dogs UK.** Many people see best with the head in a "null zone"; heavy reading causes eye strain. — [Guide Dogs UK, Living with nystagmus](https://guidedogs.org.uk/getting-support/information-and-advice/eye-conditions/nystagmus/living-with-nystagmus)
- **Charity tips.** [Search summary] Sitting to one side of a screen "makes reading harder" because text looks crowded. Computers suit many people with nystagmus because "you can position the screen and adjust brightness and character size." A reading guide (typoscope) reduces crowding. — [nystagmus.org (search summary; the page 404'd when fetched)](https://nystagmus.org/about/whatisnystagmus/); [Sight Advice FAQ (search summary; fetch returned HTTP 526)](https://www.sightadvicefaq.org.uk/your-eyes/Nystagmus-tips)
- **Nystagmus Network UK.** Its pages fetched were only navigation. The detailed guide "Nystagmus is … a guide for adults" is written by people with the condition but was not reached. — [Nystagmus Network, acquired nystagmus](https://nystagmusnetwork.org/acquired-nystagmus/)

### Inferences
- Plausible but **unverified** web needs: line-focus or reading-guide masks, wider letter and line spacing against crowding, stopping auto-moving carousels and tickers, and keeping content static while reading. None of these was confirmed by web-specific evidence here.

### Gaps
- No web-specific nystagmus or albinism study was found. r/nystagmus and the Nystagmus Network adult guide were not reached. **Treat nystagmus as weakly evidenced for demo purposes.**

---

## Q2. What people do today, and exactly where each workaround fails

### Takeaway
Each workaround fixes one thing and breaks another:
- Zoom and magnifiers lose context and hide anything off-view.
- Inversion and dark extensions break charts, legends and images, and ignore fixed-background diagrams.
- High contrast can cause headaches.
- Screen readers compete with magnifiers.
- Low screen resolution and mobile versions trade enlargement for broken page widths.
- Memorizing and counting are cognitive work-arounds.
- Phoning the company is the final fallback.

### Cited Findings
- **Magnifier or zoom: missing content and memorizing.** Users miss content (P6's bottom-left corner), memorize legends (P1, P4), count elements to be sure they saw them all (P6: "One, two, three, four, five, yeah, there are five elements"), and need other data points out of view (P4: "there's no information available currently in my view … so I just have to like remember it"). — [Wang et al. CHI '24](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf)
- **Magnifier: blur, fatigue, lost context.** 80% reported blur at high zoom. Repeated panning caused fatigue, and participants said magnifiers are poorly suited to structured reading, with "frequent re-orientation and loss of context." — [Prakash et al. ASSETS '24 (blog summary)](https://ws-dl.blogspot.com/2025/12/2025-12-17-paper-summary-understanding.html)
- **Magnifier: hover tooltips.** [First-person, 2017, 1 developer who uses a screen magnifier] On the AWS API Gateway console: "I'd need to move the mouse to get it in full view, but that hides the tooltip … So I can never completely read the tooltip at the magnification level I want." — [Creemers, dev.to 2017](https://dev.to/_bigblind/how-to-make-your-website-accessible-to-people-who-use-a-screen-magnifier)
- **Magnifier: missed notifications.** Same author, on DigitalOcean: "A message had appeared in the top right, which I had missed," and "for a couple of minutes, I thought there was a bug in DigitalOcean." — [Creemers, dev.to 2017](https://dev.to/_bigblind/how-to-make-your-website-accessible-to-people-who-use-a-screen-magnifier)
- **Zoom with follow-focus (iOS/iPadOS).** [Search summary of forum posts, 2023 thread, at least 2 posters] A long-standing zoom follow-focus bug: "if you're zoomed in, the behavior is so unpredictable." A 2025 thread reports magnifier focus problems in Firefox and Chrome on a MacBook Pro. Neither thread was opened (AppleVis 403). — [AppleVis "Bug with Screen Zoom and Follow Focus"](https://applevis.com/comment/156061); [AppleVis MacBook Pro magnifier/zoom focus issues](https://applevis.com/forum/low-vision-accessibility-apple-products/mac-book-pro-magnifierzoom-focus-issues-firefox)
- **Inversion or dark extensions: broken charts.** P4 toggled filters so the legend colour would show. P9's chart turned "very light gray." — [Wang et al. CHI '24](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf)
- **Colour overrides: fixed-background diagrams.** "my colour scheme won't apply to them." — [Foley, GDS 2016](https://accessibility.blog.gov.uk/2016/05/26/accessibility-and-me-marian-foley/)
- **Accessibility CSS breaks some sites.** Some "high-end" websites "do not function well when accessibility CSS files are applied"; "not all software has been properly constructed to work in a dark background." — [Silas S. Brown, dark CSS page (undated, experience-based)](https://ssb22.user.srcf.net/css/dark.html)
- **High contrast causes headaches for some.** Foley gets headaches and motion sickness after a few minutes. Forced-colours themes can make icons disappear [Prior notes §5]. — [Foley](https://accessibility.blog.gov.uk/2016/05/26/accessibility-and-me-marian-foley/)
- **Low screen resolution.** Foley runs 640x480 on a 30-inch monitor. The failure: "The site's page size can be wider than my screen with no option to scroll or tab across." She gives up on such sites or uses mobile versions. — [Foley](https://accessibility.blog.gov.uk/2016/05/26/accessibility-and-me-marian-foley/)
- **Screen reader alongside magnifier.** P2: "I think it's always been a problem with the magnification and screen reader compete." The magnifier's focus "gets hijacked by screen readers." P3 split the work: magnifier for titles, screen reader for paragraphs. — [Wang et al. CHI '24](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf)
- **Human help.** Willenbring (RP) uses Aira, a remote visual assistance service. Claudia (persona) prefers to phone companies because it is quicker than writing. — [Willenbring](https://sites.uwm.edu/jw/?p=138); [Claudia persona](https://www.gov.uk/government/publications/understanding-disabilities-and-impairments-user-profiles/claudia-partially-sighted-screen-magnifier-user)
- **Leaving the site.** 69% of disabled shoppers with access needs "will simply leave a problematic website" (71% in 2016). — [Click-Away Pound 2019](https://www.clickawaypound.com/downloads/cap19final0502.pdf)

### Inferences
- Every workaround is **global and blind to what each element means**: whole-screen zoom, whole-page inversion, whole-OS contrast. The recurring failure is collateral damage to the parts that should not change (legend colours, photos, diagrams, tooltips) and loss of whatever falls outside the view.
- Reader mode and phone-camera magnification did not appear in any source I could reach (see Gaps).

### Gaps
- No evidence found on low-vision use of reader mode, phone-camera-pointed-at-monitor, or screenshots-then-zoom for websites.

---

## Q3. What people say they want (their own words)

### Takeaway
Requests cluster around five things:
1. Overview plus context while zoomed (see the whole thing, keep legend and axes visible).
2. Changing zoom in place.
3. Things placed where they look, and kept near related items.
4. Simpler, calmer pages.
5. Colour schemes that reach every part of the page, including diagrams, and that can be low-contrast for some people.

### Cited Findings
- **Overview and size.**
  - P7: "Perhaps my magnifier needed to be larger, or the chart needed to be a little smaller."
  - P1: "a little bit smaller image is actually an advantage."
  - [Wang et al. CHI '24](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf)
- **Changing zoom in place.** P7: "Enlarging the magnifier without having to go back into my accessibility [setting]…" — [Wang et al. CHI '24](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf)
- **On-demand values (tooltips).**
  - P1: "On Excel, there's a feature where, if you can scroll over the line itself, it shows you … what line that represents and the value."
  - P5 warns that tooltips are ambiguous when marks are close.
  - [Wang et al. CHI '24](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf)
- **Bring the axis or target to me.** In GraphLite, P8 "wanted gestures that automatically bring the x or y axis to the forefront of the magnifier viewport." P17 wanted the magnifier focus moved "automatically … to the top of the current bar." — [GraphLite, Prakash et al.](https://cs.odu.edu/~sampath/publications/conferences/2024/vis_2024_yash.pdf)
- **Visual guides.** P9 on a crosshair: "It helps me keep the focus, and so that way, I can kind of make sure my eyes aren't drifting." P2: "That was a really helpful guide." — [Sechayk et al. CHI 2026](https://arxiv.org/html/2603.02498v1)
- **Simpler sites.** "I just wish more companies kept their websites simple." — [Claudia persona](https://www.gov.uk/government/publications/understanding-disabilities-and-impairments-user-profiles/claudia-partially-sighted-screen-magnifier-user)
- **Layouts that fit.**
  - Foley: "The most obvious thing for me is to use Responsive Web Design (RWD)."
  - She also wants menus at the top or left, text alongside icons, and HTML rather than PDF (".pdf files are a nightmare because you can't customise anything").
  - [Foley, GDS 2016](https://accessibility.blog.gov.uk/2016/05/26/accessibility-and-me-marian-foley/)
- **Respecting system dark mode.** Sites should use `prefers-color-scheme` automatically because visitors "[do] not expect" to look for a toggle. — [Lam, cataract](https://reservedbits.ca/other/cataracts)
- **Calmer shopping sites.** [Survey 2019] "Sites I used to use with little issue are now becoming a problem as they are now taking on moving adverts and constantly loading more adverts as you shop." On reCAPTCHA: "I always miss some or get confused and use up energy I don't have." The respondents' impairments are not stated. — [Click-Away Pound 2019](https://www.clickawaypound.com/downloads/cap19final0502.pdf)

### Inferences
- Users ask for **outcomes** ("bring the axis to me", "keep it simple", "make my colours apply to the diagram"), not for "bigger text." That matches an agent that takes plain-language requests and changes specific elements.

### Gaps
- Reddit or forum quotes were unavailable, so separate-person counts per condition could not be made. All verbatim quotes above come from **at most about 25 distinct people**: 11 (CHI '24), a few each from the GraphLite and Sechayk papers, Foley, Creemers, Lam, Willenbring, and survey free text.

---

## Q4. Where conditions need opposite things

### Takeaway
At least six real conflicts are documented:
1. Dark versus light polarity, and halos.
2. High contrast versus photophobia or low-contrast needs.
3. Large versus condensed layouts (field loss).
4. Magnification versus overview.
5. Added visual aids versus clutter (worse with double vision).
6. Magnifier versus screen reader in hybrid users.

**No single preset can serve all of them**, which argues for per-person, per-site settings.

### Cited Findings
- **1. Polarity.**
  - Cloudy media (cataract): all 7 read faster with dark mode. Central loss: unaffected (Legge 1985 via [NN/g](https://www.nngroup.com/articles/dark-mode/)).
  - Halos with light-on-dark ([Lam](https://reservedbits.ca/other/cataracts)).
  - NN/g's Kara Pernice saw low-vision users "switch between dark and light mode to gain clarity" (no N) ([NN/g](https://www.nngroup.com/articles/dark-mode/)).
  - WebAIM 2018 high-contrast users: 71.2% light-on-dark vs 25.6% dark-on-light [Prior notes §1].
  - P9 (central loss) called light backgrounds "perhaps one of the hardest backgrounds to read on" ([CHI '24](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf)).
- **2. Contrast level.** Foley needs **low** contrast; high contrast brings headaches and motion sickness ([GDS 2016](https://accessibility.blog.gov.uk/2016/05/26/accessibility-and-me-marian-foley/)). Contrast-loss readers slow with any reduction from maximum (Legge) [Prior notes §5]. The CHI '24 authors explicitly name "light sensitivity vs. contrast sensitivity" as interacting conditions ([CHI '24](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf)).
- **3. Size versus field.** "Users with visual field loss may prefer a more condensed layout with smaller sized controls" vs "other forms of low vision may prefer large controls" ([WCAG 2.5.8 Understanding](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)). P7 (<10°) wanted the chart smaller ([CHI '24](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf)).
- **4. Magnification versus overview.** Bruggeman & Legge: having both views removes the layout penalty. Granquist: 59 of 75 users could not fit a 96-character line [Prior notes §2, §5].
- **5. Aids versus clutter.** Dynamic Context had the best usability score (SUS 76.4 vs 52.4 baseline). Yet P6 (peripheral loss, double vision) found it "a little overwhelming," and P1 called it "a little bit of clutter." The mini-map was "so small" for P6 but preferred by P11 (central loss). — [Sechayk et al. CHI 2026](https://arxiv.org/html/2603.02498v1)
- **6. Magnifier versus screen reader.** "the magnification and screen reader compete" (P2). — [CHI '24](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf)
- **Glare without darkness.** People with albinism "are sensitive to glare, but they do not prefer to be in the dark." The need is less glare, not less light overall. — [NOAH](https://www.albinism.org/information-bulletin-what-is-albinism/)
- **No universal setting.** "no 'one-size-fits-all' accessibility solution for the spectrum of eye conditions" (Christen et al., cited by SteeringWheel). [Prior notes §5]

### Inferences
- The conflicts argue for **per-user, per-site settings** rather than one "low vision mode." A demo that contrasts two profiles on the same page would make this concrete. For example: glare-sensitive with cataract (dark, off-white text, darkened images) versus contrast-loss (maximum contrast, dark text on light, thick lines).

### Gaps
- **The astigmatism-and-dark-mode "halation" claim is not verified.** NN/g's dark-mode article does not mention astigmatism. I found no primary study, and r/astigmatism was unreachable. The closest evidence is Lam's halo description (cataract) and NOAH's note that albinism "usually" includes astigmatism.

---

## Q5. Evidence for or against each product idea (need side only)

### Takeaway
Ranked by strength of evidence that the problem is real and painful:
1. **(f) calming busy pages**: strongest (survey plus study plus persona)
2. **(d) bringing related info together**: strong; studies, but mostly charts and forms
3. **(b) contrast fixes that spare images and icons**: strong qualitative evidence plus prevalence data
4. **(g) moving off-screen messages**: moderate; persona, one first-person account, practitioners, W3C
5. **(a) sticky, cookie and chat overlays at high zoom**: well-documented mechanism, but no user-reported severity data
6. **(c) always-visible thick focus outline**: indirect
7. **(e) enlarging only tiny targets**: weak, and partly contradicted for field loss

### Cited Findings
**(a) Sticky headers, cookie bars and chat bubbles at high zoom**
- **GOV.UK test, 2018.** [Practitioner, GOV.UK]
  - A sticky header was dropped after testing: zoomed, it slowly disappeared upward, became misaligned or cropped. Keyboard users going backwards with Shift+Tab "often found the focused element hidden behind the sticky header."
  - A commenter noted a 50px header can take more than 30% of the view when zoomed.
  - Testing with "low vision users who zoom in" was done by the Digital Accessibility Centre, but no numbers were given.
  - [GOV.UK Technology blog, 21 May 2018](https://technology.blog.gov.uk/2018/05/21/sticky-elements-functionality-and-accessibility-testing/)
- **TetraLogical, 2026.** [Practitioner] At 400% zoom (320×180), a header can take about 60% of the viewport and show one of five navigation items. Sticky headers also disrupt Space-key scrolling for low-vision keyboard users. — [TetraLogical, "Designing for people with low vision", 24 Mar 2026](https://tetralogical.com/blog/2026/03/24/designing-for-people-with-low-vision/)
- **WCAG Focus Not Obscured.** Rationale: low-vision users benefit "especially where magnification reduces the overall viewing portion of the screen." Cookie banners and persistent chat windows are named as failure risks. — [W3C Understanding 2.4.11](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html)
- **Short viewports.** [Practitioner, 2020] Sticky content is lost only when viewport **height** drops, e.g. below 780px: "every sticky component is going to fail if you reduce the viewport height sufficiently." — [Steve Green, WebAIM list](https://www.webaim.org/discussion/mail_message?id=41823)
- **W3C use case.** "a fixed position top panel that occupies 3/4 of the page." [Prior notes §3]
- **Against or caveat:** no first-person user complaint about sticky headers could be retrieved (Reddit blocked). Severity for real users is **unmeasured**.

**(b) Fixing contrast only on text that fails, without ruining photos and icons**
- Inversion broke legend colours; P4 turned filters on and off; P9's chart came out pale grey ([CHI '24](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf)).
- Fixed white-background diagrams ignore the user's colour scheme ([Foley](https://accessibility.blog.gov.uk/2016/05/26/accessibility-and-me-marian-foley/)).
- Lam asks for dark or transparent image backgrounds ([Lam](https://reservedbits.ca/other/cataracts)).
- Accessibility CSS breaks "high-end" sites ([Brown](https://ssb22.user.srcf.net/css/dark.html)).
- Poor legibility rose to 55% of disabled shoppers ([Click-Away 2019](https://www.clickawaypound.com/downloads/cap19final0502.pdf)).
- Low-contrast text is on 83.9% of home pages, and contrast themes make icons disappear [Prior notes §4, §5].
- **Nuance:** "fix only what fails" should also cover **non-text** contrast (grid lines, separators, chart marks). The evidence above is mostly about those, not body text.

**(c) A thick keyboard focus outline that is always visible**
- 60.4% of low-vision users navigate by keyboard always or often, and 67% of sites remove outlines [Prior notes §1, §4].
- GOV.UK found sticky headers hiding the focused element ([GOV.UK 2018](https://technology.blog.gov.uk/2018/05/21/sticky-elements-functionality-and-accessibility-testing/)).
- WCAG rationale says focus visibility matters most under magnification ([W3C 2.4.11](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html)).
- Zoom follow-focus is unreliable when zoomed in ([AppleVis, search summary](https://applevis.com/comment/156061)).
- **Against or caveat:** no low-vision person in the sources I reached complains specifically about thin or missing focus rings. The need is inferred from behaviour plus prevalence.

**(d) Bringing related information together at high zoom (e.g., price next to each product)**
- Legend far from data means memorizing (P1, P4). F4: legend "wasn't always where I was expecting it to be" ([CHI '24](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf); [Sechayk](https://arxiv.org/html/2603.02498v1)).
- Axis labels can't be linked to points on phones (14 of 14 found charts arduous) ([GraphLite](https://cs.odu.edu/~sampath/publications/conferences/2024/vis_2024_yash.pdf)).
- **Adjacent** bars had lower error than separated ones (0.65 vs 0.87). This "reverses what typically helps sighted users" ([Prakash ASSETS '24, blog summary](https://ws-dl.blogspot.com/2025/12/2025-12-17-paper-summary-understanding.html)).
- Claudia misses side-by-side fields and help text ([persona](https://www.gov.uk/government/publications/understanding-disabilities-and-impairments-user-profiles/claudia-partially-sighted-screen-magnifier-user)).
- TableView packing cut panning time on web data records by 72.9%. SteeringWheel showed label–field separation [Prior notes §2].
- TetraLogical says errors, labels and Edit/Delete actions should sit close to what they relate to ([TetraLogical](https://tetralogical.com/blog/2026/03/24/designing-for-people-with-low-vision/)).
- **Gap:** no source has a shopper saying "the price is far from the product." The shopping case is inferred from data-record studies (TableView used job-search records).

**(e) Enlarging only tiny buttons and targets, not the whole page**
- **Against, in part:** WCAG notes that field-loss users "may prefer a more condensed layout with smaller sized controls" ([WCAG 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)). Magnifier users already enlarge everything uniformly.
- **For:** "other forms of low vision may prefer large controls" (same source). Lam wants a customizable or enlarged cursor ([Lam](https://reservedbits.ca/other/cataracts)).
- **Gap:** I found **no user-voice or study evidence** that low-vision users struggle with small targets specifically when zoomed out. Treat this as weakly evidenced.

**(f) Calming a busy page while forms and buttons keep working**
- "Crowded pages with too much content" was the **#1** shopping barrier, at 66% (67% in 2016).
- "Distracting moving images and graphics" rose from 44% to 53%. Respondent: "taking on moving adverts and constantly loading more adverts as you shop."
- [Click-Away Pound 2019](https://www.clickawaypound.com/downloads/cap19final0502.pdf)
- "Complex page layouts" ranked "by far" the worst in WebAIM 2013 [Prior notes §1].
- Glaucoma search slows with field loss ([Sun 2017](https://www.ebi.ac.uk/europepmc/webservices/rest/PMC5491118/fullTextXML)). Tall distractor bars raised error (0.96 vs 0.78) ([Prakash, blog summary](https://ws-dl.blogspot.com/2025/12/2025-12-17-paper-summary-understanding.html)).
- "I just wish more companies kept their websites simple" ([Claudia persona](https://www.gov.uk/government/publications/understanding-disabilities-and-impairments-user-profiles/claudia-partially-sighted-screen-magnifier-user)).
- **Caveat:** even helpful overlays add clutter. P6 found Dynamic Context "a little overwhelming" ([Sechayk](https://arxiv.org/html/2603.02498v1)).

**(g) Moving off-screen messages (errors, toasts, pop-ups) to where the user is looking**
- Claudia: pop-ups opening off screen are hard to find and close, and she "hates it" ([persona](https://www.gov.uk/government/publications/understanding-disabilities-and-impairments-user-profiles/claudia-partially-sighted-screen-magnifier-user)).
- Creemers on DigitalOcean: a toast top-right was missed, and he thought the site was buggy "for a couple of minutes" ([dev.to 2017](https://dev.to/_bigblind/how-to-make-your-website-accessible-to-people-who-use-a-screen-magnifier)).
- TetraLogical: temporary pop-up messages "can appear outside the magnified area and vanish before users see them." The fix is to place them beside the action and move focus ([TetraLogical 2026](https://tetralogical.com/blog/2026/03/24/designing-for-people-with-low-vision/)).
- W3C: "When changes occur outside the perceptual area, they are not actionable" [Prior notes §3].
- **Gap:** no study measures how often this happens or what it costs.

### Inferences
- The best-evidenced ideas are (f), (d) and (b). Each is about **selective, meaning-aware change** that zoom cannot do.
- (g) and (a) have clear mechanisms and real anecdotes but lack severity data. A short user study logging missed messages and overlay coverage at 200–400% would fill that gap.
- (e) is the weakest and conflicts with field-loss needs. Drop it, or make it opt-in.

### Gaps
- No quantitative prevalence data for (a), (c) or (g) among real low-vision users.

---

## Q6. Other strong needs found that are not on the list

### Takeaway
Additional needs with evidence:
- an on-demand **overview or fit-to-view** of a component
- **zoom changes inside the task**
- **"bring X into my view"** (axis, label, target)
- **visual guides** such as crosshairs or reading lines
- **reading out a selected region** for hybrid users
- **CAPTCHA** help
- **stopping moving ads**
- **PDFs → customizable HTML**
- **pages wider than the screen**
- **menus placed on the right or far down** being missed
- **hover tooltips that vanish** when the pointer moves

### Cited Findings
- **Overview or fit-to-view.** P1, P7 ([CHI '24](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf)). The authors' design goal: an overview "as a resized visualization that fits within the viewer's zoom level."
- **Bring axis or target into view.** P8, P17 ([GraphLite](https://cs.odu.edu/~sampath/publications/conferences/2024/vis_2024_yash.pdf)).
- **Crosshair or reading guide.** P9, P2 ([Sechayk](https://arxiv.org/html/2603.02498v1)).
- **Read-aloud of selected text for hybrid users.** P3 used the screen reader for long text and the magnifier for titles ([CHI '24](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf)). The Macular Society site offers read-aloud ([Macular Society](https://www.macularsociety.org/accessibility)).
- **CAPTCHA.** reCAPTCHA was a barrier for 63% of disabled shoppers ([Click-Away 2019](https://www.clickawaypound.com/downloads/cap19final0502.pdf)). It ranked #4 in WebAIM 2013 [Prior notes §1].
- **Moving adverts and animation.** 53% ([Click-Away 2019](https://www.clickawaypound.com/downloads/cap19final0502.pdf)). Lam: avoid flashing or sudden brightness changes ([Lam](https://reservedbits.ca/other/cataracts)).
- **PDFs.** "a nightmare because you can't customise anything" ([Foley](https://accessibility.blog.gov.uk/2016/05/26/accessibility-and-me-marian-foley/)). Lam rates PDF "mediocre" ([Lam](https://reservedbits.ca/other/cataracts)).
- **Pages wider than the screen; forgetting to scroll sideways.** [Foley](https://accessibility.blog.gov.uk/2016/05/26/accessibility-and-me-marian-foley/); [Claudia](https://www.gov.uk/government/publications/understanding-disabilities-and-impairments-user-profiles/claudia-partially-sighted-screen-magnifier-user).
- **Menus in unexpected places.** Menus on the right or far down are hard to find ([Foley](https://accessibility.blog.gov.uk/2016/05/26/accessibility-and-me-marian-foley/)). A key control top-right may be missed when magnified ([TetraLogical](https://tetralogical.com/blog/2026/03/24/designing-for-people-with-low-vision/)).
- **Hover content that vanishes.** AWS console tooltip ([Creemers](https://dev.to/_bigblind/how-to-make-your-website-accessible-to-people-who-use-a-screen-magnifier)). Kickstarter hover overlays are named as a problem in the same article.
- **Print and export disappearing in zoomed or mobile layouts.** [Practitioner] ([TetraLogical](https://tetralogical.com/blog/2026/03/24/designing-for-people-with-low-vision/)).
- **Blank areas on the next page.** When the magnified region is empty on the next page, the user is lost ([Claudia persona](https://www.gov.uk/government/publications/understanding-disabilities-and-impairments-user-profiles/claudia-partially-sighted-screen-magnifier-user)).

### Inferences
- "Bring X to where I'm looking" (axis, error, menu, price) is a single, unifying capability that recurs across conditions. It fits an agent that picks out elements and a programmer that moves or clones them.

### Gaps
- Session timeouts during slow magnified form-filling (banking, government) are a commonly assumed problem. **I found no source for it** in this pass.

---

## Q7. Evidence by task, and concrete websites named in complaints

### Takeaway
- **Charts and dashboards** are by far the best-evidenced task (four recent studies).
- **Shopping** has survey evidence (crowding, moving ads, CAPTCHA).
- **Government forms** have persona and GOV.UK evidence.
- **News** appears only through charts and moving ads.
- **Web apps** have first-person anecdotes (DigitalOcean, AWS).
- **Banking, booking travel and maps:** no new low-vision-specific evidence found.

### Cited Findings
- **Charts and dashboards (news and government):**
  - stimuli from **nytimes.com** and **usa.gov** ([CHI '24](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf))
  - smartphone web charts ([GraphLite](https://cs.odu.edu/~sampath/publications/conferences/2024/vis_2024_yash.pdf))
  - bar charts ([Prakash, blog summary](https://ws-dl.blogspot.com/2025/12/2025-12-17-paper-summary-understanding.html))
  - Mini-VLAT charts ([Sechayk](https://arxiv.org/html/2603.02498v1))
- **Shopping:** crowded pages 66%, reCAPTCHA 63%, forms 56%, legibility 55%, moving images 53%; 69% click away ([Click-Away 2019](https://www.clickawaypound.com/downloads/cap19final0502.pdf)). **Kickstarter** hover overlays ([Creemers](https://dev.to/_bigblind/how-to-make-your-website-accessible-to-people-who-use-a-screen-magnifier)).
- **Government services and forms:**
  - side-by-side fields, off-screen pop-ups, horizontal scroll ([Claudia persona](https://www.gov.uk/government/publications/understanding-disabilities-and-impairments-user-profiles/claudia-partially-sighted-screen-magnifier-user))
  - **GOV.UK** sticky-header test ([GOV.UK 2018](https://technology.blog.gov.uk/2018/05/21/sticky-elements-functionality-and-accessibility-testing/))
  - Israeli government sites [Prior notes §7]
- **Web apps:**
  - **DigitalOcean** toast missed; **AWS API Gateway** console tooltip unreadable at magnification; **CodePen** search confusing ([Creemers](https://dev.to/_bigblind/how-to-make-your-website-accessible-to-people-who-use-a-screen-magnifier))
  - Google Docs (MagDocs) [Prior notes §2]
- **Booking travel:** only SteeringWheel's flight form ("From" label separated from its field) [Prior notes §2].
- **Email:** only Szpiro 2016's contextual inquiry (reading email) [Prior notes §2].

### Inferences
- **Demo candidates backed by evidence:**
  - a NYTimes or usa.gov chart: keep legend and axis in view, fit-to-view, fix grid-line contrast
  - a crowded shopping listing: calm the page, pack the price beside each product, stop moving ads
  - a GOV.UK-style form at 400%: un-stick the header, stack side-by-side fields, bring the error summary to the focused field
  - a DigitalOcean-style toast: move or announce the message where the user is looking

### Gaps
- **Banking, travel booking, maps:** no low-vision-specific evidence found. The search budget ran out before these could be searched directly.
- **Click-Away Pound 2019:** the total respondent N and any low-vision breakdown were not found in the extracted text.
- **Not done this pass:** Reddit, AppleVis and RNIB, Macular Society, Glaucoma UK and Fighting Blindness member surveys. These remain the main follow-up for user voice and per-condition counts.
