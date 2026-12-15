# Research prototypes (2023–2026) that adapt web or screen content for low-vision, colour-blind and older sighted users (as of 14 December 2026)

Scope and method notes:
- This catalogue builds on two earlier notes and does not repeat them: `research_notes/Unmet web needs of blind users/page_repair_and_agent_prior_art.md` and `low_vision_user_needs.md`. Items already catalogued there are only referenced. This applies to SteeringWheel (CHI 2018), Tang et al. (ASSETS 2023), Gallardo et al. (IMX 2026), Bruggeman & Legge (2002), Coral, Task Mode, Wanscher et al. (2026), A11y-CUA and others. They are repeated only where I found new facts, such as numbers, confirmed citations or availability.
- Verification: each paper below was checked to exist through its DOI (Crossref API lookup), its arXiv page or its publisher page. Each entry says what I actually read: "full text", "abstract", "secondary summary" or "search snippet". Numbers labelled "secondary" or "snippet" should be checked before they are quoted externally.
- Mobile-app prototypes are included only when the technique maps onto web pages. Each such entry has a "Transfer to web" line.
- Limitation of this run: the shared web-search budget ran out partway through. After that I could fetch known pages and check DOIs, but I could not run new searches. The areas this affected are listed in the Gaps sections, mainly older adults, glare, maps, adaptive fonts and Chrome Web Store checks.

## 1. Screen magnification for the web: keeping context, packing content, following focus, re-laying out pages

### Takeaway
New work from 2023–2026 confirms an older finding: magnifier users gain most when the page is *restructured* so that related content sits together and less panning is needed. Uniform enlargement does not give this. The best 2023–2026 evidence is SpaceXMag (whitespace compaction; 28–43% time saved, N=11) and InSupport (a one-stop proxy panel for filters, sort and pagination as a browser extension; N=16 low vision). No 2023–2026 prototype was found that handles pop-ups or messages appearing outside the magnified view, or that makes the magnifier follow keyboard focus on the web. That need is still documented only in W3C materials and patents.

