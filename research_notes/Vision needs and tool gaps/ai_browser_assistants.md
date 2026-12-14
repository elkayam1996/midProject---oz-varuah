# AI browser assistants and AI page-modification tools for people with vision problems (as of 2026-12-14)

Research date: 2026-12-14. This builds on `research_notes/Unmet web needs of blind users/ai_assistive_tools_landscape.md` and `page_repair_and_agent_prior_art.md`, and only adds what is new or was not covered there. That earlier work covered Atlas's retirement, the screen-reader AI features, Be My AI desktop, the overlay/FTC history, and Wanscher et al. 2026 (unchecked LLM CSS gave 24 improvements and 20 regressions in 100 trials).

Each finding carries a label:
- **[Doc YYYY]**: vendor documentation, a help page, a release note, or a store listing (a listing is the developer describing their own product).
- **[Hands-on YYYY]**: a hands-on test or review.
- **[Study YYYY]**: a peer-reviewed paper or preprint.
- **[Forum: n people, YYYY]**: forum posts, counted by separate people.
- **[News YYYY]**: secondary press that is not a hands-on test.

"(fetched)" means I read the page itself. "(search excerpt)" means the claim comes from a search-result summary and should be re-checked before it is quoted.

## Q1. Which AI browser assistants exist, where and at what price, and can any of them change the page itself (DOM/CSS) when asked?

### Takeaway
None of the major AI browser assistants documents changing a page's appearance or layout on request. That covers Gemini in Chrome, Copilot in Edge, Comet, Opera Neon, Dia, Brave Leo, Firefox Smart Window and Claude in Chrome. They answer questions, summarize, and click or type for the user. The one exception is a platform feature, not an assistant: Safari's **"Create an Extension"** in iOS 27 (beta as of August 2026) builds an extension from a typed description, and Apple's own example is "Set the minimum font size to 14pt". Claude in Chrome contains a JavaScript tool that *could* change the DOM, but this is not a documented, undoable or persistent feature.

### Cited Findings

**Gemini in Chrome (Google)**
- The help page lists what Gemini in Chrome does with pages (fetched 2026-12-14):
  - Answers questions about the current tab, and up to 10 shared tabs.
  - Can "Summarize key takeaways from an article" and "Compare or consolidate information across pages".
  - Can "Complete multi-step actions on your behalf" through auto browse.
  - Summarizes or recalls audio and video.

  It documents no ability to change a page's text, styling or layout. Requirements: Chromebook Plus, Mac or Windows; the latest Chrome; signed in; not in Incognito; a supported device language; age 13+ (auto browse 18+). **[Doc 2026]** — [Google Help: Use Gemini in Chrome](https://support.google.com/gemini/answer/16283624?hl=en)
- Google's 2026-01-28 announcement covers three things. Gemini moved into a side panel. "Nano Banana" can transform images on the page. "Chrome auto browse" is for **AI Pro and Ultra subscribers in the U.S.** and pauses for confirmation before purchases. The features were described as for US users on macOS, Windows and Chromebook Plus. **[Doc 2026]** (search excerpt) — [Google blog, "The new era of browsing"](https://blog.google/products-and-platforms/products/chrome/gemini-3-auto-browse/); [BGR](https://bgr.com/2087015/gemini-in-chrome-2026-features-auto-browse)
  - Conflict: the earlier notes recorded auto browse as available in "US or India", from the Chrome Help page. The January 2026 blog and a March 2026 report say US only. Treat auto browse as US-first and paid either way.
