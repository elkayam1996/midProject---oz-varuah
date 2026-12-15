# Accessibility overlay widgets and the Israeli web accessibility rules (as of December 2026)

Research date: 2026-12-14. Where a finding came only from a search-engine summary and its page could not be opened, it is marked "(search summary only)". "Overlay" here means a third-party script the website owner installs. It usually adds an "accessibility menu" button and often promises automatic AI repair of the page.

## Q1. What do overlay products (accessiBe, UserWay, AudioEye, EqualWeb, Israeli/Hebrew plugins) offer?

### Takeaway
Overlays sell two things. The first is a visitor-facing menu of display presets and toggles: text size, contrast, readable font, link highlighting, stopping animations, disability "profiles". The second is a background "AI remediation" layer that adds alt text and ARIA and claims WCAG/ADA/IS 5568 compliance. Critics, and the vendors' own fine print, say the menu mostly repeats what browsers and operating systems already do, and that the automatic repair cannot reach full conformance.

### Cited Findings
- **Definition and history.** The Overlay Fact Sheet defines overlays as third-party JavaScript added to a site's front end "to improve accessibility". It traces them from late-1990s text-to-speech add-ons, to later toolbars with font-size and colour controls, to current products that "scan and automatically repair" code on page load. It lists dozens of vendors, including accessiBe, AudioEye, UserWay and EqualWeb, and notes that some products are white-labelled. — [Overlay Fact Sheet](https://overlayfactsheet.com/en/)
- **accessiBe accessWidget profiles (vendor page, read Dec 2026).**
  - Seizure Safe ("freeze moving elements, GIFs, and animations").
  - Vision Impaired ("adjust text size, color contrast, and UI elements").
  - ADHD Friendly.
  - Cognitive Disability (highlighting, plain-language summaries).
  - Keyboard Navigation.
  - "Screen Reader" (adds ARIA attributes and alt text).
  - Older Adults.
  - Newer: a conversational "AI assistant" that adjusts the page, summarizes content or guides navigation. It is gated to higher-priced plans.
  - — [accessiBe accessWidget page](https://accessibe.com/accesswidget)
- **accessiBe's AI claims.** The AI "creates accurate and concise image descriptions for alt text", uses machine learning to label complex page structures, and rescans every 24 hours. The page is inconsistent about the standard: it says it remediates to "WCAG 2.2 Level AA" in one place and "WCAG 2.1 AA for ADA compliance" in the FAQ. The FAQ admits it "cannot fix" video captions or PDFs. It promises to help "mitigate legal risk". — [accessiBe accessWidget page](https://accessibe.com/accesswidget)
- **accessiBe's IS 5568 marketing page.** It says accessWidget "continuously monitors your website and remediates WCAG failures", covering contrast, keyboard navigation, screen-reader compatibility and ARIA, "every 24 hours". It says IS 5568 "is based on WCAG 2.0" and that plaintiffs can claim up to NIS 50,000 without proving damage. It disclaims that it "should not be deemed as legal advice". — [accessiBe IS 5568 page](https://accessibe.com/compliance/is-5568)
- **Hebrew-first WordPress menu plugins.**
  - Clearweb Accessibility Add-on: a toolbar with presets for low vision, ADHD-friendly reading, reduced motion and high contrast, plus typography controls, with a Hebrew right-to-left interface. Its vendor states the widget does not replace code-level fixes, manual WCAG audits or professional sign-off, and "does not fix underlying code, contrast, or structural accessibility issues". — [Clearweb Accessibility Add-on (WordPress.org)](https://wordpress.org/plugins/clearweb-accessibility-add-on/)
  - Other Hebrew-directory plugins: "נגישות לייט" (Accessibility Light) — [he.wordpress.org](https://he.wordpress.org/plugins/accessibility-light) — and "עוזר נגישות (WAH)", which offers font size, contrast, titles, aria-label tags and image alt text. — [he.wordpress.org](https://he.wordpress.org/plugins/wp-accessibility-helper/) (search summary only for feature lists)
- **Market consolidation.** Equally AI's site announces "Equally AI has been acquired by AudioEye (Nasdaq: AEYE)". — [Equally AI IS 5568 page](https://www.equally.ai/solutions/compliance/is5568) (search result title only)
- **Vendors attacking each other.** EqualWeb's own marketing says many free accessibility tools "interfere with and block blind users' text reader software due to poor development". This is a vendor talking about competitors. — [EqualWeb](https://www.equalweb.com/a/43376/11527/digital_accessibility_equalweb) (search summary only)

### Inferences
- The feature set splits into three parts:
  - Display presets (size, contrast, font, spacing, motion). These mainly serve low vision and cognitive users, and most duplicate browser and OS settings.
  - Automatic semantic repair (alt text, ARIA, labels, structure). This is the only part aimed at blind screen-reader users, and it is where the deception and harm findings concentrate (Q2, Q3).
  - Newer "AI assistant" add-ons that summarize and guide. These now overlap with a user-side AI assistant concept.
- Because the website owner installs the overlay, it exists to manage the owner's compliance and legal risk, not to serve the user. Users cannot choose it, configure it across sites, or turn it off where it harms them. That framing matches the user study in Q2, where participants felt overlays were driven by business and compliance goals.

### Gaps
- I could not find or verify a product marketed as "נגיש בקליק" or "Nagich" (a builtwith.com/nagish.li page appeared in search but was not opened).
- I did not open UserWay's or AudioEye's current feature pages. UserWay's and AudioEye's feature lists above rest on the Overlay Fact Sheet's general description.
- EqualWeb's IS 5568 page returned HTTP 403.

## Q2. Evidence on effectiveness and harm (surveys, studies, organizations, regulators, lawsuits, 2025–2026)

### Takeaway
Every independent line of evidence points the same way: practitioner and user surveys, a peer-reviewed blind/low-vision user study, disability organizations (NFB, EDF), the US FTC, and lawsuit data. Overlays give at most marginal help, often reduce usability for screen-reader users, and do not deliver legal compliance. The FTC finalized a $1M order against accessiBe in April 2025. In March 2026 a US federal court let a customer class action's contract claim against accessiBe proceed.

### Cited Findings

**WebAIM surveys**
- **Practitioner Survey #3 (January 2021, 758 valid responses).** Question: "How would you rate the effectiveness of web accessibility overlays, plugins, or widgets…".
  - All respondents (n=676 answering): Very effective 3.3%, Somewhat 27.8%, Not very 32.0%, Not at all 37.0%. WebAIM: "A strong majority (67%) of respondents rate these tools as not at all or not very effective."
  - Respondents with disabilities: 72% not very or not at all effective; only 2.4% very effective.
  - — [WebAIM Practitioner Survey #3](https://webaim.org/projects/practitionersurvey3/)
- **Screen Reader User Survey #10 (Dec 2023–Jan 2024, 1,539 responses).** No overlay question appeared on the results page. Its ranked "most problematic items":
  1. CAPTCHA
  2. Interactive elements like menus, tabs and dialogs that do not behave as expected
  3. Links or buttons that do not make sense
  4. Screens or parts of screens that change unexpectedly
  5. Lack of keyboard accessibility
  6. Images with missing or improper alt text
  7. Complex or difficult forms
  8. Missing or improper headings
  9. Too many links or navigation items
  10. Complex data tables
  11. Inaccessible or missing search
  12. Lack of skip links
  - — [WebAIM Screen Reader Survey #10](https://webaim.org/projects/screenreadersurvey10/)
- **Screen Reader User Survey #11 (July–Aug 2026, 1,780 valid responses).** "In what ways do you commonly use AI to improve your online experience?"
  - Generate image descriptions / alt text: 60.1%
  - In-depth analysis or description of complex images: 49.7%
  - Guidance in performing an online task: 40.6%
  - Summaries of webpages or documents: 37.1%
  - Text or other alternatives for multimedia: 28.7%
  - Accessibility evaluations of content: 19.5%
  - Audio alternatives of text: 17.9%
  - "Only 8.2% of respondents did not indicate usage of AI in any of these ways."
  - — [WebAIM Screen Reader Survey #11](https://webaim.org/projects/screenreadersurvey11/)

**User studies**
- **Makati, Tigwell and Shinohara, "The Promise and Pitfalls of Web Accessibility Overlays for Blind and Low Vision Users" (ASSETS 2024).** Survey and interviews with blind and low-vision users.
  - "As many as 42%" of survey respondents stopped using sites that had overlays.
  - Of 34 effectiveness ratings: 16 "not at all effective", 8 "not very", 7 "somewhat", 3 "very" (about 71% negative).
  - The most common reason for abandoning a site was that it became less accessible after the overlay was added.
  - Main problems: layout and page navigation (for example, being unable to search page content with a screen reader), slow or buggy pages, and disruptive prompts.
  - Overlays' own screen-reader modes conflicted with users' screen readers.
  - Overlays sometimes blocked essential sites, such as utility providers.
  - Some participants got minor help from font-size and contrast adjustments.
  - Participants felt overlays were driven by business and compliance goals.
  - — [UW CREATE summary of the ASSETS 2024 paper](https://create.uw.edu/accessibility-overlays-can-make-websites-less-accessible)
- **Kubesch (2024 master's thesis, DiVA; listed in the EU AccessibleEU digital library).** A WCAG 2.1 technical assessment plus a user study with 21 participants with permanent visual impairments. Overlays gave "only marginal benefits", sometimes made usability worse, and participants preferred their own assistive technology. — [AccessibleEU digital library entry](https://accessible-eu-centre.ec.europa.eu/content-corner/digital-library/impact-web-accessibility-overlays-usability-and-user-experience-people-permanent-visual-impairments_en)
- **Nielsen Norman Group.** Accessibility widgets "add little value" for users with partial or no vision, and screen-reader users do not find accessibility menus helpful. — [NN/g video "Accessibility Widgets Are Not Enough for Screen-Reader Users"](https://www.nngroup.com/videos/accessibility-widget/) (search summary only)

**Expert and disability-organization positions**
- **Overlay Fact Sheet.**
  - It argues that WCAG conformance means meeting every success criterion, so no overlay "can make a site fully compliant" or eliminate legal risk.
  - Signatories commit not to recommend overlays that market automated compliance, and to call for their removal.
  - It lists 1,048 numbered signatories, undated "as of today" and read Dec 2026. They include WCAG/ARIA/HTML spec editors, accessibility staff at Google, Microsoft, Apple, BBC, Shopify and Dell, JAWS and NVDA contributors, disability lawyers, and many disabled end users. Named signatories include Léonie Watson, Matt King, Karl Groves, Adrian Roselli and Jared Smith (WebAIM).
  - — [Overlay Fact Sheet](https://overlayfactsheet.com/en/)
- **National Federation of the Blind (US), 2021.**
  - The NFB Board revoked accessiBe's sponsorship of the 2021 National Convention on June 22, 2021. It concluded the company "engages in behavior that is harmful to the advancement of blind people in society" and dismisses blind people's concerns. — [NFB sponsorship statement](https://nfb.org/node/14758) (search summary only; nfb.org returned 403 to direct fetch)
  - July 2021: NFB Resolution 2021-17, "Regarding accessiBe's Disrespectful and Misleading Business Practices". NFB filed comments with the FTC on the 2025 accessiBe consent order. — [NFB comments to the FTC](https://nfb.org/node/16050) (search summary only; 403 on fetch)
  - Contemporaneous press: [Forbes coverage via Level Access](https://www.levelaccess.com/news/forbes-largest-u-s-blind-advocacy-group-bans-web-accessibility-overlay-giant-accessibe-from-its-national-convention/)
- **European Disability Forum and IAAP, joint statement (May 2023).**
  - "Overlays do not make the website accessible or compliant with European accessibility legislation. They do not constitute an acceptable alternative or a substitute for fixing the website itself."
  - It flags privacy: detecting assistive technology reveals disability, which is sensitive personal data, especially when users cannot opt out.
  - It says overlays must not "impede access to users' assistive technology, choice of browsers and/or operating system features".
  - It warns that non-specialist site owners are misled into thinking overlays "fix" sites.
  - — [EDF joint statement](https://www.edf-feph.org/publications/joint-statement-on-accessibility-overlays/); [EDF news item](https://www.edf-feph.org/accessibility-overlays-dont-guarantee-compliance-with-european-legislation/)
  - The European Commission reportedly issued its own caution on overlays in December 2023, citing EDF's and users' concerns. — [Fondazione LIA summary](https://www.fondazionelia.org/en/?p=7689) (search summary only; Commission text not read)

**US Federal Trade Commission v. accessiBe (verified on ftc.gov)**
- **Proposed order, January 2025.** The complaint alleged accessiBe (accessiBe Inc. and accessiBe Ltd.) falsely claimed accessWidget "can make any website compliant with Web Content Accessibility Guidelines (WCAG)". It also alleged accessiBe formatted third-party articles and reviews to look independent and did not disclose its material connections to reviewers. — [FTC press release, Jan 2025](https://www.ftc.gov/news-events/news/press-releases/2025/01/ftc-order-requires-online-marketer-pay-1-million-deceptive-claims-its-ai-product-could-make-websites); [TechCrunch, Jan 3 2025](https://techcrunch.com/2025/01/03/ftc-orders-ai-accessibility-startup-accessibe-to-pay-1m-for-misleading-advertising)
- **Final order, April 22, 2025 (Commission vote 3-0).**
  - $1 million payment.
  - Bars claims that its automated products can make any website WCAG-compliant, or keep it compliant over time, without supporting evidence.
  - Bars misrepresenting reviews or endorsers as independent.
  - — [FTC final order press release](https://ftc.gov/news-events/news/press-releases/2025/04/ftc-approves-final-order-requiring-accessibe-pay-1-million)
- The FTC complaint states accessiBe Ltd. was founded in 2018 in Israel. — [FTC complaint PDF](https://ftc.gov/system/files/ftc_gov/pdf/2223156accessibecomplaint.pdf) (search summary only)

**Lawsuits: customers suing the vendor**
- **Parikh v. accessiBe, Inc.** (S.D.N.Y. 1:24-cv-04848, filed June 26, 2024).
  - Plaintiffs: small businesses (Tribeca Skin Center, Dillon Music, Safe Life Defense). They bought accessWidget on promises of WCAG 2.1 AA compliance and ADA-litigation protection, and were then sued anyway.
  - Ruling: Judge P. Kevin Castel, March 31, 2026, on accessiBe's motion to dismiss.
  - Dismissed: warranty, implied contract, NY GBL §349, Magnuson-Moss and negligent misrepresentation claims.
  - Survived: the **breach-of-contract claim based on representations of full WCAG 2.1 AA compliance**. The court held that the roughly $50 liability cap could not shield gross negligence, which was plausibly alleged from **internal testing that found compliance errors on nearly all sites tested**.
  - — [Access*Ability newsletter, Apr 9 2026](https://buttondown.com/access-ability/archive/two-sdny-decisions-in-one-week-show-courts-are); [ClassAction.org on the complaint](https://www.classaction.org/news/accessibe-lawsuit-claims-ai-web-accessibility-software-cant-ensure-ada-compliance-as-advertised). Secondary sources; docket not read.

**Lawsuits: sites with widgets still get sued (UsableNet tracking)**
- **2024.** Over 4,000 digital ADA lawsuits. "Over 1,000 businesses were sued despite having accessibility widgets", more than 25% of cases. Monthly chart: 56, 85, 101, 76, 114, 121, 93, 76, 84, 69, 71, 77 (December projected). Quotes: "Widgets don't address underlying accessibility barriers" and "They fail to provide legal protection or long-term solutions." — [UsableNet 2024 report blog](https://blog.usablenet.com/2024-digital-accessibility-lawsuit-report-relased-insights-for-2025)
- **2025.**
  - 5,114 digital ADA lawsuits: 3,195 federal and 1,919 in NY/CA state courts.
  - Monthly counts of suits against companies using widgets sum to about 1,416 (≈28%). That total is my own sum of the monthly chart; the report gives no total.
  - Quotes: "Accessibility widgets did not slow litigation in 2025"; "Widgets typically do not resolve underlying code-level accessibility issues"; widgets may interfere with screen readers; "Reducing legal risk requires substantive remediation rather than add-on tools."
  - The most-requested standard in litigation is WCAG 2.1 AA.
  - — [UsableNet 2025 year-end report (plain text)](https://info.usablenet.com/2025-year-end-digital-accessibility-lawsuit-report-plain-text)
  - Conflicting figures: a third-party analysis says the PDF version states 4,928 lawsuits, and the search summary placed the monthly peak (155) in August, while the plain-text page put it in July. — [UsableNet PDF](https://info.usablenet.com/hubfs/Remediated%20-%202025_Year-End_Digital_Accessibility_Lawsuit_Report_FINAL.pdf)

### Inferences
- The evidence base has independent, convergent sources: blind and low-vision users (ASSETS 2024, Kubesch 2024), practitioners (WebAIM 2021), organizations (NFB 2021, EDF 2023), a regulator (FTC 2025), courts (Parikh 2026) and litigation data (UsableNet 2024–2025). This is strong enough for the report to state plainly that site-installed overlays do not meet blind users' needs.
- The FTC case targets claims of automated full compliance, not AI assistance as such. Any AI tool, including a user-side one, should avoid claims of guaranteed correctness or compliance, and should be honest about what it verified.
- WebAIM #11 (2026) shows blind users already use general AI heavily for image description (60%), task guidance (41%) and summaries (37%). The demand is for user-controlled AI help, which differs from owner-installed overlays.

### Gaps
- No WebAIM Screen Reader User Survey (#9 2021, #10 2024, #11 2026) results page I fetched contained an overlay question. The widely quoted 67%/72% figure comes from the 2021 *practitioner* survey, not a screen-reader-user survey. The #11 page summary may have been truncated (it did not show the barrier ranking either), so it is worth a manual check for an overlay or "most problematic" question.
- I could not read the NFB's resolution texts or the 2025 FTC comment letter directly (403).
- A claim that "over 900 sites using widgets were sued in 2023 (UsableNet)" appeared in a search summary of a university page. It was not verified.
- The outcome of Parikh v. accessiBe after March 2026 is unknown.

## Q3. Specific failure modes users report

### Takeaway
Reported harms cluster around five things: conflicts with the user's own screen reader (an overlay "screen reader mode" fighting NVDA/JAWS/VoiceOver), wrong or invented labels and alt text, hidden or restructured content and focus jumps, slowness and pop-ups, privacy exposure through assistive-technology detection, and false assurances of compliance to site owners.

### Cited Findings
- **Conflicts with screen readers.** The ASSETS 2024 participants reported that overlay screen-reader modes conflicted with their own screen readers, that superficial "fixes" clashed with existing assistive technology, that they could not search page content with the screen reader, and that pages were slow or buggy with disruptive prompts. — [UW CREATE / ASSETS 2024](https://create.uw.edu/accessibility-overlays-can-make-websites-less-accessible)
- **Interruptions and broken navigation.** Users quoted on the Overlay Fact Sheet describe overlays that interrupt speech, flood pages with unintended headings, make focus jump, or block navigation. — [Overlay Fact Sheet](https://overlayfactsheet.com/en/)
- **Unreliable automatic repair.**
  - Automatic fixes for text alternatives, form labels and errors, keyboard access and focus are unreliable.
  - Component frameworks (React, Angular, Vue) change the page after the overlay runs.
  - Repairs slow page loads or cause unexpected changes.
  - Canvas, SVG, PDF and media are not repaired.
  - — [Overlay Fact Sheet](https://overlayfactsheet.com/en/)
- **Hidden buttons and wrong labels (case report).** A blind user, Patrick Perdue, said Ham Radio Outlet's site was relatively navigable until accessiBe was installed. Afterwards it changed the page layout, hid buttons from his screen reader, and added wrong labels to images and buttons. The article reports "hundreds" of disabled people complaining about automated overlay services. — [North Bay Business Journal reprint of a 2022 news article](https://www.northbaybusinessjournal.com/article/industrynews/for-blind-internet-users-business-website-accessibility-fixes-can-be-worse/) (search summary only; original outlet and date not verified, believed to be a mid-2022 New York Times piece)
- **Redundant toolbars.** Users who need contrast or enlargement usually already have it in their browser or OS, so overlay toolbars are "at best redundant" and badly placed in the technology stack. — [Overlay Fact Sheet](https://overlayfactsheet.com/en/)
- **Privacy.**
  - Overlays that detect assistive technology reveal likely disability, which is sensitive data.
  - Some overlays set cookies that carry settings across sites without clear opt-in.
  - — [Overlay Fact Sheet](https://overlayfactsheet.com/en/); [EDF/IAAP statement](https://www.edf-feph.org/publications/joint-statement-on-accessibility-overlays/)
- **False compliance claims to owners.** Covered by the FTC complaint and final order. — [FTC](https://ftc.gov/news-events/news/press-releases/2025/04/ftc-approves-final-order-requiring-accessibe-pay-1-million)
  - Israeli instance: in Mualem v. Sachar Meshek Moadonim (2024), the site owner said it had installed "an accessibility plugin of a company with much experience… over a million installations" and was "convinced that the plugin answers the whole population of visually impaired people". The plaintiff's expert found the site still in breach of the regulations and IS 5568. — [Mualem ruling PDF (law.co.il)](https://law.co.il/media/computer-law/mualem4.pdf)
- **Background (WebAIM #10).** The barriers screen-reader users rank highest are CAPTCHA, custom widgets that don't behave as expected, unclear links and buttons, and unexpected screen changes. Overlays that inject or alter widgets and move content can add to the fourth. — [WebAIM SR Survey #10](https://webaim.org/projects/screenreadersurvey10/)

### Inferences
- The recurring root cause is an automated, unverified change applied to every visitor, with no consent or preview, by a party, the site owner, who has no feedback loop from the blind user. Guessed alt text and ARIA that nobody checks are exactly what produce "wrong labels" and "hidden buttons".
- Specific design lessons, each tied to a failure above:
  - Never intercept the screen reader's keystrokes or run a competing "screen reader mode".
  - Make no unannounced layout or focus changes.
  - Verify any generated label or alt text against what is actually on the page.
  - Keep changes undoable.
  - Do not expose assistive-technology use to the site.

### Gaps
- I did not find systematic error-rate data, such as the share of overlay-generated alt text or labels that are wrong. The Parikh complaint's "internal testing found errors on nearly all sites tested" comes from a newsletter summary of the court opinion, not from the data itself.

## Q4. Israel: what the law and standard require, whether widgets are required, enforcement, class actions, prevalence, organizations

### Takeaway
Israeli law requires websites and apps serving the public to conform to Israeli Standard IS 5568 at level AA. They must also publish an accessibility statement, and employers of 25 or more people must have an accessibility coordinator whose details are published. Nothing found in the law, the standard summaries or the Commission material requires or endorses an accessibility menu or widget. Enforcement runs mainly through private suits: statutory damages up to NIS 50,000 without proof of harm, and many class actions. Courts have pushed back on serial "technical" suits, and a government bill to curb abusive class actions was pending. In a 2024 settlement, a defendant that relied on a plugin committed to full source-code accessibility "without use of an accessibility plugin".

### Cited Findings

**Legal framework**
- **Instruments.** The Equal Rights for Persons with Disabilities (Service Accessibility Adjustments) Regulations 5773-2013 (תקנות שוויון זכויות לאנשים עם מוגבלות (התאמות נגישות לשירות), התשע"ג-2013) apply to websites and apps that serve the public in Israel.
  - The site's operator or holder is responsible, not the builder.
  - Foreign sites serving Israelis are covered.
  - — [Kol Zchut, website and app accessibility, updated 1 Nov 2026](https://www.kolzchut.org.il/he/הנגשת_אתרי_אינטרנט_ואפליקציות_לאנשים_עם_מוגבלות)
  - The internet provisions are regulation 35 and its sub-regulations (35ה covers the accessibility statement; 35ג covers apps; 35ו is cited for exemptions).
  - — [Open University presentation](https://www.openu.ac.il/Lists/MediaServer_Documents/ערןתמירנציבות.pdf) (search summary only); [Kol Zchut exemptions page](https://www.kolzchut.org.il/he/פטור_מחובת_הנגשה_לאתרי_אינטרנט_ואפליקציות)
  - The internet chapter was amended in 2017 ("תיקון – נגישות שירותי אינטרנט, התשע"ז-2017"). — [Chamber of Commerce page title](https://www.chamber.org.il/serviceslobby/legal/1859/2151/) (search result only; page redirected)
- **Conformance level.**
  - A summary of the regulation text: the obligated party "shall provide accessibility adjustments in an internet service… according to the internet accessibility standard… at level AA". The same summary says IS 5568 is anchored in WCAG 2.0. — Search summary of Israeli sources ([Open U presentation](https://www.openu.ac.il/Lists/MediaServer_Documents/ערןתמירנציבות.pdf))
  - Public bodies must meet at least AA; private bodies meet AA "with possible relief". — Same presentation (search summary only)
  - Court confirmation: the 2024 Mualem settlement required conformance with "תקן 5568… ברמה AA". — [Mualem ruling](https://law.co.il/media/computer-law/mualem4.pdf)
- **IS 5568 version.**
  - Part 1 (websites), "קווים מנחים לנגישות תכנים באינטרנט: נגישות אתרי אינטרנט", current edition published 28/09/2023 and gazetted 22/10/2023 (יפ 11720). It replaced the 2021 edition. The Standards Institution's page does not state the WCAG version. — [SII standard page, IS 5568 Part 1](https://www.sii.org.il/lobby/standardization/standard-page?id=6751)
  - Part 2 (digital documents, September 2023) is explicitly based on WCAG 2.0 with national changes. — [IS 5568 Part 2 text on gov.il](https://www.gov.il/BlobFolder/legalinfo/israeli_accessibility_standards_pdf/he/sitedocs_si-5568-2-september-2023.pdf) (search summary only)
  - Kol Zchut (Nov 2026) links IS 5568 Part 1 to WCAG 2.0. — [Kol Zchut](https://www.kolzchut.org.il/he/הנגשת_אתרי_אינטרנט_ואפליקציות_לאנשים_עם_מוגבלות)
  - Sources conflict on Part 1's base:
    - [accessiBe](https://accessibe.com/compliance/is-5568) and [BOIA](https://www.boia.org/blog/israels-digital-accessibility-laws-an-overview) say WCAG 2.0.
    - [Deque](https://www.deque.com/accessibility-compliance/mena/israel/) and [Clym](https://www.clym.io/regulations/israeli-standard-5568-is-5568) say it aligns with WCAG 2.1 (these two are from search summaries only).
    - One source says the 2023 Part 1 moved closer to 2.1 while the legal baseline remains 2.0 AA.
  - No source found shows adoption of WCAG 2.2.
- **Accessibility statement (הצהרת נגישות).** It must describe:
  - how the site was made accessible;
  - how to operate the accessible site;
  - which services are not accessible, with alternative ways to get them;
  - contact details for accessibility problems.
  - An exempt site must also publish the exemption and its alternatives in the statement.
  - — [Kol Zchut](https://www.kolzchut.org.il/he/הנגשת_אתרי_אינטרנט_ואפליקציות_לאנשים_עם_מוגבלות); [Kol Zchut exemptions](https://www.kolzchut.org.il/he/פטור_מחובת_הנגשה_לאתרי_אינטרנט_ואפליקציות)
- **Accessibility coordinator (רכז נגישות).** Case law, applied in Dagesh v. Kyoto Herzliya (Tiberias Magistrate's Court, ת"צ 12553-09-23, Deputy President Efrat Heller, 2024), holds that the duty to appoint a coordinator and publish their details applies to businesses employing more than 25 workers. The plaintiff must prove the business meets that threshold. Small businesses are not obligated. — [Dagesh ruling PDF](https://law.co.il/media/computer-law/dagesh2.pdf)
- **Exemptions** (Kol Zchut, updated 26 Aug 2026):
  - "Exempt dealer" businesses: fully exempt.
  - Average turnover under NIS 120,000: automatic 3-year renewable exemption.
  - NIS 120,000–1,000,000: automatic exemption only for sites operating before 26.10.2017, and contact details for obtaining the service must still be published accessibly.
  - Over NIS 1M: must apply to the Commission.
  - Technological infeasibility: certified by a licensed service-accessibility professional, for 3+3 years.
  - Sites requiring registration with no more than 500 registered users: exempt.
  - Apps are exempt if an accessible mobile website offers the same service.
  - — [Kol Zchut exemptions](https://www.kolzchut.org.il/he/פטור_מחובת_הנגשה_לאתרי_אינטרנט_ואפליקציות); [Kol Zchut main page](https://www.kolzchut.org.il/he/הנגשת_אתרי_אינטרנט_ואפליקציות_לאנשים_עם_מוגבלות)
- **Is a widget or menu required?** No. None of the legal summaries consulted (Kol Zchut's main and exemptions pages, the Commission's 2025 report, the court rulings) mentions an accessibility menu, plugin or toolbar as a requirement. The requirement is conformance to IS 5568 AA plus the statement. — [Kol Zchut](https://www.kolzchut.org.il/he/הנגשת_אתרי_אינטרנט_ואפליקציות_לאנשים_עם_מוגבלות). This is an absence-of-evidence finding: I did not read the full regulation text.
  - An Open University presentation by Ilana Benish states that no automatic or semi-automatic tool provides full accessibility or meets every clause of the standard. After installing a plugin, the remaining components must still be adapted. — [Benish, Open University](https://www.openu.ac.il/Lists/MediaServer_Documents/אילנה%20בניש%20-%20בדיקות%20נגישות.pdf) (search summary only)

**Enforcement**
- **Penalties** (Kol Zchut summary):
  - Notice of a violation, then 60 days to fix it.
  - Statutory damages up to NIS 50,000 without proof of harm.
  - Commission accessibility orders, with a fine of NIS 7,500 per day of non-compliance after the deadline, doubled for corporations.
  - A criminal fine (Kol Zchut says about NIS 150,000).
  - Class actions are permitted. Suits can be brought by a disabled person, the Commission, or a disability-rights organization.
  - — [Kol Zchut](https://www.kolzchut.org.il/he/הנגשת_אתרי_אינטרנט_ואפליקציות_לאנשים_עם_מוגבלות)
- **Commission for Equal Rights of Persons with Disabilities, 2025 annual report (published August 2026).**
  - The organization chart includes a "נגישות אינטרנט ואפליקציות" (internet and apps accessibility) unit.
  - Its accessibility department handled 393 supervision files (149 new): 76 civil enforcement files (34 warning letters), 44 early-stage and 20 advanced administrative enforcement files, and 9 new criminal investigations.
  - 4 financial sanctions totalling NIS 176,352.
  - No new non-compliance accessibility orders were issued in 2025, reflecting a shift toward administrative enforcement.
  - These figures cover all accessibility (physical and service), and website-specific numbers were not broken out in the extracted text.
  - It developed a prototype digital self-check tool for small businesses with the National Digital Agency, Strauss Strategy, JDC Israel and AWS, continuing in 2026.
  - It took part in the 2025 Knesset joint-committee discussions of the Class Actions Bill (Amendment 16), aiming to keep class actions effective for accessibility while curbing frivolous suits.
  - — [Commission 2025 Activity Report (PDF, Hebrew)](https://www.gov.il/BlobFolder/reports/annual_activity_reports/he/sitedocs_annual-activity-report-2025.pdf)
- **Class Actions Law Amendment 16 bill (government bill, 5784-2024).** Approved by the Ministerial Committee on 21 July 2024. It would:
  - cap the number of class actions a representative plaintiff can file per year (aimed at "serial plaintiffs");
  - require prior notice for some low-harm causes;
  - exempt small businesses;
  - let courts strike harassing suits;
  - cap fees.
  - It was drafted with the Commission's input. — [JDN, 21 Jul 2024](https://www.jdn.co.il/economy/2238605/); [Knesset bill PDF](https://fs.knesset.gov.il/25/law/25_ls1_4708827.pdf) (not read)
  - A private bill (MK Avraham Betzalel) would add a "prior notice" (פנייה מוקדמת) section. — search summary of Knesset documents only
- **Share of class actions.** About 25% of class action requests concern the disability equal-rights law, and the most common topic is website inaccessibility under regulation 35. — [Israel Hayom](https://www.israelhayom.co.il/mumlazim/article/15176590) (search summary only; page returned 403; date of the figure unknown; the URL path suggests sponsored content)

**Key rulings**
- **Ben Or (Tel Aviv District Court, Judge Oded Maor, January 2024).** Six motions by a serial plaintiff, claiming about NIS 32.8M in total, over unpublished accessibility statements, coordinator details and physical-accessibility information were dismissed. Settlements totalling about NIS 35,000 were not approved, and costs of NIS 2,500 were imposed in one case. The judge wrote: "אין המדובר בהעדר הנגשה בפועל אלא המדובר בהעדר פרסומה של עצם ההנגשה" ("this is not a lack of actual accessibility but a lack of publishing it"). Prior notice is "the appropriate, fair and most useful solution". — [Bizportal, 23 Jan 2024](https://www.bizportal.co.il/takdin/news/article/822104)
- **Dagesh v. Kyoto Herzliya and Cafe Sebastian (Tiberias Magistrate's Court, ת"צ 12553-09-23, 2024).** A class action over regulation 35 (inaccessible websites, unpublished accessibility arrangements, no coordinator) was dismissed for lack of prior notice. The plaintiff was ordered to pay NIS 6,000 in fees. — [Dagesh ruling](https://law.co.il/media/computer-law/dagesh2.pdf)
- **Mualem v. Sachar Meshek Moadonim ("Meshekard") (Central District Court, Lod, ת"צ 70944-05-23, Judge Yael Twister-Israeli, 2024). This is the plugin case.**
  - The defendant said it had made its site accessible with a well-known plugin before the suit. The plaintiff's expert said the site still violated the regulations and IS 5568.
  - In an approved withdrawal, the defendant committed that by 30.11.2024 the site "יהיה מונגש באופן מלא בקוד המקור ללא שימוש בתוסף נגישות, בהתאם להוראות תקן 5568… ברמה AA" ("will be fully accessible in the source code without use of an accessibility plugin, per IS 5568… at level AA").
  - An agreed expert would certify compliance.
  - The representative plaintiff's award was NIS 7,500.
  - — [Mualem ruling](https://law.co.il/media/computer-law/mualem4.pdf)

**Prevalence of overlays in Israel**
- A tracker (wmtips, 2026) puts the market share among accessibility tools on Israeli sites at "Ally" 68.4%, UserWay 17.1% and accessiBe 7.1%. It also ranks UserWay as the top widget of any kind on Israeli sites (15.6%). Israel is the third country for EqualWeb (7.1% of its sites) and 1.3% of accessiBe's sites. — [wmtips Israel accessibility](https://www.wmtips.com/technologies/accessibility/country/il/); [wmtips widgets Israel](https://www.wmtips.com/technologies/widgets/country/il/) (search summary only; 403 on fetch; "Ally" vendor unidentified; methodology unknown)
- accessiBe was installed on 295 Israeli e-commerce stores (January 2025). — [StoreLeads](https://storeleads.app/reports/technology/accessiBe/country/IL) (search summary only)
- accessiBe Ltd. was founded in Israel in 2018. — [FTC complaint](https://ftc.gov/system/files/ftc_gov/pdf/2223156accessibecomplaint.pdf) (search summary only)

**Israeli disability organizations**
- No published position on overlays from Access Israel (נגישות ישראל) or the Center for the Blind in Israel (המרכז לעיוור בישראל) was found in English or Hebrew searches.
- Access Israel representatives sat on the expert team for IS 5568. — [SII standard page](https://www.sii.org.il/lobby/standardization/standard-page?id=6753) (search summary only)

### Inferences
- **The legal problem.** Israeli law sets an outcome (IS 5568 AA conformance plus disclosure), and overlays do not satisfy it. Yet the prevalence data and the Mualem defendant's own account suggest many Israeli businesses install a menu plugin as their compliance step. The highly visible "accessibility menu" icon on Israeli sites functions as a compliance signal to owners, not as proof of accessibility.
- **Where litigation is heading.** Israeli courts are trimming purely technical suits (missing statements or coordinator details), and lawmakers are curbing serial plaintiffs. The settlement that did deliver user value (Mualem) demanded source-code accessibility without a plugin.
- **Fit with a user-side tool.** IS 5568 conformance remains the site owner's duty. A user-side extension cannot make a site legally compliant and should not imply that it does. It can, though, fill the gap users actually experience on non-compliant or plugin-only Hebrew sites.

### Gaps
- I did not read the full official text of Regulation 35 (Nevo or Reshumot).
- The WCAG version underlying IS 5568 Part 1 (2023) is unresolved: official sources reviewed do not state it, and vendors conflict.
- No reliable count was found of Israeli overlay prevalence or of website-accessibility class actions per year. The Israel Hayom 25% figure is unverified.
- The status of the Class Actions Amendment 16 bill as of December 2026 (passed or not) was not found.
- No positions were found from Access Israel or the Center for the Blind, and no Israeli press coverage (Calcalist, Globes, TheMarker, Haaretz) critical of overlays turned up. Coverage found was about funding.
- The Commission's own published guidance on plugins, if any, was not found.

## Q5. Implication: which user needs overlays claim to meet but fail, and which they do not attempt

### Takeaway
Overlays claim to meet screen-reader users' need for correct semantics: labels, alt text, structure, keyboard access. The evidence says they often fail, and sometimes make things worse. Overlays mostly do not even attempt the needs blind users actually rank highest or increasingly turn to AI for: getting through broken custom widgets, CAPTCHAs and forms, describing what is on screen, guidance on completing a task, verified answers, user-controlled persistent fixes across sites, and Hebrew/English voice interaction.

### Cited Findings
- **Claimed but failing.**
  - Correct alt text, ARIA and labels: the "screen reader" profile adds ARIA and AI alt text. — [accessiBe](https://accessibe.com/accesswidget)
  - Users report wrong labels, hidden buttons, conflicts and focus jumps. — [Overlay Fact Sheet](https://overlayfactsheet.com/en/); [ASSETS 2024 via UW CREATE](https://create.uw.edu/accessibility-overlays-can-make-websites-less-accessible); [North Bay Business Journal reprint](https://www.northbaybusinessjournal.com/article/industrynews/for-blind-internet-users-business-website-accessibility-fixes-can-be-worse/)
  - Compliance and legal protection: FTC order; widget users are still sued, more than 25% of suits in 2024 and about 28% in 2025. — [FTC](https://ftc.gov/news-events/news/press-releases/2025/04/ftc-approves-final-order-requiring-accessibe-pay-1-million); [UsableNet 2024](https://blog.usablenet.com/2024-digital-accessibility-lawsuit-report-relased-insights-for-2025); [UsableNet 2025](https://info.usablenet.com/2025-year-end-digital-accessibility-lawsuit-report-plain-text)
  - Keyboard navigation and focus are listed as overlay features but are among the repairs the Fact Sheet calls unreliable. — [Overlay Fact Sheet](https://overlayfactsheet.com/en/)
- **Partly met (low-vision display needs).** Some blind and low-vision users got minor benefit from font-size and contrast controls. — [ASSETS 2024](https://create.uw.edu/accessibility-overlays-can-make-websites-less-accessible). Experts call these redundant with browser and OS settings. — [Overlay Fact Sheet](https://overlayfactsheet.com/en/)
- **Not attempted, or outside an overlay's reach.**
  - Overlays cannot repair Flash, PDF, canvas, SVG or media. — [Overlay Fact Sheet](https://overlayfactsheet.com/en/); accessiBe admits it cannot caption video or fix PDFs. — [accessiBe](https://accessibe.com/accesswidget)
  - Overlays work only on sites whose owners installed them. Users cannot bring their preferences or fixes to the many sites without one, or turn one off where it hurts, short of abandoning the site. 42% abandoned sites with overlays. — [ASSETS 2024](https://create.uw.edu/accessibility-overlays-can-make-websites-less-accessible)
  - Top-ranked barriers were not listed as overlay features in the vendor pages reviewed: CAPTCHA, custom menus/tabs/dialogs that misbehave, links and buttons that do not make sense, unexpected screen changes, and complex forms and tables. — [WebAIM SR #10](https://webaim.org/projects/screenreadersurvey10/)
  - AI tasks blind users actually perform: image description 60.1%, complex image analysis 49.7%, guidance on an online task 40.6%, page summaries 37.1%. — [WebAIM SR #11 (2026)](https://webaim.org/projects/screenreadersurvey11/). accessiBe has begun adding an "AI assistant" for summarizing and navigation guidance, but only on sites that install it and only on premium plans. — [accessiBe](https://accessibe.com/accesswidget)
  - Privacy-respecting help: site-side overlays can reveal assistive-technology use to the site. — [EDF/IAAP](https://www.edf-feph.org/publications/joint-statement-on-accessibility-overlays/)

### Inferences
These map onto the planned extension:
- **Where a user-side AI extension fits the evidence.**
  - The user, not the site owner, controls it.
  - It works on any site, including Israeli sites with only a menu plugin.
  - It targets specific elements the user names, rather than guessed site-wide "repairs".
  - It verifies, then focuses or activates, a specific control. That addresses "interactive elements that don't behave as expected" and "links/buttons that don't make sense".
  - It describes the screen from fact-checked claims. That matches the 60% image-description and 41% task-guidance usage.
  - Preview with Undo answers the "unexpected changes / made it worse" complaint.
  - It does not reveal assistive-technology use to the site.
- **Risks inherited from overlays to avoid.**
  - Generated ARIA or labels that are wrong. This is the most-reported harm, so keep the verification step before any label is applied.
  - Any competing "screen reader mode" or keyboard capture that clashes with NVDA, JAWS or VoiceOver.
  - Unannounced focus or layout changes.
  - Any marketing that implies compliance or guaranteed correctness (the FTC precedent).
  - Fixes reapplied on later visits (planned) could break silently when a site's framework re-renders, a known overlay failure. Saved fixes should be re-verified before each reapply.
- **Latency gap.** 30 seconds to 4 minutes per request is far slower than any overlay toggle. Overlay evidence shows that slow or buggy pages drive abandonment (ASSETS 2024). Speed and reliability will likely matter to adoption as much as capability. This is an inference: no study measured tolerance for AI-assistant latency.

### Gaps
- No study was found that directly tests a user-side, user-controlled AI page-modification tool against site-installed overlays for blind users.
- No Hebrew-language user research on overlays or on AI assistants for Israeli blind users was found.
