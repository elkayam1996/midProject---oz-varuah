# What browser extensions, per-site customization tools and accessibility overlays do (and fail to do) for low-vision web users (as of 14 December 2026)

Research date: 2026-12-14. Scope: websites in a desktop browser. Color-blindness extensions, built-in browser/OS features, magnifier software and AI browser assistants are out of scope (other team members).

**How the data was collected.**
- **Store data, pulled 2026-12-14:**
  - Firefox Add-ons public API (`addons.mozilla.org/api/v5`), which gives average daily users, rating, rating count and last-update date.
  - The live Chrome Web Store listing pages. Chrome rounds user counts ("7M", "200K").
  - The Edge Add-ons product API.
- **Reviews:** taken from the Firefox Add-ons ratings API, with a permalink to each review. Separate people are counted by their distinct Firefox Add-ons user IDs. Chrome Web Store review text is loaded by JavaScript and could not be retrieved, so every verbatim review quote below comes from Firefox Add-ons.
- **GitHub:** issues and releases were read through the GitHub REST API.
- **Filter lists:** the actual list files used by uBlock Origin were downloaded and searched.
- **Search limits:** my web-search budget ran out partway through. Items marked "(search summary only)" rest on a search-engine summary whose page I did not open.

**Labels used:**
- [documentation]
- [vendor page]
- [store data]
- [filter-list data]
- [GitHub issue/release]
- [study]
- [survey]
- [news]
- [reviews: N people]

Each label carries a year.

Prior work, not repeated here:
- Overlays are widely disliked by blind and low-vision users, and the FTC finalized a $1M order against accessiBe in April 2025. See `research_notes/Unmet web needs of blind users/overlays_and_israel_regulation.md`.
- Only 12.5% of low-vision respondents use custom styles (WebAIM 2018). See `low_vision_user_needs.md`.

---

## Q1. Which tools exist, are still available, are maintained, and work on Hebrew/RTL pages?

### Takeaway
- **Big and maintained:** Dark Reader, Stylus, Stylebot, Tampermonkey and Violentmonkey, uBlock Origin Lite, and uBlock Origin (Firefox).
- **Gone from Chrome:** the full uBlock Origin, removed from the Chrome Web Store on 2026-08-31.
- **Small or unmaintained:**
  - Most single-purpose low-vision tools are tiny or abandoned: sticky-header killers, focus-outline forcers, text-only zoom, font contrast.
  - Several are no longer installable on Chrome because they were Manifest V2.
  - Consent-O-Matic's last Chrome update was in October 2024.
- **Hebrew/RTL:** Stylebot has a recurring right-to-left bug history, fixed only in 2026. One reader extension does not handle RTL. No RTL bugs turned up for Dark Reader.

### Cited Findings

**Store status table** [store data 2026]. All figures were read on 2026-12-14.
- Chrome "users" is the store's rounded figure. Firefox "users" is average daily users.
- Rating counts are in parentheses.
- Sources: each tool's Chrome Web Store page (`chromewebstore.google.com/detail/<id>`), its Firefox Add-ons page (`addons.mozilla.org/en-US/firefox/addon/<slug>/`) and the Edge Add-ons product data. Links are given in the tool sections below.

| Tool | Chrome: users / rating / last update | Firefox: users / rating / last update | Status notes |
|---|---|---|---|
| Dark Reader | 7M / 4.3 (13.3K) / 2026-11-06 | 1,399,191 / 4.48 (7,011) / 2026-12-08 | Edge: 2,648,552 users, 4.6 (1,388), 2026-11-06. GitHub: 22.7K stars, 1,485 open issues, pushed 2026-12-13 |
| Stylus | 1M / 4.5 (1.3K) / 2026-11-19 | 139,246 / 4.67 (1,229) / 2026-11-25 | GitHub openstyles/stylus: 93 open issues, pushed 2026-12-02 |
| Stylebot | 200K / 4.3 (1.7K) / 2026-11-23 | 12,358 / 4.69 (122) / 2026-11-20 | GitHub ankit/stylebot: 89 open issues; v4.5.0 released 2026-11-20 |
| Tampermonkey | 12M / 4.8 (73.2K) / 2026-10-04 | 861,243 / 4.69 (5,348) / 2026-12-10 | Closed source |
| Violentmonkey | 900K / 4.6 (759) / 2026-10-27 | 221,821 / 4.72 (815) / 2026-12-10 | GitHub pushed 2026-12-14 |
| uBlock Origin (full) | **Removed from Chrome Web Store 2026-08-31** (the listing page now renders empty) | 11,898,007 / 4.80 (22,380) / 2026-12-14 | Edge: 14,526,103 users, 4.5 (2,704), 2026-11-27, but Edge is phasing out MV2 for consumers by end of 2026 |
| uBlock Origin Lite (MV3) | 23M / 4.5 (4K) / 2026-12-10 | 42,365 / 4.85 (39) / 2026-12-10 | Edge: 3,885,147 users, 4.5 (180) |
| I still don't care about cookies | 200K / 3.7 (218) / 2025-12-09 | 118,221 / 4.63 (442) / 2025-12-12 | GitHub repo has **16,076 open issues** (mostly site requests); no store release in a year |
| Consent-O-Matic | 200K / 4.5 (223) / **2024-10-03** | 140,244 / 4.32 (405) / 2025-06-27 | GitHub cavi-au: 176 open issues, last push 2026-02-07 |
| Helperbird | user count not shown / 4.6 (175) / 2026-12-06 ("Offers in-app purchases") | 1,152 / 3.82 (44) / 2026-12-07 | Paid Pro tier |
| High Contrast (Google, "chrome-a11y-extensions") | 300K / 3.5 (5.9K) / 2025-12-08, v1.0.0 | — | Still available |
| Kill Sticky (Firefox) | — | 570 / 4.38 (26) / **2020-12-09** | Unmaintained |
| Kill-Sticky-Shortcut (eemeli) | Chrome listing now renders empty (not available) | 55 / 5.0 (1) / 2023-05-07 | Manifest V2 (`"manifest_version": 2` in its repo), so it cannot run on current Chrome |
| AlwaysKillSticky | — | 47 / 4.16 (6) / 2020-07-19 | Unmaintained |
| Sticky Ducky | 316 / 4.3 (11) / 2025-08-04 | 93 / 4.13 (23) / 2026-04-26 | Tiny |
| Disable Sticky Headers | 75 / 5.0 (too few ratings to show a count) / 2026-01-19 | — | Tiny |
| Font Contrast | Chrome port listing now renders empty | 813 / 4.40 (92) / 2024-01-14 | Firefox only |
| Zoom Page WE (per-site zoom, text-only zoom, minimum font) | not checked | 18,106 / 3.80 (521) / **2023-04-20** | Reviews call it abandoned |
| Force Focus Outline | — | **2 users**, 0 ratings / 2025-02-20 | The only focus-outline forcer found |
| Tranquility Reader | — | 41,034 / 4.59 (303) / 2024-06-11 | |
| Low Vision Webpage Layout Modifier | 48 / 5.0 (too few ratings to show a count) / 2023-12-04, v0.1.0 | — | Prototype-scale |
| Accessibility Widget (TearFace; an overlay-style menu on any site) | — | 15 / 5.0 (2) / 2026-07-04 | Tiny |
| Screen Reader by UserWay | listing now renders empty | — | Previously 839 users, last updated June 2021 (search summary only) |

