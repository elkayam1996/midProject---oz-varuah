# AI-Powered Assistive Tools for Blind and Low-Vision Web Use: Competitive Landscape and Gaps (as of December 2026)

Research date: 2026-12-14. Caveats on sources: several Freedom Scientific pages (freedomscientific.com, blog.freedomscientific.com) returned HTTP 403 to automated fetch, and the ACM DL and Taylor & Francis pages were also blocked. Claims from those sources come from search-result snippets or secondary copies, and are labelled that way. "Secondary" means a blog, podcast, or forum, not the vendor or the paper.

## Q1. What AI features exist in screen readers, browsers, describer apps and AI browser agents as of late 2026?

### Takeaway
Every major screen reader and browser now ships generative-AI description or Q&A (JAWS, NVDA add-ons, Narrator, TalkBack, VoiceOver's announced Apple Intelligence features, Chrome, Edge, Be My AI desktop). Separately, general AI browser agents (Gemini auto browse, Edge "Browse with Copilot", Comet, Claude in Chrome) act on pages for the user. Only one shipping feature found writes a persistent fix back into the screen reader: the JAWS AI label for a single focused graphic. No shipping tool rewrites page semantics on the user's side on request.

### Cited Findings

**JAWS / Fusion (Freedom Scientific / Vispero)**
- JAWS 2026 (released autumn 2025) added **Page Explorer**, an AI feature inside FSCompanion. It gives an instant overview of a web page, summarizes each region and table, lists the keystrokes for moving between them, and takes follow-up questions. Keystroke: INSERT+SHIFT+E. — [Freedom Scientific "New Features of JAWS, ZoomText, and Fusion 2026"](https://www.freedomscientific.com/?p=12679) (search snippet; fetch blocked); [Freedom Scientific blog, What's New 2026](https://blog.freedomscientific.com/whats-new-in-jaws-zoomtext-and-fusion-2026/) (search snippet)
- A forwarded, machine-translated copy of the JAWS 2026 notes calls this "AI Page Summary". It covers layout, main content and navigation tips, opens in the JAWS Results Viewer, and allows follow-up questions. "The availability of the AI page summary depends on the active JAWS license." The tier table is garbled, but appears to read: Home annual, not included; Home, 20 queries per week; Professional, unlimited. — [avipworld Google Group copy of JAWS 2026 notes, received 2025-10-17](https://groups.google.com/g/avipworld/c/AObUPSoMsl4). Another search snippet says Page Explorer was *extended* to Home Annual users ([Freedom Scientific](https://www.freedomscientific.com/?p=12679)). **The license tiers conflict between sources and are unverified.**
- **AI labels for graphics** (JAWS 2026 notes: Graphic Identifier AI, now on by default). This feature "takes a screenshot of the currently focused element, presenting it to an AI model for analysis" and proposes a label. INSERT+G proposes a label, and ALT+INSERT+G uses the old identifier. If a custom label already exists, the user chooses which to keep. "AI-generated labels are also automatically saved," and the label is announced whenever the item reappears. "If your company policies prevent the use of online or AI services, this feature is not available." — [avipworld copy of JAWS 2026 notes](https://groups.google.com/g/avipworld/c/AObUPSoMsl4)
- A June 4, 2026 Freedom Scientific page lists **AI Labeler** as a way to identify unlabeled buttons and controls, and Picture Smart AI for images, charts and graphics. — [Freedom Scientific, "Use AI Features in JAWS, ZoomText, and Fusion…"](https://www.freedomscientific.com/?p=12903) (search snippet; fetch blocked)
- Double Tap covered "Page Explorer & AI Labeller" with Vispero's Ryan Jones on 2025-11-06. The show-notes page does not say whether either feature uses screenshots or the DOM, or whether labels persist. — [Double Tap](https://doubletaponair.com/page-explorer-ai-labeller-inside-jaws-2026s-smartest-tools/)
- A December 2025 W3C list post (Michael Paciello, AudioEye) describes the AI labeler as generating labels and structure for web content, and notes that not everything is "magically solved." — [public-a11yedge, Dec 2025](https://lists.w3.org/Archives/Public/public-a11yedge/2025Dec/0004.html) (search-snippet paraphrase; not fetched)
- **Picture Smart AI** (introduced 2024) integrates ChatGPT (OpenAI) and Claude (Anthropic). It describes a photo, the current window or a control, gives a short description by default, and offers a "Get more details" link. — [Freedom Scientific training, New and Improved Features](https://www.freedomscientific.com/training/jaws/new-and-improved-features/) (search snippet); [Freedom Scientific blog, "Picture Smart AI: How We Got Here"](https://blog.freedomscientific.com/picture-smart-ai-how-we-got-here/)
- A university IT guide says Picture Smart requires "submit anonymous usage data" to be enabled, "as this allows images to be analyzed by external services." — [University of Missouri KB](https://tdx.umsystem.edu/TDClient/36/DoIT/KB/PrintArticle?ID=1196) (third party; may be dated)
- **FSCompanion** is described as "your AI tool for learning JAWS, ZoomText, and Fusion", and Page Explorer lives inside it. — [Freedom Scientific blog](https://blog.freedomscientific.com/learn-about-new-features-in-jaws-zoomtext-and-fusion-2026/) (search snippet)
- One Freedom Scientific post mentions upcoming changes to AI features around **age verification and account requirements**. — search snippet only; the details could not be retrieved, so this is **unverified**.

**NVDA (NV Access) and AI add-ons**
- NVDA core has no built-in generative AI feature. AI comes through community add-ons. The most widely used is **AI Content Describer** (Carter Temm and contributors, GPL-2.0). The Add-on Store lists 2026.05.06 as stable. — [GitHub: cartertemm/AI-content-describer](https://github.com/cartertemm/AI-content-describer); [NVDA Add-on Store](https://addonstore.nvaccess.org/)
- It describes the focus object, navigator object, entire screen, camera photo or clipboard image, and supports follow-up chat (NVDA+Alt+C). Providers include OpenAI, Gemini, Claude, Mistral, Grok, OpenRouter (free tier) and a Claude Code login. Local options are Ollama ("unstable"), llama.cpp ("extremely unstable and slow") and Seer (captioning only). There is a new **"Computer Control (Beta)"**: the model drives mouse and keyboard after consent, announces actions before sending input, asks before risky actions, and can be paused with NVDA+Ctrl+Shift+P. The README advises monitoring sessions and avoiding sensitive or hard-to-reverse work. The README text references 30 November 2026. — [GitHub README](https://github.com/cartertemm/AI-content-describer)
- Privacy note in the README: free OpenRouter providers "may use images and prompts for training", and that setting was on by default. Free-model limits are 20 requests per minute and 50 per day. — [GitHub README](https://github.com/cartertemm/AI-content-describer)
- User reports: in January 2026 a user got a "404 error… no matter what variation of gemini I try". In October 2025 another reported frequent "cannot describe or network error". — [nvda-users list thread](https://groups.google.com/a/nvaccess.org/g/nvda-users/c/NurRCYly1lU) (search snippet). Users suggest the CloudVision add-on as an alternative ([nvda-users](https://groups.google.com/a/nvaccess.org/g/nvda-users/c/Wd5GoZwpBCE)).

**Apple VoiceOver**
- **Screen Recognition** (iOS 14, 2020) creates accessibility metadata from screenshot pixels with an on-device model (about 20 MB, trained on 77,637 screens from 4,068 apps). It targets native iOS **apps**, not web pages. In the study, 9 screen-reader users could use previously inaccessible apps. — [Zhang et al., CHI '21, arXiv 2101.04893](https://arxiv.org/abs/2101.04893); [Apple ML Research](https://machinelearning.apple.com/research/creating-accessibility-metadata)
- On **May 19, 2026**, Apple announced Apple Intelligence features, all "coming later this year":
  - VoiceOver **Image Explorer**: systemwide detailed image descriptions.
  - **Live Recognition**: Action button plus camera Q&A, with follow-ups.
  - Magnifier AI descriptions.
  - **Voice Control "say what you see"**: natural-language references to on-screen controls such as "tap the purple folder", which Apple says helps when elements aren't labeled. English only, in the US, Canada, the UK and Australia.
  - **Accessibility Reader** "on-demand summaries" of articles.

  Disclaimer: VoiceOver and Magnifier "should not be relied upon" in high-risk situations, for navigation or for medical purposes. Apple Intelligence beta languages are English, Danish, Dutch, French, German, Italian, Norwegian, Portuguese, Spanish, Swedish, Turkish, Vietnamese, Chinese, Japanese and Korean. **Hebrew is not listed.** The announcement does not mention Safari or web pages. — [Apple Newsroom, 2026-05-19](https://www.apple.com/newsroom/2026/05/apple-unveils-new-accessibility-features-and-updates-with-apple-intelligence/)
- AppleVis commenters refer to the next OS cycle (iOS 27 / macOS 27) as the release vehicle. — [AppleVis comments](https://applevis.com/comment/208519) (secondary; shipping status as of December 2026 not verified)

**Android TalkBack (Google)**
- In 2024, TalkBack used **Gemini Nano on-device** to describe images that lack alt text. — [Android Developers Blog, Sept 2024](https://android-developers.googleblog.com/2024/09/talkback-uses-gemini-nano-to-increase-low-vision-accessibility.html)
- At GAAD on 2025-05-15, Google added follow-up questions about images and descriptions plus Q&A about the **whole phone screen**. — [Google blog, GAAD 2025](https://blog.google/outreach-initiatives/accessibility/android-gemini-ai-gaad-2025/)
- TalkBack 16.0 added **Describe screen**, a generative-AI summary of what is on screen reached from the TalkBack menu with a three-finger tap, and **Ask Gemini** about an image or the screen. At 16.0, Ask Gemini was English only. — [Google Support, What's new in TalkBack 16.0](https://support.google.com/accessibility/android/answer/16294093)
- A secondary report says Describe screen sends a full-screen screenshot to Gemini. Results have thumbs up and down, and early reports noted misidentified home-screen icons and an outdated knowledge base. — summarised in search results from [capvi-news forward of Tech-VI](https://groups.google.com/g/capvi-news/c/dGZsDlLf_NI) (secondary)
- TalkBack 16.1 improves answers and adds languages for Describe screen, Describe image and Ask Gemini. **Hebrew (iw) is listed.** No release date is given. — [Google Support, What's new in TalkBack 16.1](https://support.google.com/accessibility/android/answer/16561624?hl=en)

**Google Chrome**
- "Get image descriptions from Google" (since 2019) describes unlabeled images for screen-reader users only, through speech or braille. Images are sent to Google, and descriptions "may not be fully accurate". — [Chrome Help](https://support.google.com/chrome/answer/9311597); [Engadget 2019](https://www.engadget.com/2019/10/10/chrome-image-descriptions-accessibility/)
- Desktop Chrome applies OCR to scanned PDFs automatically so screen readers can read, search and copy their text (announced 2025-05-15). — [Google blog, GAAD 2025](https://blog.google/outreach-initiatives/accessibility/android-gemini-ai-gaad-2025/)
- **Gemini in Chrome "auto browse"** is an agent that completes multi-step tasks: comparing products, filling forms from a PDF, carts, bookings.
  - Requirements: 18+, **US or India**, **device language set to English**, a Google AI Plus, Pro or Ultra subscription, desktop only.
  - Safeguards: the user reviews the plan and presses Start Task. It confirms before sending messages, submitting forms or visiting financial and health sites, and the user must take over for payments, accepting terms and creating accounts.
  - Help-page wording: "experimental"; "can make mistakes and do unexpected things"; "You're responsible for Gemini's actions… including mistakes and unexpected results like purchases."
  - The help page says nothing about screen readers.

  — [Chrome Help: auto browse](https://support.google.com/chrome/answer/16821166?hl=en); [Google blog: "The new era of browsing"](https://blog.google/products-and-platforms/products/chrome/gemini-3-auto-browse/)

**Microsoft Edge / Windows Narrator / Copilot**
- Edge has had "Get image descriptions from Microsoft for screen readers" since March 2022. Unlabeled images are processed by machine learning to describe them and extract text. Microsoft notes author-written descriptions "will generally provide a better experience." — [Microsoft Edge blog, 2022-03-17](https://blogs.windows.com/msedgedev/2022/03/17/appears-to-say-microsoft-edge-auto-generated-image-labels/); [Edge learning center](https://www.microsoft.com/en-us/edge/learning-center/how-to-turn-on-automatic-image-descriptions)
- Narrator **rich image descriptions** cover images, charts, diagrams and "unlabeled buttons". The commands are Narrator+Ctrl+D for the focused image and Narrator+Ctrl+S for the full screen. The feature started on Snapdragon Copilot+ PCs (Insider). In January 2026, an Insider build added a Copilot option on all Windows 11 devices, where the image is shared only after the user chooses to describe it. — [Microsoft Support FAQ](https://support.microsoft.com/en-US/accessibility/windows/copilot/frequently-asked-questions-about-rich-image-descriptions); [Windows Central, Jan 2026](https://www.windowscentral.com/microsoft/windows-11/microsofts-first-windows-11-preview-build-of-2026-brings-more-copilot-pc-features-to-everyone)
- **Copilot Mode in Edge** (launched 2025-07-28). "Browse with Copilot" (formerly Copilot Actions) selects, types and navigates in a tab, and the user can take control at any time. Copilot cannot access autofill, passwords or wallet data. Microsoft warns it "may misinterpret your request or act differently than you expect." No accessibility or screen-reader documentation was found. — [Microsoft Support: Browse with Copilot](https://support.microsoft.com/en-us/Microsoft-Copilot/browse-with-copilot); [Edge blog, 2025-07-28](https://blogs.windows.com/msedgedev/2025/07/28/introducing-copilot-mode-in-edge-a-new-way-to-browse-the-web/)

**Be My Eyes / Be My AI**
- Be My Eyes for Windows (launched May 2024, rebuilt May 2025) is free and "for personal use only". It describes the screen ("application interfaces and web page layouts"), image files, documents and the webcam, and supports follow-up chat. Microsoft Store and support pages say it was tested with NVDA, JAWS and Narrator. It only describes and does not act. Volunteer calls remain phone-only. — [Be My Eyes for Windows](https://bemyeyes.com/no/be-my-eyes-for-windows); [Microsoft Store listing](https://apps.microsoft.com/detail/9msw46ltdwgf?hl=en-US); [Be My Eyes support](https://support.bemyeyes.com/hc/en-us/articles/48284640206353)
- An AppleVis user said the May 2025 rebuild "fixes a lot of the accessibility issues" in the first version. — [AppleVis](https://www.applevis.com/comment/189302) (user report)

**Microsoft Seeing AI and Envision**
- Seeing AI is mobile only (iOS, plus Android since December 2023). It launched on Android in 18 languages, with a stated plan for 36 in 2024. The footnote list includes Czech, Danish, Dutch, English, Finnish, French, German, Greek, Hungarian, Italian, Japanese, Korean, Norwegian, Polish, Portuguese, Russian, Spanish, Swedish and Turkish. **Hebrew is not in that list.** It is not a web-page tool. — [Microsoft Accessibility Blog](https://blogs.microsoft.com/accessibility/seeing-ai-app-launches-on-android-including-new-and-updated-features-and-new-languages/)
- Envision Glasses v2.4 (2024) added **Hebrew**, with five voices. Envision's app lists Hebrew for text reading and translation. "Ally" is Envision's conversational assistant (app plus glasses). None of these is a web-page tool. — [Envision Glasses updates](https://www.letsenvision.com/updates/glasses); [Envision support](https://support.letsenvision.com/hc/en-us/articles/31770444146321-Envision-Glasses-Supported-Ask-Envision-Translation-Languages); [Ally beta launch](https://letsenvision.com/blog/ally-beta-launch)

**General AI browser agents**
- **ChatGPT Atlas** (macOS, launched 2025-10-21) **has been retired.** OpenAI's release-notes page says it "has been retired and no longer receives updates." Secondary reports give an August 9, 2026 shutdown with no Windows release, replaced by a ChatGPT desktop app with "ChatGPT Work" agent tasks. — [OpenAI Help: Atlas release notes](https://help.openai.com/en/articles/12591856-chatgpt-atlas-release-notes); [WindowsForum, 2026-08-08](https://windowsforum.com/windows-news.4/chatgpt-atlas-shuts-down-august-9-without-a-windows-release.442085/) (secondary). One secondary source gives 9 July 2026 as the announcement date; the exact date is not confirmed by OpenAI's page.
- **Perplexity Comet** is Chromium-based and "inherits" Chrome accessibility, including compatibility with external screen readers. Dedicated **TalkBack support "is not yet implemented"**, and AI image descriptions and richer screen-reader interaction are described as future aspirations. — [Perplexity Help: Accessibility on Comet](https://www.perplexity.ai/help-center/comet/en/articles/11583833-accessibility-on-comet)
- **Claude in Chrome**: no dedicated screen-reader review was found. A bug report says the extension popup was not accessible to screen readers on Windows 11 (marked closed; resolution unknown). Separately, claude.ai's streaming live regions make NVDA and JAWS re-read partial text. — [claudeissues.com #40403](https://claudeissues.com/issue/40403-claude-in-chrome-extension-popup-not-accessible-to-screen-readers); [DEV Community NVDA analysis of claude.ai](https://dev.to/wiscer/screen-reader-experience-analysis-on-claudeai-433a) (user reports)
- How the agents perceive pages, from secondary sources only:
  - OpenAI publisher guidance reportedly says Atlas "uses ARIA tags… to interpret page structure" ([Kick Point](https://kickpoint.ca/chatgpt-atlas-browser-aria-tags-guide/)).
  - Perplexity's BrowseSafe paper reportedly describes "hybrid context management combining accessibility tree snapshots with selective vision" (cited in [nohacks.co](https://nohacks.co/blog/how-ai-agents-see-your-website)).
  - Sources conflict on whether Claude in Chrome reads the accessibility tree first or screenshots ([nohacks.co](https://nohacks.co/blog/how-ai-agents-see-your-website)).

**Startups and products aimed specifically at blind users**
- **Guide** is a Windows desktop AI app for blind and low-vision users that "takes over your keyboard and mouse". Per users, it takes screenshots, then scrolls or clicks. The AppleVis forum thread is from March 2025. — [AppleVis thread](https://applevis.com/comment/186708) (403 on fetch; search snippet)
- A secondary Substack review (April 21, 2026) says Guide is built for NVDA and JAWS, narrates each step, has a stop key, costs $8/month, and uses Claude computer use under the hood. It took about 12 minutes for one Instacart order and needed one manual redirect. — [Substack "Can AI Do Your Shopping?"](https://omo1426824.substack.com/p/can-ai-do-your-shopping-5-computer). **This is unverified: no official Guide product page was found, and the testing method is not described.**
- **Overlays** (accessiBe, UserWay, AudioEye and others) are AI widgets installed by the site owner that change the page. On January 3, 2025 the FTC proposed, and in April 2025 finalized, a $1M order against accessiBe for deceptive claims that its AI could make sites WCAG-compliant. The complaint says the plug-in failed to make basic components accessible, such as navigation menus, form fields and image descriptions. The NFB had called accessiBe's practices "disrespectful and misleading" in 2021. — [FTC press release, Jan 2025](https://www.ftc.gov/news-events/news/press-releases/2025/01/ftc-order-requires-online-marketer-pay-1-million-deceptive-claims-its-ai-product-could-make-websites); [FTC final order, Apr 2025](https://ftc.gov/news-events/news/press-releases/2025/04/ftc-approves-final-order-requiring-accessibe-pay-1-million); [TechCrunch](https://techcrunch.com/2025/01/03/ftc-orders-ai-accessibility-startup-accessibe-to-pay-1m-for-misleading-advertising); [Adrian Roselli](https://adrianroselli.com/2025/01/ftc-catches-up-to-accessibe.html)

### Inferences
- The market splits three ways:
  - **Describe and answer:** Picture Smart, Page Explorer, AI Content Describer, Be My AI, Narrator, TalkBack, Chrome and Edge image descriptions.
  - **Act for the user:** auto browse, Browse with Copilot, Comet, Guide, the NVDA add-on's computer control.
  - **Site-owner overlays** that change the page but have a poor reputation and an FTC finding against the largest vendor.

  The project's model fills a fourth slot: **user-initiated, previewed, reversible changes to the page itself**. No shipping product found occupies it.
- JAWS's saved AI graphic labels are the closest precedent for "remember fixes per site". They are limited to one label per focused graphic, per user, inside JAWS. Nothing found covers structure, ARIA states, keyboard behavior or sharing.
- Atlas's retirement shows the general AI browser category is unstable. Building on Chrome plus an extension avoids that dependency.

### Gaps
- Whether Page Explorer reads the DOM/virtual buffer or a screenshot, and whether it can move focus to a region, is undocumented in the sources reached (Freedom Scientific pages were blocked).
- Whether JAWS AI labels are saved per page, per domain or globally, and whether they can be exported or shared, is not confirmed.
- Language support for JAWS AI features, Be My AI (including Hebrew), Gemini in Chrome (beyond the English device requirement) and Claude in Chrome was not found in primary sources.
- No official site or documentation for Guide was found. Its features and pricing rest on one secondary review.
- Whether the Apple features announced in May 2026 shipped by December 2026, and whether they apply to Safari web content, was not verified.
- No other verified startup focused on blind *web* navigation was found. Other names should not be added without verification.

## Q2. Per tool: describe vs. change the page, actions, persistence and sharing, screen vs. DOM input, Hebrew

### Takeaway
No shipping tool combines page-level semantic repair, persistence and element-exact grounding. Describers return prose and leave the page unchanged. Agents act but leave the page as inaccessible as before. The only persistent fix is JAWS's per-user AI graphic label. Hebrew is confirmed only for TalkBack 16.1's Gemini features and for Envision's text and glasses features.

### Cited Findings

| Tool | Mode | Takes actions? | Persistence / sharing | Input | Hebrew |
|---|---|---|---|---|---|
| JAWS Page Explorer (2026) | One-off page overview and Q&A; lists navigation keys | Not documented | None documented | Not documented | Not documented |
| JAWS AI graphic label (2026) | **Changes what JAWS announces** for one focused element (a label) | No | **Auto-saved per user**; scope unknown; no sharing | Screenshot of the focused element | Not documented |
| JAWS Picture Smart AI | One-off description, more detail on request | No | No | Image or screenshot | Not documented |
| NVDA AI Content Describer | One-off description plus chat | **Beta computer control** (mouse and keyboard) | Optional response cache only | Screenshot (focus, navigator, screen), camera, clipboard | Not documented |
| Narrator rich descriptions / Copilot | One-off description | No | No | Image or screen | Not documented |
| TalkBack Describe screen / Ask Gemini | One-off description plus Q&A | No | No | Screenshot (secondary) | **Yes, 16.1** |
| VoiceOver (May 2026 announcement) | Image descriptions; Voice Control natural-language targeting | Voice Control can act on what is named | No | Pixels (Screen Recognition); not specified | Not in Apple Intelligence language list |
| Chrome image descriptions | Fills in descriptions for unlabeled images, read by the screen reader | No | No | Image sent to Google | Not documented |
| Edge image descriptions | Same as Chrome | No | No | Image | Not documented |
| Gemini in Chrome auto browse | Agent | **Yes** (forms, carts) | Not described | "Page context" | **No: English device language required** |
| Edge Browse with Copilot | Agent | **Yes** | Not described | Not documented | Not documented |
| Comet | Agent browser | Yes | Not described | Accessibility tree plus vision (secondary) | Not documented |
| Be My AI (Windows) | One-off description plus chat | No | Chat history | Screenshot, files, webcam | Not verified |
| Guide | Agent for blind users | Yes | Not documented | Screenshots (user reports) | Not documented |
| Overlays (accessiBe and others) | Auto-remediation installed by the site owner | No | Site-wide, set by the owner | DOM | N/A |

Sources for the table, by row:
- JAWS rows: [avipworld JAWS 2026 notes](https://groups.google.com/g/avipworld/c/AObUPSoMsl4); [Freedom Scientific](https://www.freedomscientific.com/?p=12679)
- NVDA AI Content Describer: [GitHub README](https://github.com/cartertemm/AI-content-describer)
- Narrator: [Microsoft FAQ](https://support.microsoft.com/en-US/accessibility/windows/copilot/frequently-asked-questions-about-rich-image-descriptions)
- TalkBack: [TalkBack 16.0](https://support.google.com/accessibility/android/answer/16294093); [TalkBack 16.1](https://support.google.com/accessibility/android/answer/16561624?hl=en)
- VoiceOver: [Apple Newsroom](https://www.apple.com/newsroom/2026/05/apple-unveils-new-accessibility-features-and-updates-with-apple-intelligence/)
- Chrome image descriptions: [Chrome Help 9311597](https://support.google.com/chrome/answer/9311597)
- Edge image descriptions: [Edge blog](https://blogs.windows.com/msedgedev/2022/03/17/appears-to-say-microsoft-edge-auto-generated-image-labels/)
- Gemini auto browse: [Chrome Help 16821166](https://support.google.com/chrome/answer/16821166?hl=en)
- Browse with Copilot: [Microsoft Support](https://support.microsoft.com/en-us/Microsoft-Copilot/browse-with-copilot)
- Comet: [Perplexity Help](https://www.perplexity.ai/help-center/comet/en/articles/11583833-accessibility-on-comet)
- Be My AI: [Be My Eyes for Windows](https://bemyeyes.com/no/be-my-eyes-for-windows)
- Guide: [AppleVis](https://applevis.com/comment/186708)
- Overlays: [FTC](https://www.ftc.gov/news-events/news/press-releases/2025/01/ftc-order-requires-online-marketer-pay-1-million-deceptive-claims-its-ai-product-could-make-websites)

Further findings:
- Gemini auto browse acts by operating controls. In the one published blind-user test, it did not change page markup. Status messages in the side panel were announced by the screen reader, and a "Take Over Task" button stayed available. — [Blind Access Journal, March 2026](https://blindaccessjournal.com/2026/03/beyond-the-screen-reader-can-geminis-ai-agent-accessify-the-web/)
- Apple's Voice Control "say what you see" works around unlabeled elements by letting users describe them, not by adding labels. It is English only in four countries. — [Apple Newsroom](https://www.apple.com/newsroom/2026/05/apple-unveils-new-accessibility-features-and-updates-with-apple-intelligence/)
- Research prototype, not shipping: a browser plugin that uses an LLM to restructure page HTML in real time (heading hierarchy, labels) for screen-reader navigation in online shopping. It was evaluated with a BLV formative study, automated checks and interviews. — [Yu et al., arXiv 2502.18701, 2025](https://arxiv.org/abs/2502.18701) (preprint; no venue listed)

### Inferences
- The project's combination is not documented in any shipping tool found: exact element IDs, binding to live DOM nodes, ARIA and label injection previewed with Undo, focusing or activating a verified control, and planned per-site persistence. The nearest precedents are JAWS's saved AI labels (narrow scope) and overlays (owner-side, discredited).
- Hebrew support is thin across the board. Apple Intelligence and Gemini auto browse exclude it outright. This is a clear differentiator for an English/Hebrew tool.

### Gaps
- Per-site persistence and sharing for agents (Gemini, Copilot, Comet) is not documented. They may keep task memory, but no "fix memory" was found.
- No documentation was found on how any describer handles right-to-left (RTL) pages or mixed Hebrew/English content.

## Q3. Documented limits and user complaints

### Takeaway
Complaints cluster around hallucinations stated with confidence, no easy way to verify, focus disruption during agent actions, agent action not announced, low agent task success under assistive-technology conditions, inaccessible AI UIs, privacy of screenshot uploads, paywalls and quotas, and English/US-only availability. Persistence is absent everywhere except JAWS's labels.

### Cited Findings
- **Hallucinations stated with confidence.** Be My AI described a raincoat as "hearts and stars" when it was "clouds and raindrops", and ChatGPT replaced a user's name on their résumé. A participant said confident hallucinations about visual information "can be misleading to someone who isn't able to visually verify". — [Adnin & Das, ASSETS '24](https://maitraye.github.io/files/papers/BLV_GenAI_ASSETS24.pdf)
- **Real harm.** 21% of BLV visual-description users (61 people) said AI errors hurt them, against 9% of sighted disabled and 9% of nondisabled users. Examples include tax-form errors and a medication label misread as "chew 4 tablets 2 times per day". Accuracy ratings: 8% "extremely accurate", 57% "mostly", 29% "somewhat". — [AFB, "Innovation for Access" (Aug 2026)](https://afb.org/AIAssistiveTech)
- **Privacy of uploads.** 60% would prefer AI to a human reader for sensitive text *if* the tool neither saved nor shared images. That preference fell to 17% of disabled users (28% of nondisabled) when images go to a tech company. AFB recommends on-device processing options and clear data-use disclosure. — [AFB, Innovation for Access](https://afb.org/AIAssistiveTech); [AFB, "The AI Quagmire" (Mar 2026; survey n=1,735, Jul–Oct 2025)](https://afb.org/research-and-initiatives/research/summaries/ai-quagmire)
- Vendor privacy notes:
  - Chrome sends images to Google ([Chrome Help](https://support.google.com/chrome/answer/9311597)).
  - Picture Smart needs usage-data submission enabled so images go to external services ([U. Missouri KB](https://tdx.umsystem.edu/TDClient/36/DoIT/KB/PrintArticle?ID=1196)).
  - The NVDA add-on's free provider may train on images by default ([GitHub](https://github.com/cartertemm/AI-content-describer)).
  - The JAWS AI label is unavailable where company policy bars online AI ([JAWS 2026 notes](https://groups.google.com/g/avipworld/c/AObUPSoMsl4)).
- **Focus and orientation during agent actions.**
  - Gemini auto browse: a dialog "closed unexpectedly" and the page had to be reloaded. The author warns such events are "deeply disorienting" and that "the AI must also maintain a coherent focus environment throughout." — [Blind Access Journal, Mar 2026](https://blindaccessjournal.com/2026/03/beyond-the-screen-reader-can-geminis-ai-agent-accessify-the-web/)
  - Comet: a blind reviewer rated accessibility "so-so". Status messages are not auto-announced (they need ARIA live regions), and the browser keeps moving the cursor during tasks, so the user "has to hunt" for messages. — [Netzwoche, Oct 2025 (German)](https://www.netzwoche.ch/news/2025-10-07/perplexity-ki-browser-besorgt-zu-viele-konzertkarten-und-zu-wenig-parfum)
- **Narration conflict.** A secondary review says auto browse has "no live narration during browsing", only a summary at the end, and that it silently skipped unavailable items. This conflicts with Blind Access Journal, which reports status updates being announced. — [Substack, Apr 2026](https://omo1426824.substack.com/p/can-ai-do-your-shopping-5-computer) vs [Blind Access Journal](https://blindaccessjournal.com/2026/03/beyond-the-screen-reader-can-geminis-ai-agent-accessify-the-web/)
- **Inaccessible AI interfaces.**
  - Atlas at launch had unlabeled buttons ("button"), onboarding images read as file names ("Aura/Onboarding/background image") and a Gmail field that gave no feedback, "which made writing messages impossible." — [Taylor Arndt, 2025-10-21](https://taylorarndt.substack.com/p/accessibility-review-of-openais-new)
  - Claude in Chrome popup not reachable by screen readers ([issue report](https://claudeissues.com/issue/40403-claude-in-chrome-extension-popup-not-accessible-to-screen-readers)).
  - A vendor test of 30 AI tools with a blind tester graded 6 A, 13 B–C and 11 D–F; "80%… fell short of basic accessibility" ([accessibilitychecker.org, 2026](https://www.accessibilitychecker.org/ai-accessibility-study-2026/); vendor study, method unclear).
- **Agent reliability under assistive-technology conditions.** A default computer-use agent (CUA) completed 78.3% of tasks, but 41.67% when restricted to keyboard only and 28.3% with a magnifier. The CUA "did not reflect nuances of real AT use." — [A11y-CUA, CHI '26](https://arxiv.org/abs/2602.09310)
- **Agent reliability in real use.** The best agent (GPT-5) completed 52.5% of 1,258 real blind-user commands. Failures were grounding, planning, constraint tracking and termination. — [Kodandaram et al., EMNLP 2026, arXiv 2609.00524](https://arxiv.org/abs/2609.00524)
- **Reliability and quotas of add-ons.** AI Content Describer users reported 404 and network errors (Oct 2025, Jan 2026). Free tier allows 50 requests per day. — [nvda-users](https://groups.google.com/a/nvaccess.org/g/nvda-users/c/NurRCYly1lU); [GitHub](https://github.com/cartertemm/AI-content-describer)
- **Cost and availability.**
  - Gemini auto browse requires a paid AI Plus, Pro or Ultra plan, the US or India, English and age 18+ ([Chrome Help](https://support.google.com/chrome/answer/16821166?hl=en)).
  - Page Explorer is license-limited, possibly with a weekly query cap on Home licenses ([JAWS 2026 notes copy](https://groups.google.com/g/avipworld/c/AObUPSoMsl4)).
  - Apple Voice Control AI is English only in four countries ([Apple](https://www.apple.com/newsroom/2026/05/apple-unveils-new-accessibility-features-and-updates-with-apple-intelligence/)).
  - TalkBack Ask Gemini was English only at 16.0 ([Google](https://support.google.com/accessibility/android/answer/16294093)).
- **Latency of agents (secondary estimates).** About 12 minutes (Guide), 8 minutes (auto browse) and 18 minutes (Copilot, slowed by approval prompts) for a grocery order. — [Substack, Apr 2026](https://omo1426824.substack.com/p/can-ai-do-your-shopping-5-computer) (unverified method)
- **Overlays.** The FTC found accessiBe's plug-in failed to make menus, forms and image descriptions accessible. TechCrunch reports such tools can stop screen readers reading pages correctly. — [FTC](https://www.ftc.gov/news-events/news/press-releases/2025/01/ftc-order-requires-online-marketer-pay-1-million-deceptive-claims-its-ai-product-could-make-websites); [TechCrunch](https://techcrunch.com/2025/01/03/ftc-orders-ai-accessibility-startup-accessibe-to-pay-1m-for-misleading-advertising)

### Inferences
- The project's redacted screenshot answers the AFB privacy finding directly, as long as the redaction is explained to users. AFB's 60% vs 17% gap suggests disclosure of what is sent is a deciding factor.
- Fact-checked description claims and verified focus moves map onto the verification burden documented by Adnin & Das and AFB.
- The Blind Access Journal and Comet reports show that announcing what changed, and keeping focus stable, matter as much as task correctness. Undo, preview and focus management should be announced through live regions.
- Overlay history is a reputational risk. A user-side, opt-in, transparent tool should avoid compliance claims and be clearly distinguished from overlays.
- 30 seconds to 4 minutes per request is slower than one-shot describers, though secondary estimates for agent tasks run to many minutes. No study was found measuring BLV tolerance for latency in page repair.

### Gaps
- No primary latency measurements were found for Page Explorer, Be My AI desktop, TalkBack Describe screen or Chrome image descriptions.
- No documented user complaints were found specifically about AI output breaking the screen reader's virtual cursor or browse mode. JAWS and NVDA virtual-buffer refresh after DOM injection is an evidence gap.
- No systematic study was found of how AI describers handle dynamic content (SPAs, live updates).

## Q4. Peer-reviewed and preprint studies (2023–2026) on BLV use of generative AI and agents, and what users want

### Takeaway
Studies consistently show high use and value alongside low or misplaced trust, effortful verification, and under-specified control. Agent studies (CHI '26, EMNLP '26) show about 50% success on real blind-user commands. Users ask for contextual explanations, situated help, control over agent actions, verification support and on-device privacy.

### Cited Findings
- **Adnin & Das, "'I look at it as the king of knowledge': How Blind People Use and Understand Generative AI Tools"**, ASSETS '24 (note: **ASSETS, not CHI 2024**), DOI 10.1145/3663548.3675631. Interviews with 19 blind users of ChatGPT, Be My AI and similar tools, with screen-shared workflows. Findings:
  - Users verify by "turning to Google", re-asking in a new chat or another tool, and probing with follow-ups ("Prove to me that it's a guide dog").
  - Stakes drive verification: users do not "100% rely on AI" for financial or medical decisions.
  - Trust is often high ("90%", "99.999% of the time"), and source citations made users feel "I don't have to fact check".
  - Even skeptics trusted Be My AI descriptions because they were "detailed enough" and gave "independence".
  - The authors call for "seamless ways to verify information", for example checking consistency across repeated tries and summarizing inconsistencies.

  — [Preprint PDF](https://maitraye.github.io/files/papers/BLV_GenAI_ASSETS24.pdf)
- **Gonzalez (Penuela), Collins, Azenkot & Bennett, "Investigating Use Cases of AI-Powered Scene Description Applications for Blind and Low Vision People"**, CHI 2024, DOI 10.1145/3613904.3642211. A two-week diary study with 16 BLV participants. Mean satisfaction was 2.76/5 (SD 1.49) and trust 2.43/4 (SD 1.16); descriptions "still need significant improvements". A Google Research listing uses the alternate title "Understanding Use Cases for AI-Powered Visual Interpretation Services". — [arXiv 2403.15604](https://arxiv.org/abs/2403.15604); [Google Research](https://research.google/pubs/understanding-use-cases-for-ai-powered-visual-interpretation-services/)
- **Xie et al., Be My AI studies** (14 visually impaired users, interviews plus analysis of descriptions). They report hallucinations, subjective interpretations in social and stylistic contexts, and inaccurate identification of people. — [arXiv 2502.16098 "Beyond Visual Perception…"](https://arxiv.org/abs/2502.16098); [arXiv 2407.08882 "Emerging Practices for LMM Assistance…"](https://arxiv.org/abs/2407.08882) (venues not verified in this session)
- **Mohanbabu, Natalie, Kim, Guo & Pavel, "A11y-CUA Dataset: Characterizing the Accessibility Gap in Computer Use Agents"**, CHI '26 (published 2026-04-13), DOI 10.1145/3772318.3791896.
  - Data: 40.4 hours and 158,325 events from BLV and sighted users across 60 tasks.
  - BLV users are keyboard-dominant, with sequential vs shortcut-based navigation styles.
  - The CUA succeeded on 78.3% of tasks by default, 41.67% keyboard-only and 28.3% with a magnifier. "CUAs do not reflect interactions by BLVUs who use AT."

  — [arXiv 2602.09310](https://arxiv.org/abs/2602.09310); [Crossref](https://api.crossref.org/works/10.1145%2F3772318.3791896)
- **Kodandaram, Reddy, Bi, Zhou, Ramakrishnan & Ashok, "Are We There Yet? Assessing Computer-Use Agents for Blind Users' Accessible Interaction with Desktop Applications"**, EMNLP 2026 main. A three-week diary study of 8 blind users with OLLA, a screen-reader-accessible CUA layer: 1,258 commands across 12 apps. GPT-5 reached 52.5% success, and interviews surfaced "beyond-automation needs". — [arXiv 2609.00524](https://arxiv.org/abs/2609.00524)
- **Follow-up: "When AI Agents Fall Short: Evaluating Computer-Use Agents for Nonvisual Interaction"** (submitted 2026-12-04; Agent Evaluation Science Symposium). Partial attempts achieved 68.3% of required steps. Participants emphasized **contextual explanations, situated assistance, and control over agent actions**. The authors call for evaluation of reliability and usefulness, not only completion. — [arXiv 2612.07780](https://arxiv.org/abs/2612.07780)
- **Chen et al., "From Struggle to Success: Context-Aware Guidance for Screen Reader Users in Computer Use" (AskEase)**, conditionally accepted to CHI 2026. In a within-subjects study with 12 screen-reader users, on-demand, screen-reader-friendly step-by-step guidance significantly improved task success and reduced workload. — [arXiv 2601.18092](https://arxiv.org/abs/2601.18092)
- **Collins et al., an LLM "sighted guide" in social VR** (16 BLV; CHI '26-related). With other people present, participants "rationalized its mistakes based on its appearance". This is evidence of over-forgiveness and overtrust in AI helpers. — [arXiv 2603.09964](https://arxiv.org/abs/2603.09964)
- **AFB, "The AI Quagmire"** (Mar 2026; n=1,735, of whom 1,070 disabled) and **"Innovation for Access"** (Aug 2026; 290 BLV visual-description users).
  - 79% of BLV participants use AI visual description, and 51% daily. Top uses: reading text 93%, photos 78%, scenes 78%.
  - Recommendations: let users customize output detail, disclose accuracy, give users control over training data, build on-device options, do not censor descriptions without consent, and warn against overreliance in high-stakes contexts.

  — [AFB AI Quagmire](https://afb.org/research-and-initiatives/research/summaries/ai-quagmire); [AFB AI Assistive Tech](https://afb.org/AIAssistiveTech)
- Additional 2026 journal studies, found via search snippets only; full text blocked, so verify before citing:
  - "Conversational AI for Digital Accessibility: An Experimental Study Involving Blind and Low Vision Users" (Int. J. Human–Computer Interaction, 2026; 30 BLV) reportedly found an LLM conversational browsing system gave better UX than screen readers alone ([T&F](https://www.tandfonline.com/doi/full/10.1080/10447318.2026.2659951)).
  - "From tabbing to talking: LLM-driven conversational agents for web form interaction" (IJHCS; 18 BVI participants) on data entry, navigation and input verification ([ScienceDirect](https://www.sciencedirect.com/science/article/pii/S1071581926002004)).

### Inferences
- What users want, across the studies above:
  - **Control:** stop, take over, approve steps.
  - **Verification** that does not require sighted help.
  - **Transparency:** what the AI is doing, as it does it.
  - **Contextual, situated help** rather than full automation.
  - **Privacy:** no storage, on-device where possible.
  - **Customizable detail.**
- Preview with Undo, element-exact grounding, and fact-checked claims match these asks. Full autonomy does not match them as well, given about 50% agent success and the "beyond-automation" findings.
- Adnin & Das found that citations reduce users' felt need to fact-check. Showing evidence (for example "this label came from element X; focus moved there") could build calibrated trust, or overtrust, so it should be designed deliberately.

### Gaps
- The "Morae" UIST 2024 paper (pausing UI agents for BLV user choices) was not verified in this session, so it is not cited.
- No peer-reviewed study was found that evaluates **user-side AI page modification** (ARIA and label injection) with BLV users in the wild. Yu et al. 2025 is a preprint with no reported numbers in its abstract.
- No peer-reviewed study was found on JAWS Page Explorer, JAWS AI labels, TalkBack Describe screen, or Gemini auto browse with BLV users.
- No study was found on Hebrew-speaking BLV users and generative AI.

## Q5. Gaps: needs unmet by every shipping tool as of December 2026

### Takeaway
No shipping tool lets a blind user ask, in their own words and language, for a specific part of a live web page to be repaired, previewed, verified, undone and remembered, so that the screen reader and keyboard work better on later visits. Describers explain, agents act once, and overlays are owner-installed and discredited.

### Cited Findings
- **Persistent, user-owned page repair beyond single labels.** The only shipping persistence is JAWS's auto-saved AI label for one focused graphic. Nothing found covers ARIA roles and states, headings, keyboard handlers, or sharing fixes across users. — [JAWS 2026 notes copy](https://groups.google.com/g/avipworld/c/AObUPSoMsl4); agents' help pages describe no fix memory ([Chrome Help](https://support.google.com/chrome/answer/16821166?hl=en); [Microsoft Support](https://support.microsoft.com/en-us/Microsoft-Copilot/browse-with-copilot))
- **Agents complete tasks but leave the page as it was.** Gemini auto browse operated a custom dropdown the user could not operate, but the page markup was not described as changing. — [Blind Access Journal](https://blindaccessjournal.com/2026/03/beyond-the-screen-reader-can-geminis-ai-agent-accessify-the-web/)
- **Reliable agents under assistive-technology conditions.** Success is 41.67% keyboard-only ([A11y-CUA](https://arxiv.org/abs/2602.09310)) and 52.5% on real blind-user commands ([Kodandaram et al.](https://arxiv.org/abs/2609.00524)).
- **Element-grounded verification of AI claims.** Users verify by re-asking, searching or asking sighted people. The authors call for "seamless ways to verify". No shipping describer was found that links its claims to specific page elements or moves focus to them. — [Adnin & Das](https://maitraye.github.io/files/papers/BLV_GenAI_ASSETS24.pdf); [AFB](https://afb.org/AIAssistiveTech)
- **Coherent focus and announcements during AI changes.** — [Blind Access Journal](https://blindaccessjournal.com/2026/03/beyond-the-screen-reader-can-geminis-ai-agent-accessify-the-web/); [Netzwoche on Comet](https://www.netzwoche.ch/news/2025-10-07/perplexity-ki-browser-besorgt-zu-viele-konzertkarten-und-zu-wenig-parfum)
- **Hebrew and other languages beyond the big ones.** Apple Intelligence excludes Hebrew, Voice Control AI is English only, and auto browse requires an English device language. TalkBack 16.1 (Hebrew listed) and Envision (Hebrew reading and glasses) are the exceptions found. — [Apple](https://www.apple.com/newsroom/2026/05/apple-unveils-new-accessibility-features-and-updates-with-apple-intelligence/); [Chrome Help](https://support.google.com/chrome/answer/16821166?hl=en); [TalkBack 16.1](https://support.google.com/accessibility/android/answer/16561624?hl=en); [Envision](https://www.letsenvision.com/updates/glasses)
- **Privacy-preserving capture.** Users strongly prefer tools that neither store nor share images (60% vs 17%). Shipping web describers send images to Google, Microsoft or LLM vendors, and none documents redaction. — [AFB](https://afb.org/AIAssistiveTech); [Chrome Help](https://support.google.com/chrome/answer/9311597)
- **Free, unmetered access.** Many AI features are paid or capped: Page Explorer by license tier, auto browse by subscription, add-on free tiers at 50 per day. — [JAWS notes copy](https://groups.google.com/g/avipworld/c/AObUPSoMsl4); [Chrome Help](https://support.google.com/chrome/answer/16821166?hl=en); [GitHub](https://github.com/cartertemm/AI-content-describer)

### Inferences
- Gaps the project is positioned for:
  1. User-initiated, previewed, reversible DOM-level repair.
  2. Element-exact grounding with verified focus and activation.
  3. Fact-checked screen descriptions.
  4. Per-site persistence (planned).
  5. Hebrew.
  6. Redacted capture.
- Gaps the project does not yet address:
  - Sharing fixes across users. No shipping tool does this, and it carries overlay-like risks if fixes are wrong.
  - Re-applying fixes when content changes dynamically.
  - Latency: 30 s–4 min vs seconds for describers.
- The strongest differentiators to validate with users: (a) whether persistent fixes actually work with the JAWS and NVDA virtual buffer after injection, and (b) whether preview, Undo and announcements give the "control over agent actions" the studies ask for.

### Gaps
- Crowd-shared or community fix repositories (historical research systems) were not researched in this session. Whether any shipping tool shares fixes across users is "none found", not "confirmed none".
- No evidence was found on how blind users judge a 30 s–4 min wait per request, compared with immediate description or a long agent run.
