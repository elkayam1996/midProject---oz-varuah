# Israel, Hebrew and RTL: low vision, color blindness and age-related vision decline on the web

Research date: 2026-12-14. Scope: websites and web apps in a browser, unless a finding says it is about phone apps or print. This note adds to, and does not repeat, `research_notes/Unmet web needs of blind users/overlays_and_israel_regulation.md`, which covers IS 5568, the regulations, enforcement, court cases and overlays in general.

Evidence labels:
- **[Study]**: peer-reviewed or academic research.
- **[Survey]**: an official or organizational survey with a stated sample.
- **[Report]**: a government, NGO or industry report.
- **[News]**: a press article.
- **[Forum]**: a forum, issue-tracker or community post. Separate people are counted.
- **[Docs]**: official vendor or tool documentation.
- **[Direct check]**: my own fetch of a page's HTML on 14 Dec 2026.

"Search summary only" means the claim came from a search-engine summary and I did not open the page itself. The session's web-search budget ran out before every lead could be followed. Those leads are listed under Gaps.

## Q1. How many people in Israel are affected? (low vision, certified blind, older adults online, color blindness)

### Takeaway
Israel has a large population with vision problems who are not screen-reader users. In the CBS Social Surveys, about 13–15% of adults aged 20+ (roughly 700–834 thousand people) report some difficulty seeing, but only about 2.3–2.5% (about 125–130 thousand) report severe difficulty or blindness. Difficulty seeing rises steeply with age, to 42–45% at 75+. Only about 24 thousand people hold a Welfare Ministry blind certificate. The 65+ population is about 1.25–1.3 million, and 74% of them used the internet in 2025. Measured color vision deficiency among Israeli male recruits is about 3%.

