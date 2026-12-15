# What built-in browser features, OS accessibility features and screen magnifiers do (and fail to do) for low-vision and color-blind web users (as of 14 December 2026)

Scope: websites in a browser. This file builds on `research_notes/Unmet web needs of blind users/low_vision_user_needs.md` and `ai_assistive_tools_landscape.md` and does not repeat them. Those files already cover the WebAIM 2013/2018 survey numbers, SteeringWheel, Tang 2023, Bruggeman & Legge, the W3C Low Vision draft, WebAIM Million, Web Almanac, Chrome Android per-site zoom, and Harvard's 2026 note that dark images can disappear under contrast themes. Browser extensions, website overlays and AI browser assistants are out of scope (other team members cover them).

**Labels used on every finding:**
- **[Doc YYYY]**: official documentation, release notes or vendor manual.
- **[Guide YYYY]**: third-party how-to or university guide.
- **[Study YYYY]**: peer-reviewed study.
- **[Survey YYYY]**: survey.
- **[Forum, N people, YYYY]**: user posts, with the count of separate people.
- **[Expert post YYYY]**: mailing-list post by an accessibility professional.
- **[News YYYY]**: press or secondary reporting.
- **(snippet)**: the claim comes from a search-result summary; I did not open the page. Check it before quoting it externally.

**Method limits:**
- Reddit, AppleVis, Mozilla Support, Freedom Scientific's site and Harvard's page blocked or failed to fetch, so verbatim user complaints are thin. Most threads I could open had one complaining person.
- The web-search budget ran out before I could check Windows color filters, Android Extra Dim, Android color correction, iOS Hover Text and Firefox Reader View. These are listed under Gaps.

---

## Q1. Which tools exist and are current in December 2026 (version, platform, price, maintenance)?

### Takeaway
Every major browser and OS now ships some vision tooling:
- per-site zoom
- a reading mode
- whole-page color override or dark mode
- a magnifier
- in Safari only, a manual "hide this element" tool

All are actively maintained in 2025–2026. Several are new or redesigned:
- Firefox contrast control (Firefox 138+)
- Edge Page colors (Edge 130+)
- Safari Distraction Control (iOS 18 / macOS 15)
- Apple Accessibility Reader (2025)
- the Chrome Reading mode redesign (2026)
- ZoomText/Fusion 2026 with Tethered View and Live Text View
- SuperNova 25 with Notification Finder

The paid magnifiers are Windows-only and cost roughly $90–$190 a year for home licences, or $545–$3,262 for perpetual or professional licences.