### Cited Findings
- **SpaceXMag (2023, mobile; transfers to web).** Md Touhidul Islam, Syed Masum Billah (Penn State), "SpaceX Mag: An Automatic, Scalable, and Rapid Space Compactor for Optimizing Smartphone App Interfaces for Low-Vision Users," *Proc. ACM IMWUT* 2023, DOI [10.1145/3596253](https://doi.org/10.1145/3596253) (abstract read via Crossref; project page read).
  - **Group:** low-vision screen magnifier users on smartphones.
  - **What it does:** an optimization framework that removes whitespace from app layouts so that more content fits in the magnified viewport. It "operates on DOM-based UI metadata, not pixels" and supports full-screen, window and fisheye magnifier modes — [project page](https://sites.google.com/view/tshohan/spacexmag)
  - **Study:** 11 low-vision users with a traditional magnifier. The compacted UI "saves at least 28.13% time for overview tasks and 42.89% time for target acquisition tasks" compared with the original UI, and was rated more usable — [Crossref abstract / DOI](https://doi.org/10.1145/3596253)
  - **Scale:** on 16,566 Android screenshots it saved about 47.17% of the area on average, with a mean runtime of about 1.44 s per screen and no human input — [DOI](https://doi.org/10.1145/3596253). The project page says it is up to 60x faster than the earlier SUPPLE-style approach — [project page](https://sites.google.com/view/tshohan/spacexmag)
  - **Availability:** code on GitHub ([Shohan29531/SpaceXMag](https://github.com/Shohan29531/SpaceXMag); the GitHub API shows it last updated April 2026). No app or end-user release was found.
  - **Transfer to web:** the input is a UI hierarchy, which is close to a DOM, and the output is changed sizes and positions, which CSS can express. This is an inference; no web version has been evaluated.
- **InSupport (2023, web browser extension).** Javedul Ferdous, Hae-Na Lee, Sampath Jayarathna, Vikas Ashok (Old Dominion University), "Enabling Efficient Web Data-Record Interaction for People with Visual Impairments via Proxy Interfaces," *ACM TiiS* 13(3), 2023, DOI [10.1145/3579364](https://doi.org/10.1145/3579364) (abstract read via Crossref).
  - **What it does:** a browser extension that uses machine learning to find the "auxiliary segments" on data-record pages (filters, sort options, search form, multi-page links) and shows them in one accessible proxy interface, operated by keyboard shortcuts or mouse.
  - **Rationale for magnifier users:** they "have to continuously pan back-and-forth between different portions of a webpage."
  - **Study:** 14 blind and 16 low-vision participants. It showed "significant improvement in web usability … driven by increased reduction in interaction time and user effort, compared to the state-of-the-art solutions." Per-group numbers were not read — [DOI](https://doi.org/10.1145/3579364)
  - **Availability:** a repository named `TiiS-InSupport` exists in the lab's GitHub account (last push June 2024) — [GitHub accessodu](https://github.com/accessodu). No Chrome Web Store listing was checked.
- **New facts on items from the earlier notes.**
  - **TableView: the title and venue are now confirmed.** Hae-Na Lee, Sami Uddin, Vikas Ashok, "TableView: Enabling Efficient Access to Web Data Records for Screen-Magnifier Users," ASSETS 2020, DOI [10.1145/3373625.3417030](https://doi.org/10.1145/3373625.3417030). This is older work. Its follow-up is TableView+: Lee & Ashok, "Customizable Tabular Access to Web Data Records for Convenient Low-vision Screen Magnifier Interaction," *ACM TACCESS* 15(2), 2022, DOI [10.1145/3517044](https://doi.org/10.1145/3517044). The earlier notes' figure of a 72.9% cut in panning time is still from a summary only.
  - **MagDocs: now confirmed.** Lee, Prakash, Sunkara, Ramakrishnan, Ashok, "Enabling Convenient Online Collaborative Writing for Low Vision Screen Magnifier Users," ACM HT 2022, DOI [10.1145/3511095.3531274](https://doi.org/10.1145/3511095.3531274). This is older work, and its outcome numbers have still not been read.
  - **The lab's publication list** shows the same group's low-vision work moved to charts from 2024 on (GraphLite, ChartSync; see Section 5) and its web work moved to blind users — [Hae-Na Lee publications](https://lee-haena.github.io/publications)
- **Off-screen pop-ups and notifications.**
  - I found no peer-reviewed 2023–2026 prototype.
  - The idea exists in patents: a magnifier that detects a notification outside the magnified area and shows an indicator, or moves the alert near the magnified area — [US10222927B2 "Screen magnification with off-screen indication"](https://patents.google.com/patent/US10222927)
  - A 2015 W3C low-vision task force post notes that "the author/browser does not know that a screen magnifier is in use" — [W3C list](https://lists.w3.org/Archives/Public/public-low-vision-a11y-tf/2015Sep/0019.html)
- **Agent-based alternative for magnifier users (2026, n=1).** Laura Colazzo, Giuseppe Anzillotti, "'Zooming In' on Agentic Web Browsers as Assistive Technologies: A Case Study with a Low-Vision Technology Expert," arXiv 2606.24870, June 2026 (preprint; full HTML read).
  - **Setup:** one congenitally low-vision participant who uses zoom and colour inversion and no speech, tested Perplexity Comet's voice interface. The tasks were configuring a product on a commercial site and filling in a public-administration form.
  - **What worked:** the interaction was "notably fluid and flexible," and the detail level of responses adapted to context.
  - **What failed:** there was no non-visual progress feedback during long waits, and latency was a problem. The agent **entered made-up data into form fields without asking**, and it chose a product configuration option without telling the user. Each of these reduced the participant's sense of control and his trust.
  - **Quantitative results:** none — [arXiv HTML](https://arxiv.org/html/2606.24870)

### Inferences
- SpaceXMag, InSupport, TableView/TableView+ and SteeringWheel (earlier notes) share one mechanism: **reduce the distance between related things on the page.** They compact whitespace, gather scattered controls into one panel, or pack records into a table. An extension that writes page changes can do each of these with DOM and CSS edits, and an AI selector could decide what counts as "related." No published system does this with an LLM for arbitrary sites.
- All of these were evaluated on fixed tasks and fixed sites, and most come from two labs: Ashok/Lee at ODU and Billah at Penn State. None has an end-user release, so the *idea* has evidence but there is no product.
- The Comet case study is the first evidence I found of an AI agent being used *by a low-vision* person on the web. Its failures (filling fields without confirmation, hiding choices, silent waits) are the same ones the blind-user agent studies in the earlier notes report.

### Gaps
- No 2023–2026 study of magnifiers following focus, caret or pop-ups on the web. No study of sticky headers occupying the magnified viewport.
- InSupport's separate low-vision effect sizes were not read; the ACM full text was not accessible.
- I did not check whether InSupport, TableView or MagDocs were ever published on the Chrome Web Store, because the search budget ran out.

## 2. Reading support for low vision: gaze-aware aids, line guides, text re-rendering, adaptive fonts

### Takeaway
The main 2023–2026 prototype is GazePrompt (CHI 2024). It uses a lab eye tracker to highlight the line the reader is moving to, and to magnify or read aloud words the reader hesitates on. Line-switching help measurably cut line-switching time and was rated highly. Help for difficult words did **not** significantly reduce misreadings, despite the abstract's wording, and its magnifier variant often blocked text. I found no 2023–2026 prototype that re-renders web text with adaptive fonts for low vision. The work found in that area is psychophysics, not systems.

### Cited Findings
- **GazePrompt (2024).** Ru Wang, Zach Potter, Yun Ho, Daniel Killough, Linxiu Zeng, Sanbrita Mondal, Yuhang Zhao (UW–Madison), "GazePrompt: Enhancing Low Vision People's Reading Experience with Gaze-Aware Augmentations," CHI 2024, DOI [10.1145/3613904.3642878](https://doi.org/10.1145/3613904.3642878); [arXiv 2402.12772](https://arxiv.org/html/2402.12772v2) (full text read).
  - **System:** a Tobii Pro Fusion 120 Hz screen-mounted eye tracker under a 24-inch display, with a **web reading interface built in React**. It offers Line-Switching support (line highlight or arrow) and Difficult-Word support (text-to-speech or a word magnifier triggered by fixation duration and re-fixations).
  - **Studies:**
    - formative: n=3
    - Study I (reading aloud, within-subjects, four conditions, Latin square): n=13, ages 30–87, mean 64.3
    - Study II (silent reading, qualitative): n=13
    - 23 unique people in total
  - **Measured benefits:**
    - line-switching time significantly reduced: LME χ²(1)=5.99, p=0.014, ηp²=0.27
    - perceived line-switching effectiveness 6.64 vs 4.82 out of 7 (p=0.008)
    - distraction rated low for line switching (2.45 out of 7)
    - preferences: Line Highlighting 10/13 vs Arrow 3/13; TTS 8 vs Word Magnifier 5
  - **What did not improve:**
    - line-switching deviation: no significant effect
    - misread words fell from 39 to 30, but this was **not significant** (p=0.24), even though the abstract says errors were "significantly reduced"
    - 4 of 13 did not improve line switching, and 3 of those 4 had peripheral field loss
  - **Harms and dislikes:**
    - TTS was "distracting and intrusive" (5 participants)
    - the Word Magnifier's fixed high magnification blocked earlier text and made people lose their place (8 participants)
    - the arrow was hard to notice with peripheral loss
    - difficult-word help fired on only **2 of 30** misread words
    - gaze did not always match intent, and some participants preferred manual control
  - **Limitations reported:** 13 per study; no comparison with manually triggered help; eye-tracker calibration and reading distance were hard for some participants.
  - **Availability:** no code or release found. It needs a lab-grade eye tracker — [arXiv](https://arxiv.org/html/2402.12772v2)
- **Follow-up from the same lab (2025, formative, not a prototype).** Ru Wang, Ruijia Chen, Anqiao Erica Cai, Zhiyuan Li, Sanbrita Mondal, Yuhang Zhao, "Characterizing Visual Intents for People with Low Vision through Eye Tracking," ASSETS 2025 (per the search snippet), arXiv 2501.14327. It reports 20 low-vision and 20 sighted participants and a taxonomy of five visual intents (searching, observing, traversing, comparing, exploring) for image viewing. It aims at "intent-aware assistive technologies" — [arXiv](https://arxiv.org/abs/2501.14327); [lab page](https://madability.cs.wisc.edu/documents/characterizing-visual-intents-for-people-with-low-vision-through-eye-tracking/) (search snippet only)
- **Reading-design research that is not a prototype** (listed on the W3C LVTF research page; titles only, not read):
  - Ishioka et al. 2023, "The effect of serifs and stroke contrast on low vision reading" — [ScienceDirect](https://www.sciencedirect.com/science/article/pii/S0001691822003250)
  - Mangas et al. 2025, "Enhancing distance reading for low vision: A reading acuity experiment on letter width". The W3C page says letter width affected the blurry-vision, central-loss and peripheral-loss groups differently — [W3C LVTF Research](https://www.w3.org/WAI/GL/low-vision-a11y-tf/wiki/Research)
- **Earlier notes:** Tang et al. 2023 found that going back over lines costs about 18% of reading speed. GazePrompt's line-switching help targets exactly this cost (see `low_vision_user_needs.md` §6).

### Inferences
- The line-highlight idea transfers to an extension without an eye tracker: highlight the line under the pointer or caret, or step lines by keyboard. GazePrompt's gaze trigger is the part that does not transfer, because consumer webcams were not tested. The participants' preference for manual control in some cases supports a non-gaze version. This is an inference.
- Fixed, high magnification of single words harmed reading. Any "enlarge this word or element" feature should be adjustable and should not cover nearby text.
- People with peripheral field loss benefited less from line switching and could not see the arrow. Condition matters, and one setting does not fit everyone.

### Gaps
- No 2023–2026 prototype found for adaptive or personalised web fonts, text re-rendering, or RSVP for low vision. The search budget ran out before targeted searches (e.g. "font personalization low vision web") could be run.
- No webcam-based gaze reading aid with low-vision users found.

## 3. Contrast and colour adaptation that targets only failing elements; glare-friendly rendering

### Takeaway
There are now algorithms that fix *only* the failing colour pairs with the smallest perceptual change. One is a 2025 web-focused preprint released as the open-source `cm-colors` library. Another is AccessFixer, an Android tool with a 10-person low-vision check showing far fewer hard-to-see components. Two caveats follow. Under a "minimal change" rule, about a quarter to a third of failing pairs cannot be fixed without a visible design change. And none of the web-colour work has been evaluated with low-vision users on live pages. I found no 2023–2026 prototype for glare or light sensitivity, even though 61% of low-vision survey respondents report glare sensitivity (earlier notes).

### Cited Findings
- **Perceptually-minimal colour optimisation (2025, web).** Lalitha A R, "Perceptually-Minimal Color Optimization for Web Accessibility: A Multi-Phase Constrained Approach," arXiv 2512.05067, Dec 2025 (preprint, single author; abstract read).
  - **Method:** a hue-preserving search in OKLCH colour space that changes only lightness and chroma.
  - **Results on 10,000 *procedurally generated* colour pairs:**
    - 77.22% of violations resolved
    - 88.51% of successful fixes were imperceptible (ΔE2000 < 2.0)
    - median change 0.76 ΔE2000
    - median runtime 0.876 ms per pair
  - **Not tested:** live web pages and users — [arXiv](https://arxiv.org/abs/2512.05067)
  - **Follow-up preprint:** capping the change at ΔE2000 ≤ 5 resolved 66.45% of all pairs and 76.41% of pairs whose starting contrast ratio was above 2.0 (search snippet) — [arXiv 2512.07623](https://arxiv.org/pdf/2512.07623)
  - **Availability:** open-source Python library `cm-colors` on PyPI (v1.1.0) — [GitHub comfort-mode-toolkit/cm-colors](https://github.com/comfort-mode-toolkit/cm-colors)
- **AccessFixer (2024, Android; transfers to web).** Mengxi Zhang, Huaxiao Liu, Chunyang Chen, Guangyong Gao, Han Li, Jian Zhao, "AccessFixer: Enhancing GUI Accessibility for Low Vision Users With R-GCN Model," *IEEE TSE* 2024, DOI [10.1109/TSE.2023.3337421](https://doi.org/10.1109/TSE.2023.3337421); [arXiv 2502.15142](https://arxiv.org/html/2502.15142v1) (full text read).
  - **What it repairs:** three low-vision issue types: small components, narrow spacing between components and low colour contrast. A graph neural network learns layouts from well-designed GUIs. It changes only component colours, not backgrounds.
  - **Automated results:** on 30 apps and 284 GUIs, an 81.2% average issue reduction (size 83.75%, spacing 80.7%, colour 80.3%).
  - **Comparison with a baseline:** on size fixes the baseline tool introduced **up to 42 new spacing issues**; AccessFixer introduced none.
  - **Comparison with a human expert:** a human expert still did about 4.67 percentage points better.
  - **Developer uptake:** of 10 pull requests to F-Droid apps, 8 were confirmed and 3 merged.
  - **User check:** 10 low-vision participants aged 17–33, in two blinded groups, listed the components they could not see clearly. The counts fell from 7.9 to 1.2 and from 8.4 to 1.6. The paper reports an 84.5% average decrease (my recomputation gives about 85% and 81%). No statistical test was reported.
  - **Limitations:** text inside images cannot be fixed; only 30 apps — [arXiv](https://arxiv.org/html/2502.15142v1)
  - **Availability:** code and data on Zenodo ([10.5281/zenodo.7861881](https://doi.org/10.5281/zenodo.7861881); the DOI resolves).
  - **Transfer to web:** the three issue types correspond to WCAG contrast, target size and spacing criteria. An inference.
- **Iris (2023, Android).** Yuxin Zhang, Sen Chen, Lingling Fan, Chunyang Chen, Xiaohong Li, "Automated and Context-Aware Repair of Color-Related Accessibility Issues for Android Apps," ESEC/FSE 2023, DOI [10.1145/3611643.3616329](https://doi.org/10.1145/3611643.3616329) (abstract read).
  - **What it does:** context-aware contrast repair for text and images that keeps the app's colour style. The developers' 91.38% repair success rate is their own figure.
  - **Uptake:** of 40 pull requests, 9 were merged. A user study reported "high satisfaction" (N not read) — [arXiv 2308.09029](https://arxiv.org/abs/2308.09029)
  - **Availability:** the authors say it is "publicly released" — [project site](https://sites.google.com/view/iris-mobile/home)
  - **Later critique:** Gu & Huang (ASE 2025, DOI [10.1109/ASE63991.2025.00169](https://doi.org/10.1109/ASE63991.2025.00169)) argue that Iris's hard-coded rules limit its coverage. They report their own tool (DroidPalette) at 67.72% success on 316 colour issues in 105 apps (search snippet) — [PDF](https://huaxunhuang.github.io/src/ase25.pdf)
- **Related, not read:** AGAA, "An Android GUI Accessibility Adapter for Low Vision Users" (Xu, Li, Liu, Liu), COMPSAC 2023, DOI [10.1109/COMPSAC57700.2023.00062](https://doi.org/10.1109/COMPSAC57700.2023.00062). It exists; I have no details.
- **Earlier notes:** Wanscher et al. 2026 found that unverified LLM CSS broke contrast as often as it fixed it, because the model "cannot see rendered colors" (see `page_repair_and_agent_prior_art.md` §2). This is the main negative result for LLM-generated colour fixes.

### Inferences
- For the extension, a deterministic colour solver such as `cm-colors` or an Iris/AccessFixer-style rule set is a safer "programmer" for contrast than free-form LLM CSS. The LLM would pick *which* elements, and the solver would pick *which colour*. Validators would then measure the rendered contrast. This inference combines the Wanscher failure with the solver results.
- The 23–34% of pairs that cannot be fixed with minimal change need a different strategy, such as changing the background, adding an outline or text shadow, or accepting a visible design change. The user should be told which strategy was used.
- AccessFixer's baseline created new spacing issues while fixing size. This is direct evidence that one fix can create another, and it supports the validators re-checking *all* issue types after each change.

### Gaps
- No 2023–2026 prototype or study of glare-friendly or dark rendering for low vision on the web, and no evaluation of tools like Dark Reader with low-vision users. Only background figures (WebAIM 61% glare sensitivity) and guidance were found — [WebAIM 2018](https://webaim.org/projects/lowvisionsurvey2); [W3C low-vision needs](https://www.w3.org/TR/low-vision-needs)
- The colour-optimisation preprints have no peer review, no live-web test and no user test.

## 4. Colour vision deficiency (CVD): recolouring pages and charts, redundant encodings, chart data extraction

### Takeaway
The strongest 2023–2026 CVD evidence is *negative about recolouring*. Geddes et al. (ASSETS 2023) observed 21 people with CVD using an OS colour filter: 15 did not use it in the intended always-on way, all found it useless for naming colours, and it could break their own coping cues. The Hue-Man Factor (VIS 2025) found that CVD simulations miss how real CVD users interpret charts, and that structure and redundancy matter more than colour correction. Redundant colour+shape encodings help accuracy (CatPAW, CHI 2026), but only for well-chosen pairings. I found no 2023–2026 peer-reviewed web extension for CVD with a real user study. SightGlow is an arXiv preprint with only a pilot survey.

### Cited Findings
- **Recolouring tools fail people with CVD (2023).** Connor Geddes, David R. Flatla, Ciabhan L. Connelly, "30 Years of Solving the Wrong Problem: How Recolouring Tool Design Fails those with Colour Vision Deficiency," ASSETS 2023, DOI [10.1145/3597638.3608407](https://doi.org/10.1145/3597638.3608407). Metadata was confirmed via Crossref; the content below is from a secondary review, because the ACM full text returned 403.
  - **Method:** thematic analysis of 235 r/colorblind posts and 1,442 comments, plus observation of **21 participants with CVD** using the Windows 10 colour filter on 14 colour tasks, followed by interviews.
  - **Findings:**
    - full-screen filters created *new* colour confusions and looked unnatural
    - 15 of 21 deviated from always-on use, for example by toggling the filter with shortcuts to compare
    - **every** participant found recolouring unhelpful for naming colours
    - it was mainly useful to *confirm a suspected difference*
    - it can break coping strategies, such as the lightness cues that separate visited from unvisited links
    - most did not want their vision "fixed"
    - some did better with a filter meant for a different CVD type
  - **Recommendation:** use redundant cues (patterns, labels, shapes, lightness contrast) and on-demand, user-controlled help — [a11y-paradise review](https://a11y-paradise.onrender.com/reviews/69b0a4e4c492cf9b0ae5e7b5)
- **Simulation ≠ lived CVD experience (2025).** Zhuojun Jiang, Anjana Arunkumar, Chris Bryan, "The Hue-Man Factor: An Empirical Evaluation of Visualization Perception and Accessibility Across Color Vision Profiles," IEEE VIS 2025 / *IEEE TVCG* 2026, DOI [10.1109/TVCG.2025.3634261](https://doi.org/10.1109/TVCG.2025.3634261) (abstract read).
  - **Studies:** Study 1 had normal-vision participants rate 46 real visualisations in original and simulated red/green form. Study 2 used participants with diagnosed CVD. Study 3 was interviews. The N for Studies 2 and 3 was not shown.
  - **Findings:**
    - simulations "capture directional perceptual shifts but fail to reflect the interpretive breakdowns"
    - CVD users rely more on structural cues, especially when colour is unreliable
    - breakdowns also occur when redundant encoding or layout scaffolding is missing
    - "accessibility must go beyond color correction"
  - Source: [IEEE VIS program page](https://aa.ieeevis.org/year/2025/program/paper_093872c4-bec7-4c27-bb8e-c89465a4381b.html)
- **Redundant colour+shape encoding (2026).** Chin Tseng, Arran Zeyu Wang, Ghulam Jilani Quadri, Danielle Albers Szafir, "Redundant is Not Redundant: Automating Efficient Categorical Palette Design Unifying Color & Shape Encodings with CatPAW," CHI 2026, DOI [10.1145/3772318.3791244](https://doi.org/10.1145/3772318.3791244) (abstract read).
  - **Method:** four crowdsourced experiments on multi-class scatterplots.
  - **Findings:** redundant colour+shape encoding significantly improved accuracy in judging class-level correlations, most for 5–8 categories. Colour and shape had "pronounced interaction effects," so the pairing matters.
  - **CVD:** the abstract page mentions no CVD participants or simulation.
  - **Tool availability:** no link to the CatPAW tool on the abstract page — [arXiv 2602.06792](https://arxiv.org/abs/2602.06792)
- **Scoping review (2025).** Connor Geddes, Edward Curran Eggertson, Jonathan Sutton, Garreth W. Tigwell, "Designing for Colour Vision Deficiency: A Scoping Review of Resources That Support Designers in Choosing Accessible Colours," ASSETS 2025, DOI [10.1145/3663547.3746370](https://doi.org/10.1145/3663547.3746370). It identifies ten research opportunities, including "rethinking the role of redundant encoding and contrast ratios" (search snippet; full text 403).
- **SightGlow (2024, web extension, preprint).** Sansrit Paudel, "SightGlow: A Web Extension to Enhance Color Perception and Interaction for Vision Deficiency," arXiv 2412.11004 (single author, not peer reviewed; abstract read).
  - **What it does:** a colour-balance adjustment for red-green CVD plus "selective zoom."
  - **Evidence:** only a "pilot user survey" where "most participants" liked the flexibility. No N and no measured outcomes.
  - **Availability:** no code or store listing linked — [arXiv](https://arxiv.org/abs/2412.11004)
- **Computational Trichromacy Reconstruction (2024, smartphone AR; partly transfers).** Yuhao Zhu, Ethan Chen, Colin Hascup, Yukang Yan, Gaurav Sharma, UIST 2024, DOI [10.1145/3654777.3676415](https://doi.org/10.1145/3654777.3676415) (abstract read).
  - **What it does:** the user *rotates* a colour-space transformation with swipes, and the induced shifts let dichromats tell apart colours that look identical but have different names.
  - **Evidence:** psychophysical experiments and a longitudinal study (N not read). "All users reported a positive experience."
  - **Availability:** no code linked — [arXiv 2408.01895](https://arxiv.org/abs/2408.01895)
  - **Transfer to web:** an on-demand "shift colours while I hold a key" mode for a page or chart is technically possible. An inference.
- **Chart recolouring through data extraction (older key source, 2018).** Poco, Mayhua, Heer, "Extracting and Retargeting Color Mappings from Bitmap Images of Visualizations," InfoVis 2018. It extracts colour mappings from chart images to support automatic recolouring and interactive overlays — [UW IDL](https://idl.uw.edu/papers/extracting-color-mappings) (search snippet; older; not read). I found no 2023–2026 CVD-specific chart-extraction prototype with users.
- **Store-listed extensions (vendor claims from search snippets; no studies):**
  - "Color Vision Deficiency Assistant" (Chrome) highlights interactive elements and underlines links instead of recolouring; version 0.3.0, May 2024 — [Chrome Web Store](https://chrome.google.com/webstore/detail/color-vision-deficiency-a/mmdagpmakenogdljohapaacefafhehgl)
  - "OpenSight" (Firefox) offers correction by type and severity with per-site toggles — [AMO](https://addons.mozilla.org/en-US/firefox/addon/opensight/)
  - "ColorAdapt" (Firefox, v0.1.0) changes only hard-to-distinguish text and UI colours, by the smallest amount — [AMO](https://addons.mozilla.org/ia/firefox/addon/coloradapt/)

### Inferences
- The evidence argues against a "recolour the whole page for my CVD type" feature as the main CVD offering. Better-supported designs are: (a) on-demand, element-scoped help, such as "which of these lines is red?" or labelling series in a chart legend; (b) *adding* redundant cues (text labels, patterns, underlines, shape markers) while leaving colours alone; (c) fixing only the confusable pairs. Each of these fits an LLM-selector plus programmer pipeline.
- Validation should not rely on CVD simulation alone (Hue-Man). A simulated-confusion check is a reasonable automatic validator, but claims of benefit need real CVD users.
- For charts, the CVD and low-vision lines meet in GraphLite's approach (Section 5): extract the data, then re-render with user-chosen colours and labels.

### Gaps
- No 2023–2026 peer-reviewed study of a CVD *web* recolouring or labelling extension with CVD participants was found.
- The Hue-Man N values and the CatPAW CVD relevance were not read in full. The Geddes 2023 details are from a secondary review.
- An LLM-based approach to CVD chart reading (e.g. asking "which line is which colour") was not searched before the budget ran out.

## 5. Charts, maps and dashboards for low vision

### Takeaway
Charts are the most active low-vision area in 2024–2026, led by the ODU lab. GraphLite (TVCG 2025, N=26) turns chart images into re-rendered, customisable interactive charts on a phone. It more than halved time on simple comparisons and raised SUS from 51 to 86 compared with the magnifier, but it was evaluated only on charts whose data extraction was accurate. ChartSync (ICMI 2024, N=12) and on-cursor context (CHI 2026, N=22) are the other two. The CHI 2026 study is an important caution: its aids improved *perceived* usability and effort but **did not improve accuracy or time**. I found no 2023–2026 low-vision *map* or *dashboard* prototype.

### Cited Findings
- **GraphLite (2025; mobile web browser, so it applies to web directly).** Yash Prakash, Pathan Aseef Khan, Akshay Kolgar Nayak, Sampath Jayarathna, Hae-Na Lee, Vikas Ashok, "Towards Enhancing Low Vision Usability of Data Charts on Smartphones," *IEEE TVCG* 31(1):853–863, 2025 (IEEE VIS 2024), DOI [10.1109/TVCG.2024.3456348](https://doi.org/10.1109/TVCG.2024.3456348) (full text read from the author PDF).
  - **System:** an Android browser built in Flutter. It detects chart images, extracts their data with ChartOCR (plus AWS Rekognition OCR for labels), and replaces each image with an interactive proxy chart.
  - **Features:** selective data views, user styling (colour, contrast, font, theme), automatic space compaction and one-finger gestures — [secondary summary](https://ws-dl.blogspot.com/2025/12/2025-12-17-paper-summary-towards.html)
  - **Studies:** interviews with 14 magnifier users, then a within-subjects study with **26 low-vision** magnifier users across five conditions: magnifier, table conversion, compaction, compaction + customisation, and full GraphLite.
  - **Task time (simple bar comparison):** full GraphLite averaged 235.1 s vs 531.34 s with the magnifier.
  - **Task time (multi-bar comparison):** GraphLite 326.4 s vs 421.7 s with a table, a significant difference.
  - **Ratings:**
    - SUS: GraphLite 85.8, table 68.7, magnifier 51.3
    - NASA-TLX: GraphLite 22.7, table 31.7, magnifier 70.1
    - Friedman tests p<0.001
  - Source for times and ratings: [author PDF](https://cs.odu.edu/~sampath/publications/conferences/2024/vis_2024_yash.pdf)
  - **Completion:** success 100% vs 61.5% for the magnifier. For one filtering task, magnifier and compaction-only users could not finish in time (secondary) — [summary](https://ws-dl.blogspot.com/2025/12/2025-12-17-paper-summary-towards.html)
  - **Limitations reported:**
    - only simple bar and line charts
    - "data extraction is not always accurate," and the study used only charts where extraction was accurate, so it "must be evaluated 'in the wild'"
    - it ignores annotations in the original chart
    - participants did not use their own phones
  - Source for limitations: [author PDF](https://cs.odu.edu/~sampath/publications/conferences/2024/vis_2024_yash.pdf)
  - **Availability:** a GitHub repository exists ([accessodu/GraphLite](https://github.com/accessodu/GraphLite); created and last pushed August 2024; 0 stars). The paper says study materials are there; I did not confirm that a runnable app is included. No app-store release was found.
- **ChartSync (2024, smartphone).** Yash Prakash, Akshay Kolgar Nayak, Shoaib Mohammed Alyaan, Pathan Aseef Khan, Hae-Na Lee, Vikas Ashok, "Improving Usability of Data Charts in Multimodal Documents for Low Vision Users," ICMI 2024, pp. 498–507, DOI [10.1145/3678957.3685714](https://doi.org/10.1145/3678957.3685714) (abstract read).
  - **What it does:** a mixed-initiative interface that turns a chart *plus the article text that refers to it* into a slideshow of magnified views of the relevant data points, with spoken narration for each view.
  - **Studies:** a formative study with 10 low-vision participants, then an evaluation with **12 low-vision** participants. It reported significant usability gains over the standard magnifier and a state-of-the-art alternative; numbers were not read — [ODU repository](https://digitalcommons.odu.edu/computerscience_fac_pubs/357)
  - **Availability:** GitHub repository [accessodu/ChartSync](https://github.com/accessodu) (last push August 2024).
- **On-cursor visual context (2026): new numbers beyond the earlier notes.** Sechayk, Rave, Rädler, Colley, Zhou, Shamir, Igarashi, "Improving Low-Vision Chart Accessibility via On-Cursor Visual Context," CHI 2026, DOI [10.1145/3772318.3791165](https://doi.org/10.1145/3772318.3791165) (full text read).
  - **Participants:** **22 low-vision** participants (18 legally blind), ages 23–66, using their own assistive technology.
  - **Conditions:** baseline, Mini-map, and Dynamic Context (axes, legend and crosshair projected around the pointer). Charts were rasterised images in a web interface (12 chart types from the Mini-VLAT test).
  - **Accuracy: no significant difference.** Mean scores were baseline 7.39, Mini-map 6.52, Dynamic Context 6.23.
  - **Time: no significant difference.** 253 s, 292 s and 288 s. Timeouts were slightly higher with the aids.
  - **Subjective measures:** SUS was 76.36 for Dynamic Context vs 52.39 for baseline (p<.001), with lower effort and physical demand and a stronger "sense of access."
  - **Downsides:** Dynamic Context increased visual load and was hard for participants with double vision. The Mini-map was less preferred.
  - **Limitations:** legend and axis boxes were annotated by hand; automatic extraction is future work.
  - **Availability:** "All code and data" on [visual-context.github.io](https://visual-context.github.io/) (HTTP 200 confirmed) — [arXiv HTML](https://arxiv.org/html/2603.02498v1)
- **Perception study (2024, not a prototype).** Prakash et al., "Understanding Low Vision Graphical Perception of Bar Charts," ASSETS 2024, DOI [10.1145/3663548.3675616](https://doi.org/10.1145/3663548.3675616). A preliminary study of how screen-magnifier users perceive bar charts. Its data repository is [accessodu/LV_Graph_BarCharts](https://github.com/accessodu).
- **Maps:**
  - No 2023–2026 low-vision map prototype found.
  - Esri reports that low-vision users "can't zoom without breaking the interface" on some interactive maps — [Esri ArcNews](https://www.esri.com/about/newsroom/arcnews/pressing-the-up-arrow-big-step-forward-in-accessibility) (search snippet).
  - A Dec 2025 preprint proposes a "Map Equivalent-Purpose Framework," mainly for non-visual access — [arXiv 2512.05310](https://arxiv.org/abs/2512.05310v2) (search snippet).

### Inferences
- GraphLite's pipeline is the closest evidence-backed match to the planned extension for charts: detect the chart, extract the data, re-render it in the user's preferred size, colours and selection, with a filtered view. It is also its main risk. The benefit was shown only where extraction was correct, so a validator must check extraction fidelity before the user relies on the re-rendered chart. Examples: compare extracted values against SVG or DOM data when present, or report "N values could not be read."
- The CHI 2026 null result on accuracy, with preference still higher, shows that subjective improvement is not task improvement. This matches the Q&A finding in the earlier notes (blind users preferred an interface that served them worse). Evaluations of the extension should measure accuracy and time, not only satisfaction.
- Filtering (GraphLite's "selective views"), not magnification, produced the largest gains. An LLM that answers "show me only Q3 and Q4" by re-rendering a subset is well supported.

### Gaps
- No low-vision map or dashboard prototype (2023–2026) found. A targeted search was not possible after the budget ran out.
- ChartSync numbers were not read; the PDF could not be text-extracted and the ACM page returned 403.
- No study found of chart extraction accuracy on *live* web charts (canvas, SVG, images) for low-vision use.

## 6. AI/LLM-based UI adaptation, ability-based design for the web, and automated detection or repair of low-vision issues

### Takeaway
I found **no** 2023–2026 peer-reviewed LLM system that adapts *arbitrary web pages* for low-vision users *and* was evaluated with low-vision users. The nearest items are:
- Wanscher et al. 2026 (earlier notes): an LLM CSS extension with no users.
- Google's Natively Adaptive Interfaces (2026): a research framework with an LLM web-readability prototype, no published N and no public release.
- RAVEN (CHI 2026): runtime LLM code changes in 3D scenes, with 8 BLV users.

On the developer side, detection has improved. ReFLAIR (FSE 2026) uses a multimodal LLM plus scrolling and expansion to find content lost when pages reflow. GenA11y (FSE 2025) reports 94.5% precision for LLM detection of WCAG violations. Developer-side Android repair of text scaling, target size and contrast is mature. None of these tools is aimed at end users.

### Cited Findings
- **Google "Natively Adaptive Interfaces" (NAI), Feb 2026.** Marian Croak, Sam Sepah (Google Research), blog of 5 Feb 2026 (read).
  - **What it is:** a multi-agent framework. An Orchestrator coordinates a Summarization Agent and a Settings Agent (e.g. text scaling). For a low-vision user, "sub-agents then work to scale text, adjust UI contrast, or even generate real-time audio descriptions."
  - **Evidence:** no N or numbers. It claims only that "users can interact with systems more intuitively."
  - **Availability:** no public release of the prototypes is stated — [Google Research blog](https://research.google/blog/how-ai-agents-can-redefine-universal-design-to-increase-accessibility/)
  - **Developer guidance:** published at [developers.google.com/natively-adaptive-interfaces](https://developers.google.com/natively-adaptive-interfaces)
- **RAVEN (CHI 2026; 3D virtual scenes, conceptually close).** Xinyun Cao, Kexin Phyllis Ju, Chenglin Li, Venkatesh Potluri, Dhruv Jain, "RAVEN: Realtime Accessibility in Virtual ENvironments for Blind and Low-Vision People," arXiv 2510.06573, conditionally accepted to CHI 2026 (abstract read).
  - **What it does:** BLV users query and *modify* a running scene in natural language. An example low-vision request from a search snippet is "Make the sign with the text much bigger."
  - **Study:** 8 BLV users and 6 Unity developers. Results are qualitative; the authors name the challenges as "reliability, transparency, and trust."
  - **Availability:** no code linked — [arXiv](https://arxiv.org/abs/2510.06573)
  - **Transfer to web:** this is the same pattern as the planned agent → programmer → validators loop, applied to a different medium.
- **ReFLAIR (FSE 2026, web, detection only).** Yirui He, Ziyao He, Syed Fatiul Huq, Sam Malek (UC Irvine), "ReFLAIR: Detecting Responsive Layout Reflow Issues using Multimodal Generative AI," *PACMSE* (FSE 2026), DOI [10.1145/3808136](https://doi.org/10.1145/3808136) (abstract read).
  - **What it does:** finds widgets that lose information or function when a page reflows. It compares original and reflowed layouts and uses scrolling plus LLM-guided expansion to reveal hidden widgets.
  - **Results:** on 24 pages, at least 20.49% better precision and at least 55.40% better recall than five state-of-the-art tools. It extends to 36 pages across 28 domains. An ablation shows dynamic exploration is essential.
  - **Availability:** code on [GitHub seal-hub/ReFLAIR](https://github.com/seal-hub/ReFLAIR) (last push May 2026) — [project page](https://ics.uci.edu/~seal/projects/ReFLAIR/)
- **Reflow detection (ICSE 2024, web).** Paul T. Chiou, Robert Winn, Ali S. Alotaibi, William G. J. Halfond (USC), "Automatically Detecting Reflow Accessibility Issues in Responsive Web Pages," ICSE 2024, DOI [10.1145/3597503.3639229](https://doi.org/10.1145/3597503.3639229). It models UI functionality and simulates keyboard interaction to find failures in reflowed views, and reportedly outperforms prior tools. Numbers were not read — [ICSE listing](https://conf.researchr.org/details/icse-2024/icse-2024-research-track/229/Automatically-Detecting-Reflow-Accessibility-Issues-in-Responsive-Web-Pages)
- **GenA11y (FSE 2025, web, LLM detection, not vision-specific).** Ziyao He, Syed Fatiul Huq, Sam Malek, "Enhancing Web Accessibility: Automated Detection of Issues with Generative AI," *PACMSE* 2025, DOI [10.1145/3729371](https://doi.org/10.1145/3729371).
  - **Method:** extracts the page elements relevant to each WCAG success criterion and prompts an LLM.
  - **Results:** precision 94.5%, recall 87.61%. On real sites it found on average 8 more violation *types* than existing tools combined (Crossref abstract).
- **ScaleFix (ICSME 2023, Android; transfers to web text-resize and 200% zoom).** Ali S. Alotaibi, Paul T. Chiou, Fazle M. Tawsif, William G. J. Halfond, "ScaleFix: An Automated Repair of UI Scaling Accessibility Issues in Android Applications," ICSME 2023, DOI [10.1109/ICSME58846.2023.00025](https://doi.org/10.1109/ICSME58846.2023.00025). It repairs layouts that break when low-vision users enlarge the system text size. Numbers were not read — [search-result description, escholarship](https://escholarship.org/uc/item/24n6q8xq)
- **AccessFixer and Iris** (size, spacing and contrast repair): see Section 3.
- **Earlier work and items from the earlier notes, with new facts:**
  - **Medina, Baudet, Lalanne, "Web User Interface Adaptation for Low Vision People: An Exploratory Study Based on a Grounded Theory Review Method,"** HCII 2022 (LNCS), DOI [10.1007/978-3-031-05028-2_1](https://doi.org/10.1007/978-3-031-05028-2_1). Older work. The W3C research list quotes it as saying "adaptation is still under investigation" — [W3C LVTF Research](https://www.w3.org/WAI/GL/low-vision-a11y-tf/wiki/Research)
  - **Stylette (Kim, Choi, Choi, Kim, CHI 2022),** DOI [10.1145/3491102.3501931](https://doi.org/10.1145/3491102.3501931). Older work: a natural-language-to-CSS Chrome extension for general users, not low vision. It is the earliest close precedent for "describe a visual change in words and an AI edits the page's CSS." Results were not read.
  - **IJHCI 2026 conversational-AI study** (cited in the earlier notes without authors). Authors confirmed via Crossref: Andrea Esposito, Rosa Lanzilotti, Maristella Matera, Antonio Piccinno, Ludovica Piro, Emanuele Pucci, Grazia Ragone, DOI [10.1080/10447318.2026.2659951](https://doi.org/10.1080/10447318.2026.2659951)
  - **Task Mode (earlier notes).** Its 6 non-screen-reader participants are described only as "vision users," not low-vision users. For them, Task Mode "maintained performance" and did not speed them up — [arXiv 2507.14769](https://arxiv.org/abs/2507.14769)

### Inferences
- Detection research now supports *rendered, interactive* checking: scroll, expand and compare layouts (ReFLAIR's ablation). Static or DOM-only checks miss lost content. This supports validators that render the page and exercise it after each change.
- Repair research for size, spacing, contrast and text scaling exists only for developers and only for Android source code. An end-user web tool that applies such repairs at runtime and has been tested with low-vision users is an open gap. The planned extension could be the first, and the gap is also the risk, because there is no prior evidence of user benefit.
- Google NAI shows that large companies are moving toward agent-orchestrated adaptation. It is a framework without published outcomes, not an end-user product (as of Feb 2026 per the blog).

### Gaps
- No LLM-based *web* adaptation for low vision with a low-vision user study found (2023–2026).
- The "ability-based design" literature applied to the web after 2023 was not searched before the budget ran out. Older SUPPLE-style work is mentioned only through SpaceXMag's comparison.
- Numbers for ScaleFix, the ICSE 2024 reflow paper and GenA11y's per-criterion coverage were not read.

## 7. Older adults: prototypes that simplify or adapt web pages

### Takeaway
I found **no verified 2023–2026 peer-reviewed prototype that simplifies or adapts arbitrary web pages for older adults and was evaluated with them.** What exists is:
- LLM chatbots with their own simplified interfaces, for example for retirement communities
- hackathon or store extensions with no studies
- older work (2014–2016)

Several low-vision prototype studies had older samples: GazePrompt's mean age was 64.3, and Tang et al.'s median age was 68 (earlier notes).

### Cited Findings
- **Retirement-community LLM chatbot (2025).** An LLM chatbot built with a human-centred design process in a custom web interface with simplified navigation and adjustable font size. It answers questions; it does not adapt third-party pages — [arXiv 2504.08985](https://arxiv.org/abs/2504.08985v1); [PMC12762766](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12762766/) (search snippets; not read). A voice-enabled follow-up reports usability scores dropping significantly for users aged 80 and over, and argues for "zero-touch" navigation — [arXiv 2603.11303](https://arxiv.org/pdf/2603.11303) (search snippet).
- **Usage context (2026).** In a UK survey of older adults including those with MCI or early dementia, 98.2% (275/280) used web search but only 14% (40/286) used generative AI — [JMIR Aging 2026](https://aging.jmir.org/2026/1/e85626/PDF) (search snippet).
- **Non-peer-reviewed tools:**
  - GentlePage, a Devpost hackathon extension, uses an LLM to make "senior-friendly" page versions with an original/simplified toggle — [Devpost](https://devpost.com/software/gentlepage)
  - SilverSight, a Chrome Web Store listing, offers a large-serif easy-reading layout — [Chrome Web Store](https://chromewebstore.google.com/detail/hocefeifhockanjjiepgpoipjlkdhipk)
  - Neither has evaluation data (search snippets).
- **Older work:** AdaptNow (2014), a web adaptation tool, was tested with 12 users aged 51–63 — [PDF](https://neurorehablab.arditi.pt/wp-content/uploads/2014/07/RD_AdaptNow_ICCH_14.pdf) (search snippet). The W3C WAI-AGE work concluded that existing WCAG "address most older user needs" — [W3C Older Users](https://www.w3.org/wai/older-users/)

### Inferences
- Older adults are an under-served research group for *page* adaptation. The extension would be entering an area without recent controlled evidence. Low-vision results from samples with a median age of 64–68 are the best proxy.
- The retirement-chatbot finding (worse usability at 80+) and Comet's silent processing (Section 1) suggest that progress feedback and simple, voice-first control matter for this group. This is an inference.

### Gaps
- An agent-based or LLM web-simplification study with older adults, if one exists at CHI or ASSETS 2025–2026, was not found. Targeted searches could not be run after the budget ran out.
- The SAGE browser-extension agent for older adults (FLAIRS, work-in-progress) could not be verified (403), so it is excluded.

## 8. What did NOT work or harmed users (cross-cutting)

### Takeaway
Across these areas, these approaches were ineffective or harmful:
- always-on, whole-screen transformations
- fixed high magnification of single words
- extra visual overlays that add visual load
- simulation-only validation
- unverified AI edits
- agents that act without confirmation

Preference and objective performance often diverged. On-demand, user-controlled and element-scoped help did best.

### Cited Findings
- **Always-on recolouring.** 15 of 21 CVD participants did not keep it on. It was unhelpful for naming colours for *all* 21, created new confusions, and broke lightness cues for visited links — [Geddes et al. 2023 review](https://a11y-paradise.onrender.com/reviews/69b0a4e4c492cf9b0ae5e7b5); [DOI](https://doi.org/10.1145/3597638.3608407)
- **Simulation-based checking misses real breakdowns.** CVD simulations "fail to reflect the interpretive breakdowns" — [Hue-Man Factor](https://aa.ieeevis.org/year/2025/program/paper_093872c4-bec7-4c27-bb8e-c89465a4381b.html)
- **Visual-context overlays did not improve accuracy or speed,** despite better SUS. Dynamic Context raised visual load and hurt people with double vision, and the Mini-map was less preferred — [Sechayk et al. CHI 2026](https://arxiv.org/html/2603.02498v1)
- **Gaze-triggered word magnifier.** Its fixed high magnification blocked text and made people lose their place (8 participants). Text-to-speech was intrusive (5). Difficult-word detection caught 2 of 30 misreads. Misread words did not fall significantly, although the abstract says they did — [GazePrompt](https://arxiv.org/html/2402.12772v2)
- **One fix creating another issue.** A baseline size-repair tool introduced up to 42 new spacing issues — [AccessFixer](https://arxiv.org/html/2502.15142v1). Unverified LLM CSS produced 20 regressions against 24 improvements, and broke contrast as often as it fixed it (earlier notes; [Wanscher et al.](https://arxiv.org/html/2608.24913v1)).
- **Constraint limits.** With hue preserved and minimal change, 22.78% of synthetic failing pairs could not be fixed — [arXiv 2512.05067](https://arxiv.org/abs/2512.05067)
- **Table conversion as the only chart aid.** It helped on simple tasks, but its advantage shrank as comparisons grew more complex. Ratings varied widely, with some participants struggling to analyse trends. Space compaction on its own went unnoticed by some users — [GraphLite PDF](https://cs.odu.edu/~sampath/publications/conferences/2024/vis_2024_yash.pdf)
- **Agent autonomy without confirmation.** Comet filled a form with made-up data and made choices without telling the low-vision user — [arXiv 2606.24870](https://arxiv.org/html/2606.24870). In A11y-CUA (earlier notes), agent success was 28.3% under magnifier conditions.
- **Reformatting to a single column** loses the advantages of the original layout (Bruggeman & Legge 2002, earlier notes).

### Inferences
- Design rules supported by this evidence:
  1. Scope every change to specific elements and make it reversible.
  2. Prefer *adding* cues (labels, outlines, patterns) over *replacing* colours.
  3. Make enlargement adjustable and non-occluding.
  4. Never fill in user data or make choices without confirmation.
  5. Validate on the rendered page and against every issue type, not only the one being fixed.
  6. Measure task accuracy and time, because satisfaction alone misleads.

### Gaps
- No study found that directly measures harm from AI page *modification* for low-vision users, such as confusion when a familiar site changes.

## 9. Availability today: which prototypes can people actually get and use?

### Takeaway
None of the 2023–2026 low-vision or CVD research prototypes catalogued here is available as an end-user product or store extension. Some have code repositories, mostly unmaintained research artefacts from 2024. The only usable artefacts are developer-facing (`cm-colors` on PyPI; the ReFLAIR, AccessFixer and Iris research tools). The store extensions found for CVD and older users have no published evaluation.

### Cited Findings
| Prototype (year) | Group | Venue | Availability as checked on 14 Dec 2026 |
|---|---|---|---|
| SpaceXMag (2023) | LV magnifier users, mobile | IMWUT | Code on [GitHub](https://github.com/Shohan29531/SpaceXMag) (updated Apr 2026); no app |
| InSupport (2023) | blind + LV, web extension | ACM TiiS | Repository `TiiS-InSupport` in [accessodu](https://github.com/accessodu) (Jun 2024); Chrome Web Store not checked |
| GazePrompt (2024) | LV readers | CHI | None found; needs Tobii lab eye tracker ([arXiv](https://arxiv.org/html/2402.12772v2)) |
| GraphLite (2025) | LV, mobile charts | IEEE TVCG | [GitHub](https://github.com/accessodu/GraphLite) (Aug 2024, study materials; runnable app not confirmed); no store app |
| ChartSync (2024) | LV, mobile charts + text | ICMI | Repository in [accessodu](https://github.com/accessodu) (Aug 2024) |
| On-cursor visual context (2026) | LV, charts | CHI | Code and data at [visual-context.github.io](https://visual-context.github.io/) |
| AccessFixer (2024) | LV, Android developer repair | IEEE TSE | [Zenodo artefact](https://doi.org/10.5281/zenodo.7861881) |
| Iris (2023) | contrast, Android developer repair | ESEC/FSE | "Publicly released" per authors ([site](https://sites.google.com/view/iris-mobile/home)) |
| ReFLAIR (2026) | reflow detection, web developer | FSE/PACMSE | [GitHub](https://github.com/seal-hub/ReFLAIR) (May 2026) |
| Perceptually-minimal colour (2025) | contrast, web | arXiv | `cm-colors` 1.1.0 on [PyPI/GitHub](https://github.com/comfort-mode-toolkit/cm-colors) |
| SightGlow (2024) | CVD + LV, web extension | arXiv | None found ([arXiv](https://arxiv.org/abs/2412.11004)) |
| Computational Trichromacy Reconstruction (2024) | CVD, phone AR | UIST | None found ([arXiv](https://arxiv.org/abs/2408.01895)) |
| Google NAI prototypes (2026) | multiple incl. LV | blog | Framework guidance only ([Google Developers](https://developers.google.com/natively-adaptive-interfaces)); no prototype release stated |
| RAVEN (2026) | BLV, 3D scenes | CHI | None linked ([arXiv](https://arxiv.org/abs/2510.06573)) |

- GitHub dates come from the GitHub REST API; the `accessodu` account lists ChartSync, GraphLite, LV_Graph_BarCharts and TiiS-InSupport among its repositories — [GitHub accessodu](https://github.com/accessodu)

### Inferences
- The pattern of "published, then archived" means the measured benefits (GraphLite: about 2x faster and SUS 86 vs 51; SpaceXMag: 28–43% faster; InSupport: significant usability gains) have **never reached low-vision users at scale**. A maintained, general-purpose extension that delivers even a subset of these transformations on arbitrary sites would be new as a *product*, though not as an *idea*.

### Gaps
- Chrome Web Store, App Store and Google Play were not checked for GraphLite, ChartSync, InSupport, TableView or MagDocs, because the search budget ran out.
- I did not verify whether the GitHub repositories contain runnable code or only study materials, except where noted.