### Cited Findings
**Self-reported difficulty seeing (CBS Social Surveys)**
- **[Survey] CBS Social Survey 2015, published 6 Jun 2016.**
  - About 700,000 adults aged 20+ (13%) have some degree of visual impairment: 15% of women and 12% of men.
  - About 570,000 (11%) have mild difficulty.
  - About 130,000 (2.5%) have severe difficulty or cannot see at all, even with glasses.
  - At 75+, 45% report some difficulty and 12% severe difficulty or blindness. At 20–44 the figure is 7%.
  - Among 65+ with severe visual impairment, 32% often feel lonely, compared with 10% of those without it.
  - Ages 45–64 with severe visual impairment: 34% are dissatisfied with life, compared with 10%.
  - — [Walla, 6 Jun 2016](https://www.walla.co.il/news/israel/2967850)
- **[Survey] CBS Social Survey 2017 (about 7,300 interviewees aged 20+, representing about 5.5 million people).**
  - "15% מבני ה־20 ומעלה (כ־834 אלף איש), מתקשים בראייה במידה כלשהי" ("15% of those aged 20+, about 834 thousand people, have some difficulty seeing").
  - 13% (about 708,000) mild difficulty; 2.3% (about 125,000) severe difficulty or blind.
  - By age: 23% at 65–74, and 42% at 75+ (30% mild, 12% severe or blind).
  - Employment at 20–64: 43% of people with severe visual impairment, compared with 76% of others.
  - — [Calcalist, 13 Jun 2018 (sponsored piece by Ein Tal Medical Center quoting CBS)](https://www.calcalist.co.il/articles/0,7340,L-3740064,00.html)
- **[News] Maariv, 6 Jun 2019, citing CBS (data year not stated).** "כ-740 אלף ישראלים, 13% מבני ה-20 ומעלה, הם לקויי ראייה" ("about 740 thousand Israelis, 13% of those aged 20+, are visually impaired"). About 133 thousand of them are blind or have severe visual impairment. — [Maariv](https://www.maariv.co.il/business/tech/article-702505)
- **[News] ynetnews, CBS data, undated.**
  - 51% of Israelis aged 20+ (about 3.1 million) wear glasses or contact lenses.
  - 7% of people aged 65+ report severe vision problems, compared with 1.3% at ages 20–64.
  - — [ynetnews](https://ynetnews.com/health_science/article/s1vv6xys0)

**Administrative counts (certificates and registries)**
- **[Report] CBS release for the day of solidarity with the blind, published 5 Jun 2023 (2022 data, administrative).**
  - 24.2 thousand residents were eligible for a Welfare Ministry blind certificate: 12.0 thousand men and 12.2 thousand women.
  - 33.8% (8.2 thousand) are aged 80+, 18.3% are 40–59, and 5.1% are 0–19.
  - 79.2% are Jews and others and 20.8% are Arabs. Of the Jews and others, 64.6% were born abroad, and 56.3% of those born abroad are aged 80+.
  - The data cover certificate holders only. CBS said registry data on everyone with visual impairment would follow.
  - — [Maariv, 5 Jun 2023](https://www.maariv.co.il/news/israel/article-1012633)
- **[Docs] Certificate criteria (Kol Zchut, updated 10 Jun 2026).** Eligibility is any one of:
  - total absence of vision;
  - "חדות ראייה מירבית של 3/60 מטר בעין הבריאה יותר, גם אם נעזרים במשקפיים" (best acuity of 3/60 in the better eye, even with glasses);
  - a visual field of no more than 20° in the better eye.
  - It is issued through the Welfare Ministry's שירות קש"ת on a ministry physician's findings.
  - — [Kol Zchut](https://www.kolzchut.org.il/he/תעודת_עיוור_/_לקוי_ראייה)
- **[Report] Registry of persons with disabilities, 2023.** About 53,400 people with visual impairment or blindness; the figures are preliminary. — Knesset Research and Information Center document ([link](https://fs.knesset.gov.il/globaldocs/MMM/4a549027-fe2f-f011-a85f-005056aa9911/2_4a549027-fe2f-f011-a85f-005056aa9911_11_20976.pdf)). Search summary only; the PDF returned 404.
- **[Report] Welfare Ministry Social Services Review 2015.** 22,638 people, 2.7 per 1,000 population. The search summary did not make clear whether these are certificate holders. — [MOLSA 2015](https://www.gov.il/blobFolder/reports/molsa-social-services-review-2015/he/SocialServicesReview_2015_molsa-chapter6-diabilities-part3-2015.pdf). Search summary only.
- **[Survey] National Insurance survey of blind-certificate holders, 2018–2019.** 2,000 sampled and 1,015 answered by phone, ages 21–75. 26% were employed and 22% were academics. — [btl.gov.il, 7 Jun 2021](https://www.btl.gov.il/About/news/Pages/ArchiveFolder/2021/blind.aspx)

**Older adults online**
- **[Report] Size of the 65+ population.**
  - End of 2023: about 1.252 million people aged 65+ (12.4% of the population). — [Maariv, 29 Sep 2024, CBS data](https://www.maariv.co.il/news/israel/article-1136309)
  - End of 2024: about 1.3 million (about 13%). — State Comptroller 2026 population-ageing report ([docx](https://library.mevaker.gov.il/sites/DigitalLibrary/Documents/2026/Population-Aging/2026-Population-Aging-104.docx)). Search summary only.
- **[Survey] CBS Social Survey 2025, published for Elderly Citizen Month, Nov 2026.** Among people aged 65+:
  - "שיעור המשתמשים באינטרנט בקרב בני 65 ומעלה עלה מ־49% ב-2015 ל-74% ב-2025" ("internet use among people 65+ rose from 49% in 2015 to 74% in 2025").
  - 53% search for health information online.
  - 56% use the internet for health-fund (קופת חולים) services.
  - 48% bank online.
  - 36% use government-office services online.
  - 34% pay bills online.
  - The percentages are of all people aged 65+.
  - — [Bizportal, 1 Nov 2026](https://www.bizportal.co.il/general/news/article/20046904)
- **[Survey] CBS, end-2023 data.** Of people aged 65+, 44% use the internet for banking and 36% for government services. 43% report a serious health or physical problem that limits daily functioning. — [Maariv, 29 Sep 2024](https://www.maariv.co.il/news/israel/article-1136309)
- **[Study] JMIR Aging 2024 (Clalit members aged 65+).** "Most older persons (70%) own and regularly use a computer or smartphone." — [JMIR Aging 2024;e52317](https://aging.jmir.org/2024/1/e52317/PDF). Search summary only; the page did not load.

**Color vision deficiency (CVD)**
- **[Study] Barayev et al., Br J Ophthalmol 2025;109(5):614-618 (Tel Aviv University, Beilinson, IDF). Retrospective; 916,388 male recruits aged 16–18, assessed 2000–2020.**
  - 28,001 (3.06%) had CVD.
  - CVD was more common at higher socioeconomic status (3.15% vs 2.93%).
  - By mother's birthplace: former Soviet Union 4.98%, other European countries 3.89%, North America 3.28%, Asia 2.78%, Ethiopia 1.63%.
  - CVD was associated with more amblyopia (1.28% vs 0.71%), strabismus (1.09% vs 0.83%) and high ametropia (3.18% vs 2.30%).
  - — [PubMed 39532511 abstract, via NCBI E-utilities](https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id=39532511&rettype=abstract&retmode=text)
  - Method caveat (search summary only): records-based, and every Ishihara failure counted as CVD, with no grading of type or severity.
- **[Study] Machluf et al., Graefe's Arch Clin Exp Ophthalmol 2022;260:1289-1297 (IDF, University of Haifa, Technion).**
  - 53,895 consecutive male Jewish conscripts aged 16–19 at the northern recruitment centre, 1988–2011, tested with the 24-plate Ishihara test.
  - Prevalence "significantly differs" by ethnic origin and by place of birth.
  - Among conscripts of the same origin, it differed by 1.2–1.6% between those born in Israel and those born elsewhere.
  - The abstract gives no overall rate.
  - — [PubMed 34669027 abstract](https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id=34669027&rettype=abstract&retmode=text)
- **[Study] 1967 anomaloscope study of six Israeli populations.** The highest defect rates (about 10%) were in an Arab sample and among Ashkenazi Jews; the lowest (about 4%) were among Yemenite Jews. — [Open University CRIS record](https://cris.openu.ac.il/iw/publications/frequencies-of-protan-and-deutan-alleles-in-some-israeli-communit/). Search summary only; very old, and the method differs.
- **[Docs] Tel Aviv University accessible-design guide.** States that color blindness affects about 6% of the population, mostly men. — [TAU innovative-learning PDF](https://innovative-learning.m.tau.ac.il/sites/innovative-learning.tau.ac.il/files/media_server/innovative-learning/%D7%A2%D7%99%D7%A6%D7%95%D7%91%20%D7%A0%D7%92%D7%99%D7%A9.pdf). Search summary only; no primary source given.

### Inferences
- **The target user is mostly not the certificate holder.** The 2022 blind-certificate count (24.2K) is about 3% of the 2017 survey's 834K adults with difficulty seeing. The certificate's 3/60 acuity or 20° field thresholds also include many people with usable residual vision, such as glaucoma or retinitis pigmentosa with tunnel vision, who read screens with magnification. Most of the market for a low-vision page tool is the roughly 700K mildly affected adults, mostly older, plus the 65+ cohort in general.
- **Overlap with age.** A third of certificate holders are 80+ and mostly born abroad. In 2017, 42% of people 75+ reported difficulty seeing. So "low vision" and "older adult" are largely the same users in Israel, and many are also less fluent Hebrew readers (immigrants). Inference only: the CBS data give birthplace, not language.
- **Rough count of color-blind men.** If the 3.06% recruit rate held for all adult males, the number would be roughly 100,000 men. This uses an assumed 3.3–3.5 million adult men, which I did not source. The recruit sample under-represents Arab and Haredi men, who mostly do not enlist; that is an inference, as the abstract does not say who is excluded. The 1967 study suggests Arab rates may be higher.
- **Online older adults is a large, growing market.** 74% of about 1.3 million people aged 65+ is roughly 0.95 million online older adults in 2025. More than half of all 65+ use health-fund websites or apps, which makes health funds the highest-reach target sector.

### Gaps
- I did not find a CBS or Brookdale table on internet use among older adults with vision difficulty, cross-tabulated. The Myers-JDC-Brookdale "65+ in Israel" 2025 chapters were image or compressed PDFs I could not read.
- I found no newer survey figure on vision difficulty than CBS 2017. The 2019 Maariv figure (740K, 133K) has no stated year.
- I found no Israel-specific prevalence of age-related macular degeneration, glaucoma or cataract.
- I found no national CVD figure for women or for Arab citizens.
- The 2023 registry figure (53,400) could not be opened.

## Q2. What Israeli low-vision and older users report about websites (gov.il, banks, health funds, National Insurance, supermarkets, rail, El Al, news)

### Takeaway
Direct first-person Hebrew testimony from low-vision users about named sites was not found in this session. Audits and surveys point at the same sectors and problems:
- low contrast and light colors (Health Ministry, Sheba, Tel Aviv municipality, Home Front Command, health-fund personal areas);
- chat windows that cover content (Magen David Adom);
- small fonts, weak readability and distracting graphics on bank, insurer and health-fund sites (JDC's 65+ index);
- low use of government services online by people 60+ (36% of 65+).

### Cited Findings
- **[Report] State Comptroller, accessibility of government digital services (published 16 May 2023).**
  - Of 23 government bodies surveyed, 13 (57%) had not made all required content on their main site accessible.
  - About 50% had made at most some documents accessible.
  - 43% had not run the five-yearly accessibility check.
  - All 15 websites audited (of 14 bodies) had non-compliant items.
  - Of about 520 people with disabilities who use the internet daily, 39% had met inaccessible items.
  - A further 300 people were surveyed from the three groups that use the internet and government digital services least: people 60+, and Haredi and Arab adults aged 20+. Low digital orientation and lack of devices were the main barriers. No separate 60+ percentages appear in the press coverage.
  - Quote: "לפעול על מנת לבצע בדיקות נגישות בשירותיהם הדיגיטליים ולתקן ליקויים שימצאו בהם" ("act to carry out accessibility tests on their digital services and fix the defects found").
  - — [Maariv, 16 May 2023](https://www.maariv.co.il/business/tech/Article-1006912). The English summary PDF ([mevaker.gov.il](https://library.mevaker.gov.il/sites/DigitalLibrary/Documents/2023/2023.5-Cyber/EN/2023.5-Cyber-102-Hangasha-Taktzir-EN.pdf)) could not be text-extracted.
- **[News] N12 test of government and health sites with the Internet Association of Israel and A-2-Z (11 Dec 2020).**
  - Health Ministry: not all pages met color contrast.
  - Sheba Medical Center: colors lacked contrast.
  - Tel Aviv-Yafo municipality: a light blue color was inaccessible and keyboard focus was not clearly marked.
  - Magen David Adom: an auto-opening chat window covered half the screen and was hard to close.
  - Home Front Command emergency portal (failed): entire sections lacked contrast.
  - Clalit, Maccabi, Meuhedet and Leumit (failed): contrast problems in personal areas and poor navigation structure.
  - Top scores: Finance Ministry, Transport Ministry and National Insurance (ביטוח לאומי).
  - Clalit replied that health organizations were not then legally required to make their sites accessible. Maccabi said it was upgrading to WCAG 2.0.
  - Quote from Yuval Wagner, chair of Access Israel: "בעידן הדיגיטלי אתרי אינטרנט חשובים לכולם אבל קריטי להבין שהם חשובים שבעתיים לאנשים עם מוגבלות" ("in the digital age websites matter to everyone, but it is critical to understand they matter many times more to people with disabilities").
  - Quote from Alon Zachai (A-2-Z): "ארגונים רבים שוכחים שאתרי אינטרנט, רשתות חברתיות או אפליקציות הם לא דלת" ("many organizations forget that websites, social networks or apps are not a door", meaning they are not made accessible once and for all).
  - — [N12/mako, 11 Dec 2020](https://www.mako.co.il/news-money/2020_q4/Article-606a4cced974671026.htm)
- **[Report] JDC "Digital Accessibility Index for Ages 65+" (undated, ynet Global).**
  - The first index of how well the websites of major Israeli banks, insurers and health funds serve older adults.
  - Developed by Dr. Michal Halperin-Ben Zvi (JDC), with Internet Society Israel and the University of Haifa Law, Technology and Cyber Clinic.
  - It tests whether users can find information, read text, understand instructions, recover from errors and finish without help.
  - It found "notable gaps across industries, especially in font size, readability, and graphic design that distracts users or makes navigation harder".
  - The number of sites and the scores were not given.
  - — [ynetnews, "Designing tech for the people most often left behind"](https://www.ynetnews.com/tech-and-digital/article/byofgoyrgg)
- **[Report] JDC with Clalit and Clalit Mushlam: "Senior First" redesign of the online claims and reimbursement flow.**
  - Online submissions by users 65+ rose 18%; fax submissions fell 57%; postal submissions fell 35%.
  - A user quoted (in English translation): "I no longer need any help; everything simply works."
  - — [ynetnews](https://www.ynetnews.com/tech-and-digital/article/byofgoyrgg)
  - A University of Haifa presentation (June 2025) reports the 18% rise as measured over two months. — [CRSA Haifa PDF](https://crsa.haifa.ac.il/wp-content/uploads/2025/06/קידום-סביבות-דיגיטליות-ידידותיות-גיל.pdf). Search summary only; the PDF is images.
- **[Report] JDC LOG IN guide on digital tools for 65+.** Over 80% own digital devices, but more than 40% of those do not use most of the opportunities available to them. — [thejoint.org.il](https://www.thejoint.org.il/wp-content/uploads/2021/10/login.pdf). Search summary only.
- **[News] Banks set up older-customer service staff.** Banks are preparing older service representatives to talk with customers their own age who avoid the bank's site and app. — [Makor Rishon](https://www.makorrishon.co.il/economy/187191/). Search summary only; date not seen. The article's figure that "about 53% of about a million 65+ use a PC" is undated and unverified.
- **[Survey] Uptake by sector, CBS 2025.** Health funds 56% > banking 48% > government 36% > bill payment 34% of all people aged 65+. — [Bizportal, Nov 2026](https://www.bizportal.co.il/general/news/article/20046904)
- **[News] Most Israeli sites do not meet the regulations.** Maariv (2019) said most Israeli websites do not meet the accessibility regulations. This rests on a vendor's company data, not an independent study. — [Maariv, 6 Jun 2019](https://www.maariv.co.il/business/tech/article-702505)

### Inferences
- **Priority sectors.** Health funds (highest 65+ use, repeatedly flagged for contrast and navigation), banks and insurers (JDC index: font size and readability), and government services (lowest 65+ uptake, 36%). These are the best first demo targets.
- **Problems that recur across sources.** Low contrast, small text, distracting graphics, and pop-up or chat windows covering content. These match what a client-side page modifier can change: color, size, hiding or pinning elements, and simplifying layout.
- **Design over training.** The Clalit result shows that redesigning a flow for older users changes behavior measurably. A user-side "simplify this flow" ability fits this evidence.

### Gaps
- I found no Hebrew first-person quotes from low-vision or older users about Shufersal, Rami Levy, Israel Railways, El Al, Ynet, Walla, banks or National Insurance. Facebook groups and Hebrew forums were not searchable in this session.
- I found no JDC index scores per site, and no publication date for the index.
- I found no low-vision-specific Israeli survey of website difficulty (magnification, contrast).
- A February 2018 National Insurance "Gil Hadash" newsletter reportedly contains a reader saying the font is too small. That was about print, and only a search summary. — [btl.gov.il PDF](https://www.btl.gov.il/Publications/GilHadash/Documents/gilHadash26.pdf)

## Q3. What Israeli users think of site accessibility menus (EqualWeb/Nagich, accessiBe, UserWay, Equally), and whether low-vision users use contrast and text-size features

### Takeaway
No Israeli user study or survey on accessibility menus, and no Hebrew first-person complaints, was found in this session. What could be established:
- Which overlay major Israeli sites load. In my direct HTML check, Walla and Meuhedet load Nagich (נגיש בקליק, EqualWeb's Israeli brand), Ynet loads Equally AI's widget, and Leumi and Rami Levy load their own toolbars or read modes.
- Site statements advertise up to about 200% enlargement, which repeats browser zoom.
Whether Israeli low-vision users actually use the menus is unknown.

### Cited Findings
- **[Direct check] 14 Dec 2026 (homepage HTML fetched with a desktop Chrome user-agent; initial HTML only, so scripts injected later by tag managers would be missed).**
  - **walla.co.il:** loads `https://js.nagich.co.il/` and `https://access.nagich.co.il/` (Nagich/EqualWeb), plus a "תפריט נגישות" string.
  - **meuhedet.co.il** (health fund): loads `js.nagich.co.il`, `access.nagich.co.il` and `enterprise.nagich.co.il/custom-button.taf`.
  - **ynet.co.il:** loads `https://widget.prod.equally.ai/equally-widget.min.js` (Equally AI, which AudioEye acquired per the earlier note). The page also contains a `userwayAccessibilityIcon` string.
  - **leumi.co.il:** loads `/themes/custom/leumi/js/components/civic-accessibility-toolbar.js` (a site-hosted toolbar).
  - **rami-levy.co.il:** has its own `rl-read-mode` CSS and "תפריט נגישות" / "אפשרויות נגישות" strings. Inside that read mode, `h6` is set to `font-size:11px` and `h5` to `13px`, and tooltips use `.rl-tooltip-tiny{font-size:11px}`.
  - **shufersal.co.il/online:** a `#accessibility-menu` anchor and five "תפריט נגישות" strings.
  - **iec.co.il:** loads `./assets/js/botica-a11y.js`.
  - **zap.co.il:** a `#accessibilityButton` anchor.
  - **No third-party overlay string** in the initial HTML of bankhapoalim.co.il, mizrahi-tefahot.co.il, clalit.co.il, maccabi4u.co.il (which loads `/Style/Css/Accessabilty.min.css`), btl.gov.il, mako.co.il or elal.com.
  - **Blocked:** gov.il, rail.co.il and ksp.co.il returned HTTP 403 to the script.
- **[Docs] National Insurance's own "more accessible mode" toggle.** btl.gov.il pages carry a built-in "הפעל מצב נגיש יותר" ("turn on a more accessible mode") link rather than a third-party menu. — [btl.gov.il](https://www.btl.gov.il/LandingPages/pages/default.aspx). Search-result titles.
- **[Docs] Bar-Ilan University.** Runs the Nagish BeClick plugin; consulting and testing were done by A-2-Z. — [biu.ac.il](https://www.biu.ac.il/en/node/1282). Search summary only.
- **[Docs] Accessibility statements on sites using EqualWeb-type menus.** They list font enlargement, contrast changes and enlarged cursors, and one says the menu enlarges the display to about 200%. — search summary only; the specific site was not identified.
- **[Docs] Hebrew WordPress menus.**
  - Clearweb's toolbar has a "Low vision" preset, and its vendor says the widget "does not fix underlying code, contrast, or structural accessibility issues". — [WordPress.org](https://wordpress.org/plugins/clearweb-accessibility-add-on/)
  - "Oversight Accessibility" says it targets IS 5568 Part 1 (WCAG 2.0 AA) with font-size and contrast toolbars. — [WordPress.org](https://wordpress.org/plugins/oversight-accessibility/?output_format=md). Search summary only.
- **[Study, non-Israeli context, from the earlier note]** In ASSETS 2024, some blind and low-vision participants got minor benefit from overlay font-size and contrast controls, but 42% abandoned sites with overlays. — see the earlier note. No Israeli replication was found.

### Inferences
- **Fragmented controls.** Overlays on Israeli sites are fragmented: Nagich on Walla and Meuhedet, Equally on Ynet, in-house tools at Leumi, Rami Levy and National Insurance. A low-vision user who wants the same contrast and size everywhere meets a different menu, with different presets and placement, on each site, and nothing carries across sites. A user-side extension that applies one preference profile on every site is the clearest difference from overlays.
- **The menus' own design can be small.** Rami Levy's own read mode setting `h6` to 11px suggests the menus are not themselves designed around low-vision text sizes. This needs checking by hand.
- **Unknown risk of conflict.** A user-side extension changing the page could conflict with an overlay that also rewrites styles, such as two contrast modes stacking. That is untested.

### Gaps
- I found no survey of Israeli low-vision or older users on whether they use menu contrast and size features, and no Hebrew complaints about menus in news or forums. Searches returned only vendor and developer pages, and the search budget ran out before searching Facebook-group coverage or Access Israel commentary.
- Static HTML cannot show which overlay is injected later. A browser check is needed for Bank Hapoalim, Clalit, Maccabi, El Al, gov.il and Israel Railways.

## Q4. Hebrew typography and low vision (confusable letters, small default sizes, thin fonts, niqqud, line height)

### Takeaway
No study of Hebrew legibility for low-vision or older readers was found. There is also no Hebrew MNREAD reading chart, although Persian, Turkish, Greek and Korean versions exist. Related evidence:
- Hebrew and Latin letters carry identifying information in different vertical parts (normal-vision study).
- Hebrew glyphs are often drawn smaller than Latin glyphs at the same `font-size`, which font-size tools tuned for Latin do not correct.
- W3C's Hebrew gap analysis records no gap for glyph size, niqqud line height or numbers. It does record a letter-spacing gap and gaps in diacritic highlighting.

### Cited Findings
- **[Study] Shimron and Navon (normal readers; year not confirmed, about 1980, Visible Language).** Removing the top strip of the text impaired English reading more, and the reverse held for Hebrew. Information is distributed along the vertical axis differently in Roman and Hebrew letters. — [Visible Language archive](https://journals.uc.edu/index.php/vl/issue/download/349/154). Search summary only; the participant count was not seen.
- **[Study] Arabic letter similarity matrix (2020; ratings from 125 participants).** This is the closest published template for a Hebrew letter-confusability matrix. No Hebrew matrix was found. — [Behavior Research Methods, s13428-020-01353-z](https://link.springer.com/content/pdf/10.3758/s13428-020-01353-z.pdf). Search summary only.
- **[Forum] Hebrew glyphs drawn smaller than Latin in the same font.**
  - OpenOffice issue 19012: "numbers and letters not in the same size". The Hebrew glyphs in DejaVu Sans are smaller than the Latin ones, while Aharoni CLM matches. — [Apache OOo Bugzilla](https://bz.apache.org/ooo/show_bug.cgi?id=19012). Search summary only; one reporter.
  - A Stack Overflow question reports a Hebrew web font whose characters look "noticeably smaller" than the Latin font's, and asks how to scale Latin separately. — [Stack Overflow mirror](https://kiwix.lema.org/stackoverflow.com_en_all_2023-11/questions/58578460/making-a-latin-font-smaller-than-hebrew-unicode-range). Search summary only; one asker.
- **[Forum] Per-language font-size fix for Arabic and Persian.** Mozilla's Pontoon fixed a similar problem for Arabic and Persian by raising font-size per language. — [Bugzilla 1351813](https://bugzilla.mozilla.org/show_bug.cgi?id=1351813). Search summary only.
- **[Forum] W3C CSS discussion (Chris Lilley, Feb 2021).** `font-size-adjust` was designed for Latin, and also works for Cyrillic and Greek. — [public-css-archive](https://lists.w3.org/Archives/Public/public-css-archive/2021Feb/0400.html). Search summary only.
- **[Docs] W3C Hebrew Gap Analysis (Group Draft Note, 7 Aug 2023).** Gaps recorded:
  - #16 highlighting diacritics: "modern browsers either ignore this formatting or show it incorrectly".
  - #19 letter-spacing: "browsers that apply letter-spacing do so by adding a space after every letter".
  - #25 isolating formatting characters lacking.
  - #26 logical CSS shorthands needed.
  - #30 `:dir()` lacks wide support.
  - #15 and #18 quotation marks.
  - No gap entry for glyph size relative to Latin, niqqud line height or clipping, numbers, phone numbers, currency, dates, justification, or form-field direction. Those sections only pose questions.
  - — [W3C hebr-gap 2023](https://www.w3.org/TR/2023/DNOTE-hebr-gap-20230807)
- **[Docs] W3C Hebrew Layout Requirements (2024 Draft Note)** exists as the reference for Hebrew typography on the web. Not read in detail. — [W3C hebr-lreq 2024](https://www.w3.org/TR/2024/DNOTE-hebr-lreq-20240709)
- **[Study] Beier and Oderkerk ("The effect of age and font on reading ability", Visible Language; Latin script).** Older readers are more sensitive to font legibility differences than younger readers at small sizes. — [journals.uc.edu](https://journals.uc.edu/index.php/vl/article/view/4654). Search summary only. No Hebrew equivalent was found.
- **[Docs] Hebrew typography bibliography.** Tel Aviv University (Sivan Toledo's site) hosts a Hebrew typography bibliography that lists readability and legibility articles. Specific entries were not retrieved. — [m.tau.ac.il](https://m.tau.ac.il/~stoledo/fonts/newbib.pdf). Search summary only.
- **[Study] MNREAD versions.** Validated versions exist for Persian, Turkish, Greek (MNREAD-GR) and Korean (2024). No Hebrew version was found. — [Kim et al., Sci Rep 2024](https://www.nature.com/articles/s41598-024-57717-4.pdf); [Labiris et al., Eye and Vision 2020](https://eandv.biomedcentral.com/track/pdf/10.1186/s40662-020-00216-0). Search summary only.

### Inferences
- **Hebrew text renders small at "normal" sizes.** Because Hebrew glyphs are often drawn smaller than Latin at the same nominal size, and many Israeli sites use 12–14px body text (see the Q8 direct checks), Hebrew text at a "normal" CSS size is probably visually smaller than English at the same size. A tool should scale Hebrew by measured glyph height, not by CSS px. This is an inference: no measurement was found.
- **Plausible confusable pairs.** Because Hebrew letters differ mainly in small features (a corner versus a curve, a gap, a short stroke), the pairs ד/ר, ה/ח/ת, ו/ז/ן and ב/כ are plausibly confused under blur. Bolder weight, more size and wider spacing are the likely countermeasures. This is an inference from letter structure and from the Latin bold-legibility literature; no Hebrew test was found.
- **Letter-spacing caveat.** Applying letter spacing to Hebrew, which low-vision users often want (WCAG 1.4.12), adds a trailing space in browsers (W3C gap #19). A spacing change should be tested visually on Hebrew.

### Gaps
- No study was found of Hebrew letter confusability, of Hebrew font legibility for low vision or older readers, of niqqud and low vision, or of the best Hebrew line height.
- No survey was found of default Hebrew body-text sizes or font weights across Israeli sites.
- The Shimron and Navon year and sample are not confirmed.

## Q5. How tools behave with RTL and Hebrew (Dark Reader, Chrome Reading mode, Edge Immersive Reader, Safari Reader, Firefox Reader View, ZoomText, Windows Magnifier, Hebrew TTS)

### Takeaway
- **Color tools (Dark Reader)** have no RTL-specific bugs on record and ship a Hebrew interface.
- **Reader modes** are where Hebrew breaks.
  - Firefox's Readability once ignored RTL. It now infers direction from the title or ancestors, but still flips whole pages to RTL from a Hebrew or Arabic title fragment (an open bug).
  - An open October 2026 pull request shows Readability's title matching never worked for Hebrew, because the tokenizer is ASCII-only.
- **Read aloud.** Edge Immersive Reader reads Hebrew aloud, with line focus and translation, but has no syllables, parts of speech or picture dictionary for Hebrew. Chrome Reading mode offers font, spacing and color controls and auto-downloads voices for the page language; its Hebrew voice support on desktop was not confirmed.
- **Magnifiers.** No documentation was found on whether ZoomText or Windows Magnifier follow right-to-left text.

### Cited Findings
**Dark Reader**
- **[Forum] Dark Reader GitHub issue search, 14 Dec 2026, GitHub API.**
  - `rtl`: 4 results, none an RTL rendering bug (Salesforce #12578, Translations #559, iherb #14100, Arch Wiki #3547).
  - `hebrew`: 4 results: Translations #559; PR #9808 "Fixed Hebrew Language" (2022, changes only `src/_locales/he.config`; its author says they have used Dark Reader for 3+ years and pay for the iOS app); PR #2346 "Create language he.config" (2020); a font-files PR.
  - — [darkreader issues](https://github.com/darkreader/darkreader/issues?q=rtl); [PR #9808](https://github.com/darkreader/darkreader/pull/9808)

**Firefox Reader View (Mozilla Readability)**
- **[Forum] Bugzilla 1081742, "Reader mode doesn't support RTL/bidi text".** Fixed in Firefox 38. — [Bugzilla 1081742](https://bugzilla.mozilla.org/show_bug.cgi?id=1081742). Search summary only.
- **[Forum] Readability PR #258 (2015).** "set direction to rtl in RTL articles… if the title of the page is written in an RTL language".
- **[Forum] Readability PR #320 (2016).** "Find out text direction from ancestors of final candidate".
- — [PR #258](https://github.com/mozilla/readability/pull/258); [PR #320](https://github.com/mozilla/readability/pull/320)
- **[Forum] Bugzilla 1607042, "readability switches entire text to RTL when title contains some RTL text" (Toolkit/Reader Mode; UNCONFIRMED; opened about 6 years ago, last touched about 4 years ago; one reporter, Firefox for Android 68).**
  - An English article whose title contains Arabic renders entirely RTL.
  - The reporter asks for per-paragraph direction from the dominant script.
  - — [Bugzilla 1607042](https://bugzilla.mozilla.org/show_bug.cgi?id=1607042)
- **[Forum] Readability PR #1034 (open, 8 Oct 2026).**
  - `REGEXPS.tokenize` was `/\W+/g`. "`\W` is ASCII-only, so every non-ASCII letter counts as a separator… for titles in Cyrillic, CJK, Arabic, Hebrew".
  - "On non-Latin pages the duplicate title heading was never removed and the JSON-LD title disambiguation could not work."
  - The PR's test table shows the Hebrew example "שועל חום מהיר" heading **kept** before the fix.
  - The fix keeps combining marks, including "Hebrew niqqud", inside words.
  - — [mozilla/readability PR #1034](https://github.com/mozilla/readability/pull/1034)

**Chrome Reading mode**
- **[Docs] Google Chrome Help.**
  - Users can "Select alternate typeface and font size" and "Choose color theme", and adjust line height and letter spacing (line and letter spacing are computer-only).
  - "Reading mode automatically downloads Google natural voices for your current language." "If download fails, the system voice for your language will be used instead."
  - No mention of right-to-left.
  - — [Chrome Help 14218344](https://support.google.com/chrome/answer/14218344?hl=en)
- **[Docs] Android "Listen to this page".** Hebrew is listed among the supported languages. — [Chrome Help 14768725](https://support.google.com/chrome/answer/14768725). Search summary only.
- **[News] Chrome Canary testing.** Read aloud is testing automatic voice selection by page language and on-demand language downloads. — [Windows Report](https://windowsreport.com/chrome-reading-mode-improves-read-aloud-with-two-new-features/). Search summary only; date not seen.

**Edge Immersive Reader**
- **[Docs] Microsoft support, "Languages and products supported by Immersive Reader", Hebrew row for Edge.**
  - Read Aloud / text-to-speech (web and PDF): Yes. Translation: Yes. Line Focus: Yes.
  - Syllables: No. Parts of Speech: No. Picture Dictionary: No.
  - Other Microsoft products support Hebrew syllables but not parts of speech.
  - Column mapping as read by the fetch tool; worth a manual re-check.
  - — [Microsoft Support](https://support.microsoft.com/en-us/topic/47f298d6-d92c-4c35-8586-5eb81e32a76e)
- **[Forum] Azure Hebrew neural voices.** `he-IL-HilaNeural` and `he-IL-AvriNeural` exist. — [Microsoft Q&A](https://learn.microsoft.com/en-us/answers/a/12407670). The answer is marked AI-generated, so treat it as a lead only.

**ZoomText**
- **[Docs, third party] Hebrew speech only.** Hebrew is listed among synthesizer languages for JAWS, ZoomText and Fusion (speech, not magnification). — [SAST Ltd. knowledge base](https://sastltd.zohodesk.eu/portal/en/kb/articles/freedom-scientific-blv-software-product-synthesiser-languages-list). Search summary only.
- No source found on whether ZoomText's focus or caret tracking follows RTL text.

**Workaround extensions**
- **[Docs] Hebrew-specific RTL fix extensions** exist: "RTL Helper" and "RTL Smart Fix" (Firefox), "Hebrew RTL" (Chrome), "hebrew reddit rtl fix", "Claude RTL fix". They show that mainstream web apps often lay out Hebrew text left-to-right. — [AMO RTL Smart Fix](https://addons.mozilla.org/firefox/addon/rtl-smart-fix/); [Chrome Hebrew RTL](https://chromewebstore.google.com/detail/hebrew-rtl/lonhccpbgfdjdehabhjlfccagdjjkned); [AMO hebrew reddit rtl fix](https://addons.mozilla.org/en-GB/firefox/addon/hebrew-reddit-rtl-fix)

### Inferences
- **Color and contrast changes are safe on RTL pages.** Dark Reader's clean record suggests that changing colors does not depend on text direction.
- **Layout and extraction are risky on Hebrew pages.** Reader modes and anything that rebuilds the page (simplified views, summaries, reflow) are where Hebrew breaks:
  - direction guessed from the title;
  - ASCII-only text heuristics;
  - mixed-direction paragraphs.
  - A programmer agent that rebuilds page structure should set `dir` per block, use `unicode-bidi: isolate` for embedded LTR runs, and never apply ASCII-only text heuristics.
- **Hebrew read-aloud is available but thinner.** Read-aloud in Edge works for Hebrew, but Hebrew lacks the reading aids English gets. For older Hebrew readers, the realistic help is size, spacing, contrast, line focus and TTS, not syllable splitting.

### Gaps
- Safari Reader's handling of Hebrew and RTL was not researched; no source was found.
- No documentation or bug reports were found on Windows Magnifier, macOS Zoom or ZoomText following the caret or focus in RTL text.
- The Chromium issue tracker was not searchable here. Chrome Reading mode's handling of Hebrew pages, and Hebrew natural-voice availability on desktop, remain unverified.
- No Hebrew forum posts (such as the Fxp or Tapuz communities) on reader-mode or dark-mode bugs were found.

## Q6. Mixed Hebrew/English/number (bidi) problems that matter to low-vision users (prices, dates, phone numbers)

### Takeaway
The mechanism is well documented: weak-direction characters (digits, ₪, %, "-", "/", "+") next to RTL text get reordered unless the page isolates them. The usual symptoms are reversed phone numbers, a currency sign on the wrong side, and mis-ordered date ranges. No Israeli user research or W3C gap entry measures how often this happens or what it costs low-vision users.

### Cited Findings
- **[Docs] W3C Internationalization.** Use inline bidi markup and isolation (`dir`, `<bdi>`, `unicode-bidi: isolate`) for embedded opposite-direction text. — [W3C "Inline markup and bidirectional text in HTML"](https://w3.org/International/articles/inline-bidi-markup/index.en.html); [W3C "Strings and bidi"](https://www.w3.org/International/articles/strings-and-bidi/)
- **[Docs] Hebrew RTL best-practices guide.** A number immediately followed by a sign, currency or second number can flip. Phone numbers, credit-card numbers and code "must remain LTR even inside RTL containers". Pages should start with `<html lang="he" dir="rtl">`. — [skills.sh hebrew-rtl-best-practices](https://skills.sh/skills-il/localization/hebrew-rtl-best-practices). Search summary only; a community guide.
- **[Forum] Shopify Community: "Why are phone numbers inverted during RTL language checkout?"** The phone input renders RTL even when the checkout is set LTR. — [Shopify Community](https://community.shopify.com/t/why-are-phone-numbers-inverted-during-rtl-language-checkout/185982). Search summary only; the count of participants was not seen.
- **[Docs] W3C Hebrew Gap Analysis (2023).** Records no browser gap for numbers, phone numbers, currency or dates; those sections only pose questions. Only #25 (isolating formatting characters lacking) concerns bidi controls. — [W3C hebr-gap 2023](https://www.w3.org/TR/2023/DNOTE-hebr-gap-20230807)
- **[Forum] Mixed-script direction guessing.** Firefox Bugzilla 1607042 shows that whole-page direction guessing fails on mixed-script content (see Q5). — [Bugzilla 1607042](https://bugzilla.mozilla.org/show_bug.cgi?id=1607042)

### Inferences
- **Why bidi errors hurt low-vision users more.** Under 200–400% zoom or a magnifier, a user sees a few characters at a time. A reordered phone number such as "03-1234567", a price such as "₪ 49.90", or a date range such as "12/01–15/01" may not look wrong locally, so errors are less likely to be noticed than at normal size. This is an inference; no study was found.
- **Read-aloud makes it worse.** If the visual order is wrong but the underlying string is right, or the reverse, read-aloud and the screen will disagree.
- **Rule for an AI page modifier.** When it enlarges or reflows prices, phone numbers, flight times or dates, it should wrap each in an LTR isolate and keep it atomic, unbreakable at line ends. A validator should check that the visible order of digits matches the DOM string.

### Gaps
- No Israeli data on how often prices, dates or phone numbers render wrong on major Israeli sites.
- No study of bidi errors and low-vision users.

## Q7. Israeli research 2023–2026 on low vision, older adults or color blindness and the web

### Takeaway
Israeli academic output found in this session is:
- epidemiology of color vision deficiency (Tel Aviv University and IDF, BJO 2025; IDF, Haifa and Technion, Graefe's 2022);
- older-adult digital-inclusion work led by JDC with the University of Haifa (the 65+ index and the Clalit redesign);
- a University of Haifa qualitative study of older adults and technology (JMIR 2025, 20 older adults).
No Israeli HCI study of low-vision or color-blind web use was found from Hebrew University, Technion, Tel Aviv University, Bar-Ilan, Ariel or Reichman.

### Cited Findings
- **[Study] Barayev et al. 2025, BJO.** Color vision deficiency in 916,388 recruits (Tel Aviv University faculty of medicine). — see Q1; [PubMed 39532511](https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id=39532511&rettype=abstract&retmode=text)
- **[Study] Machluf et al. 2022, Graefe's.** 53,895 conscripts (IDF, University of Haifa's Shamir Research Institute, Technion). — [PubMed 34669027](https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id=34669027&rettype=abstract&retmode=text)
- **[Report] JDC Digital Accessibility Index for Ages 65+.** With Internet Society Israel and the University of Haifa Law, Technology and Cyber Clinic (led by Kamil Salameh); about bank, insurer and health-fund websites. — [ynetnews](https://www.ynetnews.com/tech-and-digital/article/byofgoyrgg)
- **[Study] University of Haifa, JMIR 2025 (e72716).** Qualitative study of 20 independent older adults, plus family members and health professionals. Older adults described significant emotional challenges navigating technology. — [JMIR 2025](https://www.jmir.org/2025/1/e72716). Search summary only.
- **[Study] "Age Inclusive Digital Platforms" (Royal College of Art research repository).** Users aged 65–85 with low-to-medium digital literacy, plus 20 interviews with Hebrew-speaking UX professionals and academics. It reports the principles starting to appear in Israeli government and municipal digital services. — [RCA Research Online](https://researchonline.rca.ac.uk/5207/1/Age%20Inclusive%20Digital%20Platforms.pdf). Search summary only; year and institution not confirmed.
- **[Study] University of Haifa CRSA presentation, June 2025, "קידום סביבות דיגיטליות ידידותיות גיל" ("Promoting age-friendly digital environments").** — [crsa.haifa.ac.il](https://crsa.haifa.ac.il/wp-content/uploads/2025/06/קידום-סביבות-דיגיטליות-ידידותיות-גיל.pdf). The PDF is images; only the 18% claims figure was surfaced, by search summary.
- **[Report] State Comptroller special report on preparing for population ageing (2026).**
  - Survey of 403 people aged 60–75, run August–September 2025 through online panels.
  - 51% had not been exposed to information on volunteering after retirement, and 92% of those exposed reported medium or greater difficulty with it.
  - This concerns information access, not vision.
  - — [mevaker.gov.il docx](https://library.mevaker.gov.il/sites/DigitalLibrary/Documents/2026/Population-Aging/2026-Population-Aging-104.docx). Text extracted directly.

### Inferences
- The academic gap is real. No Israeli study tests low-vision or color-blind users on Hebrew websites. A startup pilot with Israeli low-vision users (for example through Migdal Or or the Center for the Blind) would produce first-of-kind Hebrew evidence.

### Gaps
- Targeted searches of Hebrew University, Technion, Tel Aviv University HCI, Bar-Ilan, Ariel and Reichman were not completed because the search budget ran out.
- No research found from Migdal Or (מגדלור) or the Center for the Blind (המרכז לעיוור) on web or low-vision technology.

## Q8. Candidate Israeli sites where low-vision or color-blind problems can probably be seen (all "to verify by hand")

### Takeaway
The strongest candidates combine high use by older adults with problems already documented by audits:
- health-fund personal areas (contrast, 2020);
- bank, insurer and health-fund sites (font size and readability, JDC index);
- government portals (all audited sites had defects, 2023).

My static-HTML check added specific suspects:
- many fixed or sticky elements (Rami Levy, Isracard);
- 9–13px inline font sizes (Rami Levy, Isracard, Bank Hapoalim);
- chat widgets (Bezeq's Glassix WhatsApp widget; IEC's Botica);
- overlay menus (Walla, Meuhedet, Ynet).

Color-only signals (calendars, seat maps, delivery slots) are suspected from the type of page, not observed.

### Cited Findings
Static HTML of 14 Dec 2026 is only a first signal: most CSS sits in external files and many sites render client-side, so zero counts mean "not seen", not "absent". Contrast ratios were computed by me with the WCAG formula.

| Site | Suspected low-vision / color-blind problem | Evidence so far | Status |
|---|---|---|---|
| clalit.co.il (personal area, appointment booking) | Low contrast in personal area; small fonts; color-coded appointment availability calendar (suspected) | [News] N12 2020 contrast problems in HMO personal areas ([mako](https://www.mako.co.il/news-money/2020_q4/Article-606a4cced974671026.htm)); [Report] JDC index: font size and readability gaps in HMO sites ([ynetnews](https://www.ynetnews.com/tech-and-digital/article/byofgoyrgg)); [Direct check] no overlay string in initial HTML | To verify by hand |
| maccabi4u.co.il | Contrast in personal area; appointment calendar colors (suspected) | N12 2020 (same); [Direct check] loads `/Style/Css/Accessabilty.min.css` | To verify by hand |
| meuhedet.co.il | Nagich overlay plus sticky header at 200–400% zoom (suspected); personal-area contrast | N12 2020; [Direct check] loads Nagich (`js.nagich.co.il`); homepage HTML only 14 KB, so client-rendered | To verify by hand |
| leumit.co.il | Form navigation order; banner (2020) | N12 2020 (Leumit disputed some findings); [Direct check] `/heb/` returned 404 | To verify by hand |
| bankhapoalim.co.il | Small text; disabled buttons indistinguishable at low vision | [Direct check] inline MUI CSS has 24 `font-size` declarations at 9–11px (for example `.circle{…font-size:11px}` on skip-link and menu-button variants) and 22 light-grey colors, including disabled `color:#aaa` on `#e5e5e5` (≈1.8:1; disabled controls are exempt from WCAG contrast but hard to tell apart); JDC index flags bank sites | To verify by hand |
| leumi.co.il | Site's own toolbar; check that its presets actually reach 200% without overlap | [Direct check] loads `civic-accessibility-toolbar.js` | To verify by hand |
| rami-levy.co.il (online store) | Sticky headers and cart bars covering content at zoom; tiny tooltips; color-coded delivery-slot picker and promotion badges (suspected) | [Direct check] 28 inline `position:fixed/sticky`; 34 inline 12–13px and 7 inline 11px font sizes (`.rl-tooltip-tiny{font-size:11px}`); its own `rl-read-mode` sets `h6` 11px and `h5` 13px; `#999` dropdown arrows | To verify by hand |
| shufersal.co.il/online | Busy product grid; delivery-window picker likely using color for availability (suspected); cookie and promo pop-ups | [Direct check] page has a `#accessibility-menu` anchor and 3 cookie-related strings; 850 KB homepage HTML | To verify by hand |
| ynet.co.il | Dense news homepage with ads and sticky video or player; small grey timestamps (suspected); overlay widget | [Direct check] loads Equally AI widget; `userwayAccessibilityIcon` string; 5 inline fixed/sticky; 8 cookie or consent strings | To verify by hand |
| walla.co.il | Busy homepage; Nagich overlay; sticky header at zoom (suspected) | [Direct check] loads Nagich (`js.nagich.co.il`, `access.nagich.co.il`) | To verify by hand |
| haaretz.co.il | Paywall and consent overlays at zoom (suspected) | [Direct check] 18 cookie or consent strings, 10 chat-vendor strings, a "תפריט נגישות" string | To verify by hand |
| isracard.co.il | Wix Studio site with many fixed elements; small text | [Direct check] 38 inline fixed/sticky; 9 inline 9–11px and 16 inline 12–13px font sizes | To verify by hand |
| bezeq.co.il | Floating WhatsApp/chat bubble covering content at high zoom on mobile and tablet | [Direct check] Glassix WhatsApp widget (`cdn.glassix.com/clients/whatsapp.widget.1.2.min.js`) loaded when `isMobileOrTablet()` | To verify by hand |
| iec.co.il (Israel Electric) | Chatbot or accessibility script overlaying content; consumption charts by color (suspected) | [Direct check] loads `botica-a11y.js` | To verify by hand |
| btl.gov.il (National Insurance) | Its own "more accessible mode"; check whether forms and PDFs survive zoom | [Direct check] has its own toggle and an accessibility statement (`NegishutHatzara.aspx`); N12 2020 rated it among the best | To verify by hand |
| gov.il (services, queue booking) | Appointment and queue calendars; light-blue links (suspected) | [Report] Comptroller 2023: all 15 audited government sites had inaccessible items ([Maariv](https://www.maariv.co.il/business/tech/Article-1006912)); [Direct check] HTTP 403 to script | To verify by hand |
| oref.org.il (Home Front Command) | Whole sections lacked contrast (2020; said to be fixed); critical in emergencies | N12 2020 | To verify by hand |
| mdais.org (Magen David Adom) | Auto-opening chat covering half the screen (2020) | N12 2020 | To verify by hand |
| tel-aviv.gov.il | Light-blue text and unclear focus (2020) | N12 2020 | To verify by hand |
| rail.co.il (Israel Railways) | Trip planner: delays, cancellations or crowding possibly shown by color alone; small time tables (suspected) | [Direct check] HTTP 403 (bot protection) | To verify by hand |
| elal.com | Seat map using color for available, occupied and paid seats; fare calendar color-coded by price (suspected) | [Direct check] 60 KB client-rendered shell; 3 light-grey inline colors | To verify by hand |
| zap.co.il | Price-comparison tables with small grey text and color-coded store ratings (suspected) | [Direct check] `#accessibilityButton`; 7 inline fixed/sticky; 3 inline 12–13px | To verify by hand |

### Inferences
- **Best demo targets.** For a demo, the most persuasive pairs are probably:
  - **Low vision:** a health-fund appointment flow (Clalit, Maccabi or Meuhedet) at 300% zoom with a sticky header plus chat bubble, and Rami Levy or Shufersal checkout with tiny text and fixed cart bars.
  - **Color blindness:** a color-coded calendar or seat map (a gov.il queue, El Al seats, a supermarket delivery slot), where the extension adds text or pattern labels to color-only states.
- **Run the in-house modes too.** Several big sites ship in-house accessibility modes (National Insurance, Leumi, Rami Levy). The extension should be tested with and without those modes on, to avoid stacked contrast or size changes.

### Gaps
- No live browser rendering was done, so contrast, zoom reflow, color-only status and the presence of chat bubbles are all unverified.
- External CSS files were not analysed.
- gov.il, rail.co.il, ksp.co.il and superpharm.co.il could not be fetched by script.