### Cited Findings
**Google Chrome**
- **Per-site zoom.**
  - Android [Doc 2026]: "The chosen zoom level will be saved for this specific site and won't affect other sites." Android also has "Force enable zoom" for pages that block zoom — [Chrome Help 96810](https://support.google.com/chrome/answer/96810?hl=en)
  - Desktop: custom zoom levels are listed under Settings > Privacy and security > Site settings > Zoom levels and can be removed per site. Font size and "Customize fonts" (including minimum font size) are under Appearance — [Chrome Help, en-GB](https://support.google.com/chrome/answer/96810?hl=en-GB) (snippet); [ghacks guide 2018](https://www.ghacks.net/2018/04/10/the-ultimate-google-chrome-zoom-guide/) [Guide 2018] (snippet).
- **Android zoom follows the OS font size** [Doc 2023]. From Chrome M113, Android Chrome's default page zoom "will transparently account for" the OS font-size setting. About 40% of users have a non-default OS font size. Known risks:
  - the change alters `window.innerWidth`
  - there is "no per-origin opt-out" if a site breaks

  — [blink-dev PSA](https://groups.google.com/a/chromium.org/g/blink-dev/c/rTNCw0lHmZk)
- **Opt-in for OS text size on the web** [Expert post 2026]. Chrome's opt-in is `<meta name="text-scale" content="scale">`, tested only in Chrome Canary behind a flag. Firefox for Android scales page text with the system font by default — [Adrian Roselli, Feb 2026](https://adrianroselli.com/2026/02/honoring-mobile-os-text-size.html)
- **Reading mode (side panel)** [Doc 2026]. Settings are font, font size, color theme, line height and letter spacing. "These settings only apply to the text you want to read in the side panel." The help page says nothing about forms, links or which pages are unsupported — [Chrome Help 14218244](https://support.google.com/chrome/answer/14218244?hl=en)
- **Reading mode redesigns** (unverified for desktop):
  - Android, Feb 2026: text size "up to 250%" — [9to5Google](https://9to5google.com/2026/02/28/chrome-android-reading-mode-redesign/) [News 2026] (snippet)
  - desktop, from 7 Apr 2026: a "distraction-free view" — [Hongkiat](https://www.hongkiat.com/blog/chrome-vertical-tabs-reading-mode/) [News 2026] (snippet)
- **Focus highlight** [Doc 2026]. The setting is "Show a quick highlight on the focused object" (Settings > Accessibility): "To improve a page's readability, you can highlight the part you're focused on. This feature works with a keyboard or mouse." — [Google Accessibility Help 10181515](https://support.google.com/accessibility/answer/10181515?hl=en). It shipped in Chrome 86 ("Chrome 86: Improved Focus Highlighting…", 3 Sep 2020) — [Chromium Blog archive](https://blog.chromium.org/2020/09/) [Doc 2020].
- **Auto Dark Mode for Web Contents** is still a flag (`chrome://flags/#enable-force-dark`), not a setting.
  - In Chrome 141 (Oct 2025) it started inverting images, logos and QR codes.
  - The bug was confirmed on Windows, Linux and macOS.
  - Engineers said it "shouldn't block releases since the feature is experimental."
  - The "selective inversion of non-image elements" option was slated for removal.

  — [PiunikaWeb, 10 Oct 2025](https://piunikaweb.com/2025/10/10/chrome-141-breaks-auto-dark-mode-inverts-images/) [News 2025]. One Opera-forum user reports that by Chrome 145 the flag has only Enable/Disable — [Opera forum](https://forums.opera.com/post/397568) [Forum, 1 person, 2026] (snippet).

**Microsoft Edge**
- **Page colors** [Doc 2024]:
  - Themes: Dusk, Desert, Black, White.
  - Platforms: Edge 130 on Windows and macOS; Linux from Edge 132.
  - "By default, Page colors are applied to web pages only when you also use a Windows Contrast theme"; a toggle applies them everywhere.
  - "Specify sites" excludes chosen sites.

  — [Edge blog, 24 Oct 2024](https://blogs.windows.com/msedgedev/2024/10/24/customize-page-colors-and-scrollbars/)
- **Immersive Reader is now "Reading mode"** [Guide 2026]. A Sept 2026 university guide describes it as removing "distractions such as ads, menus, and side panels", opened with F9. It offers font style and size, column width and background colour, and "Microsoft Copilot features, such as Summarize and Explain, may be available." Read Aloud is Ctrl+Shift+U — [Charles Darwin University guide, produced Sept 2026](https://www.cdu.edu.au/files/2026-11/Accessibility-Features-Web-Browsers.pdf). Windows Central earlier reported the rename starting in Canary — [Windows Central](https://www.windowscentral.com/microsoft/windows-11/edge-canary-read-aloud-copilot-vision-change) [News 2025] (snippet).
- **Edge removed the old `-ms-high-contrast` CSS in favour of standard forced colors** — [Edge blog, 30 Jun 2025](https://blogs.windows.com/msedgedev/2025/06/30/removing-ms-high-contrast-and-embracing-standards-based-forced-colors-in-microsoft-edge/) [Doc 2025] (title only; not opened).

**Mozilla Firefox**
- **Contrast control** (Firefox 138 and later): Settings > Accessibility > Website contrast, with Automatic / Off / Custom.
  - "Automatic" follows OS high contrast.
  - "Custom" forces high contrast with user-chosen text and link colors.

  — [Mozilla KB firefox-contrast-control](https://support.mozilla.org/en-US/kb/firefox-contrast-control) [Doc 2025] (snippet; the page failed to load for me).
- **Developer docs** [Doc 2026]:
  - "the chosen color palette is _forced_, meaning it cannot be overridden by web pages."
  - "FF HCM only affects web content."
  - OS triggers include macOS "Increase Contrast."
  - It is one global preference (`browser.display.document_color_use`).

  — [Firefox source docs](https://source.firefox.dev/docs/accessible/ColorsAndHighContrastMode.html)

**Apple Safari, iOS and macOS**
- **Hide distracting items (Distraction Control)** [Doc 2025–26]: requires iOS/iPadOS 18 or macOS 15 or later. Details in Q2 and Q7 — [Apple Support 120682](https://support.apple.com/en-il/120682)
- **Safari Reader** [Guide 2026]: "not available on every website, as Safari can only enable it on pages where it can identify a clear article or reading-focused layout." — [CDU guide 2026](https://www.cdu.edu.au/files/2026-11/Accessibility-Features-Web-Browsers.pdf)
- **Per-site settings in Safari** [Guide, various years] (snippet): Page Zoom and "Use Reader Automatically" are listed under Settings for Websites — [iGeeksBlog](https://www.igeeksblog.com/how-to-manage-website-settings-in-safari-on-iphone-ipad/); [iDownloadBlog 2019](https://www.idownloadblog.com/2019/07/25/safari-website-settings-ipados-view-menu/). In iOS 27, text-size controls sit behind a "Page Zoom" item — [MacObserver](https://www.macobserver.com/?p=485507) [News 2026] (snippet).
- **Accessibility Reader and Magnifier for Mac** were announced 13 May 2025 [Doc 2025]:
  - Accessibility Reader is "a new systemwide reading mode", "available on iPhone, iPad, Mac, and Apple Vision Pro", that "can be launched from any app".
  - Magnifier for Mac "connects to a user's camera so they can zoom in on their surroundings" (Continuity Camera or USB cameras). It works on camera input, **not on screen content or web pages**.
  - The release does not mention Safari or web pages.

  — [Apple Newsroom, May 2025](https://www.apple.com/newsroom/2025/05/apple-unveils-powerful-accessibility-features-coming-later-this-year/)
- **Accessibility Reader on Mac (macOS 27 guide)** [Doc 2026]:
  - "read or listen to text in a full-screen view"; works with "any app on your Mac".
  - Options: theme, colors, font, line/word/character spacing, content width, show or hide links.
  - With Apple Intelligence, "Automatically apply formatting" will "format and structure content for readability and remove elements not relevant to content", plus Summarize.
  - "Apple Intelligence on macOS 27 is not available in all languages or regions."

  — [Apple Mac Help mchl799f6fb9](https://support.apple.com/guide/mac-help/mchl799f6fb9/mac)
- **Auto-play animated images toggle** [Doc 2023] (snippet). iOS 17 / macOS 14 added an accessibility toggle that stops GIFs and other animated images autoplaying in Safari; it is on by default — [Apple developer docs](https://developer.apple.com/documentation/accessibility/animated-images.md); [AbilityNet](https://mcmw.abilitynet.org.uk/how-to-stop-websites-and-apps-automatically-playing-animated-images-in-ios-17-on-your-iphone-or-ipad).
- **AppleVis 2025 Report Card** [Survey 2026]: Liquid Glass "had a significant negative impact on the user experience for many" low-vision users, and Apple's cumulative score fell 0.2 to 3.7 (sample size not given) — [9to5Mac, 18 Mar 2026](https://9to5mac.com/2026/03/18/liquid-glass-and-long-standing-bugs-push-apples-grades-down-in-visual-accessibility-report-card/)

**Windows**
- **Magnifier** [Doc 2026]: full-screen, lens and docked views; "make text and images clearer and invert colors"; "read text aloud with Magnifier"; Windows 10 and 11 — [Microsoft Support](https://support.microsoft.com/help/11542/windows-use-magnifier)
  - By default it follows the mouse pointer, keyboard focus, text cursor and Narrator cursor — [Microsoft "How does Magnifier work?"](https://support.microsoft.com/en-us/kb/4531332) (snippet).
  - Ctrl+Alt+M cycles views — [Dell KB, updated 17 Jul 2025](https://www.dell.com/support/kbdoc/en-au/000149495/windows-10-lupentool-modi-und-funktionen?lang=en) [Guide 2025] (snippet).
- **Contrast themes** [Doc 2026]: users can edit Background, Text, Hyperlinks, Inactive text, Selected text and Button text colors, applied "in Windows or on a web page" — [Microsoft Support](https://support.microsoft.com/en-US/accessibility/windows/change-color-contrast-in-windows)

**Android**
- **Outline Text** [Doc 2025] (snippet). Android 16 replaced "High contrast text" with "Outline text", which draws a high-contrast area around text — [Google Accessibility Help 11183305](https://support.google.com/accessibility/android/answer/11183305); [Android 16 features](https://developer.android.com/about/versions/16/features); [heise](https://heise.de/-10315746) [News 2025].

**ZoomText / Fusion 2026 (Vispero / Freedom Scientific)** — from the official *ZoomText User Guide*, Rev H, dated May 2026 (381 pages; I extracted and searched the full text) [Doc 2026] — [ZoomText User Guide PDF](https://support.freedomscientific.com/content/documents/manuals/ZoomText/ZoomText_User_Guide_English_US.pdf)
- **Platform**: "64-bit Windows® 11, Windows 10" and Windows Server. No macOS, no mobile.
- **New context features**:
  - **Tethered View** "opens a new window inside the magnified area and displays the output, results, or selection alongside the action you are performing." It supports only four scenarios: "Windows Start menu search, Excel formula bar, Word Comments pane, and Links List on a web page (Fusion only)."
  - **Freeze View**.
  - **Overview Mode and View Locator**.
  - **Live Text View**: "a continuous line of clear, easy-to-read text across the top or bottom of the screen, showing content from the cursor, mouse pointer, or focus location", meant for "web browsers and other applications that lack xFont smoothing."
- **Web tools**:
  - **Finder** offers "Page Search" and "List Search" (headings, links, controls) and can "execute links and controls". It is documented for "Internet Explorer, Chrome, Firefox, Microsoft Word and Microsoft Outlook". **Edge is not listed.**
- **Visual enhancements**:
  - **Color Enhancements** are whole-screen "filter effects that adjust color, contrast and brightness."
  - **Smart Invert** undoes inversion on photos only "in Google Chrome. To use it, you must download and install the Smart Invert extension."
  - **Focus Enhancements**: "high visibility locators" for "menus, dialogs, tool bars, and other application controls."
- **Tracking options** include "Tool Tips" and "Alerts — Enables tracking on alert pop ups when they appear."
- **Per-app memory**: "Application Settings": "you can have ZoomText display your web browser at one magnification level and your word processor at another." This is **per application, not per website**.
- **Account requirement**: from the 2026 release, US users must sign in with a Vispero Account — [Freedom Scientific](https://www.freedomscientific.com/?p=12679) [Doc 2025] (snippet). Fusion 2026 also brought a reorganized toolbar (snippet, same source).
- **Prices** (Freedom Scientific store listings) [Doc, undated] (snippet; not opened):
  - ZoomText Magnifier/Reader Home Annual $93.50
  - Fusion Home Annual $187
  - ZoomText Magnifier perpetual with SMA $905
  - Fusion Professional perpetual with SMA $3,262

  — [FS store](https://store.freedomscientific.com/collections/zoomtext)

**SuperNova (Dolphin)** [Doc 2026]
- Version 25.01 was released 23 Feb 2026. Updates 25.02–25.06 followed; 25.06 is dated 21 Oct 2026. It is actively maintained.
- New features:
  - **Notification Finder** "captures the pop-up notification text while SuperNova is running"; notifications that arrive when it isn't running, or under Do Not Disturb, are not captured.
  - a toggle for "Web Quick Navigation Keys"
  - Edge performance improvements
  - image description "now captures the correct webpage image"

  — [Dolphin SuperNova 25.01 page](https://yourdolphin.com/product/version?id=643)
- Editions: Magnifier; Magnifier & Speech; Magnifier & Screen Reader — [Dolphin product page](https://yourdolphin.com/product?id=4)
- Prices (snippet; regions and years vary):
  - US: $825 Magnifier & Speech, $1,665 Magnifier & Screen Reader — [Dolphin pricing](https://yourdolphin.com/product/pricing?pid=4)
  - US resellers: $545–$645 for the magnifier — [MaxiAids](https://www.maxiaids.com/supernova-screen-magnifier)

**Discoverability signal** [Guide 2026]. A Sept 2026 university guide's comparison table marks Chrome "No" for "Simplify page view" and "Background Contrast". This contradicts Chrome's own Reading mode help page — [CDU guide](https://www.cdu.edu.au/files/2026-11/Accessibility-Features-Web-Browsers.pdf) vs [Chrome Help](https://support.google.com/chrome/answer/14218244?hl=en).

### Inferences
- The tooling is broad and actively maintained. A pitch that says "browsers have nothing for low vision" would be wrong and easily rebutted.
- The paid magnifiers' newest features (Tethered View, Live Text View, Notification Finder) aim at the same problem the project targets: content appearing away from where the user is looking. They do it only for a hard-coded handful of Windows or Office scenarios, not for arbitrary web pages.
- Even professional guides miss built-in features, as the CDU table does with Chrome Reading mode. That fits the earlier finding (Szpiro 2016, in prior notes) that users often don't know the tools exist. A tool that *recommends the right built-in setting* would be a cheap, honest feature.

### Gaps
- I could not confirm the Chrome desktop Reading mode controls after the April 2026 redesign, or current Chrome Android "Darken websites" status.
- The Freedom Scientific "What's New 2026" page and Harvard's 2026 contrast-theme article returned 403.
- SuperNova's full release notes live inside the app. I found no public web feature list (Find on page, focus highlighting, colour schemes) for version 25.
- I did not verify the following this session: Windows Color filters options, Android Extra Dim, Android Color correction, iOS Hover Text, Firefox per-site zoom and "Zoom text only", Firefox Reader View options, Chrome caret browsing.

---

## Q2. Need 1: sticky headers, cookie bars and chat bubbles covering the screen at high zoom

### Takeaway
On Chrome, Edge and Firefox, no built-in feature un-sticks or hides a fixed header, cookie bar or chat bubble.

Safari's "Hide distracting items" (iOS 18 / macOS 15) is a real, free partial solution:
- the user can tap a banner, bubble or header to hide it
- the choice is remembered on other pages of the same site

Its limits:
- it **hides** rather than **un-sticks**, so the navigation inside a header is lost too
- Apple says it "doesn't permanently hide ads or other items that update frequently"
- it works only in Safari

Reader modes remove these elements, but only on article pages and by leaving the live page.

### Cited Findings
- **Why zoom makes it worse** [Expert post 2020, Guide 2025]. Fixed elements scale with page zoom, so a header that is modest at 100% can dominate at 400%. The W3C WAI-IG thread advises un-sticking headers and footers above a set share of viewport height — [w3c-wai-ig 2020](https://lists.w3.org/Archives/Public/w3c-wai-ig/2020JulSep/0141.html) (snippet); [DEV article](https://dev.to/agentkit/sticky-header-accessibility-the-skip-link-focus-and-reflow-problems-most-sites-miss-181n) (snippet). Steve Green (WebAIM list, 24 Feb 2020): "If we don't, then every sticky component is going to fail if you reduce the viewport height sufficiently." — [WebAIM list](https://www.webaim.org/discussion/mail_message?id=41823) [Expert post 2020]
- **Cookie banner reflow failure** [Bug report, 1 org]. A cookie banner "fails to reflow at 320 × 256 viewport", leaving low-vision users unable to read it or set preferences — [Atlassian CONFCLOUD-85042](https://jira.atlassian.com/browse/CONFCLOUD-85042) (snippet)
- **Safari Hide distracting items** [Doc 2025–26] — [Apple Support 120682](https://support.apple.com/en-il/120682):
  - It hides items the user selects "until you choose to see them again."
  - "If other pages on the same website use the same items in the same way, they're hidden on those pages as well."
  - "Distraction Control works best with items that don't regularly change." It "doesn't permanently hide ads or other items that update frequently."
  - Clearing history clears all hidden items; private-window hides don't survive quitting.
  - Hides carry across Safari profiles on the same device. The page does not say whether they sync across devices.
  - Reviewers' list of hideable things: "ads, cookie pop-ups, autoplay videos, sidebars, menus" — [Engadget](https://engadget.com/2327158/how-to-use-safari-hide-distractions-feature/) [News 2024] (snippet).
  - One tester: "on some pages, I couldn't scroll through the content once the feature was on" — [MakeTechEasier](https://maketecheasier.com/distraction-control-safari) [News 2024–25] (snippet).
  - Another reviewer: the option "isn't particularly easy" to reach — [Intego](https://www.intego.com/mac-security-blog/how-to-use-distraction-control-in-safari-to-remove-unwanted-web-page-elements) (snippet).
- **Bookmarklet workaround.** People use a "Kill Sticky headers" bookmarklet, but "if you do need something in the sticky (like the menu), you'll probably have to refresh the page" — [GitHub gist](https://gist.github.com/Juul/12447d8110806c5b35913ddf84e930a6) [Forum, 1 person] (snippet). Not a built-in; noted for context.
- **Paid magnifiers**: the ZoomText 2026 guide has no feature that hides or un-sticks page elements (text search of the guide) — [ZoomText User Guide 2026](https://support.freedomscientific.com/content/documents/manuals/ZoomText/ZoomText_User_Guide_English_US.pdf) [Doc 2026]
- **A site-level fix exists**: AppleVis offers its own sticky-header toggle for low-vision users — [AppleVis](https://applevis.com/comment/137762) (snippet). A site doing this itself suggests users ask for it.

### Inferences
- **Browser zoom vs screen magnifier.** Browser zoom re-lays the page at a narrow CSS width, so fixed elements grow and can fill most of the window. A screen magnifier (Windows Magnifier, macOS Zoom, ZoomText) enlarges the 100% layout, so the header takes the same share of the *whole screen* and fills the magnified view only when the user pans to the top. The "header eats the screen" problem is therefore mainly a **browser-zoom and mobile** problem. This is reasoning from how the tools work, not a measured finding.
- **Where Safari already solves it.** For a Safari user with a static cookie bar or chat bubble, Distraction Control already does the job for free and remembers it per site. An extension's value here is limited to:
  - Chrome, Edge and Firefox users
  - **un-sticking** rather than deleting, keeping the header's menu usable
  - items that change dynamically
  - checking afterwards that the page still scrolls and works

### Gaps
- No study measures how much viewport sticky elements take at given zoom levels (same gap as prior notes).
- I found no AppleVis or Reddit thread from low-vision users rating Distraction Control.
- Distraction Control's iCloud sync behavior is not stated by Apple.

---

## Q3. Need 2: fixing contrast only on text that fails, without ruining photos and icons

### Takeaway
No built-in tool, free or paid, fixes contrast selectively: every option recolors the whole page or the whole screen.

| Tool | What it changes | Known side effects |
|---|---|---|
| Windows contrast themes / forced colors | All colors on the page | SVGs not adjusted, box-shadow states lost, icons can vanish |
| Edge Page colors | All colors on the page | Only per-site opt-out |
| Firefox contrast control | All web colors, one global setting | Same forced-colors effects |
| Chrome auto-dark | All colors (experimental flag) | Inverted images in 2025 |
| OS invert / Smart Invert | Whole screen | Misses CSS background images |
| ZoomText color filters | Whole screen | Photo fix only in Chrome via an extension |

This is the clearest unmet need in this file.

### Cited Findings
- **What forced colors does** [Doc 2020] — [Edge blog, 17 Sep 2020](https://blogs.windows.com/msedgedev/2020/09/17/styling-for-windows-high-contrast-with-new-standards-for-forced-colors/):
  - Author colors are replaced by system colors.
  - "Forced color modes do not adjust SVGs."
  - box-shadow "is reverted"; "If you use box-shadow to denote state this state information will be lost in forced color modes."
  - background-image is kept only "when the value contains the url() function."
  - Browsers draw opaque "backplates" behind text.
- **Firefox hides images and icons in high contrast** [Forum, at least 2 people, years not confirmed] (snippet; Mozilla Support pages failed to load):
  - "Amazon had a lot of missing icons (like ratings stars)"
  - "Firefox, however, will turn many images and buttons black and invisible"

  — [Mozilla support 1075323](https://support.mozilla.org/questions/1075323); [Mozilla support 1160890](https://support.mozilla.org/te/questions/1160890)
- **Firefox bug 1688429** [Forum/bug, 1 user, opened about 2021, Firefox 84, still NEW]. "Text on many websites is unredable in Firefox when High-Contrast is turned on in your Windows 10"; the reporter expected pages "displayed in standard black&white colors like Chrome does." A maintainer confirmed the bug. Firefox offers no per-site way out except turning OS high contrast off — [Bugzilla 1688429](https://bugzilla.mozilla.org/show_bug.cgi?id=1688429)
- **Firefox override is global** [Doc 2026]: one preference for all web content; "the chosen color palette is _forced_, meaning it cannot be overridden by web pages." — [Firefox source docs](https://source.firefox.dev/docs/accessible/ColorsAndHighContrastMode.html)
- **Edge Page colors** [Doc 2024]: the only granularity is an exclusion list ("Specify sites"). The blog does not say how images or icons are handled — [Edge blog 2024](https://blogs.windows.com/msedgedev/2024/10/24/customize-page-colors-and-scrollbars/)
- **Chrome/Edge auto-dark inverting images** [News 2025; Forum, 1 person, 2025]. Chrome 141 inverted images under the flag — [PiunikaWeb](https://piunikaweb.com/2025/10/10/chrome-141-breaks-auto-dark-mode-inverts-images/). An Edge Canary user (29 Aug 2025): "image files such as .png, .svg, and .jpg are being inverted, which makes the appearance of web content look broken" — [Microsoft Tech Community](https://techcommunity.microsoft.com/discussions/edgeinsiderdiscussions/selective-inversion-of-non-image-elements-still-inverts-image-files-/4449704)
- **Apple Smart Invert**:
  - Developer-forum post: "Smart Invert is, sadly, not smart enough to invert CSS images" — [Apple Developer Forums](https://developer.apple.com/forums/thread/652764) [Forum, 1 person] (snippet).
  - WebKit bug 254847 (Dark Mode + Smart Invert in Safari, 2023) closed WONTFIX — [WebKit Bugzilla](https://bugs.webkit.org/show_bug.cgi?id=254847) (snippet).
- **ZoomText** [Doc 2026]: inverted filters make "photo images that look like film negatives, which are unappealing and often unusable." The Smart Invert fix works only in Chrome with a separate extension — [ZoomText User Guide 2026](https://support.freedomscientific.com/content/documents/manuals/ZoomText/ZoomText_User_Guide_English_US.pdf)
- **Reading modes** offer high-contrast themes, but only in a separate text view:
  - Chrome: "These settings only apply to the text you want to read in the side panel." — [Chrome Help](https://support.google.com/chrome/answer/14218244?hl=en) [Doc 2026]
  - Apple Accessibility Reader is a separate full-screen view — [Apple Mac Help](https://support.apple.com/guide/mac-help/mchl799f6fb9/mac) [Doc 2026]
- **Scale of the problem** (prior notes): low-contrast text on 83.9% of home pages (WebAIM Million 2026); 30.6% of low-vision respondents use high-contrast modes (WebAIM 2018).

### Inferences
- Whole-page modes do improve contrast, and many users rely on them; this need should not be overstated. What no tool offers is: "leave this site's design, photos, icons and brand colors alone, and fix only the 34 low-contrast text instances."
- Chromium's handling (it keeps url() background images) is better than Firefox's historical behavior, but icon fonts, SVGs and box-shadow state still break.
- No built-in measures contrast before and after.
- This is the need where "browser zoom already does this" is most clearly false.

### Gaps
- I found no study comparing user satisfaction with whole-page forced colors vs selective fixes.
- How Edge Page colors treats images is undocumented.
- I could not reach Harvard's May 2026 deep dive (403).

---

## Q4. Need 3: a thick keyboard focus outline that is always visible

### Takeaway
Chrome (desktop) has a free built-in setting, "Show a quick highlight on the focused object" (Chrome 86, 2020). It draws a highlight even where the page removed focus styles, and it reportedly also forces `:focus-visible` after mouse clicks.

As named, and as described in secondary sources, it is a **quick, temporary** highlight. Its help page lists no thickness, color or "always on" option.

ZoomText and Fusion have paid "Focus Enhancements" (high-visibility locators), documented for application controls; web-page behavior is not described.

Firefox, Safari, Edge-specific settings and OS-level focus rings for web content were not found or not verified.

### Cited Findings
- **Chrome help page** [Doc 2026]: "To improve a page's readability, you can highlight the part you're focused on. This feature works with a keyboard or mouse." It mentions no thickness, color or duration controls — [Google Accessibility Help](https://support.google.com/accessibility/answer/10181515?hl=en)
- **Secondary descriptions** [News 2020] (snippet; I could not open the Chromium post body):
  - the focused element shows an indicator "for two seconds"
  - it "will always display, even if a page has disabled focus styles using CSS"
  - it is a white-blue outline with a blue glow

  — [9to5Google, 2 Sep 2020](https://9to5google.com/2020/09/02/chrome-86-quick-focus-highlight/); [Stefan Judis](https://www.stefanjudis.com/today-i-learned/chrome-edge-provide-a-highly-visible-focus-outlines/)
- **Patrick H. Lauke** (WAI-IG, 11 Jul 2023): "the setting to always show :focus-visible even after a mouse/pointer interaction is actually already present in Chrome", but it is "rolled up into" the quick-highlight setting and not labelled as such — [w3c-wai-ig](https://lists.w3.org/Archives/Public/w3c-wai-ig/2023JulSep/0055.html) [Expert post 2023]
- **ZoomText/Fusion Focus Enhancements** [Doc 2026]: "a choice of high visibility locators marks the position of the control with focus without obscuring any surrounding text" when users "tab and arrow key through menus, dialogs, tool bars, and other application controls"; preset or custom schemes — [ZoomText User Guide 2026](https://support.freedomscientific.com/content/documents/manuals/ZoomText/ZoomText_User_Guide_English_US.pdf)
- **Forced colors** [Doc 2020]: forced-colors mode wipes box-shadow-based focus rings, which many sites use — [Edge blog 2020](https://blogs.windows.com/msedgedev/2020/09/17/styling-for-windows-high-contrast-with-new-standards-for-forced-colors/)
- **Scale** (prior notes): 67% of sites remove default outlines (Web Almanac 2025); 60.4% of low-vision respondents use the keyboard always or often (WebAIM 2018).

### Inferences
- **Do not claim "no browser does this."** Chrome users can turn on a free highlight today, and it overrides `outline: none`.
- The gap that remains:
  - a **persistent** (not two-second), **thick, user-styled** ring
  - in **all browsers** (Firefox, Safari, Edge-specific settings unverified)
  - that **survives forced colors**
  - that the view **follows** at high zoom
- This is a small, cheap feature. It is a weak headline differentiator, because a free built-in partly covers it.

### Gaps
- Exact duration and styling of Chrome's highlight are not confirmed from Google's own text.
- Whether Edge exposes the same Chromium setting was not verified.
- Whether ZoomText Focus Enhancements apply to focused elements *inside web pages* is not stated in the guide.
- No Firefox or Safari equivalent was found, but searches were limited.
- Windows 11's "text cursor indicator" was not checked; it targets the text caret, not focus.

---

## Q5. Need 4: layout at high zoom (lost context, related info far apart, horizontal scrolling, broken reflow)

### Takeaway
Free browser zoom **does** reflow responsive sites into one column. This is what WCAG 1.4.10 requires, and on well-built sites it works well; that is the honest core of "browser zoom already does this."

What no browser or OS tool does is repair a site that fails to reflow, or bring related information (a price and its product, a label and its field) next to each other.

Paid magnifiers have started addressing "related info far apart" with ZoomText/Fusion's **Tethered View**. It covers exactly four hard-coded scenarios, only one of them web-related (Fusion's links list). ZoomText also offers Overview Mode, View Locator, Freeze View and Live Text View.

Reading modes reflow text but drop the page's structure and controls.

### Cited Findings
- **Tethered View** [Doc 2026]: "When using higher zoom levels, there is often an activity that occurs on the screen that is outside of the magnified viewing area… Tethered View… displays the output, results, or selection alongside the action you are performing." Supported: "Windows Start menu search, Excel formula bar, Word Comments pane, and Links List on a web page (Fusion only)… more will be available in future updates." — [ZoomText User Guide 2026](https://support.freedomscientific.com/content/documents/manuals/ZoomText/ZoomText_User_Guide_English_US.pdf)
- **Other ZoomText context tools** [Doc 2026]:
  - "Using Overview Mode and the View Locator" and "Freeze View": "In a magnified view, it is impossible to see the entire screen at once."
  - Live Text View shows one line of text from the cursor, pointer or focus in a strip; long lines scroll with arrows.

  — same guide
- **Android Chrome zoom vs OS font size** [Doc 2023]: Android Chrome now ties default zoom to the OS font size and warns of breakage, with "no per-origin opt-out" — [blink-dev](https://groups.google.com/a/chromium.org/g/blink-dev/c/rTNCw0lHmZk)
- **iOS text size doesn't reach most web pages** [Expert post 2026]. Safari does not scale web text with iOS Larger Text unless the author opts in with `font: -apple-system-body`. At the largest size, the author's own demo showed "about eight lines at roughly 10 characters per line" — [Roselli 2026](https://adrianroselli.com/2026/02/honoring-mobile-os-text-size.html)
- **Reading modes drop structure** [Doc/Guide 2026]:
  - Safari Reader appears only where Safari detects "a clear article or reading-focused layout" — [CDU guide](https://www.cdu.edu.au/files/2026-11/Accessibility-Features-Web-Browsers.pdf)
  - Chrome Reading mode settings apply only "to the text you want to read in the side panel" — [Chrome Help](https://support.google.com/chrome/answer/14218244?hl=en)
- **Magnifier views** [Study 2023] (prior notes): lens vs full-screen magnification showed no significant difference. Full-screen "provides no contextual cues"; lens "obscures a substantial portion" — [Tang et al. ASSETS 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10923554)
- **Overflow on real sites** [Study 2023] (prior notes): word overflow or wrapping problems on about 90% of 91 sites at high magnification — [Sandnes 2023](https://link.springer.com/article/10.1007/s10209-023-01066-y)

### Inferences
- **Concede in the pitch**: on responsive, standards-compliant sites, Ctrl+plus with per-site memory is a good free answer to "text too small" and to basic reflow.
- **Defend**:
  - sites that don't reflow (about 90% show overflow in Sandnes)
  - meaning-aware "bring the price next to the product" or "show me the label for this field" on any web page
- Vispero shipping Tethered View in 2025–26 is market validation from the leading magnifier vendor. Its four-scenario limit shows they hard-code each case, where an AI that reads the DOM could generalize. This is the strongest "a tool is starting to do this" risk to track: if Vispero adds generic web Tethered View, the space narrows for Windows users. That is my inference; Vispero says only "more will be available in future updates."

### Gaps
- No study of Tethered View or Live Text View was found.
- I did not verify Firefox "Zoom text only" behavior or Chrome's maximum zoom level (assumed 500%, unverified).

---

## Q6. Need 5: enlarging only tiny buttons or targets, not the whole page

### Takeaway
No built-in tool enlarges selected small targets. The nearest built-ins are partial:
- **Minimum font size** (Chrome "Customize fonts"; also in Firefox, unverified) raises small *text* everywhere, which helps tiny text links but not icon buttons, and can break layouts.
- **Text-only font size** enlarges all text.
- **macOS Hover Text** shows a large copy of the text under the pointer, for reading rather than clicking, and has reported bugs.
- **Magnifier pointer and cursor enhancements** make the *pointer* bigger, not the target.

Evidence that low-vision users want target-only enlargement is weak (see Gaps).

### Cited Findings
- **Chrome font settings** [Guide 2018] (snippet): Chrome's "Font size" changes only text, and "Customize fonts" includes a minimum font size. "Some websites fix their text size, so Chrome cannot resize text on them" — [ghacks](https://www.ghacks.net/2018/04/10/the-ultimate-google-chrome-zoom-guide/)
- **macOS Hover Text** [Doc 2026] (snippet): a modifier key shows enlarged text under the pointer — [Apple Mac Help mchl46661917](https://support.apple.com/en-euro/guide/mac-help/mchl46661917/mac).
  - A Firefox bug says Hover Text didn't magnify web text in Firefox, while Chrome and Safari worked — [Bugzilla 1593480](https://bugzilla.mozilla.org/show_bug.cgi?id=1593480) [Bug, 1 reporter, about 2019] (snippet).
  - On macOS 15.3, "Hover Typing displays a blank box when using it with 3rd party apps" — [Apple Community](https://atlc-prod-rno.apple.com/discussion/250017225) [Forum, 1 person, 2025] (snippet).
- **ZoomText pointer and cursor enhancements** [Doc 2026] "enhance the appearance of the mouse pointer, text cursor and keyboard input focus so that they're easier to see and follow." Nothing enlarges page controls — [ZoomText User Guide 2026](https://support.freedomscientific.com/content/documents/manuals/ZoomText/ZoomText_User_Guide_English_US.pdf)
- **W3C draft need 3.3** (prior notes): text size for all text without zooming the whole interface — [W3C Low Vision Needs](https://www.w3.org/TR/low-vision-needs/)

### Inferences
- This is the need closest to the mentor's critique: users already get bigger targets by zooming the whole page.
- The case for target-only enlargement rests on:
  - users at 400%+ magnification (17.9% in WebAIM 2018) who lose context
  - motor-plus-vision users
- I found no direct user demand. It should be framed as a supporting feature, not a headline.

### Gaps
- No survey or study asks low-vision users about enlarging small targets specifically.
- iOS Hover Text was not verified.
- WCAG 2.2 target-size (2.5.8) failure prevalence was not researched.

---

## Q7. Need 6: calming a busy page (hiding clutter, stopping animations) while forms and buttons keep working

### Takeaway
Reading modes do decluttering well and for free, but they produce a separate text view that drops the live page:
- Chrome Reading mode
- Edge Reading mode (ex-Immersive Reader)
- Safari Reader
- Firefox Reader View
- Apple Accessibility Reader, now with Apple Intelligence "remove elements not relevant to content"

They are unsuitable for checkout, forms or web apps, and Safari Reader is unavailable on non-article pages.

Safari's Hide distracting items is the only built-in that keeps the live page working. It is manual and works best on static items.

For motion:
- the OS "Reduce motion" setting only works where sites honor `prefers-reduced-motion`
- Apple's "Auto-play animated images" toggle (iOS 17 / macOS 14) pauses GIFs in Safari
- I found no equivalent Chrome setting

### Cited Findings
- **What the reading modes do and where they apply** [Doc 2026]:
  - Chrome Reading mode helps "Reduce distractions from images and videos on screen"; settings apply only in the side panel — [Chrome Help](https://support.google.com/chrome/answer/14218244?hl=en)
  - Apple Accessibility Reader "Automatically apply formatting": Apple Intelligence will "format and structure content for readability and remove elements not relevant to content" — [Apple Mac Help](https://support.apple.com/guide/mac-help/mchl799f6fb9/mac)
  - Edge Reading mode removes "ads, menus, and side panels" — [CDU guide 2026](https://www.cdu.edu.au/files/2026-11/Accessibility-Features-Web-Browsers.pdf) [Guide 2026]
  - Safari Reader only on "a clear article or reading-focused layout" — same guide
- **Safari Hide distracting items** [Doc 2025–26]: hides what the user selects on the live page; "works best with items that don't regularly change" — [Apple Support 120682](https://support.apple.com/en-il/120682). One reviewer reports scrolling broke on some pages — [MakeTechEasier](https://maketecheasier.com/distraction-control-safari) (snippet).
- **Reduced motion is site-dependent** [Doc]: `prefers-reduced-motion` "checks the user's OS settings related to animation"; pausing animated images with it is a site-author technique — [web.dev](https://web.dev/articles/prefers-reduced-motion) (snippet). Sites must implement it.
- **Apple's GIF toggle** [Doc 2023; Forum 2025] (snippet):
  - "Auto-Play Animated Images" (iOS 17, macOS Sonoma) pauses GIFs, with a play button — [Apple developer docs](https://developer.apple.com/documentation/accessibility/animated-images.md); [AbilityNet](https://mcmw.abilitynet.org.uk/how-to-stop-websites-and-apps-automatically-playing-animated-images-in-ios-17-on-your-iphone-or-ipad)
  - Firefox had not adopted the macOS setting at the time of the bug — [Bugzilla 1853035](https://bugzilla.mozilla.org/show_bug.cgi?id=1853035)
  - After upgrading to iOS 26, one user found GIFs stopped animating until the toggle was reset — [Apple Community](https://discussions.apple.com/thread/256192691) [Forum, 1 person, 2025]
- **No Chrome "animated images" pause setting was found** in my search; only the OS-level `prefers-reduced-motion` was documented — [web.dev](https://web.dev/learn/accessibility/motion) (snippet).

### Inferences
- **For reading articles, the built-ins already do the job.** An extension should not pitch "reader mode."
- The open space is decluttering an **interactive** page (shop, bank, government form) while its controls keep working, done automatically on Chrome, Edge and Firefox.
- Pausing animation on sites that ignore `prefers-reduced-motion` is also unmet outside Safari.
- Safari's Distraction Control is the direct competitor on Apple devices. Its weaknesses (manual picking, static items only, scrolling breakage) are the openings.

### Gaps
- I did not confirm that forms and buttons are dropped or inert in each reading mode. This is inferred from the help pages describing text-only views.
- Chrome and Edge may have animation or GIF controls I could not find.
- No study of low-vision users using reading modes was found (same gap as prior notes).

---

## Q8. Need 7: off-screen messages (errors, toasts, pop-ups) appearing outside the magnified area

### Takeaway
No browser has a setting that moves in-page error messages or toasts into the user's view, though W3C task-force members proposed one in 2015.

Paid Windows magnifiers address related OS-level cases:
- **ZoomText** tracking can follow "alert pop ups when they appear" and "tool tips".
- **ZoomText Tethered View** brings results next to the action in four hard-coded scenarios.
- **SuperNova 25's Notification Finder** collects Windows notification text.

None is documented to catch an inline form error or web toast that is merely painted elsewhere on the page.

The free OS magnifiers document following the mouse, keyboard focus, text cursor and screen-reader cursor only. macOS Zoom's focus following in Safari has user reports of unreliability.

### Cited Findings
- **Jim Allan, W3C LVTF list (16 Sep 2015)** [Expert post 2015]: "Using a screen magnifier, it is very difficult for a person with corneal dystrophy to perceive error messages or other actions such as expanding menus when they occur outside of the usable magnified viewport area." Proposals:
  - "error messages and other alerts could appear centered on the cursor"
  - "The browser should know the cursor location and where to place the message box"
  - this "could be a browser user preference"

  — [W3C list](https://lists.w3.org/Archives/Public/public-low-vision-a11y-tf/2015Sep/0019.html). I found no browser that implemented this as of December 2026.
- **ZoomText tracking options** [Doc 2026]: "Tool Tips — Enables tracking on tool tips when they appear"; "Alerts — Enables tracking on alert pop ups when they appear"; "Windows — Enables tracking on windows when they become active." — [ZoomText User Guide 2026](https://support.freedomscientific.com/content/documents/manuals/ZoomText/ZoomText_User_Guide_English_US.pdf)
- **Tethered View** [Doc 2026] is limited to the Start menu, Excel, Word comments and the Fusion links list — same guide.
- **SuperNova Notification Finder** [Doc 2026] "captures the pop-up notification text while SuperNova is running." The page refers to "Windows notifications" and does not mention web page messages — [Dolphin SuperNova 25.01](https://yourdolphin.com/product/version?id=643)
- **Windows Magnifier** [Doc] (snippet): it tracks the mouse pointer, keyboard focus, text cursor and Narrator cursor — [Microsoft KB 4531332](https://support.microsoft.com/en-us/kb/4531332). The support page I opened mentions no notifications or pop-up following — [Microsoft Support](https://support.microsoft.com/help/11542/windows-use-magnifier).
- **macOS Zoom focus following** [Doc 2026; Forum, about 3–4 people, about 2018–2020] (snippet):
  - Apple offers Follow Focus "all the time, just when typing or never" — [Apple Mac Help mh35715](https://support.apple.com/guide/mac-help/mh35715)
  - AppleVis users: "Since the Mojave update Zoom follows keyboard focus is not functioning for many instances within Safari and other apps like Mail." Another found a second-monitor cause; another said Tab-key tracking failed unless VoiceOver was on — [AppleVis comment 89998](https://applevis.com/comment/89998); [89978](https://applevis.com/comment/89978); [91896](https://applevis.com/comment/91896). The AppleVis page returned 403 when fetched, so the quotes are from search summaries.
- **Design guidance** [Guide] (snippet): toast and top-of-form error messages are a common failure for magnifier users; "show the message just below the field that the user is at" — [Axess Lab](https://axesslab.com/make-site-accessible-screen-magnifiers/); [Fable](https://makeitfable.com/?p=3060).

### Inferences
- **This need has the clearest "nobody does it on the web" profile.** The market leader's newest features (Tethered View, Alerts tracking, Notification Finder) prove the problem is recognized, but they work at the OS-window level.
- **Caveat I could not resolve**: web toasts marked `role="alert"` fire OS accessibility alert events, which ZoomText's "Alerts" tracking *might* follow. Its guide doesn't say. If it does, the gap for ZoomText users narrows to messages without ARIA (very common), plus everyone not paying for ZoomText.

### Gaps
- Whether ZoomText "Alerts" tracking or Windows Magnifier react to ARIA live regions or `role=alert` in browsers is undocumented. Hands-on testing is needed.
- No study measures how often errors or toasts appear outside the magnified view (same gap as prior notes).

---

## Q9. Need 8: color as the only signal (status, links, chart lines) for color-blind users

### Takeaway
The built-in answer is a **whole-screen color filter** on every OS. It shifts every color, including photos, and adds **no non-color cue** (no underline, icon, pattern or label).

Users with color-vision deficiency report that the filters make colors look wrong.

Two partial helps:
- Forced colors and contrast themes give links a distinct system "Hyperlink" color.
- Firefox once had an "Always underline links" option, reportedly removed.

No built-in tool tells a color-blind user which line on a chart is which, or what a red/green status dot means.

### Cited Findings
- **A color-blind user on OS filters** [Forum, 1 person, 2024]. KDE user with deuteranomaly (2 Mar 2024): "To me, it makes colors look worse." "In KDE, Red is replaced by pink/magenta." "Giving reds a boost is what I would prefer." This is about Linux system filters, not a browser — [KDE Discuss](https://discuss.kde.org/t/colorblind-filters-that-increase-saturation-rather-than-decrease-it/11237)
- **OS filters are system-wide** [Guide] (snippet):
  - Samsung's color correction "applies a color filter across the entire interface, not just single apps" — [TechBone](https://www.techbone.net/samsung/galaxy/colour-correction)
  - Apple offers Greyscale, Red/Green, Green/Red and Blue/Yellow filters and Colour Tint, with adjustable intensity — [iPhoneLife](https://www.iphonelife.com/content/color-blind-how-to-correct-your-iphones-colors-your-vision); [Apple Mac Help](https://support.apple.com/en-euro/guide/mac-help/mchlba06b669/12.0/mac)
- **Game filters criticized too** [News] (snippet): full-screen color-blind filters make things look "downright alien", and one "doesn't even fix" the author's protanopia problem — [PC Gamer](https://www.pcgamer.com/baldurs-gate-3s-color-filters-are-a-sore-reminder-that-most-color-blind-accessibility-options-are-still-a-total-mess-in-games/). Games, not web; indicative only.
- **Firefox "Always underline links"** [Bug/Forum, 2023–24] (snippet): the option was added (Settings > General > Browsing) and later reportedly removed by Bug 1853323 because "it didn't work consistently anyway" — [Bugzilla 1664278](https://bugzilla.mozilla.org/show_bug.cgi?id=1664278); [Mozilla support 1596148](https://support.mozilla.org/ga-IE/questions/1596148). Mozilla also tracks "Link styles relying on use of color only" in its own UI — [Bugzilla 1821788](https://bugzilla.mozilla.org/show_bug.cgi?id=1821788).
- **Contrast themes recolor links** [Doc 2026]: users set a "Hyperlinks" color "in Windows or on a web page" — [Microsoft Support](https://support.microsoft.com/en-US/accessibility/windows/change-color-contrast-in-windows). Edge pitches Page colors as useful for "color blindness" — [Edge blog 2024](https://blogs.windows.com/msedgedev/2024/10/24/customize-page-colors-and-scrollbars/).
- **ZoomText** [Doc 2026]: its color features are whole-screen filters with nothing color-blind-specific — [ZoomText User Guide 2026](https://support.freedomscientific.com/content/documents/manuals/ZoomText/ZoomText_User_Guide_English_US.pdf)
- **Prevalence** (prior notes): 19.8% of WebAIM 2018 low-vision respondents report a color-vision impairment.

### Inferences
- Whole-screen filters are the only built-in remedy, and they cannot add redundant cues. Adding per element is exactly what a DOM-aware tool can do:
  - underline color-only links
  - add ✓/✗ text or icons to status colors
  - label chart series
  - add patterns
- "A free built-in already does this" does **not** hold for need 8.
- Risk: verified user complaints are thin (one forum user opened). The case rests on WCAG 1.4.1 logic and prevalence, not on user voice.

### Gaps
- I could not reach r/ColorBlind or r/colorblind threads (no results returned).
- Windows Color filters options and Android Color correction were not re-verified this session.
- Whether Chrome or Safari have an "underline links" setting was not found. Firefox's current status is unconfirmed.

---

## Q10. Need 9: remembering a fix per site and reapplying it on later visits

### Takeaway
Per-site memory exists for a narrow set of settings:
- **zoom**: Chrome, Safari, Android Chrome
- **reader auto-open**: Safari
- **hidden elements**: Safari Distraction Control
- **exclusion from page colors**: Edge

Everything else is global or per application:
- contrast themes, Firefox contrast control, Chrome auto-dark, OS filters, magnifier color schemes
- ZoomText "Application Settings" (per program, e.g. "your web browser")

No tool documents checking that a fix still works after a site changes. Safari itself warns its hides don't stick on items that update frequently.

### Cited Findings
- **Chrome per-site zoom** [Doc 2026]: "saved for this specific site and won't affect other sites" — [Chrome Help 96810](https://support.google.com/chrome/answer/96810?hl=en)
- **Safari per site** [Guide] (snippet): Page Zoom and "Use Reader Automatically" are listed under Settings for Websites — [iGeeksBlog](https://www.igeeksblog.com/how-to-manage-website-settings-in-safari-on-iphone-ipad/); [iDownloadBlog](https://www.idownloadblog.com/2019/07/25/safari-website-settings-ipados-view-menu/)
- **Safari hides persist per site, with conditions** [Doc 2025–26]:
  - hidden on other pages of the same site "if… [they] use the same items in the same way"
  - lost on history clear
  - not kept from private windows
  - does not "permanently hide… items that update frequently"

  — [Apple Support 120682](https://support.apple.com/en-il/120682)
- **Edge Page colors** [Doc 2024]: a per-site exclusion list only — [Edge blog 2024](https://blogs.windows.com/msedgedev/2024/10/24/customize-page-colors-and-scrollbars/)
- **Firefox contrast** [Doc 2026]: one global preference. The bug reporter asked for a way out on specific sites and found none — [Firefox source docs](https://source.firefox.dev/docs/accessible/ColorsAndHighContrastMode.html); [Bugzilla 1688429](https://bugzilla.mozilla.org/show_bug.cgi?id=1688429)
- **ZoomText Application Settings** [Doc 2026]: "you can have ZoomText display your web browser at one magnification level and your word processor at another. Whenever these applications become active their application settings are automatically restored." — [ZoomText User Guide 2026](https://support.freedomscientific.com/content/documents/manuals/ZoomText/ZoomText_User_Guide_English_US.pdf)
- **Android Chrome** [Doc 2023]: no per-origin opt-out from OS-font-driven zoom — [blink-dev](https://groups.google.com/a/chromium.org/g/blink-dev/c/rTNCw0lHmZk)

### Inferences
- **"Remember my zoom per site" is solved; drop it as a selling point.**
- **"Remember my contrast, focus, un-stick, declutter and alert fixes per site, and re-check they still work" is not offered by any built-in or magnifier.** Safari's own caveat about dynamic items shows why re-verification matters.
- ZoomText's per-app (not per-site) design means a ZoomText user browsing ten sites gets one setting for all ten.

### Gaps
- Firefox site-specific zoom was not re-verified this session.
- Whether Safari Distraction Control syncs via iCloud is not stated.
- No user study asks for per-site memory in those words (same as prior notes).

---

## Q11. Need 10: glare and light sensitivity (dark modes, dimming) and its conflict with high contrast

### Takeaway
Free dark and high-contrast options are plentiful, and many glare-sensitive users are served by them:

| Tool | Status |
|---|---|
| Edge Page colors (Dusk, Black) | Setting |
| Firefox Custom contrast | Setting |
| Windows contrast themes | Setting |
| OS dark mode plus sites that support `prefers-color-scheme` | Setting; site must support it |
| Apple Smart Invert | Setting |
| Reading-mode dark themes | Setting |
| ZoomText invert | Paid |
| Chrome auto-dark | Experimental flag |

Their problems are consistent:
- whole-page recoloring that breaks images or icons (Chrome 141 inverted images; Smart Invert misses CSS images; ZoomText needs a Chrome extension to un-invert photos)
- dependence on sites supporting dark mode
- maximum-contrast palettes, which the W3C Low Vision task force notes increase fatigue for light-sensitive readers

No built-in offers "dim this site's glare without maxing contrast, keep photos natural." Apple's Liquid Glass redesign made glare and transparency worse for many low-vision users in 2025.

### Cited Findings
- **Chrome auto-dark breakage** [News 2025; Forum, 1 person, 2025]: Chrome 141 inverted images; engineers called the feature "experimental" — [PiunikaWeb](https://piunikaweb.com/2025/10/10/chrome-141-breaks-auto-dark-mode-inverts-images/). Edge Canary user on image inversion — [Tech Community](https://techcommunity.microsoft.com/discussions/edgeinsiderdiscussions/selective-inversion-of-non-image-elements-still-inverts-image-files-/4449704)
- **Android Chrome forced dark history** [News 2020; Forum 2023] (snippet):
  - Chrome 86 Canary removed forced dark options because forcing dark themes "often broke sites", showing invisible paragraphs and other glitches — [Android Police, 1 Jul 2020](https://www.androidpolice.com/2020/07/01/chrome-86-removes-the-last-remaining-website-forced-dark-mode-flag/)
  - The "darken websites" checkbox flag was removed in Chromium 116 and returned in 119 — [Brave community](https://community.brave.com/t/why-was-the-dark-light-mode-feature-removed-from-the-toolbar-menu-for-android-phones/516407)
  - Current status unverified.
- **Edge Page colors** [Doc 2024] includes Dusk and Black themes and is aimed at "light sensitivity" — [Edge blog 2024](https://blogs.windows.com/msedgedev/2024/10/24/customize-page-colors-and-scrollbars/)
- **Smart Invert misses CSS images** [Forum, 1 person] (snippet): "not smart enough to invert CSS images" — [Apple Developer Forums](https://developer.apple.com/forums/thread/652764). Safari Dark Mode + Smart Invert bug 254847 closed WONTFIX — [WebKit](https://bugs.webkit.org/show_bug.cgi?id=254847).
- **ZoomText invert** [Doc 2026] turns photos into "film negatives, which are unappealing and often unusable"; the fix is Chrome-only via an extension — [ZoomText User Guide 2026](https://support.freedomscientific.com/content/documents/manuals/ZoomText/ZoomText_User_Guide_English_US.pdf)
- **Liquid Glass** [Survey 2026] "had a significant negative impact on the user experience for many" low-vision users (AppleVis 2025 Report Card) — [9to5Mac](https://9to5mac.com/2026/03/18/liquid-glass-and-long-standing-bugs-push-apples-grades-down-in-visual-accessibility-report-card/)
- **Glare vs contrast** (prior notes, W3C LVTF): "High Contrast Increases Both Legibility and Fatigue for Readers who are Light Sensitive". Among WebAIM 2018 respondents, 61.3% report light or glare sensitivity, and 71.2% of high-contrast users prefer light text on dark.
- **Firefox Custom** [Doc 2025] (snippet) lets users pick text and link colors, so a softer non-maximal palette is possible, but globally — [Mozilla KB](https://support.mozilla.org/en-US/kb/firefox-contrast-control)

### Inferences
- **Concede**: a glare-sensitive user on Edge or Firefox can get a usable dark web for free today, accepting some broken icons. "Dark mode" alone is not a differentiator.
- **Defend**:
  - per-site, per-element dimming that keeps photos natural
  - a choice between "softer" and "maximum" contrast
  - verifying no text became invisible
  - working on Chrome, where auto-dark is still an experimental flag

### Gaps
- Android Extra Dim and iOS Reduce White Point were not verified this session.
- No 2023–2026 study on dark-mode or polarity preference in low-vision web reading was found; my search for it hit the budget limit.
- How Edge Page colors treats images is undocumented.

---

## Q12. Do these tools work on Hebrew / right-to-left pages?

### Takeaway
Almost no tool documents Hebrew or RTL behavior:
- **ZoomText 2026 guide**: a full-text search of all 381 pages found no mention of Hebrew, Arabic or right-to-left.
- **SuperNova**: Hebrew support unconfirmed; Dolphin's site has an Israel country selector but no language statement.
- **Apple Intelligence**: Accessibility Reader's AI formatting and summaries depend on it, and it does not list Hebrew.
- **Edge**: Immersive Reader / Read Aloud historically listed Hebrew for read-aloud.

Color-level features (contrast themes, page colors, filters, focus highlight) are direction-independent by nature. Layout and reading features are where RTL risk lies:
- Live Text View's horizontal strip
- Tethered View placement
- reader-mode extraction
- panning direction

None of these is documented.

### Cited Findings
- **ZoomText User Guide** (May 2026, 381 pages) [Doc 2026]: my text search for "Hebrew", "Arabic" and "right-to-left" returned no hits — [ZoomText User Guide PDF](https://support.freedomscientific.com/content/documents/manuals/ZoomText/ZoomText_User_Guide_English_US.pdf)
- **Apple Intelligence**: Accessibility Reader's "Automatically apply formatting" and Summarize require Apple Intelligence, which "on macOS 27 is not available in all languages or regions" — [Apple Mac Help](https://support.apple.com/guide/mac-help/mchl799f6fb9/mac) [Doc 2026]. Prior notes: Hebrew is not in Apple Intelligence's language list (Apple Newsroom, May 2026).
- **Immersive Reader** [Doc, older] (snippet): Hebrew is listed among supported languages for read-aloud in older Microsoft and third-party lists — [Microsoft 365 blog 2017](https://www.microsoft.com/en-us/microsoft-365/blog/2017/05/31/immersive-reader-comes-to-outlook-on-the-web-and-the-onenote-for-windows-10-app-and-expands-its-global-reach/); [OpenAccess AU PDF](https://www.openaccess.edu.au/assets/documents/Office-365-Immersive-Reader.pdf). Not re-verified for Edge Reading mode in 2026.
- **SuperNova**: the product page shows an Israel flag in its country selector but states no supported languages — [Dolphin product page](https://yourdolphin.com/product?id=4) [Doc 2026]

### Inferences
- For an Israeli launch, "works properly on Hebrew pages" (mixed RTL/LTR, reflow direction, extraction of RTL text) is a plausible differentiator. However, it is **unproven**: I found neither complaints nor tests showing the built-ins fail on Hebrew.
- Treat it as a hypothesis to test hands-on (for example Chrome Reading mode, Safari Reader and ZoomText Live Text View on ynet.co.il or gov.il), not as an evidenced gap.

### Gaps
- I did not test any tool on a Hebrew page.
- No forum or study on RTL behavior of magnifiers or reading modes was found.
- Chrome Reading mode language and RTL support is undocumented in the help page.

---

## Q13. Verdict: which needs does a free built-in already solve well (drop), and which remain open (keep)?

### Takeaway
Be blunt in the pitch.

Free built-ins already solve:
- **bigger text and remembering it per site** (browser zoom)
- **reflow on well-built responsive sites** (browser zoom)
- **reading an article in a clean, high-contrast, spaced view** (four browser reading modes plus Apple Accessibility Reader)
- **whole-page dark/high-contrast colors** for users who accept broken icons (Edge Page colors, Firefox contrast, Windows themes)
- **hiding static clutter on Safari** (Distraction Control)
- **pausing GIFs on Apple** (Auto-play animated images)

Partly solved:
- focus visibility (Chrome's transient highlight)
- off-screen alerts (paid Windows magnifiers, OS-level only)
- per-site memory (zoom, reader and hides only)

Open on the web, with no built-in or magnifier covering them:
- **selective contrast on failing text only**
- **un-sticking, rather than deleting, sticky elements on Chrome, Edge and Firefox**
- **bringing related info together on arbitrary pages**
- **in-page errors and toasts outside the magnified view**
- **adding non-color cues for color-blind users**
- **per-site memory of non-zoom fixes, with a check that they still work**

### Cited Findings
(Each row's evidence is cited in Q2–Q12.)

| # | Need | Best free built-in | Does it do the job well? | Paid magnifier (ZoomText/Fusion, SuperNova) | Verdict |
|---|---|---|---|---|---|
| 1 | Sticky header, cookie bar, chat bubble at zoom | Safari Hide distracting items | **Partly.** Safari only, manual, hides rather than un-sticks, fails on dynamic items | Nothing documented | Keep for Chrome/Edge/Firefox and for un-sticking |
| 2 | Contrast only on failing text | None. All are whole-page | **No.** Icons, SVGs and images break (Firefox bug open, Chrome 141 inversion) | Whole-screen filters | **Keep, strongest** |
| 3 | Thick, always-visible focus ring | Chrome "quick highlight" | **Partly.** Transient, not styleable, Chrome only | Focus Enhancements (web behavior undocumented) | Keep as small feature, not headline |
| 4 | Layout at zoom | Browser zoom reflow; reading modes | **Yes on responsive sites.** No on broken sites or for related-info proximity | Tethered View (4 scenarios), Overview, Live Text View | Keep only "fix broken reflow" and "bring related info together" |
| 5 | Enlarge only tiny targets | Minimum font size (text only) | **No**, but demand unproven | Pointer enlargement only | Low priority |
| 6 | Declutter while forms work | Reading modes; Safari hides; Apple GIF pause | **Yes for articles. No for interactive pages** | None | Keep for interactive pages only |
| 7 | Off-screen errors and toasts | None | **No** | ZoomText "Alerts" tracking (OS alerts), SuperNova Notification Finder (Windows notifications) | **Keep, strong** |
| 8 | Color-only signals | OS color filters | **No.** Global and add no cues | None | **Keep** |
| 9 | Per-site memory | Chrome/Safari zoom, Safari reader and hides, Edge exclusions | **Yes for zoom. No for anything else** | Per application only | Keep for non-zoom fixes plus re-checking |
| 10 | Glare | Edge Page colors, Firefox Custom, OS dark/invert | **Mostly yes** for users who accept whole-page effects | Invert with Chrome-only photo fix | Keep only for selective, photo-safe, per-site dimming |

### Inferences
- **The mentor's critique holds** for text enlargement, per-site zoom, article reading and basic dark mode. The project should drop those as headline value.
- **It does not hold** for needs 2, 7 and 8, nor for the interactive-page versions of 1, 4 and 6.
- **Validation and competitive risk.** The leading paid magnifier vendor shipped Tethered View, Alerts tracking and Notification Finder in 2025–26, which confirms "content away from where I'm looking" is a real problem. It is also the main competitive risk: Vispero could generalize Tethered View to web pages. Their current approach is per-scenario and Windows-only, at $93.50–$187 a year or more, with a mandatory account in the US.
- **No tool closes the loop.** None checks that its effect worked: Safari's dynamic-item caveat, forced colors' vanishing icons and Chrome auto-dark's inverted images all go unchecked. "Measured, verified changes" is a differentiator no built-in claims.

### Gaps
- The verdicts rest on documentation and a small number of forum posts. I opened only one-person threads, and Reddit and AppleVis were unreachable, so there is no hands-on testing and little user voice.
- A one-day hands-on test would turn these document-based verdicts into evidence for the pitch. It should cover the top three "keep" needs on Chrome with Windows Magnifier, ZoomText trial, macOS Zoom and Safari, on 5–10 real Israeli and English sites.
- I found no 2023–2026 peer-reviewed study comparing built-in tools against each other for low-vision web use. Jeanneret Medina et al. 2022, on mainstream web interface adaptability for low vision, was identified but returned 403 — [HES-SO PDF](https://arodes.hes-so.ch/record/10984/files/Jeanneret-Medina_2022_it_deserves_to_be_further.pdf).