- **Skills in Chrome** launched 2026-04-14 and are covered below under Q3. **[Doc 2026]** — [Google blog](https://blog.google/products-and-platforms/products/chrome/skills-in-chrome/)
- **Gemini in Chrome expansions in 2026**:
  - 2026-03: India, New Zealand and Canada, plus "more than 50 additional languages". **[Doc/News 2026]** — [Workspace Updates, 2026-03-13](https://workspaceupdates.googleblog.com/2026/03/gemini-in-chrome-expands-to-more-countries-and-languages.html); [TechCrunch, 2026-03-10](https://techcrunch.com/2026/03/10/google-gemini-chrome-expands-to-india-canada-new-zealand/)
  - 2026-04-20: seven more countries (TechCrunch headline only, not read). — [TechCrunch](https://techcrunch.com/2026/04/20/google-rolls-out-gemini-in-chrome-in-seven-new-countries/)
  - 2026-06-10 to 06-16: "Latin America, Africa, the Middle East, and more", on ChromeOS, macOS and Windows, for personal accounts and all Workspace plans. **[Doc 2026]** (fetched) — [Workspace Updates, 2026-06-16](https://workspaceupdates.googleblog.com/2026/06/expanded-availability-gemini-in-chrome.html?hl=en)
  - GSMArena says the EU is still excluded. **[News 2026]** — [GSMArena](https://www.gsmarena.com/google_expands_gemini_in_chrome_to_many_more_countries-news-73221.php)
- I found no Google documentation and no hands-on test showing Gemini in Chrome enlarging text, removing a sticky header, raising contrast or labelling a chart *on the page* when asked. **Not verified. It should not be assumed.**

**Microsoft Edge: Copilot (Copilot Mode retired 2026-05-13)**
- On 2026-05-13 Microsoft retired the separate "Copilot Mode" and folded its features into ordinary Edge. **[Doc 2026]** (fetched) — [Microsoft Edge blog, 2026-05-13](https://blogs.windows.com/msedgedev/2026/05/13/new-updates-to-edge-across-desktop-and-mobile/); [TechRepublic](https://techrepublic.com/article/news-microsoft-retires-copilot-mode-edge)
- Features and availability as stated in that post:

  | Feature | What it does | Availability |
  |---|---|---|
  | Multi-tab reasoning | Reasons across open tabs | "all Copilot markets" |
  | Browsing-history use and long-term memory | Uses history and past chats, with permission | "all Copilot markets" |
  | Vision and Voice | Screen sharing with spoken conversation | "available to everyone on desktop and now in the Edge mobile app" |
  | Journeys | Groups browsing history into topics | Free on desktop in English markets only (en-US, en-GB, en-CA, en-AU, en-NZ, en-IN, en-SG); mobile US only |
  | Writing assistant | Drafts and rewrites in text fields | US only |
  | Podcasts | Turns tabs into audio | English only |
  | **Browse with Copilot** (formerly Actions) | Agent that acts in the browser | Desktop only, "for Microsoft 365 Premium Subscribers in the U.S. only", with usage limits |

  The post says nothing about accessibility, text size, contrast or restyling pages. Vision is described as screen sharing and talking about what you see, not as changing the page. **[Doc 2026]** — [Edge blog](https://blogs.windows.com/msedgedev/2026/05/13/new-updates-to-edge-across-desktop-and-mobile/)

**Claude in Chrome (Anthropic)**
- The help page (dated 2026-10-30) gives:
  - Plans: "available on paid plans (Pro, Max, Ultra, Team, and Enterprise)".
  - Browsers: Google Chrome only, "not supported on other Chromium-based web browsers or mobile devices".
  - Abilities: Claude "can act on it, reading, clicking, typing, navigating, and filling forms". It takes screenshots and reads console, network and DOM state.
  - Prompts can be saved as **shortcuts** and run on a schedule.

  It does **not** document running JavaScript or changing the page. Regions are not stated. **[Doc 2026]** (fetched) — [Claude Help Center](https://support.claude.com/en/articles/12012173-getting-started-with-claude-in-chrome)
- A third-party reading of the extension's source code (v1.0.56, gist dated 2026-03-01) lists 21 tools. One is `javascript_tool`, described as "Execute JavaScript code in the context of the current page", which "can interact with the DOM". In principle, then, Claude can inject CSS when asked. Nothing in that analysis or in Anthropic's documentation describes previewing, undoing, saving per site or checking such changes. **[Doc, unofficial analysis 2026]** — [gist by sshh12](https://gist.github.com/sshh12/e352c053627ccbe1636781f73d6d715b)
- The Chrome Web Store listing showed version 1.0.71, updated 2026-05-19 (search excerpt; it may have been updated since). — [Chrome Web Store](https://chromewebstore.google.com/detail/claude/fcoeoabgfenejglbffodgkkbkcdhcgfn)

**Perplexity Comet**
- Comet is free: on Android since 2025-11-20 and on iPhone/iPad since 2026-03-18. Paid Perplexity plans start at $20/month. **[News 2025–2026]** — [TechCrunch](https://www.techcrunch.com/2025/11/20/perplexity-brings-its-ai-browser-comet-to-android/); [MacRumors, 2026-03-18](https://www.macrumors.com/2026/03/18/perplexity-comet-browser-iphone/)
- Comet has a non-AI per-tab shortcut, **Alt+N, "Toggle dark mode for websites"**. In September 2025 Perplexity's CEO said a "Global Dark Mode toggle" was "coming soon"; whether it shipped is unverified. I found no evidence that the Comet *assistant* changes font size, contrast or layout on request. **[News 2025]** — [Windows Report](https://windowsreport.com/perplexity-comet-browsers-built%e2%80%91in-dark-mode-shortcut-might-make-you-ditch-chrome/); [LatestLY](https://www.latestly.com/socially/technology/comet-browser-to-get-global-dark-mode-toggle-in-upcoming-update-announces-perplexity-ceo-aravind-srinivas-7113304.html)

**ChatGPT Atlas (OpenAI)**
- Atlas has been retired. The earlier notes cite OpenAI's release-notes page and give a shutdown of about 2026-08-09; nothing new was found. OpenAI's own 2026 accessibility story is about a user who had ChatGPT *write bookmarklets*, not about Atlas restyling pages (see Q4). — [OpenAI Help: Atlas release notes](https://help.openai.com/en/articles/12591856-chatgpt-atlas-release-notes)

**Opera Neon**
- Neon's help FAQ describes three modes:
  - **Chat** sees open pages and tasks and shows which tabs it is using.
  - **Do** is the agent that "executes tasks on the live web".
  - **Make** builds small apps and reports.

  "Cards" are reusable prompt templates. It runs on macOS and Windows, and Chat and Do data is kept 30 days. Nothing describes restyling the page the user is on. **[Doc 2026]** (search excerpt) — [Opera Help: Neon FAQ](https://help.opera.com/en/?p=83328); [9to5Mac, 2025-09-30 launch](https://9to5mac.com/2025/09/30/opera-releases-neon-its-ai-powered-browser-with-a-built-in-agent/)
- Price was not verified in this session.

**Dia (The Browser Company / Atlassian) and Arc**
- Atlassian bought The Browser Company for about $610M in cash. The deal was announced in September 2025 and closed in October 2025. **[Doc 2025]** — [Atlassian blog](https://www.atlassian.com/blog/announcements/atlassian-acquires-the-browser-company)
- Dia for Windows:
  - Shipped 2026-10-06/07 as an early build "not recommended for daily use". **[News 2026]** — [PiunikaWeb, 2026-10-07](https://piunikaweb.com/2026/10/07/dia-browser-windows-launch/)
  - Custom **Skills** (saved prompts) arrived on Windows in v1.2.0. **[News 2026]** — [PiunikaWeb, 2026-10-16](https://piunikaweb.com/2026/10/16/dia-update-github-live-groups-custom-skills/)
  - Its full agent experience was "still to come" at launch. **[News 2026]** — [PiunikaWeb, 2026-10-07](https://piunikaweb.com/2026/10/07/dia-browser-windows-launch/); [Dia changelog](https://www.diabrowser.com/changelog)
  - No restyling feature was found.
- Arc **Boosts** let users restyle websites by hand (colors, fonts, and "Zap" to remove sections), with no AI involved. Creating Boosts from a prompt was reported only as a **prototype**. Arc Max's AI features (2023) were "Ask on Page", "Tidy Tab Titles" and similar. **[News 2023]** — [TechCrunch, 2023-10-03](https://techcrunch.com/2023/10/03/arc-browsers-new-ai-powered-features-combine-openai-and-anthropics-models); [Arc Help: Arc Max](https://resources.arc.net/hc/en-us/articles/19335160678679); [Wikipedia: Arc](https://www.wikipedia.org/wiki/Arc_(browser))

**Brave Leo**
- Brave's agentic "AI browsing" started in Nightly in December 2025. On 2026-05-05 it moved to "early testing in all release channels", behind a brave://flags opt-in. It runs in a **separate profile** with no access to the user's cookies, and a **second model checks the agent's actions**. Leo chats with GLM 5.3 Flash gained end-to-end encryption on 2026-10-15. No restyling feature was found. **[Doc 2025–2026]** — [Brave blog: AI browsing](https://brave.com/blog/ai-browsing/); [Brave AI news](https://brave.com/category/ai-news-features); [gHacks, 2025-12-12](https://www.ghacks.net/2025/12/12/brave-browser-is-testing-agentic-ai-browsing-in-its-nightly-version/)

**Firefox (Mozilla)**
- **Smart Window** (beta) added the following:
  - August 2026: Exa-powered search answers and tab summaries. **[News 2026]** — [SiliconANGLE, 2026-08-18](https://siliconangle.com/2026/08/18/firefox-updates-smart-window-a-new-in-browser-ai-assistant-that-can-keep-up-with-you/)
  - September 2026: rollout in France. **[Doc 2026]** — [Mozilla blog](https://blog.mozilla.org/firefox/firefox-smart-window/)
  - 2026-10-27: form autofill and `/watch` page monitoring, English only in the US and Canada. **[News 2026]** — [9to5Mac, 2026-10-27](https://9to5mac.com/2026/10/27/firefoxs-ai-powered-smart-window-gets-form-autofill-and-website-monitoring/)
- Firefox 148 (2026-02-24) added "AI Controls" to switch AI features off. No restyling feature was found. **[News 2026]** (search excerpt) — [AIMultiple](https://research.aimultiple.com/ai-web-browser)

**Safari / Apple Intelligence**
- **iOS 27 Safari "Create an Extension"** (MacRumors guide, 2026-08-24):
  - Open Safari settings from the URL bar, tap Create an Extension, and "type in whatever you want an extension to do".
  - Examples given: "Set the minimum font size to 14pt" and "Style websites like 90s websites with bold colors and type".
  - It requires Apple Intelligence (iPhone 15 Pro and later).
  - At the time of the guide, iOS 27 was in developer and public beta, with launch "in the fall".
  - The guide does not say how it works, does not frame it as an accessibility feature, and does not mention undo, verification, language or region.

  **[News/Doc 2026]** (fetched) — [MacRumors iOS 27 Safari guide](https://www.macrumors.com/guide/ios-27-safari/); [iDownloadBlog](https://www.idownloadblog.com/?p=1062668)
- Safari can also summarize web pages with Apple Intelligence. macOS 27 adds Visual Intelligence on a selected part of a page. **[Doc 2026]** — [Apple Support: summaries in Safari](https://support.apple.com/guide/mac-help/mchl62d5873e)

**Sidebar AI extensions: Monica, Sider, HARPA AI, MaxAI**
- HARPA AI's Chrome Web Store listing names "JavaScript Support" among its automation features. It is paid, and one reviewer says "you have to pay to use this". No documented "restyle this page" feature was found. **[Doc 2026]** (search excerpt) — [HARPA AI listing](https://chromewebstore.google.com/detail/eanggfilgoajaocelnaflolkadkeghjp)
- Third-party reviews describe Sider and Monica as tools for chat, summarizing and writing, with no page editing. **[News 2026]** — [Blaze Today](https://blaze.today/blog/harpa-ai-alternatives/)
- MaxAI was **not checked**.

**Summary table: capability as documented, December 2026**

| Tool | Changes page appearance on request? | Acts on page? | Saves anything per site? | Price / where |
|---|---|---|---|---|
| Gemini in Chrome | Not documented | Auto browse (US, AI Pro/Ultra) | Skills = saved prompts | Free chat in listed regions |
| Copilot in Edge | Not documented | Browse with Copilot (US, M365 Premium) | Long-term memory of chats | Free chat in Copilot markets |
| Claude in Chrome | Undocumented JS tool could do it; no undo or persistence | Yes | Shortcuts = saved prompts | Paid Claude plans; Chrome only |
| Comet | Only the non-AI Alt+N dark mode | Yes | Not documented | Free |
| Opera Neon | Not documented | Neon Do | Cards = prompt templates | Not verified |
| Dia | Not documented | Partial | Skills = saved prompts | Not verified |
| Brave Leo | Not documented | Early-test agent | Not documented | Free |
| Firefox Smart Window | Not documented | Autofill, /watch | Not documented | Free beta; US/CA/FR |
| Safari iOS 27 | **Yes, via AI-built extension** (beta, Aug 2026) | No | The extension persists | Apple Intelligence iPhones |
| Monica / Sider / HARPA | Not documented (HARPA has JS automation) | HARPA automates | HARPA commands | Freemium/paid |

### Inferences
- The large AI browsers treat a page as something to **read or operate**, not something to **restyle for the reader**. Their "skills" and "shortcuts" save the *prompt*, not the *result*. Re-running a prompt regenerates the output every time, costs a model call, and can come out differently. None of them offers "remember this change for this site".
- Apple's "Create an Extension" is the closest move by a platform vendor toward "describe it and the page changes, persistently". It is iPhone Safari only (per the guide), needs Apple Intelligence (which does not support Hebrew; see Q5), and has no documented checking. It is a warning that the core gesture is becoming a commodity. It does not cover a low-vision profile, chart labels, or checked changes on desktop Chrome.
- Claude in Chrome shows that a general agent with page-level JavaScript *can* do what we do, ad hoc. Without a programmer/validator split, undo and per-site storage, each request is a one-off, unchecked DOM edit. That is exactly the "blind edits" pattern Wanscher et al. measured as a coin flip.

### Gaps
- No hands-on test was found of asking Gemini in Chrome, Copilot, Comet, Neon, Dia or Claude in Chrome to "make the text bigger", "remove the sticky header", "fix this low-contrast text", "label these chart lines" or "add words where only color shows status". Whether they would decline, explain browser settings, or (for Claude) inject CSS is **unverified**. A quick in-house test would settle it.
- Whether iOS 27 "Create an Extension" shipped in the final iOS 27 release, comes to macOS or iPadOS Safari, and what code it generates (CSS or JS) was not verified.
- Opera Neon and Dia pricing, Comet Plus pricing, and MaxAI's features were not verified.
- Whether Copilot Vision can "highlight" elements on a page in 2026 was not confirmed. The May 2026 post does not mention it.

## Q2. AI extensions that restyle pages by prompt: how reliable are they, can the user undo, do they remember per site, do they check their own changes?

### Takeaway
A small group of 2025–2026 extensions already does "describe a change → AI writes CSS or a script → it is injected → it is saved per domain and re-applied". Examples are Tweeks, Dispel, WebSkins, SpellWeb, PageMagic and VibeCSS. Most offer toggle, delete or revert. Only **WebSkins** describes any self-check: a screenshot, evaluate and refine loop. **None** checks changes against accessibility criteria. User bases are tiny (1 to about 7,000 users), none is built for low vision, and none has independent reliability testing. The only measured evidence on this pattern is still Wanscher et al. 2026, where unchecked LLM CSS made pages worse about as often as better.

### Cited Findings

| Extension | Store / users / ratings | Last update | How it changes the page | Per-site memory | Undo / control | Self-check | Accessibility focus |
|---|---|---|---|---|---|---|---|
| **Tweeks** (NextByte) | Chrome ~7,000 users, 4.9★ (45); Firefox ~565–630 users | 2026-07-09 (v0.0.7.20) | AI writes "small scripts"; user can "review/edit the code before enabling" | "apply only on the sites you choose" | "Toggle Tweeks on/off anytime" | None described | None; examples: hide YouTube Shorts, Amazon price tracker. Community library and sharing; in-app purchases |
| **Dispel** (Firefox) | 1 daily user, 1 rating | 2026-09-03 (v1.0.3) | Generates CSS from plain English; edit by chatting | "saved per domain and automatically reapply on future visits" | "Save, edit, or discard… revert safely" | None described | None; works with OpenAI, Anthropic, Google, OpenRouter, local Ollama |
| **WebSkins** (Uniget) | Chrome, no ratings | 2026-10-25 (v1.0.2) | Claude (user's own API key) generates CSS | "saved per domain and automatically applied when you revisit" | Not mentioned | **Multi-cycle: screenshot → evaluate → refine** | Mentions easier reading and dark mode; community marketplace |
| **SpellWeb** | Chrome, no ratings | 2025-12-30 (v0.1.0) | Prompt → CSS rule injected | "Rules persist per domain" | Side panel to inspect selector/CSS and delete rules | None | None; free built-in LLM or own key |
| **PageMagic** (khaledh, open source BSD-3) | Chrome; review June 2025 | 2025 | Claude API → CSS injected live | Per page or per domain | Edit, temporarily disable, delete | None | Reviewer suggests boosting contrast and font size "for vision problems" and removing flashing animations |
| **VibeCSS** | Chrome | n/a | Select an element, describe the change, CSS applied | "temporary (reload to reset)" | Reload | None | None |
| **Lens — AI Reading Adapter** | Chrome, 38 users, no ratings | 2026-07-14 (v0.5.0) | AI re-renders pages to a reading profile | Not mentioned | "one click from the original" | None described | **Yes: low vision, colour vision** (see Q3) |
| **EasyView** | Firefox, 3 daily users, 5.0★ (10) | 2026-11-10 (v1.1.2) | "Transform any website with natural-language prompts"; visual controls for fonts, sizes, spacing, contrast, colours | Not stated | Not stated | None | Dyslexia mode; paid; own API key option |

Sources, by row, all **[Doc]**:
- Tweeks: [Chrome Web Store](https://chromewebstore.google.com/detail/tweeks-customize-any-webs/fmkancpjcacjodknfjcpmgkccbhedkhc) (fetched); [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/tweeks/)
- Dispel: [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/dispel/) (via AMO API, fetched)
- WebSkins: [Chrome Web Store](https://chromewebstore.google.com/detail/webskins/fdjggaobnbpmajhobbcedeonbgmolala) (fetched)
- SpellWeb: [Chrome Web Store](https://chromewebstore.google.com/detail/piiojenfobgaidpagdophbalpdkcncij) (fetched)
- PageMagic: [Korben review, 2025-06-04](https://korben.info/en/pagemagic-ai-web-stylist-chrome.html) (fetched; **[Hands-on 2025]**, impressions only)
- VibeCSS: [Chrome Web Store](https://chromewebstore.google.com/detail/colipoagmianjahabfbghhpmeclolgad) (search excerpt)
- Lens: [Chrome Web Store](https://chromewebstore.google.com/detail/hckaknplfeioegmfhpopjndbiegkjabk) (fetched)
- EasyView: [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/easyview-in/) (via AMO API, fetched)

More tools seen only as titles or snippets: CSS-WebStyler, Cuttlefox, QuillMonkey and WebEdit AI. **[Doc, search excerpts]** — [CSS-WebStyler](https://chromewebstore.google.com/detail/css-webstyler/agddpmjdjmkhhhohlijdccbnceidonab); [Cuttlefox](https://chromewebstore.google.com/detail/cuttlefox/bhkjmcdbenapofaogjbhdbjifmbefhih); [QuillMonkey](https://chromewebstore.google.com/detail/apoicmpdckepfkmbdlpikkfoencgmmaa)
- CSS-WebStyler generates CSS from a description.
- Cuttlefox edits the page live from a side panel.
- QuillMonkey writes AI userscripts.

A hackathon project, "Modify", lists "Increase contrast on low-contrast websites" as a use case. **[Doc 2025/26]** — [Devpost: Modify](https://devpost.com/software/modifai)

Measured evidence on this pattern, from the earlier notes:
- Wanscher et al. tested a Chrome extension that injects unchecked LLM CSS, on 20 live sites: 24 improvements, 20 regressions and 56 with no change. Contrast and colour-reliance fixes broke as often as they helped because the model "cannot see rendered colors". **[Study 2026]** — [arXiv 2608.24913](https://arxiv.org/html/2608.24913v1)
- Their checker (axe-core plus probes, rollback unless violations strictly fall) rejected 126/126 harmful candidates in stub tests. — [arXiv 2608.24913](https://arxiv.org/html/2608.24913v1)

### Inferences
- The *mechanism* (prompt → CSS → save per domain → toggle) is no longer novel and is cheap to copy. Several solo developers shipped it in 2025–2026, often as bring-your-own-key extensions.
- The project's real differences from these tools are:
  1. Checking each change before it is applied. Only WebSkins checks anything, and only visually by screenshot, not against accessibility criteria.
  2. Accessibility-specific skills: contrast measured on rendered colours, labelling chart lines, adding text where only colour shows status, reflow instead of zoom.
  3. Low-vision framing and onboarding.
  4. Hebrew/RTL.
  5. Not making the user manage code. Tweeks asks users to "review/edit the code", which is a burden for low-vision users.
- Community sharing (Tweeks, WebSkins) is a feature our product lacks. It is also overlay-like risk: a wrong fix spreads to everyone. If adopted, shared fixes would need the same checks as local ones.

### Gaps
- No independent test, review or user-forum discussion of any of these extensions' reliability or breakage was found. Ratings are too few to mean anything. The one exception is Tweeks's 45 ratings, which do not discuss accessibility.
- Which model Tweeks uses, how much it costs, and whether its scripts are CSS or JS is not documented.
- Whether any of these extensions handles single-page apps, content that changes after load, or RTL is undocumented, except Lens, which claims RTL support.

## Q3. Does any tool support a user vision profile (e.g., "I have macular degeneration") applied on every site?

### Takeaway
Among the big assistants, none applies a *vision profile* to pages. Copilot's long-term memory and Gemini's skills (which by December 2026 may apply themselves automatically) remember *chat* preferences and prompts, not page changes. The only product found that claims a vision profile applied to every site is **Lens — AI Reading Adapter**, a 38-user Chrome extension (v0.5.0, July 2026). It claims a single described profile, reflow for low vision, eight colour-vision profiles, Hebrew/Arabic RTL support, and on-device Gemini Nano. It is the closest direct competitor found, but it is unproven.

### Cited Findings
- **Lens — AI Reading Adapter.** **[Doc 2026]** (fetched) — [Chrome Web Store](https://chromewebstore.google.com/detail/hckaknplfeioegmfhpopjndbiegkjabk)
  - Adapts pages "automatically, on every site you visit" from "One profile, not thirty toggles" that the user describes once.
  - Treats content types differently (news, legal, essay).
  - Low vision: "real layout reflow, not just browser zoom". Eight built-in colour-vision profiles.
  - Keeps the source language and supports RTL (Hebrew, Arabic).
  - Defaults to on-device Chrome built-in AI ("Gemini Nano", Chrome 148+; "your reading content never leaves your computer"). Users can add their own Anthropic key to use Claude in the cloud.
  - Skips banking, government and health portals by default. "Not a screen reader" and does not make sites "ADA compliant".
  - Free, with "no account, no usage cap".
  - 38 users, no ratings. Developer not named as a company.
- **Gemini in Chrome Skills.**
  - Launched 2026-04-14: saved prompts run with "/" on the current page and selected tabs. Desktop Chrome set to **US English** only at launch. Skills ask for confirmation before sensitive actions. **[Doc/News 2026]** — [Google blog](https://blog.google/products-and-platforms/products/chrome/skills-in-chrome/); [MacRumors, 2026-04-14](https://macrumors.com/2026/04/14/google-chrome-gemini-skills-library); [9to5Google](https://9to5google.com/2026/04/14/gemini-in-chrome-skills/)
  - A later Android Authority item (search excerpt, apparently 2026-12-10; the page returned 403) says Gemini in Chrome can now **apply saved skills automatically when relevant**, take reference files, and create skills by chatting. **[News 2026, unverified]** — [Android Authority](https://androidauthority.com/gemini-chrome-skills-updates-3745151)
- **Copilot in Edge** has long-term memory and browsing-history context, with permission, in all Copilot markets. It is not tied to page appearance. **[Doc 2026]** — [Edge blog, 2026-05-13](https://blogs.windows.com/msedgedev/2026/05/13/new-updates-to-edge-across-desktop-and-mobile/)
- **Claude in Chrome** saves "preferences" (storage permission) and **shortcuts**, and can run scheduled tasks. A profile that restyles pages is not documented. **[Doc 2026]** — [Claude Help Center](https://support.claude.com/en/articles/12012173-getting-started-with-claude-in-chrome)
- **A low-vision user who built his own tools.** OpenAI Academy (2026-09-04) profiles James Warnken, an accessibility specialist with Stargardt disease. Because "high-contrast settings failed" on grey-on-white text, he had ChatGPT write bookmarklets for one-click "white text"/"black text" and a generator for focus-indicator styles. He says: "Just because people with disabilities can use AI to make websites accessible, doesn't mean they should have to." **[Doc 2026, vendor story about one person]** — [OpenAI Academy](https://academy.openai.com/public/blogs/making-websites-easier-to-read-with-chatgpt-2026-09-04)

### Inferences
- If Gemini's automatic skill application is real, a user could keep a "make text bigger and higher contrast" skill that Gemini runs on its own. It would still only produce what Gemini can do with a page, which is chat output, not restyling. It is also limited to US English. That makes it a profile-ish mechanism without the ability to change the page.
- Lens shows that "describe your vision once, adapt every site, on-device, Hebrew-aware" is already being built by solo developers. The project should study Lens's approach (on-device Gemini Nano through Chrome's built-in AI, re-rendering versus CSS). Our evidence advantage would have to be reliability and checking, which Lens does not claim.
- Warnken's case is evidence of demand. Low-vision people are already using general chatbots to write their own page fixes, which matches our use case exactly. The OpenAI story itself frames this as a burden, not a solution.

### Gaps
- No review, rating or user report for Lens was found. Whether its "reflow" or rewrite breaks pages, how it handles changing content, and how good the output is are all unknown.
- No information was found on whether any tool takes a *medical* description ("macular degeneration", "glaucoma", "protanopia") and maps it to concrete settings, except Lens's colour-vision presets.

## Q4. Is the assistant UI itself accessible to low-vision users, and what do BLV users, organizations and studies (2024–2026) say about AI browser assistants?

### Takeaway
The evidence is thin and mostly about blind users. The one new low-vision study (Colazzo & Anzillotti, arXiv June 2026) is a single case of a low-vision engineer using Comet's voice mode. It found the conversation "notably fluid and flexible". It also found the agent entered **made-up data into a government form without asking**, chose a product option without saying so, and signalled progress only by a coloured animation. These "ultimately undermined trust". No study or community review was found of an AI assistant *restyling* pages for low-vision users. Earlier notes record inaccessible assistant UIs (Atlas at launch, Claude in Chrome popup) and focus problems during agent actions.

### Cited Findings
- **Colazzo & Anzillotti, "'Zooming In' on Agentic Web Browsers as Assistive Technologies: A Case Study with a Low-Vision Technology Expert"**. arXiv 2606.24870, submitted 2026-06-23; preprint, not peer-reviewed. **[Study 2026]** (fetched) — [arXiv](https://arxiv.org/abs/2606.24870); [HTML](https://arxiv.org/html/2606.24870v1)
  - Participant: 1 man, 31, congenital low vision. He is blind in the right eye, has less than 1/20 acuity in the left, and his visual field is below 3%. He uses screen zoom and colour inversion and no speech output.
  - Setup: Perplexity Comet voice interface, late May 2026. Two tasks: configuring a product on a shop site, and filling a public-administration form.
  - Positives: the conversation was flexible, and the system adjusted how much detail it gave.
  - Problems:
    - Comet entered "fabricated data into the fields without asking for confirmation".
    - It skipped an available configuration option and chose one for him.
    - Lacking non-visual feedback left him "uncertain about what is happening on screen". He knew it was working only from a coloured animation.
  - The paper does not report asking the agent to change page appearance, and does not evaluate the side panel's size, zoom or contrast.
- **Task Mode** (Gubbi Mohanbabu, Sechayk, Pavel; DOI 10.1145/3663547.3746401, ASSETS '25 per search excerpt) is an LLM browser extension that filters page content by the user's stated goal. It "preserves page structure while offering multiple viewing modes".
  - Participants: 12 (6 "vision users", 6 screen-reader users). The abstract does **not** say the vision users had low vision; a search summary claiming so is wrong.
  - It cut screen-reader users' completion time, narrowing their gap from 2x to 1.2x. 11 of 12 wanted to use it again.

  **[Study 2025]** — [arXiv 2507.14769](https://arxiv.org/abs/2507.14769)
- **Previously recorded, not repeated in detail** (see `ai_assistive_tools_landscape.md`):
  - Blind Access Journal on Gemini auto browse, March 2026 **[Hands-on 2026]**.
  - Netzwoche blind reviewer on Comet, October 2025 **[Hands-on 2025]**.
  - Taylor Arndt on Atlas's unlabeled buttons at launch, October 2025 **[Hands-on 2025]**.
  - Claude in Chrome popup not reachable by screen readers **[Forum: 1 person]**.
  - A11y-CUA (CHI '26) and Kodandaram et al. (EMNLP '26) on agent success under assistive-technology conditions **[Study 2026]**.
- **AppleVis.** One October 2025 commenter guessed that Atlas's accessibility would match Chrome's, since it is Chrome-based. **[Forum: 1 person, 2025]** — [AppleVis comment](https://applevis.com/comment/197684)
- **Vendor and market studies:**
  - An accessibility vendor's 2026 test of 30 AI tools with one blind tester found "80%… fell short of basic accessibility". Gemini, ChatGPT, Claude and Copilot chat interfaces got A grades. **[Study 2026, vendor; method unclear]** — [accessibilitychecker.org](https://www.accessibilitychecker.org/ai-accessibility-study-2026/)
  - AIMultiple's 2025 AI-browser benchmark concluded that AI browsers "show significant accessibility barriers" and prioritize premium features over accessibility. **[Hands-on 2025, vendor research]** (search excerpt) — [AIMultiple](https://research.aimultiple.com/ai-web-browser)
- **Built-in accessibility of Comet.** Comet's accessibility page says it inherits Chromium's features (external screen readers, zoom, focus highlighting) but that "not all features are supported". **[Doc 2025/26]** — [Perplexity Help: Accessibility on Comet](https://www.perplexity.ai/help-center/comet/en/articles/11583833-accessibility-on-comet)
- **Documentation from the big vendors.** No accessibility section was found in the Gemini in Chrome help page, the Edge May 2026 post, or the Claude in Chrome getting-started page (all fetched December 2026). **[Doc 2026]** — [Google](https://support.google.com/gemini/answer/16283624?hl=en); [Microsoft](https://blogs.windows.com/msedgedev/2026/05/13/new-updates-to-edge-across-desktop-and-mobile/); [Anthropic](https://support.claude.com/en/articles/12012173-getting-started-with-claude-in-chrome)

### Inferences
- Two lessons for our product from the low-vision Comet case:
  1. Never invent or choose values on the user's behalf without saying so. This maps to our preview, confirmation and validators.
  2. Give status in more than one way. Large text plus speech or voice, not a colour animation alone.
- Side panels are narrow by design. For users who work at 300–800% zoom, a narrow assistant panel is a likely problem. That is a design hypothesis to test; no source documents it.
- The field still has **no evaluation with low-vision users of AI-driven page restyling** (as opposed to agents acting on the page). A small study of our own would be first-of-kind evidence.

### Gaps
- No AFB AccessWorld, RNIB, AppleVis, Double Tap or podcast review was found that is specifically about AI browsers for **low vision** or about AI restyling.
- No Reddit threads were found in which low-vision users ask an AI browser to enlarge or restyle pages. Search did not surface any, so separate people could not be counted.
- Whether the Gemini, Copilot or Claude side panels respect browser zoom, the OS text size, Windows high contrast or forced colours is undocumented.

## Q5. Availability in Israel and in Hebrew; handling of right-to-left pages

### Takeaway
Israel is now inside some of the big assistants' regions. Gemini in Chrome's help page lists Israel among its 18+ locales (checked 2026-12-14). Hebrew-language support and RTL handling, however, are unverified or absent:
- The agentic and "skills" features are US- or English-only.
- Apple Intelligence (and so iOS 27 "Create an Extension") does not support Hebrew.
- Firefox Smart Window is US/Canada English plus France.

No big vendor documents how its assistant handles RTL pages. The only tool found that explicitly claims Hebrew/RTL page adaptation is the 38-user Lens extension.

### Cited Findings
- **Gemini in Chrome.**
  - Israel appears in the help page's 18+ supported-locale list (fetched 2026-12-14). The device language must be a "supported language". My fetched copy of the language list was **garbled** (it did not show English either), so Hebrew support is **unverified**. **[Doc 2026]** — [Google Help](https://support.google.com/gemini/answer/16283624?hl=en)
  - A secondary article lists Israel among 172 countries after the June 2026 expansion. **[News 2026]** — [TheTechOutlook](https://www.thetechoutlook.com/news/apps/google-announces-gemini-for-chrome-rollout-in-latin-america-africa-the-middle-east-and-more-check-complete-list-of-available-regions/)
  - Auto browse is US-only and paid. **[Doc 2026]** — [Google blog](https://blog.google/products-and-platforms/products/chrome/gemini-3-auto-browse/)
  - Skills launched for US-English Chrome only. **[News 2026]** — [MacRumors](https://macrumors.com/2026/04/14/google-chrome-gemini-skills-library)
- **Gemini web app.** Israel and Hebrew are both supported. This is the general Gemini app, not Gemini in Chrome. **[Doc 2026]** (search excerpt) — [Google Help: Where you can use the Gemini web app](https://support.google.com/gemini/answer/13575153?hl=en)
- **Edge Copilot.**
  - Vision, Voice, memory and multi-tab reasoning are in "all Copilot markets". Whether Israel and Hebrew are covered was not checked.
  - Journeys is English markets only, the Writing assistant US only, and Browse with Copilot US only.

  **[Doc 2026]** — [Edge blog](https://blogs.windows.com/msedgedev/2026/05/13/new-updates-to-edge-across-desktop-and-mobile/)
- **Apple Intelligence** language list (May 2026 announcement) does not include Hebrew (from the earlier notes). Safari "Create an Extension" requires Apple Intelligence. **[Doc 2026]** — [Apple Newsroom, 2026-05-19](https://www.apple.com/newsroom/2026/05/apple-unveils-new-accessibility-features-and-updates-with-apple-intelligence/); [MacRumors](https://www.macrumors.com/guide/ios-27-safari/)
- **Firefox Smart Window.** New autofill and /watch are English only in the US and Canada (October 2026). There is a French rollout (September 2026). **[News/Doc 2026]** — [9to5Mac](https://9to5mac.com/2026/10/27/firefoxs-ai-powered-smart-window-gets-form-autofill-and-website-monitoring/); [Mozilla blog](https://blog.mozilla.org/firefox/firefox-smart-window/)
- **Lens extension** claims it "supports right-to-left scripts such as Hebrew and Arabic" and keeps the source language. **[Doc 2026]** — [Chrome Web Store](https://chromewebstore.google.com/detail/hckaknplfeioegmfhpopjndbiegkjabk)
- **Tweeks** lists 11 interface languages; which ones was not checked. **[Doc 2026]** — [Chrome Web Store](https://chromewebstore.google.com/detail/tweeks-customize-any-webs/fmkancpjcacjodknfjcpmgkccbhedkhc)

### Inferences
- For an Israeli low-vision user in December 2026, the best they can likely get from a big assistant is chat-level help with a Hebrew page (Gemini in Chrome; Copilot if Israel is a Copilot market). The agentic, skills and extension-building features are out of reach, and no assistant restyles the page anyway.
- Hebrew plus RTL plus low-vision restyling stays a clear gap. The only claimant (Lens) is unproven.

### Gaps
- Exact Hebrew support for Gemini in Chrome, Copilot in Edge (whether Israel is a Copilot market), Claude in Chrome (regions not stated on the help page), Comet, Opera Neon and Dia was not confirmed.
- No vendor documentation or test was found on how AI assistants handle RTL layout or mixed Hebrew/English pages, whether answering about them or acting on them.

## Q6. Security and privacy concerns (prompt injection) that matter for an assistive tool

### Takeaway
Through 2026, researchers kept showing that agentic browsers can be hijacked by content on a page. This was reported at a 2026 ICLR workshop, at Black Hat USA 2026, and in the "BragJack" disclosure of September 2026. Vendors say the risk is reduced but "not zero". Anthropic, for example, reports under 0.08% attack success in internal tests for Claude in Chrome and still advises against using it on sensitive sites. Brave isolates its agent in a separate profile and has a second model check its actions. For an assistive tool, which by design reads untrusted page text and writes code into the page, this is directly relevant.

### Cited Findings
- **Roesner & Kohlbrenner (2026; ICLR 2026 workshop per search excerpt)** examined seven agentic browsers: Brave Leo, Atlas with and without Agent Mode, Chrome with Gemini, Claude for Chrome, Edge Copilot, Firefox AI, and Comet. The preconditions for a cross-origin (same-origin-policy) attack held for Chrome Gemini, Claude for Chrome and Comet, and the full attack was demonstrated on Atlas Agent Mode. **[Study 2026]** (search excerpt; PDF not read) — [PDF](https://homes.cs.washington.edu/~franzi/pdf/roesner_kohlbrenner_2026_agentic_sop.pdf); [project page](https://agent-security.cs.washington.edu/agentic_browsers_sop.html); [Notebookcheck](https://www.notebookcheck.net/AI-browsers-the-same-origin-policy-is-only-as-strong-as-the-model.1405753.0.html)
- **Black Hat USA 2026.** Brave's Artem Chaikin reported that every AI browser he analysed was vulnerable to prompt injection, with demos on Opera's AI browser, Comet and Atlas. **[News 2026]** (search excerpt) — [Dark Reading](https://www.darkreading.com/application-security/no-perfect-fix-ai-browser-prompt-injection-flaws)
- **"BragJack"** (Gal Weizman, disclosed September 2026) affects Chrome with Gemini, Edge, Opera Neon, Comet and Claude in Chrome. A malicious extension could intercept the embedded Gemini web app's requests (CVE-2026-0628). It was reportedly fixed in Chrome 143.0.7499.192 and Edge 150.0.4078.48. Comet and Neon were described as more exposed because their agents act on sites. **[News/vendor note 2026]** — [Dark Reading](https://www.darkreading.com/endpoint-security/bragjack-browser-agentic-ai); [CSA research note, 2026-09-22](https://labs.cloudsecurityalliance.org/wp-content/uploads/2026/09/CSA_research_note_bragjack_browser_ai_agent_hijack_20260922-csa-styled.pdf); [BleepingComputer](https://www.bleepingcomputer.com/news/security/bragjack-attacks-hijack-ai-browser-agents-through-malicious-extensions/amp/)
- **Anthropic's figures for Claude in Chrome.** **[Doc 2025–2026]**
  - At launch in 2025: 23.6% attack success without mitigations, 11.2% with them. — [Anthropic, Claude for Chrome](https://www.anthropic.com/news/claude-for-chrome)
  - Current support page (fetched December 2026): "Claude Opus 4.8… reduces attack success rates to less than 0.08% against our internal testing". It still says "The risk is not zero" and "We recommend that you don't use Claude in Chrome on sensitive sites". — [Claude Help: Use Claude in Chrome safely](https://support.claude.com/en/articles/12902428)
  - Safeguards: injection classifiers on incoming content, screening of each action, confirmations for risky actions, site blocklists. — [Claude Help: Use Claude in Chrome safely](https://support.claude.com/en/articles/12902428); [Anthropic research](https://www.anthropic.com/research/prompt-injection-defenses)
- **Google.** Its help pages say Chrome's safeguards do not guarantee protection, and that the user is responsible for Gemini's actions during auto browse. **[Doc 2026]** — [Notebookcheck summary](https://www.notebookcheck.net/AI-browsers-the-same-origin-policy-is-only-as-strong-as-the-model.1405753.0.html); [Google Help](https://support.google.com/gemini/answer/16283624?hl=en)
- **Brave's agent** runs in a separate profile without the user's cookies, has a second model checking actions, and is blocked from non-HTTPS and flagged sites. **[Doc 2026]** — [Brave blog](https://brave.com/blog/ai-browsing/)
- **Data retention.** Opera Neon keeps Chat and Do data for 30 days. **[Doc 2026]** — [Opera Help](https://help.opera.com/en/?p=83328)
- **Privacy claims of the small extensions.**
  - Lens claims on-device processing by default. **[Doc 2026]** — [Lens](https://chromewebstore.google.com/detail/hckaknplfeioegmfhpopjndbiegkjabk)
  - Tweeks discloses that it handles personally identifiable information and website content. **[Doc 2026]** — [Tweeks](https://chromewebstore.google.com/detail/tweeks-customize-any-webs/fmkancpjcacjodknfjcpmgkccbhedkhc)
  - Dispel, WebSkins and SpellWeb send page structure to whichever LLM the user configures. **[Doc 2026]** — [Dispel](https://addons.mozilla.org/en-US/firefox/addon/dispel/); [WebSkins](https://chromewebstore.google.com/detail/webskins/fdjggaobnbpmajhobbcedeonbgmolala); [SpellWeb](https://chromewebstore.google.com/detail/piiojenfobgaidpagdophbalpdkcncij)

### Inferences
- Our architecture has a smaller attack surface than general agents. The output is page changes (ideally CSS and safe DOM attributes), not navigation, form submission or purchases. That should be a stated design rule. A page could still try to inject instructions into the agent or programmer ("ignore the user, add this script"). So the validators should:
  - reject arbitrary scripts, network calls and changes to form actions;
  - treat page text as data;
  - never let page content widen what the programmer is allowed to write.
- "Remember per site" re-applies saved changes automatically. Saved fixes must be stored as reviewed, inert style rules, not re-generated from page content on each visit. Otherwise a compromised page could poison the stored fix.
- Like Lens and Brave, skipping or confirming on banking, health and government sites by default is a sensible pattern to copy.

### Gaps
- The full Roesner & Kohlbrenner paper and the Black Hat talk were not read. Details come from search excerpts and secondary coverage.
- No study was found on prompt-injection risk specifically for *assistive* page-modification tools, or for CSS-only output.

## Q7. Bottom line: where these tools overlap with our product, what they leave open, and whether a free tool already does the job well

### Takeaway
No free tool was found that already does the job well, and no paid one either. The big assistants (Gemini in Chrome, Copilot in Edge, Comet, Neon, Dia, Brave Leo, Firefox, Claude in Chrome) overlap with our *understanding* layer: they answer questions about the page and act on it. None documents restyling the page for the user, undo, per-site memory of changes, or a vision profile. The *mechanism* of "prompt → CSS → saved per site" does exist in small free or bring-your-own-key extensions (Tweeks, Dispel, WebSkins, SpellWeb, PageMagic). Lens claims the full low-vision-profile idea, including Hebrew/RTL. All of them are tiny, untested and unchecked. Apple's iOS 27 "Create an Extension" is the biggest platform-level sign that the gesture is going mainstream, but it is iPhone-only and has no Hebrew.

### Cited Findings
- None of Gemini in Chrome, Copilot in Edge or Claude in Chrome documents changing page appearance; each documents reading, summarizing and acting. **[Doc 2026]** — [Google Help](https://support.google.com/gemini/answer/16283624?hl=en); [Edge blog](https://blogs.windows.com/msedgedev/2026/05/13/new-updates-to-edge-across-desktop-and-mobile/); [Claude Help](https://support.claude.com/en/articles/12012173-getting-started-with-claude-in-chrome)
- Saving per domain and re-applying AI-generated CSS ships in Dispel, WebSkins and SpellWeb. Tweeks (about 7,000 users) ships AI-generated per-site scripts with code review and a community library. **[Doc 2025–2026]** — [Dispel](https://addons.mozilla.org/en-US/firefox/addon/dispel/); [WebSkins](https://chromewebstore.google.com/detail/webskins/fdjggaobnbpmajhobbcedeonbgmolala); [SpellWeb](https://chromewebstore.google.com/detail/piiojenfobgaidpagdophbalpdkcncij); [Tweeks](https://chromewebstore.google.com/detail/tweeks-customize-any-webs/fmkancpjcacjodknfjcpmgkccbhedkhc)
- A low-vision profile across sites, with colour-vision presets and Hebrew/RTL, is claimed by Lens (38 users, no ratings). **[Doc 2026]** — [Lens](https://chromewebstore.google.com/detail/hckaknplfeioegmfhpopjndbiegkjabk)
- Natural-language extension creation with a font-size example is in iOS 27 Safari beta (August 2026). **[News/Doc 2026]** — [MacRumors](https://www.macrumors.com/guide/ios-27-safari/)
- Unchecked LLM CSS on live pages: 24 better and 20 worse out of 100. **[Study 2026]** — [Wanscher et al.](https://arxiv.org/html/2608.24913v1)
- A low-vision user had an agent invent form data and choose options for him without saying so. **[Study 2026]** — [Colazzo & Anzillotti](https://arxiv.org/abs/2606.24870)

**Overlap and open space, per requested capability**

| Capability | Big AI assistants | Small AI restyle extensions | Left open |
|---|---|---|---|
| "Make this text bigger" / "remove the sticky header" | Not documented (Claude's JS tool could do it, ad hoc) | Yes (Dispel, WebSkins, SpellWeb, PageMagic, Tweeks); iOS 27 Safari via extension | Doing it reliably, with checks |
| "Increase contrast on this grey text" | Not documented; Comet has only a whole-site dark-mode toggle | Possible as CSS; Wanscher: contrast fixes break as often as they help without rendered checks | Contrast measured on rendered colours before applying |
| "Label these chart lines" / "add words where only colour shows status" | They can *describe* a chart in chat; none labels it on the page | None documents it | **Fully open** |
| Undo | n/a | Toggle, delete or revert in most | Per-change undo with preview |
| Remember per site | Skills and shortcuts save prompts, not results | Per-domain storage in Dispel, WebSkins, SpellWeb, PageMagic | Stored *checked* changes; behaviour when the site changes |
| Vision profile across sites | Chat memory only (Copilot); skills that may run themselves (Gemini, unverified) | Lens (unproven) | A checked, profile-driven adaptation |
| Checks each change | None | WebSkins screenshot loop only | Accessibility-criteria checks before applying |
| Hebrew / RTL | Israel listed for Gemini in Chrome; Hebrew and agent features unverified or absent | Lens claims it | Open |

### Inferences
- **Plainly: no existing free tool does this job well as of 2026-12-14.** The parts exist, though, and a competent solo developer could ship a basic version quickly, as several have. Our defensible ground is:
  1. **Checked changes.** The Wanscher result makes this the main differentiator, not an extra.
  2. **Accessibility-specific skills** no one offers: chart-line labels, text where only colour shows status, rendered-contrast fixes, real reflow.
  3. **A vision profile tied to concrete, tested settings.**
  4. **Hebrew/RTL.**
  5. **A low-vision-first interface** (large, multi-signal status; no code shown to the user).
- **Watch:** Lens, closest in concept; Apple's "Create an Extension", in case it reaches macOS Safari, gains accessibility framing, or adds Hebrew; Gemini in Chrome automatic skills, in case Google adds page-modification actions; and Claude in Chrome, whose page JavaScript capability is one product decision away from "restyle this page and remember it".
- Positioning should avoid compliance language ("makes sites accessible"). Lens itself disclaims ADA compliance, and the earlier notes document the overlay/FTC history.

### Gaps
- No head-to-head test exists. The most useful next step would be a one-hour in-house test of the five sample requests on 3–5 real sites with Claude in Chrome, Gemini in Chrome, Copilot in Edge, Comet, Tweeks, WebSkins and Lens, recording whether each tool declines, works, breaks the page, can be undone, and is remembered.
- Arc's maintenance status, Opera Neon and Dia pricing, and MaxAI were not verified.
- One more 2026 preprint proposes a framework for "AI-generated browser-native accessibility systems" but reports no measured results. It was read only as an abstract and is not relied on. — [Jahangir & Ishii, arXiv 2605.19638](https://arxiv.org/abs/2605.19638)