**Chrome Manifest V3 and uBlock Origin**
- **uBO on Chrome:** uBO's own README lists Chromium as "Removed" and quotes Google's timeline: "Aug 31st 2026: All remaining Manifest V2 extensions removed from the Chrome Web Store". Its store list for the full uBO says "Chrome Web Store: Removed on 2026-08-31". — [uBlock Origin README](https://github.com/gorhill/uBlock) [documentation 2026]
- **uBO on Edge:** the same README quotes Microsoft: "Beginning in August 2026, Microsoft Edge will start the consumer transition away from Manifest Version 2 (MV2) extensions and toward MV3. Our goal is to complete the consumer transition by the end of 2026, with enterprise deprecation following in early 2027." — [uBlock Origin README](https://github.com/gorhill/uBlock), quoting the [Microsoft Edge blog, 2026-08-07](https://blogs.windows.com/msedgedev/2026/08/07/moving-the-microsoft-edge-extensions-ecosystem-forward-with-manifest-version-3/) (Edge blog not opened) [documentation 2026]
- **uBO Lite:**
  - It "operates entirely declaratively". — [uBOL-home README](https://github.com/uBlockOrigin/uBOL-home) [documentation 2026]
  - It regained a temporary element *zapper* in March 2025. A uBO team member said the zapper lasts only until reload. — [r/uBlockOrigin mirror](https://cal1.lr.ggtyler.dev/r/uBlockOrigin/comments/1jilmuj/heads_up_ublock_lite_got_the_element_zapper_back) (search summary only) [forum 2025]
  - A May 2026 release (2026.503.1521) reportedly changed how custom filters work. — [newreleases.io](https://newreleases.io/project/github/uBlockOrigin/uBOL-home/release/2026.503.1521) (search summary only) [documentation 2026]
  - Whether uBOL now has a full element *picker* that creates permanent filters could not be confirmed. An open issue asks to bring it back. — [uBOL-home #325](https://github.com/uBlockOrigin/uBOL-home/issues/325) (search summary only)

**Tampermonkey and Violentmonkey: setup burden on Chrome**
- To let a userscript manager run scripts, Chrome 138+ requires the user to go to `chrome://extensions`, click Details and turn on "**Allow User Scripts**" for that extension. Before Chrome 138 the user had to turn on global "**Developer mode**". — [Chrome userScripts API docs](https://developer.chrome.com/docs/extensions/reference/api/userScripts) [documentation 2026]

**Hebrew / right-to-left evidence**
- **Stylebot: a repeated RTL bug history.**
  - "stylebot doesn't work in rtl sites" (2021). — [#648](https://github.com/ankit/stylebot/issues/648)
  - "Stylebot Does not show in RTL webpages" (closed 2023). — [#747](https://github.com/ankit/stylebot/issues/747)
  - "Stylebot UI won't show up on RTL sites", reproduced on `https://www.bankhapoalim.co.il/` (opened 2026-04-06, closed 2026-09-05). — [#824](https://github.com/ankit/stylebot/issues/824)
  - PR "fix(editor): keep the panel on-screen on RTL pages" (2026-09-26). — [#1057](https://github.com/ankit/stylebot/pull/1057)
  - "right to left website become left to right with Readability option" (opened 2021, closed 2026-10-13). — [#667](https://github.com/ankit/stylebot/issues/667)
  - [GitHub issues 2021–2026]
- **Tranquility Reader:** "Tranquility reader does not recognize right to left written languages and thus shows text adjusted to the left instead of adjusted to the right." — [review 2004215](https://addons.mozilla.org/en-US/firefox/addon/tranquility-1/reviews/2004215/) [reviews: 1 person, 2023]
- **Dark Reader:**
  - Searching its issues for "rtl" found only unrelated broken-site reports. Searching for "hebrew" found only translation PRs, such as "Fixed Hebrew Language" (2022).
  - Its Chrome listing offers a Hebrew interface (עברית).
  - — [darkreader issues search](https://github.com/darkreader/darkreader/issues?q=hebrew); [Chrome listing](https://chromewebstore.google.com/detail/eimadpbcbfnmbkopoojfekhnkhdbieeh) [GitHub 2018–2025; store data 2026]
- **Cookie tools and Israeli sites:**
  - Consent-O-Matic: 0 issues mention "hebrew" or ".co.il".
  - I still don't care about cookies: 1 request for `www.yad2.co.il`, open since 2025-08-21. — [IDCAC #17141](https://github.com/OhMyGuus/I-Still-Dont-Care-About-Cookies/issues/17141) [GitHub 2025]
  - EasyList Cookie Notices names **643 distinct `.co.il` domains**, against 500 `.fr` and 2,933 `.de`. — [easylist-cookies.txt](https://ublockorigin.github.io/uAssetsCDN/thirdparties/easylist-cookies.txt) [filter-list data, 2026-12-12]
  - uBO and uBOL carry "🇮🇱il: EasyList Hebrew", off by default and tagged for Hebrew-language browsers. — [assets.json](https://github.com/gorhill/uBlock/blob/master/assets/assets.json); [uBOL rulesets.json](https://github.com/gorhill/uBlock/blob/master/platform/mv3/rulesets.json) [documentation 2026]
- **Helperbird:** its Chrome listing includes a Hebrew interface. — [Chrome listing](https://chromewebstore.google.com/detail/ahmapmilbkfamljbpgphfndeemhnajme) [store data 2026]

### Inferences
- **Chrome users have lost the most capable free "remove this element permanently" tool.** That was full uBO with its picker and `:style()` cosmetic filters. On Chrome, the replacements are uBO Lite, whose permanent picker is unconfirmed, and userscripts, which need a hidden per-extension toggle.
- **RTL is a real risk area for page-modifying tools.** Stylebot's editor did not even appear on an Israeli bank site until September 2026, and reader modes flip RTL text to LTR. Tools that only recolor, like Dark Reader, have not shown RTL problems.

### Gaps
- Chrome Web Store review text was not retrievable, so Chrome-side complaints are not quoted.
- Edge listings were checked only for Dark Reader, uBO and uBOL.
- I could not open uBO Lite's current feature documentation (wiki or releases) directly to confirm whether a permanent element picker exists in December 2026.
- RTL was not tested hands-on for any tool. The findings above come from issue trackers and reviews.

---

## Q2. Need 1: sticky headers, cookie bars and chat bubbles covering the screen at high zoom

### Takeaway
- **Cookie bars and chat bubbles are largely already solved for free, if the user turns them on.** uBO (Firefox and Edge) and uBO Lite (Chrome) ship cookie-notice, chat-widget, overlay and notification lists. Every one of these is **off by default**.
- **Sticky headers are not solved well.** The lists only hide site-specific bits such as "back to top" buttons and sticky footers. The dedicated sticky killers:
  - are tiny or abandoned;
  - remove *every* fixed element blindly;
  - sometimes break scrolling;
  - mostly do not remember per site.
- **Nothing is zoom-aware.** No tool acts only when the zoom level makes a sticky bar eat the screen.

### Cited Findings

**uBlock Origin / uBO Lite filter lists**
- **Defaults.** In uBO's list catalog, all 16 "annoyances" lists carry `"off": true`. They include:
  - AdGuard/EasyList/uBO Cookie Notices
  - EasyList – Chat Widgets
  - AdGuard – Popup Overlays
  - AdGuard – Widgets
  - EasyList – Notifications
  - uBlock filters – Annoyances
  - — [assets.json](https://github.com/gorhill/uBlock/blob/master/assets/assets.json) [documentation 2026]
- In uBO Lite, the rulesets "EasyList/uBO – Cookie Notices", "Overlay Notices", "Social Widgets", "EasyList – Chat Widgets", "Other Annoyances" and "Notifications" all have `"enabled": false`. — [uBOL rulesets.json](https://github.com/gorhill/uBlock/blob/master/platform/mv3/rulesets.json) [documentation 2026]
- **Chat bubbles: covered generically.** EasyList – Chat Widgets (309 lines, modified 2026-11-19) hides common chat launchers across all sites, for example `##.intercom-launcher`, `##.drift-facade`, `||crisp.chat^$~image,third-party`. — [easylist-chat.txt](https://ublockorigin.github.io/uAssetsCDN/thirdparties/easylist-chat.txt) [filter-list data 2026]
- **Cookie bars: well covered.** EasyList – Cookie Notices has 29,193 lines (modified 2026-12-12), including 643 distinct `.co.il` domains. — [easylist-cookies.txt](https://ublockorigin.github.io/uAssetsCDN/thirdparties/easylist-cookies.txt) [filter-list data 2026]
- **Sticky headers: not covered generically.**
  - EasyList – Other Annoyances (4,350 lines) has about 57 lines mentioning sticky or position changes. They are mostly generic hides of `##.sticky-back-to-top` and `##.js-stickyFooter…`, plus single-site rules.
  - uBlock filters – Annoyances has 11 such lines. These mainly restore scrolling under modals, for example `quora.com##.signup_wall_prevent_scroll:style(position: static !important)`.
  - No list un-sticks main navigation headers across sites.
  - — [easylist-annoyances.txt](https://ublockorigin.github.io/uAssetsCDN/thirdparties/easylist-annoyances.txt); [uBO annoyances.min.txt](https://ublockorigin.github.io/uAssetsCDN/filters/annoyances.min.txt) [filter-list data 2026; counts are my own grep]
- **Users switch to lists instead of cookie extensions:**
  - "no longer works, no longer needed. Enable EasyList, AdGuard in Cookie notices in UblockOrigin dashboard settings and it does the job." — [IDCAC review 2285320](https://addons.mozilla.org/en-US/firefox/addon/istilldontcareaboutcookies/reviews/2285320/)
  - "Good filter list for ublock works way better, at least here in Poland." — [Consent-O-Matic review 2585519](https://addons.mozilla.org/en-US/firefox/addon/consent-o-matic/reviews/2585519/)
  - [reviews: 2 people, 2025–2026]

**Cookie-banner extensions**
- **I still don't care about cookies.** Its listing says it "removes cookie warnings/pop-ups from almost all websites… it will automatically accept the cookie policy for you (sometimes it will accept all and sometimes only necessary cookie categories…)". — [Chrome listing](https://chromewebstore.google.com/detail/edibdbjcniadpccecjdfdjjppcpchdlm) [store data 2026]
  - Complaints:
    - "Works well, though some websites break and require you to disable." — [2622544](https://addons.mozilla.org/en-US/firefox/addon/istilldontcareaboutcookies/reviews/2622544/)
    - It "causes malfunctions on certain websites *even when disabled on those sites*". — [2588065](https://addons.mozilla.org/en-US/firefox/addon/istilldontcareaboutcookies/reviews/2588065/)
    - "Blocks all links on several sites I use." — [2362762](https://addons.mozilla.org/en-US/firefox/addon/istilldontcareaboutcookies/reviews/2362762/)
    - "at this point it's abandonware." — [2279997](https://addons.mozilla.org/en-US/firefox/addon/istilldontcareaboutcookies/reviews/2279997/)
    - [reviews: 4 people, 2025–2026]
- **Consent-O-Matic** answers consent forms with the user's choices. Complaints:
  - "Rarely works, most popups/overlays stay on" — [2674297](https://addons.mozilla.org/en-US/firefox/addon/consent-o-matic/reviews/2674297/)
  - "way too many common websites it does not work for" — [2766895](https://addons.mozilla.org/en-US/firefox/addon/consent-o-matic/reviews/2766895/)
  - [reviews: 2 of several similar, 2026]
- **Consent-O-Matic steals keyboard focus.** This is relevant to keyboard and magnifier users, whose view follows focus. Four GitHub issues are open, none fixed:
  - [#553](https://github.com/cavi-au/Consent-O-Matic/issues/553), "causing Firefox to switch to recently opened tabs" (2025-12-22)
  - [#557](https://github.com/cavi-au/Consent-O-Matic/issues/557), "Consent handling draws focus away from textbox (many sites)" (2026-01-06)
  - [#596](https://github.com/cavi-au/Consent-O-Matic/issues/596), "Delayed focus stealing" (2026-08-21)
  - [#601](https://github.com/cavi-au/Consent-O-Matic/issues/601), "window.focus() in ConsentEngine.js pulls background tabs to the foreground" (2026-09-23)
  - A reviewer: "Focus jumps to tabs as they finish, one by one, and it also takes focus out of search boxes mid-typing on sites like Amazon." — [review 2750736](https://addons.mozilla.org/en-US/firefox/addon/consent-o-matic/reviews/2750736/)
  - [GitHub issues 2025–2026; reviews: 1 person 2026]

**Sticky-element killers**
- **Kill Sticky (Firefox; 570 users; last update 2020).** It is manual: click to remove all fixed and sticky elements on the current page. It credits Alisdair McDiarmid's "Kill sticky headers" bookmarklet. — [listing](https://addons.mozilla.org/en-US/firefox/addon/kill-sticky/) [store data 2026]
  - **No per-site memory (3 people ask for it; a 4th asks for always-on everywhere):**
    - "Add 2 right-click options "always kill this sticky on this site automatically" and "revoke any allways-kill settings for this page"." — [2294003](https://addons.mozilla.org/en-US/firefox/addon/kill-sticky/reviews/2294003/) (2025)
    - "Preferred behavior would be to have the sticky keep track of websites, once turned on for a given site it stays on until turned off." — [1765122](https://addons.mozilla.org/en-US/firefox/addon/kill-sticky/reviews/1765122/) (2021)
    - "Unfortunately, the pop-up will reappear next time the page is accessed." — [1401727](https://addons.mozilla.org/en-US/firefox/addon/kill-sticky/reviews/1401727/) (2019)
    - "Could you add an option that would kill all stickies by default everywhere" — [1619802](https://addons.mozilla.org/en-US/firefox/addon/kill-sticky/reviews/1619802/) (2020)
    - [reviews: 4 people, 2019–2025]
  - **Breaks pages:**
    - "sometimes it freezes the underlying page so it can't be scrolled. Sometimes it kills the underlying page instead of the sticky annoyance" — [1711026](https://addons.mozilla.org/en-US/firefox/addon/kill-sticky/reviews/1711026/) (2021)
    - "when you scroll down the page a second time it reappears." — [2290209](https://addons.mozilla.org/en-US/firefox/addon/kill-sticky/reviews/2290209/) (2025)
    - [reviews: 2 people]
- **AlwaysKillSticky** (automatic): "Breaks startpage search taking away the text area to type in your search query!" — [2608244](https://addons.mozilla.org/en-US/firefox/addon/alwayskillsticky/reviews/2608244/) [reviews: 1 person, 2026]
- **Sticky Ducky** (Chrome 316 users, Firefox 93): "Automatically cleans pages of the sticky headers and other fixed elements… You can whitelist sites or toggle elements back on when needed." — [Chrome listing](https://chromewebstore.google.com/detail/gklhneccajklhledmencldobkjjpnhkd); [Firefox listing](https://addons.mozilla.org/en-US/firefox/addon/sticky-ducky/) [store data 2025–2026]
- **Disable Sticky Headers** (Chrome, 75 users, 2026): it "Removes sticky and fixed headers near the top of the page… Runs automatically on page load". — [Chrome listing](https://chromewebstore.google.com/detail/pencpnagdffieemgdlhblnfdpaoknnee) [store data 2026]
- **Kill-Sticky-Shortcut** is Manifest V2 (`"manifest_version": 2`) and its Chrome listing no longer renders. — [eemeli/kill-sticky](https://github.com/eemeli/kill-sticky) [GitHub 2023]

**Overlays.** No vendor material reviewed lists "remove sticky header/chat bubble" as a visitor feature. — [UserWay feature guide, Oct 2026](https://help.userway.org/en/articles/9696274-getting-to-know-your-accessibility-widget-a-feature-by-feature-guide); [accessiBe interface page](https://accessibe.com/product/interface) [vendor pages 2026]

### Inferences
- **Verdict on need 1:** partly already solved.
  - "Hide cookie bars and chat launchers" is done well and for free by uBO/uBOL lists, Israeli sites included. Building it as a headline feature would invite "there's already a free tool".
  - The extension could simply **recommend turning those lists on**, or replicate them, rather than spending AI on it.
- **The real gap is sticky headers and footers at high zoom, handled with judgment:**
  - Keep the header available (collapse it, or make it scroll away) rather than deleting it.
  - Act only when it takes more than X% of the viewport at the current zoom.
  - Do not break scrolling or the search box.
  - Remember the decision per site.
- Current tools either delete every fixed element blindly (Kill Sticky, Sticky Ducky) or need filter syntax (uBO `:style(position: static !important)`). Three separate Kill Sticky reviewers ask for exactly "remember this per site", and a fourth asks for it to run automatically everywhere.

### Gaps
- No study measures how much of the viewport sticky headers take at 200–400% zoom on real sites. The prior notes cite WCAG's Understanding Reflow on the issue, but there is no prevalence number.
- I did not test whether uBO's lists or the sticky killers break Hebrew sites.

---

## Q3. Need 2: fixing contrast only on text that fails, without ruining photos and icons

### Takeaway
- **The dominant tools change the whole page, not only the failing text:**
  - Dark Reader: dark theme.
  - Google High Contrast: inverts everything except photos.
  - Overlays: page-wide contrast or saturation modes.
- **They break images, form controls and borders often enough to generate hundreds of open bug reports.**
- **The one tool aimed at "darken only light/grey text" is a Firefox-only add-on.** Font Contrast has 813 users, was last updated January 2024, and fails on modern CSS.
- **Verdict:** "fix only failing text, keep everything else" is **not** solved by a maintained free tool.

### Cited Findings

**Dark Reader**
- **What it does.** Its listing says it creates "dark themes for websites on the fly… inverts bright colors to make web pages high contrast". It lets users "Enable or disable Dark Reader for specific websites". — [Chrome listing](https://chromewebstore.google.com/detail/eimadpbcbfnmbkopoojfekhnkhdbieeh) [store data 2026]
- **Engines:**
  - **Dynamic** "deeply analyzes website style sheets, background images, and vector graphics".
  - **Filter** inverts the whole page and reverts some parts, and "fails to render some pages in Firefox".
  - **Filter+** "Works poorly in Firefox".
  - **Static** "rapidly generates a basic stylesheet".
  - — [Dark Reader help](https://darkreader.org/help/en/) [documentation 2026]
- **Breakage scale.** 627 open issues labelled "Broken Website" on 2026-12-14. The newest include wizzair.com, shop.lufthansa.com, kiwi.com, and "Alegro order page is completely black". — [GitHub search](https://github.com/darkreader/darkreader/issues?q=is%3Aissue+is%3Aopen+label%3A%22Broken+Website%22) [GitHub 2026]
- **Its own interface fails large-font users.** Issue #12645, "[Bug] Large Font Accessibility issue", has been open since 2024-04-27: "When your browser is set to use large fonts (and a minimum font size) things start degrading quickly… the "only for this website" button is barely clickable in the first and non-existent in the second." A separate issue, #14072, reports "Overflown text in settings menu, scalling issue" on Firefox mobile (2025). — [#12645](https://github.com/darkreader/darkreader/issues/12645); [#14072](https://github.com/darkreader/darkreader/issues/14072) [GitHub 2024–2025]
- **Sample of 600 recent Firefox reviews** (2025-06-23 to 2026-12-12; 216 with text):
  - 94 gave 1–2 stars.
  - 65 distinct reviewers mention slowness, crashes or memory.
  - 19 mention pages breaking or becoming unreadable.
  - 7 mention images or icons.
  - 2 mention a vision condition (migraine or visual impairment).
  - — [Dark Reader reviews API](https://addons.mozilla.org/api/v5/ratings/rating/?addon=darkreader) [reviews 2025–2026; my own keyword count, so approximate]
- **Verbatim, on photos, icons and forms:**
  - "shops that have transparent images will have a dark background everywhere, with dark text and barely visible images. Contact fields will mostly be dark as well, or borders disappear." — [2787678](https://addons.mozilla.org/en-US/firefox/addon/darkreader/reviews/2787678/) (2026)
  - "Form elements like checkboxes will become unreadable, entire sections of the site that you'd normally see will not be visible" — [2355845](https://addons.mozilla.org/en-US/firefox/addon/darkreader/reviews/2355845/) (2025)
  - "If in Google Docs, it inverts imaged no matter what settings you activate." — [2607529](https://addons.mozilla.org/en-US/firefox/addon/darkreader/reviews/2607529/) (2026)
  - "In rare cases images getting invisible." — [2486121](https://addons.mozilla.org/en-US/firefox/addon/darkreader/reviews/2486121/) (2025)
  - "lately has been causing a strobing effect causing pages to flicker between light and dark." — [2797598](https://addons.mozilla.org/en-US/firefox/addon/darkreader/reviews/2797598/) (2026). Relevant for light-sensitive users.
  - [reviews: 5 people, 2025–2026]
- **Verbatim, from users with vision conditions:**
  - "Im also visually impairedand need high contrast. I had to stop using sites that were too bright. Thank you so much. Would love a preformance update, its been making everything so slow of late" — [2600772](https://addons.mozilla.org/en-US/firefox/addon/darkreader/reviews/2600772/) (2026)
  - "makes the internet usable again for migraine sufferers." — [2777939](https://addons.mozilla.org/en-US/firefox/addon/darkreader/reviews/2777939/) (2026)
  - [reviews: 2 people]
- **Customization tools are weak:**
  - "when it breaks it breaks hard. Wouldn't be as much of a problem if it the tools it provides you for custom changes were meaningful." — [2485833](https://addons.mozilla.org/en-US/firefox/addon/darkreader/reviews/2485833/) (2025)
  - "I have to toggle the dynamic filter off and then on again in order to work correctly" — [2716802](https://addons.mozilla.org/en-US/firefox/addon/darkreader/reviews/2716802/) (2026)
  - [reviews: 2 people]
- **One user gave up on it:** "I ended up settling with manual changes to my browser's color/high contrast settings to force a global override on site colors." — [2735538](https://addons.mozilla.org/en-US/firefox/addon/darkreader/reviews/2735538/) [reviews: 1 person, 2026]
- **A positive low-vision account:** a low-vision AppleVis user said Dark Reader turns backgrounds dark gray with light text and "doesn't invert pictures". — [AppleVis comment](https://applevis.com/comment/128934) (search summary only) [forum, year unknown]

**Google "High Contrast" (still available)**
- Its listing says: "all pages are "inverted"… customize your settings on a per-site basis… Only this extension applies filters to your page that invert almost everything - the only exception is photos, which are left alone."
- Store data: 300K users, 3.5 stars (5.9K ratings), v1.0.0, updated 2025-12-08.
- — [Chrome listing](https://chromewebstore.google.com/detail/djcfdncoelnlbldjfhinnjlhdjlikmph) [store data 2026]

**Font Contrast (Firefox only; 813 users; last update 2024-01-14)** — [listing](https://addons.mozilla.org/en-US/firefox/addon/font-contrast-fix/) [store data 2026]
- It darkens light or grey text, the closest match to "fix only failing text".
- Praise: "I have macular degeneration and I thought I was going to have to give up on Firefox. This extension makes it possible for me to keep using Firefox." — [1889149](https://addons.mozilla.org/en-US/firefox/addon/font-contrast-fix/reviews/1889149/) [reviews: 1 person, 2022]
- Failures:
  - "Font Contrast only applies Bold text on most sites only, nothing else. None of the contrast, color, brightness, or opacity features work. Websites especially those who use closed shadow‑DOM components, CSS variables for all text colors, and !important rules that the extension can't override." — [2639277](https://addons.mozilla.org/en-US/firefox/addon/font-contrast-fix/reviews/2639277/) (2026)
  - "Works well, except for sites which abuse the !important tag" — [1827578](https://addons.mozilla.org/en-US/firefox/addon/font-contrast-fix/reviews/1827578/) (2022)
  - "The occasional site can't have its text darkened… advanced mode… would darken the light background of text on common sites" — [2179686](https://addons.mozilla.org/en-US/firefox/addon/font-contrast-fix/reviews/2179686/) (2025)
  - "it has begun to block all images" — [2111666](https://addons.mozilla.org/en-US/firefox/addon/font-contrast-fix/reviews/2111666/) (2024)
  - [reviews: 4 people, 2022–2026]
- Its Chrome port's listing no longer renders. — [Chrome listing](https://chromewebstore.google.com/detail/ahmldabkdfgojihjidnfdbmigjcmkdpm) [store data 2026]

**Helperbird.** It offers "High Contrast Themes & Overlays", "Font Colors", "Background Colors", "Link Colors", "Grayscale Mode" and "Saturation Control". These are page-wide controls, all free. — [Chrome listing](https://chromewebstore.google.com/detail/ahmapmilbkfamljbpgphfndeemhnajme); [pricing](https://www.helperbird.com/pricing/) [store data/vendor page 2026]

**Overlays.**
- UserWay offers "Contrast+" (Invert, Dark, Light), "Smart Contrast", which "adjusts contrast automatically based on page and background colors", and Saturation (Low, High, Desaturate; "Firefox is not supported due to browser limitations"). — [UserWay feature guide, 17 Oct 2026](https://help.userway.org/en/articles/9696274-getting-to-know-your-accessibility-widget-a-feature-by-feature-guide) [vendor documentation 2026]
- accessiBe lets visitors "control contrast, saturation, and text colors across the page". — [accessiBe interface page](https://accessibe.com/product/interface) [vendor page 2026]

### Inferences
- **Verdict on need 2:** not solved by a maintained free tool. A selective fix needs four steps:
  1. Compute each text element's actual contrast against its real rendered background.
  2. Change only those that fail.
  3. Leave photos, logos, icons and form controls alone.
  4. Re-check the result.
- That is a genuinely open slot. Dark Reader (7M Chrome users) is the elephant in the room for "make it dark". The project should not compete on "dark mode everywhere", but on "minimal, verified contrast repair" with a per-site memory.
- Font Contrast's failure list (shadow DOM, CSS variables, `!important`) is a concrete engineering checklist for the programmer and validator agents.

### Gaps
- No peer-reviewed study (2023–2026) of Dark Reader or High Contrast use by low-vision users was found. Web search ran out before a targeted ACM DL search could be done.
- Chrome-side reviews of High Contrast (3.5 stars over 5.9K ratings) could not be read, so its specific failures are unknown.

---

## Q4. Need 3: a thick keyboard focus outline that is always visible

### Takeaway
Essentially no maintained extension does this.
- **Dedicated extension:** the only one found is "Force Focus Outline" on Firefox, with **2 users** and no ratings.
- **DIY:** Stylus, Stylebot or userscripts can add `:focus` CSS, but only for people who can write it.
- **Overlays:** they claim keyboard-navigation profiles, but only on sites that install them.

### Cited Findings
- **Firefox search** for "focus outline" and "focus highlight" returned:
  - "Force Focus Outline": 2 users, 0 ratings, updated 2025-02-20; "Highlight the input or the link you are on when navigating with keyboard or with voice control."
  - "No Focus Outlines": 7 users, which does the opposite.
  - Otherwise only text-highlighter add-ons.
  - — [Force Focus Outline](https://addons.mozilla.org/en-GB/firefox/addon/force-focus-outline/) [store data 2026]
- **Chrome:** a web search turned up no Chrome extension that forces focus outlines. It found only Chrome's own developer guidance and built-in setting, which are out of scope here. — (search summary only) [2026]
- **Overlays:** accessiBe's accessWidget lists a "Keyboard Navigation" profile. — prior notes, [accessiBe accessWidget](https://accessibe.com/accesswidget) [vendor page 2026]
- **Why it matters (from prior notes):** 60.4% of low-vision respondents use the keyboard always or often ([WebAIM 2018](https://webaim.org/projects/lowvisionsurvey2/)) [survey 2018]. 67% of sites remove focus outlines ([Web Almanac 2025](https://almanac.httparchive.org/en/2025/accessibility)) [study 2025].

### Inferences
- **Verdict on need 3:** an open gap among extensions.
- The CSS is trivial. The hard parts are:
  - outlines clipped by `overflow:hidden`;
  - outlines hidden under sticky headers (ties to need 1);
  - focus on custom widgets that never receive real focus;
  - contrast of the outline against varied backgrounds.
- These are exactly where a "validator checks the change worked" step adds value over a one-line user style.
- **Low effort, so not a strong standalone selling point.** It is a good "included in the profile" item (need 9).

### Gaps
- Chrome Web Store could not be searched systematically: its search is JavaScript-rendered and web search ran out. A small Chrome focus extension may exist that I missed.

---

## Q5. Need 4: layout at high zoom (related information far apart, broken reflow)

### Takeaway
- **Nothing maintained fixes layout at high zoom.**
- Reader modes help with articles but:
  - drop interactive content;
  - can flip RTL text;
  - can cut articles short.
- Text-only zoom and minimum-font extensions are abandoned or tiny.
- A single research-style Chrome extension, "Low Vision Webpage Layout Modifier", targets this. It has 48 users and v0.1.0 from 2023.

### Cited Findings
- **Low Vision Webpage Layout Modifier** (Chrome; 48 users; v0.1.0; 2023-12-04). It describes itself as "A tool for people with visual impairments to simplify the web page layout and introduce consistency across different websites". It "transforms the navigation bar into a vertical, fixed element at the top left corner". — [Chrome listing](https://chromewebstore.google.com/detail/bbnoboponnjnfmembhollefndfkbinkm) [store data 2026]
- **Zoom Page WE** (Firefox 18,106 users; last update 2023-04-20). It offers per-site full or text-only zoom and a minimum font size. — [listing](https://addons.mozilla.org/en-US/firefox/addon/zoom-page-we/) [store data 2026]
  - "now i can choose between full zoom or text only zoom for every website. firefox settings to choose different type of zoom for each website. it's a global setting." The same reviewer adds: "Not all the text is zoomed. only the first 10-15 topic titles are enlargened". — [2547584](https://addons.mozilla.org/en-US/firefox/addon/zoom-page-we/reviews/2547584/) (2025)
  - "Hasn't been updated in 3+ years, causes the browser to crash." — [2579045](https://addons.mozilla.org/en-US/firefox/addon/zoom-page-we/reviews/2579045/) (2026)
  - "ce développeur a abandonné ce module" ("this developer has abandoned this add-on"). — [2210293](https://addons.mozilla.org/en-US/firefox/addon/zoom-page-we/reviews/2210293/) (2025)
  - A user combining tools: "If a site is wonky, and I use it alot, I'll use this extension for the base font and stylus to tweak any bad CSS." — [2520733](https://addons.mozilla.org/en-US/firefox/addon/zoom-page-we/reviews/2520733/) (2025)
  - [reviews: 4 people, 2025–2026]
- **Other text-zoom add-ons are tiny:**
  - "Toggle Zoom Text Only": 29 users, updated 2025-08-18. — [listing](https://addons.mozilla.org/en-US/firefox/addon/toggle-zoom-text-only/)
  - "TextBlockZoom": 24 users, updated 2019.
  - [store data 2026]
- **Reader modes:**
  - **Tranquility Reader** (41,034 users; last update 2024-06-11):
    - "it tends to remove 'Read More' and page-expansion links, cutting articles short." — [2737901](https://addons.mozilla.org/en-US/firefox/addon/tranquility-1/reviews/2737901/) (2026)
    - It does not handle RTL (see Q1).
    - [reviews: 2 people]
  - **Stylebot's Readability** made RTL pages LTR (issue #667, 2021–2026). — [#667](https://github.com/ankit/stylebot/issues/667) [GitHub]
- **Helperbird:**
  - Free: "Paragraph Width", "Line-Height Adjustment", "Letter Spacing", "Text Size Adjustment" and a "Reading Mode".
  - Marked Pro (💎) on the Chrome listing: "Reading Mode by Helperbird".
  - — [Chrome listing](https://chromewebstore.google.com/detail/ahmapmilbkfamljbpgphfndeemhnajme) [store data 2026]
- **Why it matters (from prior notes):** "Complex page layouts" was ranked "by far" the most frustrating problem, and "content that becomes unreadable when enlarged" second. — [WebAIM 2013](https://webaim.org/projects/lowvisionsurvey/) [survey 2013]

### Inferences
- **Verdict on need 4:** clearly unsolved by extensions. Reader mode is the only mainstream workaround, and it throws away the page's interactive parts.
- Bringing a label next to its value, or a result next to its price, at 400% zoom needs understanding of the page. It is a natural AI-agent task, and no free tool competes.

### Gaps
- No usage or effectiveness data exists for the Low Vision Webpage Layout Modifier. Its 48 users suggest it is a student or research prototype. Its author ("msmnnk") and any associated paper were not identified.

---

## Q6. Need 5: enlarging only tiny buttons and targets

### Takeaway
No extension found does this. Overlays enlarge the *cursor*, not the targets. Stylebot and Stylus could do it, but only by hand, element by element.

### Cited Findings
- **Overlay "big cursor" features:**
  - UserWay "Cursor Tools: Big Cursor, Reading Mask, and Reading Guide". — [UserWay guide 2026](https://help.userway.org/en/articles/9696274-getting-to-know-your-accessibility-widget-a-feature-by-feature-guide) [vendor documentation 2026]
  - UserWay's flyer says Big Cursor enlarges the cursor 400%. — [UserWay flyer](https://resources.pathful.com/flip-book/469665/1375799) (search summary only) [vendor 2026?]
- **Helperbird:** "Increase/Decrease Cursor Size" is marked 💎 (Pro) on the Chrome listing, while its pricing page lists cursor size in Free. The two sources conflict. — [Chrome listing](https://chromewebstore.google.com/detail/ahmapmilbkfamljbpgphfndeemhnajme); [pricing](https://www.helperbird.com/pricing/) [store data/vendor page 2026]
- **Stylebot 4.5.0** (2026-11-20) lets the user "Choose whether a change applies to just the element you picked, others like it, or every match on the page". In principle that makes "enlarge all small icon buttons like this one" possible by hand. — [Stylebot releases](https://github.com/ankit/stylebot/releases) [GitHub release 2026]
- Firefox Add-ons searches for target, button size and similar returned no relevant add-on. — [store data 2026]

### Inferences
- **Verdict on need 5:** open. The task requires:
  1. Finding small interactive targets, from their computed size and role.
  2. Enlarging them without breaking layout, which ties to need 4.
  3. Verifying that they are still clickable and not overlapping.
- This is a natural fit for programmer plus validator agents, and nothing free competes.

### Gaps
- No user-voice evidence was found that low-vision users ask for "enlarge only small targets" in those words. The prior notes also found no such quotes.

---

## Q7. Need 6: calming a busy page while forms and buttons keep working

### Takeaway
- **Partly covered:**
  - uBO/uBOL annoyance lists (social widgets, newsletters, notifications), off by default.
  - "Pause animations" and "hide images" toggles in overlays and Helperbird.
  - Reader modes.
- **The catch:** reader modes calm the page by *removing* the interactive parts. Filter lists do not judge which elements matter to the user's task.

### Cited Findings
- **Overlays:**
  - UserWay offers "Hide Images", "Pause Animations" and a "Reading Mask". — [UserWay guide 2026](https://help.userway.org/en/articles/9696274-getting-to-know-your-accessibility-widget-a-feature-by-feature-guide)
  - accessiBe visitors can "hide images and stop animations". — [accessiBe interface](https://accessibe.com/product/interface)
  - [vendor pages 2026]
- **Helperbird:**
  - Free: "Reduce Motion", "Line Focus Ruler", "Reading Ruler", "Reading Mode: Removes ads and distractions".
  - Pro: "Hide Images and GIFs 💎".
  - — [Chrome listing](https://chromewebstore.google.com/detail/ahmapmilbkfamljbpgphfndeemhnajme) [store data 2026]
  - Earlier bug: "the ruler, when enabled would make the web page freeze & I cannot scroll down" — [1501423](https://addons.mozilla.org/en-US/firefox/addon/helperbird/reviews/1501423/) [reviews: 1 person, 2020]
- **uBO and uBOL:** the "Social Widgets", "Newsletter Notices", "Notifications", "AI Widgets" and "Other Annoyances" lists are all off by default. — [assets.json](https://github.com/gorhill/uBlock/blob/master/assets/assets.json); [uBOL rulesets.json](https://github.com/gorhill/uBlock/blob/master/platform/mv3/rulesets.json) [documentation 2026]
- **Reader modes cut content:**
  - "it tends to remove 'Read More' and page-expansion links" — [Tranquility 2737901](https://addons.mozilla.org/en-US/firefox/addon/tranquility-1/reviews/2737901/)
  - "some links are no longer links in "Tranquility" view." — [1600944](https://addons.mozilla.org/en-US/firefox/addon/tranquility-1/reviews/1600944/)
  - [reviews: 2 people, 2020–2026]
- **Research precedent:** Task Mode (Mohanbabu, Sechayk, Pavel, 2025) uses an LLM to filter a page toward a goal the user types, while keeping page structure. It was tested with 12 participants (6 sighted, 6 screen-reader users). — [arXiv 2507.14769](https://arxiv.org/html/2507.14769v1) (search summary only; also in prior notes) [study 2025]

### Inferences
- **Verdict on need 6:** generic decluttering is commoditized. Free lists and reader modes exist, so "remove clutter" alone is not a differentiator.
- What is not solved is **decluttering that keeps the forms and buttons the user's task needs, and verifies they still work**. Task Mode shows the research idea, but no shipping free extension was found.
- The validator ("the checkout button still exists and is clickable") is the differentiator.

### Gaps
- No low-vision-specific evaluation of reader modes or declutter tools (2023–2026) was found.

---

## Q8. Need 7: off-screen messages appearing outside the magnified area

### Takeaway
No extension or overlay found addresses this. It is outside what every tool surveyed attempts.

### Cited Findings
- None of the following lists any feature for detecting or relocating error messages, toasts or status updates that appear outside the viewport:
  - the Firefox Add-ons searches run ("low vision", "accessibility", "zoom", "focus");
  - Helperbird's feature list;
  - UserWay's feature guide;
  - accessiBe's interface page;
  - Dark Reader, Stylus or Stylebot.
  - — [Helperbird listing](https://chromewebstore.google.com/detail/ahmapmilbkfamljbpgphfndeemhnajme); [UserWay guide](https://help.userway.org/en/articles/9696274-getting-to-know-your-accessibility-widget-a-feature-by-feature-guide); [accessiBe interface](https://accessibe.com/product/interface) [vendor pages/store data 2026]
- The closest research precedent, from prior notes, is Coral (2026), a browser extension that speaks "gists" of page changes to *screen-reader* users. It is not a magnifier tool. — [arXiv 2609.22799](https://arxiv.org/abs/2609.22799) [study 2026, preprint]

### Inferences
- **Verdict on need 7:** clearly open among extensions and overlays. Magnifier software is out of scope here, so whether ZoomText or OS magnifiers handle it must come from the other team member's notes.

### Gaps
- The absence finding rests on feature lists and store searches, not on hands-on testing.

---

## Q9. Need 8: remembering a fix per site, reapplying it on later visits, and syncing across devices

### Takeaway
- **Per-site memory and sync are already solved, for people who can author the fix.**
  - **Stylebot** (free, open source) saves per-site styles and reapplies them on every visit. It syncs through Google Drive, keeps version history and profiles, and since November 2026 uses selectors meant to survive class-name changes.
  - **Stylus**, **Tampermonkey/Violentmonkey** and **uBO "My filters"** do the same with more technical skill.
  - **Dark Reader** remembers per-site on/off and settings, with settings sync.
- **What none of them does:**
  - write the fix *for* a non-technical low-vision user (Stylebot tried this, see below);
  - **check that a saved fix still works** after the site changes.
- **Arc Boosts**, the best-known "browser-native per-site fix", dies with Arc on **22 December 2026**.

### Cited Findings

**Stylebot.** Firefox listing: "Restyle any website. Point at something on the page and change it, or describe what you want. Your style loads every time you come back… ★ Sync: keep your styles in sync across computers ★ Version history". — [Firefox listing](https://addons.mozilla.org/en-US/firefox/addon/stylebot-web/) [store data 2026]
- **v4.0.0 (2026-10-11) release notes:**
  - "Add Chat: describe a look, or pick a suggested one, and Stylebot writes the CSS, with your own Claude, OpenAI or Gemini key."
  - "Add the `stylebot` command line, so coding agents like Claude Code can restyle pages in your browser."
  - "Add version history."
  - "Make Google Drive sync more robust…"
  - "Apply styles inside shadow DOM."
  - "Generate better selectors that keep working when a site updates."
  - — [v4.0.0 release](https://github.com/ankit/stylebot/releases/tag/v4.0.0) [GitHub release 2026]
- **v4.0.1 (2026-10-12):** "Make Chat optional: it stays hidden until you turn it on". **v4.0.2 (2026-10-13):** "Remove Chat; to restyle pages with AI, use the `stylebot` command line with a coding agent like Claude Code". — [Stylebot releases](https://github.com/ankit/stylebot/releases) [GitHub release 2026]
- **User reaction in those two days:**
  - "the update today turned it into vibecoded AI slop, I can no longer trust this extension as a rogue robot-written line of code could possibly start keylogging me." — [2766739](https://addons.mozilla.org/en-US/firefox/addon/stylebot-web/reviews/2766739/) (2026-10-11)
  - "I am fed up with AI slop, the update was so unnecessary. Deleted and moved to Tampermonkey" — [2767030](https://addons.mozilla.org/en-US/firefox/addon/stylebot-web/reviews/2767030/) (2026-10-12)
  - [reviews: 2 people, 2026]
  - The release notes give no reason for removing Chat. The link between the backlash and the removal is my inference from timing.
- **v4.2.0 (2026-10-31):** "CLI mode: connect a tab to your coding agent, mark areas of the page and write notes, and see each change it makes with an undo… Set up the Stylebot skill in Codex, Copilot, Cursor and other coding agents". — [Stylebot releases](https://github.com/ankit/stylebot/releases) [GitHub release 2026]
- **v4.1.0 (2026-10-28):** a community "Gallery: find, preview and install styles for the site you're on… publish your own to gallery.stylebot.dev". **v4.5.0 (2026-11-20):** "styles hold up on sites whose class names keep changing". — [Stylebot releases](https://github.com/ankit/stylebot/releases) [GitHub release 2026]
- **Skill needed:**
  - "Maybe a steep learning curve, and it's pretty deep, it's a techie thing for sure" — [2025520](https://addons.mozilla.org/en-US/firefox/addon/stylebot-web/reviews/2025520/) (2023)
  - "only requires a little bit of experience with css" — [1896188](https://addons.mozilla.org/en-US/firefox/addon/stylebot-web/reviews/1896188/) (2022)
  - "might take some learning to understand how it works" — [2519794](https://addons.mozilla.org/en-US/firefox/addon/stylebot-web/reviews/2519794/) (2025)
  - [reviews: 3 people]
- **Low-vision-flavored use:** "my vital to-go way to eliminate all awful white backgrounds." — [2001664](https://addons.mozilla.org/en-US/firefox/addon/stylebot-web/reviews/2001664/) [reviews: 1 person, 2023]

**Stylus**
- "create, edit, and manage your own personalized CSS stylesheets"; installs from online repositories; "A backup feature for your entire database". — [Firefox listing](https://addons.mozilla.org/en-US/firefox/addon/styl-us/) [store data 2026]
- **People already pair it with general chatbots:**
  - "all you have to do is to write description in any Ai powered tools of your choice and paste into it or tweak to your liking if you have an idea how to deal with CSS." — [2721290](https://addons.mozilla.org/en-US/firefox/addon/styl-us/reviews/2721290/) (2026)
  - "Gemini gave me the code to bypass itself" — [2717343](https://addons.mozilla.org/en-US/firefox/addon/styl-us/reviews/2717343/) (2026)
  - [reviews: 2 people, 2026]
- **Eye-related praise:** "Saves my life and my eyes on a daily basis, I cannot even begin to list the amount of websites I wouldn't be able to access without the help of this extension" — [2728807](https://addons.mozilla.org/en-US/firefox/addon/styl-us/reviews/2728807/) [reviews: 1 person, 2026]
- **Fragility:** the February 2025 release broke the extension for many users, especially on Android. Examples: "Just completely stopped working on Android" — [2171710](https://addons.mozilla.org/en-US/firefox/addon/styl-us/reviews/2171710/); "100% dead on arrival for a week now on Android" — [2175633](https://addons.mozilla.org/en-US/firefox/addon/styl-us/reviews/2175633/). [reviews: 7 people, Feb 2025]

**Tampermonkey / Violentmonkey.** Scripts target sites through match patterns. Chrome 138+ requires the per-extension "Allow User Scripts" toggle; earlier versions required Developer mode. — [Chrome docs](https://developer.chrome.com/docs/extensions/reference/api/userScripts) [documentation 2026]

**Dark Reader**
- Per-site settings: "**Only for**" applies filter settings only to the current website; "Invert listed only" and "Not invert listed" site lists; "Synchronize settings across your devices". — [Dark Reader help](https://darkreader.org/help/en/) [documentation 2026]
- Large site lists overflow browser sync storage and fall back to local storage. Version 4.9.69 had a bug that deleted large Site Lists on Chrome. — [darkreader.org tip](https://darkreader.org/tips/restore-site-list-v4-9-69/) (search summary only) [documentation, year not confirmed]
- A user says the optional "10$ license" is tied only to "cloud syncs of sites you've disabled the extension on". This is not confirmed in the docs read. — [2725328](https://addons.mozilla.org/en-US/firefox/addon/darkreader/reviews/2725328/) [reviews: 1 person, 2026]
- A positive review: "If something breaks, you can disable it just for a specific site" — [2784879](https://addons.mozilla.org/en-US/firefox/addon/darkreader/reviews/2784879/) [reviews: 1 person, 2026]

**uBlock Origin.** Picker and custom filters persist across visits in "My filters". uBO Lite's zapper is temporary until reload (see Q1). — [r/uBlockOrigin mirror](https://cal1.lr.ggtyler.dev/r/uBlockOrigin/comments/1jilmuj/heads_up_ublock_lite_got_the_element_zapper_back) (search summary only) [forum 2025]

**Arc Boosts and Arc's status**
- Arc Boosts let users apply custom CSS and JavaScript to a site. — [9to5Mac, 2023](https://9to5mac.com/2023/05/25/arc-browser-boost-web-editor/) (search summary only) [news 2023]
- Timeline:
  - Arc entered maintenance mode in May 2025. — [The Register, 2025-05-27](https://www.theregister.com/2025/05/27/arc_browser_development_ends/) (search summary only)
  - Atlassian bought The Browser Company for about $610M. — [Neowin](https://www.neowin.net/news/atlassian-acquires-the-browser-company-creators-of-arc-browser/) (search summary only)
  - [news 2025]
- **Sunset (TechCrunch, 2026-10-22):** "December 22: Arc stops working entirely on Mac and Windows. Accounts are deactivated, and personal data is deleted within 30 days." Users are directed to Dia. "Passwords, bookmarks, extensions, and history will seamlessly transfer to Dia". The article does not mention Boosts. — [TechCrunch](https://techcrunch.com/2026/10/22/arc-browser-sunsets-december-22-as-the-browser-company-doubles-down-on-dia/) [news 2026]
- **Dia:**
  - Has no Boosts (per-site CSS injection) as of a review updated 2026-05-27. — [SupaSidebar review](https://supasidebar.com/blog/dia-browser-mac-review-2026) (search summary only) [review 2026]
  - Instead offers AI "Skills", for example one that applies a distraction-free reading layout. — (search summary only) [news 2025–2026]

**Kill Sticky.** No memory; three users asked for per-site memory and one for always-on (see Q2).

**Overlays**
- UserWay settings are "saved locally in the visitor's own browser using browser storage (local storage and/or session storage)", "not stored in cookies", and "persist between visits". The page does not say whether they carry to other sites. — [UserWay help, 2026-09-04](https://help.userway.org/en/articles/16142653-does-the-userway-accessibility-widget-use-cookies) [vendor documentation 2026]
- **Conflicting evidence on cross-site carry-over:** the Overlay Fact Sheet says "Some overlays have been found to persist users' settings across sites which use the same overlay… by setting a cookie… the user never opted in to be tracked". It does not name the vendors. — [Overlay Fact Sheet](https://overlayfactsheet.com/en/) [documentation, undated]

### Inferences
- **Verdict on need 8:** "remember per site and sync" alone is **already done for free** by Stylebot (Google Drive sync, version history) and partly by Dark Reader and Stylus.
- **The open part:**
  - authoring the fix for someone who cannot write CSS;
  - re-verifying a saved fix on each visit, and repairing or disabling it when the site changes.
- **Stylebot is the closest competitor to the whole concept.**
  - It is free and open source, and it is actively shipping AI hooks: a coding-agent CLI with undo since October 2026, plus a community style gallery.
  - It is aimed at technical users and has no vision focus.
  - It does no verification of whether a change improved readability.
  - Its in-extension natural-language AI chat was pulled within two days amid "AI slop" reviews. This signals that a portion of existing power users distrust AI-written page code. A low-vision product must show the verification step to earn trust.
- Using ChatGPT or Gemini to write CSS and pasting it into Stylus is already a DIY version of the product for technical users (2 reviewers do this). The product's audience must therefore be people who cannot or will not do that, and the product must do something the DIY path does not: verification and vision-specific defaults.
- The Arc sunset removes the most consumer-friendly per-site editor. Its "zap element" and Boosts users are a possible early-adopter pool. This is an inference; there is no data on how many Arc users relied on Boosts.

### Gaps
- Stylus's built-in cloud sync options (for example Dropbox, Google Drive, OneDrive, WebDAV) were not verified in this session. Web search ran out before I could open the Stylus wiki.
- Vivaldi, Orion, Safari and other browsers' per-site CSS features were not researched: the search budget was exhausted, and built-ins are partly another member's scope.
- No data on how many Arc users used Boosts.

---

## Q10. Need 9: a one-time vision profile that applies suitable help on every site

### Takeaway
- **Overlays offer "Vision Impaired" profiles, but only on sites whose owners installed them.** Each overlay's settings are stored per site (UserWay uses localStorage). No overlay vendor offers a current end-user extension that brings its menu to every site.
- **Helperbird** is the closest "my settings everywhere" extension. It syncs settings across browsers with free contrast, text size, fonts and reading tools. But it is dyslexia- and reading-oriented, tiny on Firefox (1,152 users), and partly paid.
- **No tool turns a vision profile into site-specific fixes.** The available tools apply one global setting to every page, or a fixed bundle of toggles.

### Cited Findings
- **UserWay "Visually Impaired" profile:** turns on "Bigger Text (the first level), Pause Animations, Legible Font, Big Cursor, Tooltips, High Saturation". Another UserWay guide omits High Saturation. — [UserWay help 6242751](https://help.userway.org/en/articles/6242751-accessibility-profile-visually-impaired) (search summary only; the page returned 404 when fetched) [vendor documentation, date unknown]
- **EqualWeb "Vision Impaired" profile:** "bigger text, contrast, magnifier", where "one tap turns on a bundled set of adjustments". — [EqualWeb profiles page](https://www.equalweb.com/platform/accessibility_widget/profiles.html) (search summary only; HTTP 403 on fetch) [vendor page]
- **accessiBe Vision Impaired profile:** adjusts "text size, color contrast, and UI elements". — prior notes, [accessiBe accessWidget](https://accessibe.com/accesswidget). accessiBe's interface page says visitors "apply preset profiles" and fine-tune "font size, contrast, spacing, and motion". — [accessiBe interface](https://accessibe.com/product/interface) [vendor pages 2026]
- **No vendor extension that works on all sites:**
  - UserWay's only Chrome extension found, "Screen Reader by UserWay", previously showed 839 users, a 2.2 rating and a last update of June 2021 (search summary). Its listing now renders empty. — [Chrome listing](https://chromewebstore.google.com/detail/ompobmbbbjcmoeepdplbindbbpmbncka) [store data 2026]
  - EqualWeb's Chrome extensions are developer audit tools ("EqualWeb Accessibility Checker", "Crawler"). — [Chrome listing](https://chromewebstore.google.com/detail/equalweb-accessibility-ch/imemciokfejbnonkkinhcdfigdilcllg) (search summary only) [store data]
  - A third-party "Accessibility Widget" (TearFace) for any site exists on Firefox with 15 users. — [listing](https://addons.mozilla.org/en-US/firefox/addon/accessibility-widget/) [store data 2026]
- **Helperbird:**
  - "Sync Settings Across Browsers".
  - Free tier includes high contrast, font size, custom fonts, cursor size, reading mode, line focus, colour overlay and "Sync settings".
  - Pro costs "$35.00/year" on the pricing page versus "$30/year" on the Chrome listing (conflict). "Pro Max" costs $1,500/year.
  - — [pricing](https://www.helperbird.com/pricing/); [Chrome listing](https://chromewebstore.google.com/detail/ahmapmilbkfamljbpgphfndeemhnajme) [vendor page/store data 2026]
  - Reviews:
    - "its goal is needed, Its execution, can not be trusted as an accessibility tool… what is not acceptable is doing all of that and not being open source" — [2765795](https://addons.mozilla.org/en-US/firefox/addon/helperbird/reviews/2765795/) (2026)
    - "so many things are locked behind a paywall it gets a bit frustrating." — [1852662](https://addons.mozilla.org/en-US/firefox/addon/helperbird/reviews/1852662/) (2022)
    - "Just wish I could control the colors more!" — [2779936](https://addons.mozilla.org/en-US/firefox/addon/helperbird/reviews/2779936/) (2026)
    - [reviews: 3 people]
- **Dark Reader and Google High Contrast** apply one global look plus per-site exceptions. — [Dark Reader help](https://darkreader.org/help/en/); [High Contrast listing](https://chromewebstore.google.com/detail/djcfdncoelnlbldjfhinnjlhdjlikmph) [documentation/store data 2026]
- **One-size-fits-all fails (from prior notes):** "no 'one-size-fits-all' accessibility solution for the spectrum of eye conditions". — [SteeringWheel, CHI 2018](https://www.cs.unc.edu/~porter/pubs/pn1132-billahA.pdf) [study 2018]. Of low-vision respondents, 75% report more than one impairment type. — [WebAIM 2018](https://webaim.org/projects/lowvisionsurvey2/) [survey 2018]
- **Overlay preference privacy:** detecting assistive technology or carrying settings across sites without consent "exposes the fact that the person using the device at the time has a disability". — [Overlay Fact Sheet](https://overlayfactsheet.com/en/) [documentation]

### Inferences
- **Verdict on need 9:** a user-owned profile that works everywhere is **partly** available: Helperbird for reading aids, Dark Reader or High Contrast for colour. No tool asks "what is your vision like" and then decides *per site* which fixes the page needs. Examples of such per-site decisions:
  - un-stick this header;
  - fix the contrast of these grey labels;
  - add a focus ring here;
  - leave this already-good site alone.
- That "profile to per-site decisions, then verify" loop is the clearest unoccupied position.
- Keeping the profile local and never exposing it to sites answers the privacy objection raised against overlays.

### Gaps
- Helperbird's Chrome user count is not shown on its listing, and whether it supports per-site settings is not stated on its pricing page.
- No 2023–2026 study of low-vision users' use of Helperbird or similar all-in-one extensions was found.

---

## Q11. Overlays: low-vision and colour-related features, cross-site behaviour, and anything new since the prior notes

### Takeaway
Overlays from UserWay, accessiBe, EqualWeb and others offer page-wide contrast, saturation, text size, spacing, link highlighting, big cursor, hide-images and pause-animation toggles, plus a "vision impaired" preset.
- **These are site-installed and stored per site.** UserWay uses localStorage.
- **Some features do not work in all browsers.** UserWay's saturation does not work in Firefox.
- **None of them addresses** sticky elements, off-screen messages, focus-following or layout at zoom.
- **New since the prior notes (2026):**
  - UserWay's updated documentation of storage and features.
  - The Overlay Fact Sheet's signatory count, still about 1,048.
- No further FTC action could be searched for (budget exhausted).

### Cited Findings
- **UserWay feature list (guide dated 17 Oct 2026):**
  - Contrast+ (Invert, Dark, Light)
  - Smart Contrast
  - Saturation (Low, High, Desaturate; "Firefox is not supported due to browser limitations")
  - Bigger Text (up to four levels)
  - Text Spacing
  - Line Height
  - Highlight Links
  - Cursor Tools (Big Cursor, Reading Mask, Reading Guide)
  - Hide Images
  - Tool Tips (alt text on hover or focus)
  - Page Structure
  - Dyslexia Friendly
  - — [UserWay guide](https://help.userway.org/en/articles/9696274-getting-to-know-your-accessibility-widget-a-feature-by-feature-guide) [vendor documentation 2026]
- **UserWay storage:** local or session storage, persists between visits, "The data stays on the user's device". — [UserWay help, 2026-09-04](https://help.userway.org/en/articles/16142653-does-the-userway-accessibility-widget-use-cookies) [vendor documentation 2026]
- **accessiBe:** text size, spacing and alignment; contrast, saturation and text colours; hide images; stop animations; preset profiles. — [accessiBe interface](https://accessibe.com/product/interface) [vendor page 2026]
- **Ad-block lists already target overlay widgets a little.** EasyList – Other Annoyances blocks `||userway.org/widgetapp/sounds/`, and EasyList Cookie hides `equalweb.com###topbar`. No list hides overlay launcher buttons generically. — [easylist-annoyances.txt](https://ublockorigin.github.io/uAssetsCDN/thirdparties/easylist-annoyances.txt); [easylist-cookies.txt](https://ublockorigin.github.io/uAssetsCDN/thirdparties/easylist-cookies.txt) [filter-list data 2026]
- **Israeli vendors:**
  - "Nagich beClick" (נגיש בקליק) is described in a *sponsored* Jerusalem Post article as starting in 2015 and being "Israel's largest accessibility company". — [JPost brandblend](https://jpost.com/brandblend/article-794899) (search summary only; sponsored content) [vendor-sponsored 2024?]
  - BuiltWith lists "nagish.li" as an Israeli accessibility plugin. — [BuiltWith](https://builtwith.com/nagish.li) (search summary only)
  - "Nagishly" is a WordPress plugin connecting to an AI accessibility service. — [WordPress.org](https://ca.wordpress.org/plugins/nagishly/) (search summary only)
  - **Not verified:** their low-vision features, whether any is the "Nagish" named in the assignment, and the "Enable" product.
- **User evidence (from prior notes):**
  - ASSETS 2024 (Makati, Tigwell, Shinohara): 42% of blind and low-vision respondents stopped using sites with overlays. "Some participants got minor help from font-size and contrast adjustments." — [UW CREATE summary](https://create.uw.edu/accessibility-overlays-can-make-websites-less-accessible) [study 2024]
  - Kubesch 2024 (21 visually impaired participants): "only marginal benefits". — [AccessibleEU](https://accessible-eu-centre.ec.europa.eu/content-corner/digital-library/impact-web-accessibility-overlays-usability-and-user-experience-people-permanent-visual-impairments_en) [study 2024]
  - FTC final order against accessiBe: $1M, April 2025. — [FTC](https://ftc.gov/news-events/news/press-releases/2025/04/ftc-approves-final-order-requiring-accessibe-pay-1-million) [documentation 2025]
- **Redundancy:** the "features they claim to serve will already have the necessary features on their computer… the widget is —at best—redundant". — [Overlay Fact Sheet](https://overlayfactsheet.com/en/) [documentation]

### Inferences
- For low vision, the overlay menu is a weaker, per-site copy of what Dark Reader, Helperbird and browser settings already give users everywhere.
- The project should **not** look or behave like an overlay menu: a list of page-wide toggles. It should present as a user-owned assistant that makes targeted, verified changes.
- Because Israeli sites commonly carry overlay menus (prior notes), the extension must coexist with them. It should detect that an overlay's contrast mode is active and avoid stacking conflicting changes. This is an inference; no evidence was gathered on extension–overlay conflicts.

### Gaps
- AudioEye's visitor toolbar features were not checked.
- accessiBe's and EqualWeb's help centers returned HTTP 403, so their exact Vision Impaired and Color Blind profile contents for 2026 are unverified beyond the prior notes.
- Whether any current overlay shares settings across sites (the Fact Sheet's claim) could not be tied to a named vendor.
- No overlay news after April 2025 (new FTC or court actions) could be searched: the search budget was exhausted. The prior notes cover Parikh v. accessiBe up to March 2026.

---

## Q12. Summary: for each need, does a free tool already do the job well?

### Takeaway
- **Already solved for free (drop as a headline):**
  - hiding cookie bars and chat bubbles (uBO and uBOL lists, once turned on);
  - "dark mode everywhere" (Dark Reader);
  - per-site memory and sync for people who can write CSS (Stylebot, Stylus).
- **Partly solved:** generic decluttering, and a global settings profile (Helperbird, Dark Reader, overlays per site).
- **Open, with no maintained free tool:**
  - sticky headers handled with judgment at high zoom;
  - contrast repair limited to failing text;
  - a forced focus outline;
  - layout and reflow at high zoom;
  - enlarging only small targets;
  - decluttering that keeps forms working;
  - off-screen messages;
  - turning a vision profile into per-site fixes;
  - **any tool that verifies its change worked or re-checks a saved fix.**

### Cited Findings
Each row summarizes Q2–Q11; the sources are cited there.

| Need | Best free tool today | How well | What it misses |
|---|---|---|---|
| 1. Sticky, cookie, chat overlays | uBO (Firefox/Edge) and uBOL (Chrome) annoyance lists; Sticky Ducky; Kill Sticky | Cookie and chat: good, but lists are off by default. Sticky: poor | Sticky killers are tiny or abandoned, remove all fixed elements, break scrolling, have no per-site memory (3 users ask for it). Consent-O-Matic steals focus (4 open issues). Nothing is zoom-aware |
| 2. Contrast only on failing text | Font Contrast (Firefox only, 2024) | Poor and unmaintained | Dark Reader and High Contrast change the whole page and break images and forms (627 open broken-site issues). Dark Reader's own popup fails at large fonts (#12645) |
| 3. Focus outline | Force Focus Outline (Firefox, 2 users) | Essentially none | Needs CSS skill through Stylus or Stylebot |
| 4. Layout at high zoom | Reader modes; Low Vision Webpage Layout Modifier (48 users) | Poor | Reader modes drop interactivity, flip RTL and cut content. Zoom Page WE abandoned (2023) |
| 5. Enlarge tiny targets | None (overlays only enlarge the cursor) | None | — |
| 6. Calm page, keep forms | uBO lists; Helperbird; reader modes; overlay toggles | Partial | Not task-aware; reader modes remove forms and buttons |
| 7. Off-screen messages | None found | None | — |
| 8. Per-site memory and sync | Stylebot (Drive sync, history, gallery, coding-agent CLI); Stylus; Dark Reader | Good for technical users | Requires CSS skill. No verification or re-checking after site changes. Arc Boosts ends 2026-12-22 |
| 9. One-time vision profile | Helperbird (sync); Dark Reader; overlay presets (site-installed only) | Partial | Global or bundled toggles; nothing maps a profile to per-site decisions; overlays are per site |

### Inferences
- **Strongest positioning:** a user-owned vision profile that produces *targeted, verified, per-site* fixes for needs 1 (sticky handled with judgment), 2, 3, 4, 5 and 7, saved and re-verified on later visits.
- **Positioning to avoid:** "dark mode", "hide cookie banners", or "save CSS per site", where free tools with millions of users exist.
- **Closest competitive threat:** Stylebot. It is open source and per-site, with Drive sync, version history, resilient selectors, a coding-agent integration with undo, and a gallery. If it adds a vision preset plus verification, the gap narrows. Its October 2026 AI-chat reversal suggests its core users resist built-in AI, which leaves the non-technical low-vision audience unserved.

### Gaps
- **Missing peer-reviewed study.** No peer-reviewed 2023–2026 study was found that measures low-vision users' use of these specific extensions (Dark Reader, Stylebot, uBO, Helperbird). The WebAIM low-vision surveys stop at #2 (2018); the WebAIM projects page lists only #1 and #2. — [WebAIM projects](https://webaim.org/projects/)
- **Searches not run.** r/lowvision, r/accessibility and r/uBlockOrigin threads were not searched directly. The only Reddit item is a mirror found via search, because the web-search budget ran out. A follow-up search pass should target these, plus the ACM Digital Library, for 2023–2026 low-vision extension studies.
