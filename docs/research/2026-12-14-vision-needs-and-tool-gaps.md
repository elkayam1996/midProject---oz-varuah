# Fix what zoom breaks and color hides

> **Note:** the product recommended here was not chosen. See [the product direction](../product-direction.md). The evidence still applies.

## 1. Short answer: a checked page fixer for zoom users and color-blind people

Build a browser extension that repairs pages for one person, on any site. It does not enlarge: zoom does that free, and Chrome remembers it per site ([Chrome Help](https://support.google.com/chrome/answer/96810?hl=en)). It fixes what zoom and color filters miss: grey text and glare, things that drift apart at high zoom, and meaning shown only by color. Each change is narrow, measured, undoable and saved per site. It is for people who already zoom, mostly older adults who do not call themselves disabled, and for color-blind people. In Israel, about 834,000 adults (15%) report difficulty seeing ([CBS survey 2017, about 7,300 interviewed](https://www.calcalist.co.il/articles/0,7340,L-3740064,00.html)). Of 916,388 male recruits, 3.06% had color vision deficiency ([study 2025](https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id=39532511&rettype=abstract&retmode=text)). Core abilities: (A) fix hard-to-read text and glare selectively; (B) keep related things together at high zoom; (C) show and say what just changed, also for blind users; (D) add words where color is the only signal; (E) remember, re-check and suggest. No free tool does all of this. AI extensions already restyle pages from a sentence; our edge is checked changes, in Hebrew.

## 2. All needs, ranked: context, contrast and color-only meaning lead

Scores: High (H=3), Medium (M=2), Low (L=1). **Real**: reported, and how much it hurts. **Unsolved**: no free tool does it well. **AI**: understanding the page helps. **Possible**: an extension can do it. **Showable**: a one-minute before and after. Sorted by total, then Real, then Unsolved. **B**: blind-user need from round 1, not re-researched.

| # | Need (who; where) | Evidence and strength | Best existing tool, and its flaw | Verdict | Real; Unsolved; AI; Possible; Showable | Total |
|---|---|---|---|---|---|---|
| 1 | **B** Silent screen changes (blind; carts, forms) | Strong: #4 barrier ([survey 2024](https://webaim.org/projects/screenreadersurvey10/)) | Only "live" regions are read; fix is a prototype ([Coral, study 2026](https://arxiv.org/abs/2609.22799)) | Open | H #4 barrier; H none ships; H spots change; H announcer; H speech | 15 |
| 2 | Related things far apart at zoom: legend, label, price (blurry vision, field loss; charts, forms, shops) | Strong: users memorize off-view legends ([study 2024, N=11](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf)); shops inferred | ZoomText Tethered View: paid, four fixed cases ([guide 2026](https://support.freedomscientific.com/content/documents/manuals/ZoomText/ZoomText_User_Guide_English_US.pdf)) | Open | H top layout pain; H none generic; H knows pairs; M moving risky; H clear | 14 |
| 3 | **B** Widgets fail by keyboard (blind, keyboard users; menus) | Strong: #2 and #5 barriers ([survey 2024](https://webaim.org/projects/screenreadersurvey10/)) | AI agents click once, leave it broken | Open | H top barrier; H no repairer; H adds roles; M stored scripts; H keys work | 14 |
| 4 | Low-contrast text and faint lines, fixed selectively (contrast loss, older; health, banks) | Strong: 83.9% of home pages ([WebAIM Million 2026](https://webaim.org/projects/million/)); 46.8% report contrast loss ([survey 2018, N=248](https://webaim.org/projects/lowvisionsurvey2/)) | Fix Contrast changes only hard-to-read text, free, but rates 2.5 of 5 from 4 ratings, 790 Chrome users ([store](https://chromewebstore.google.com/detail/pbbcgecjmpkglppfjjggkkbhdnlemhkg)); Dark Reader recolors everything; 627 open breakage issues ([GitHub](https://github.com/darkreader/darkreader/issues?q=is%3Aissue+is%3Aopen+label%3A%22Broken+Website%22)) | Partly solved | H most pages; M one weak tool; M math is rules; H measurable; H grey darkens | 13 |
| 5 | **B** Unnamed buttons, links, fields (blind; everywhere) | Strong: empty links on 46.3% of pages ([WebAIM Million 2026](https://webaim.org/projects/million/)) | JAWS 2026 AI labels one graphic ([user notes 2026](https://groups.google.com/g/avipworld/c/AObUPSoMsl4)) | Partly solved | H very common; M JAWS partial; H reads context; H add name; H "Search" heard | 14 |
| 6 | Product color has no name (color-blind; clothing shops) | Strong: top shopping task, 114 of 249 ([survey 2024, N=381](https://uwspace.uwaterloo.ca/handle/10012/20713)) | Pixel pickers guess; Name That Color, 18 users ([store](https://chromewebstore.google.com/detail/name-that-color/ngalenggcncgpmjeglgjpjndodbakmlj)) | Partly solved | H top task; M weak pickers; H reads site names; H if named; H names appear | 14 |
| 7 | Messages outside the zoomed view (zoom users, older; carts, forms) | Moderate: seniors missed errors ([study 2013, 31 seniors](https://www.nngroup.com/articles/usability-seniors-improvements/)); frequency unknown | Magnifiers follow OS alerts only ([guide 2026](https://support.freedomscientific.com/content/documents/manuals/ZoomText/ZoomText_User_Guide_English_US.pdf)) | Open | M unmeasured; H no web tool; H links change to action; H copy near focus; H visible toast | 14 |
| 8 | Status only by color: sold out, required, ▲/▼, free/taken (color-blind; trading, forms, seats) | Moderate: 80.3% report some difficulty shopping or banking online ([survey 2024, N=381](https://uwspace.uwaterloo.ca/handle/10012/20713)); mostly friction | Extensions filter or pick only ([Color Enhancer](https://chromewebstore.google.com/detail/color-enhancer/ipkjmjaledkapilfdigkgfmpekpfnkih)) | Open | M mostly mild; H none adds words; H knows red's meaning; H insert text; H words appear | 14 |
| 9 | Not knowing help exists (older adults; health, banking) | Strong: 1 of 50 people over 55 could say how to enlarge ([survey 2014, N=50](https://www.cs.cmu.edu/~jbigham/pubs/pdfs/2014/oppaccess.pdf)) | Zoom, unknown to them | Open | H common; H no web suggester; M words to fixes; H reachable; M less visual | 13 |
| 10 | Busy page: calm it, keep controls (low vision, CVI, older; shops, news) | Strong: crowding tops shopping barriers, 66% ([survey 2019, N not found](https://www.clickawaypound.com/downloads/cap19final0502.pdf)) | Reader modes drop forms ([Chrome Help](https://support.google.com/chrome/answer/14218244?hl=en)) | Partly solved | H top barrier; M articles solved; H task-aware; M may break forms; H clutter dims | 13 |
| 11 | Glare: dim without maximum contrast (light-sensitive, cataract, migraine; white pages) | Strong: 61.3% glare-sensitive ([survey 2018, N=248](https://webaim.org/projects/lowvisionsurvey2/)) | Dark modes break images, push maximum contrast | Partly solved | H very common; M free dark modes; M keeps photos; H dim panels; H white to grey | 13 |
| 12 | Chart lines differ only by color (color-blind; dashboards, school, work) | Moderate: colored graphs top work and school tasks ([survey 2024, N=381](https://uwspace.uwaterloo.ca/handle/10012/20713)) | Filters recolor lines and legend alike | Open (tools not fully checked) | M work, school; H no labeler; H matches legend; M canvas hard; H labels appear | 13 |
| 13 | Sticky headers fill the screen at zoom (zoom users; shops, government) | Moderate: about 60% of the view at 400% ([practitioner 2026](https://tetralogical.com/blog/2026/03/24/designing-for-people-with-low-vision/)); no user data | Safari hides bars ([Apple](https://support.apple.com/en-il/120682)); Chrome removers tiny | Open on Chrome | M unmeasured; H none good on Chrome; M mostly a rule; H restyle; H screen returns | 13 |
| 14 | Finding one thing on a busy page (field loss, CVI, blind; any) | Moderate: glaucoma search 57% slower ([study 2017, 94 people, paper task](https://www.ebi.ac.uk/europepmc/webservices/rest/PMC5491118/fullTextXML)) | Ctrl+F needs exact words | Partly solved | M slows; M partial tools; H grasps intent; H highlight; H found | 13 |
| 15 | Fixes that stay each visit (all; frequent sites) | Moderate: 3 reviewers ask a sticky remover to remember sites ([reviews, 3 people](https://addons.mozilla.org/en-US/firefox/addon/kill-sticky/reviews/1765122/)) | Stylebot, for coders ([releases](https://github.com/ankit/stylebot/releases)); nothing re-checks | Partly solved | M indirect; M coders served; M re-check redesigns; H local storage; H survives reload | 12 |
| 16 | Pages break when enlarged (low vision, older; rigid sites) | Strong: second-worst ([survey 2013](https://webaim.org/projects/lowvisionsurvey/)); overflow on about 90% of 91 sites ([study 2023](https://link.springer.com/article/10.1007/s10209-023-01066-y)) | Zoom reflows well-built sites | Partly solved | H ranked high; M zoom often works; M some layout sense; M AI never fixed reflow ([study 2026](https://arxiv.org/html/2608.24913v1)); M needs broken site | 11 |
| 17 | One vision description, help everywhere (all; all sites) | Mixed: best setting differs from preference ([study 2024, N=134](https://arxiv.org/abs/2409.10841)) | Lens claims it; 38 users ([store](https://chromewebstore.google.com/detail/hckaknplfeioegmfhpopjndbiegkjabk)) | Partly solved | M experts urge it; M partial tools; H profile to choices; M mapping unproven; M abstract | 11 |
| 18 | Invisible focus outline (keyboard users with low vision; forms) | Moderate, indirect: 67% of sites remove outlines ([Web Almanac 2025](https://almanac.httparchive.org/en/2025/accessibility)); no complaint found | Chrome's brief free highlight ([Google Help](https://support.google.com/accessibility/answer/10181515?hl=en)) | Partly solved | M indirect; M Chrome partly; L one rule; H easy; H ring appears | 11 |
| 19 | Enlarge only tiny text or buttons (older; roomy pages) | Weak: small text "annoying when there is plenty of space" ([survey 2011, n=124](https://usability.com.au/2011/01/older-web-users-and-text-size/)); none on buttons | Chrome minimum font size | Partly solved | M text only; M partly solved; M finds small items; H easy; L looks like zoom | 10 |
| 20 | Motion, flashing, autoplay (vestibular, migraine, epilepsy; shops, news) | Moderate: triggers named ([report 2015, 2 interviewees](https://alistapart.com/article/designing-safer-web-animation-for-motion-sensitivity/)) | Safari pauses GIFs ([Apple, search summary only](https://developer.apple.com/documentation/accessibility/animated-images.md)) | Partly solved | M few sources; M Safari only; L rule suffices; H fixed rule; M motion stops | 10 |
| 21 | Cookie bars, chat bubbles (zoom users; most sites) | Moderate: an Israeli chat covered half the screen ([audit 2020](https://www.mako.co.il/news-money/2020_q4/Article-606a4cced974671026.htm)) | Free uBlock lists, including 643 .co.il sites; off by default ([list](https://ublockorigin.github.io/uAssetsCDN/thirdparties/easylist-cookies.txt)) | **Solved** | M common; L free lists; L lists suffice; H easy; H bar gone | 10 |
| 22 | Keeping your place while reading (central loss, nystagmus; articles) | Moderate: line highlight cut line-switching time ([study 2024, n=13](https://arxiv.org/html/2402.12772v2)) | Helperbird's free ruler ([store](https://chromewebstore.google.com/detail/ahmapmilbkfamljbpgphfndeemhnajme)) | Mostly solved | M one study; L free ruler; L no meaning needed; H easy; M subtle | 9 |
| 23 | Telling two colors apart (color-blind; any) | Moderate: 64.6% change their displays ([survey 2024, N=381](https://uwspace.uwaterloo.ca/handle/10012/20713)) | OS color filters | **Solved** | M common; L built in; L no meaning needed; H easy; M hue shift | 9 |
| 24 | Links shown only by color (color-blind, older; universities, shops) | Weak: "a bit annoying" ([forum 2020, 1 person](https://dev.to/dmerejkowsky/comment/12d5o)) | One line of user CSS | **Solved** | L mild; L one rule; L no meaning needed; H easy; H underline appears | 9 |
| 25 | CAPTCHA and PDFs (blind, low vision, older; logins, documents) | Strong: CAPTCHA ranked #1 ([survey 2024](https://webaim.org/projects/screenreadersurvey10/)) | Audio CAPTCHA solved 43% of the time ([study 2009, 89 blind users](https://www.cs.cmu.edu/~jbigham/pubs/pdfs/2009/audio-captchas.pdf)) | Drop | H top barrier; M audio exists; L must not solve; L defeats it, PDFs off-page; L nothing to show | 8 |

**Correction, 14 December 2026:** the first version said no tool fixes only failing text. Fix Contrast does. Row 4 is rescored but keeps its place, so row numbers still match the text below.

## 3. Seven needs no free tool meets well

Blind needs (rows 1, 3, 5) were not re-researched. Israeli sites below are suspects from audits or code checks, **to verify by hand**.

### 3.1 Related things drift apart at high zoom (row 2)
- **In their words:** "I can't see the legend. So what I actually am doing is I'm memorizing all the information" ([study 2024, N=11](https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf)).
- **Evidence:** Prototypes that pull related things together saved 28–43% of time ([SpaceXMag, study 2023, N=11, phones](https://doi.org/10.1145/3596253)). One more than halved time on simple chart comparisons ([GraphLite, study 2025, N=26, phone browser](https://cs.odu.edu/~sampath/publications/conferences/2024/vis_2024_yash.pdf)).
- **Left open:** ZoomText covers four fixed cases; prototypes are unavailable.
- **Demo:** At 400%, ask "which line is 2025?" The legend docks beside the chart.
- **Where:** nytimes.com and usa.gov charts; shufersal.co.il/online product grid; iec.co.il usage charts.

### 3.2 Grey text, faint lines and glare (rows 4, 11)
- **In their words:** "reading large blocks of light grey text on a light grey background is hard going" ([forum 2016, 1 person](https://news.ycombinator.com/item?id=11649090)).
- **Evidence:** Unchecked AI styles broke contrast as often as they fixed it; the model "cannot see rendered colors" ([study 2026](https://arxiv.org/html/2608.24913v1)). A color solver fixed 77% of synthetic failures ([preprint 2025, no users](https://arxiv.org/abs/2512.05067)).
- **Left open:** Fix Contrast targets only failing text, but is poorly rated; not tested by us. Dark Reader recolors everything: "Form elements like checkboxes will become unreadable" ([review 2025, 1 person](https://addons.mozilla.org/en-US/firefox/addon/darkreader/reviews/2355845/)).
- **Demo:** Darken only the failing text, beside an untouched photo.
- **Where:** clalit.co.il and maccabi4u.co.il personal areas, tel-aviv.gov.il (contrast flagged in an [audit 2020](https://www.mako.co.il/news-money/2020_q4/Article-606a4cced974671026.htm)); bankhapoalim.co.il (9–11 px text in its code).

### 3.3 Color carries meaning but has no words (rows 6, 8, 12)
- **In their words:** "I'm colour-blind so the red/green candles all look the same to me" ([forum 2025, 1 person](https://community.trading212.com/t/change-candle-colour-on-chart/89105)).
- **Evidence:** Top online-shopping tasks were naming unlabeled colors (114 people) and reading colored text (106) ([survey 2024, N=381](https://uwspace.uwaterloo.ca/handle/10012/20713)). A trading app says such investors "find it impossible" to tell up from down moves ([vendor](https://developer.android.com/stories/apps/futu)).
- **Left open:** Filters failed at naming for all 21 observed users ([study 2023, secondary review](https://a11ybob.com/writing/reviews/69b0a4e4c492cf9b0ae5e7b5)). No tool adds words.
- **Demo:** Add "פנוי/תפוס" (free/taken) to a seat map, ▲/▼ to a stock chart, and the site's color name under each swatch.
- **Where:** Trading 212 charts; elal.com seat map; shufersal.co.il delivery slots.

### 3.4 Messages appear where the user is not looking (rows 7 and 1)
- **In their words:** "A message had appeared in the top right, which I had missed" … "I thought there was a bug in DigitalOcean" ([first-person 2017, 1 person](https://dev.to/_bigblind/how-to-make-your-website-accessible-to-people-who-use-a-screen-magnifier)).
- **Evidence:** A W3C member asked browsers to show alerts at the cursor in 2015 ([post](https://lists.w3.org/Archives/Public/public-low-vision-a11y-tf/2015Sep/0019.html)); none has.
- **Left open:** Magnifiers follow OS alerts and Windows notifications ([SuperNova 2026](https://yourdolphin.com/product/version?id=643)), not page toasts. No extension tries.
- **Demo:** At 400%, press "Add to cart"; nothing changes in view. Ask "did it work?" The toast is copied beside the button and read aloud.
- **Where:** DigitalOcean; rami-levy.co.il cart; gov.il form errors.

### 3.5 Older adults never find the help that exists (row 9)
- **In their words:** "I wouldn't know how to change the size" ([survey 2011, n=124](https://usability.com.au/2011/01/older-web-users-and-text-size/)).
- **Evidence:** Many "would not consider themselves disabled" ([study 2004](https://archives.iw3c2.org/www2004/proceedings/docs/1p72.pdf)). In Israel, 74% of people 65+ were online in 2025, and 56% used health-fund services online ([CBS survey 2025](https://www.bizportal.co.il/general/news/article/20046904)).
- **Left open:** Zoom helps only those who know it. Suggestion tools were tested only on phones ([study 2021, 20 older adults](https://www.cs.cmu.edu/~jbigham/pubs/pdfs/2021/recommending-accessibility.pdf)).
- **Demo:** The user types "small letters tire me." The panel offers three previewed fixes and never says "accessibility."
- **Where:** clalit.co.il; btl.gov.il (own accessible mode); meuhedet.co.il (Nagich menu).

### 3.6 Busy pages where controls must keep working (rows 10, 14)
- **In their words:** "You cannot find what you're looking for, even though it's right in front of you" ([study 2024, 7 adults with CVI](https://arxiv.org/html/2505.22983v1)).
- **Evidence:** An AI filter that keeps page structure cut screen-reader users' time gap from 2× to 1.2× ([Task Mode, study 2025, N=12](https://arxiv.org/abs/2507.14769)). Dim, don't move: half of seniors keep written step lists for sites ([study 2013](https://www.nngroup.com/articles/usability-seniors-improvements/)).
- **Left open:** Reader modes drop forms. Safari's hiding is manual.
- **Demo:** At 300%, say "I only want a delivery time." Promos dim; the slot picker stays live; the validator clicks "continue" to prove it.
- **Where:** ynet.co.il; walla.co.il; shufersal.co.il/online.

### 3.7 Sticky bars fill the screen at high zoom (row 13)
- **In their words:** None found (Reddit was blocked). A sticky-remover user wants a fix that "stays on until turned off" ([review 2021, 1 person](https://addons.mozilla.org/en-US/firefox/addon/kill-sticky/reviews/1765122/)).
- **Evidence:** GOV.UK dropped a sticky header after keyboard users "often found the focused element hidden behind" it ([practitioner 2018](https://technology.blog.gov.uk/2018/05/21/sticky-elements-functionality-and-accessibility-testing/)).
- **Left open:** Chrome sticky removers are tiny (Sticky Ducky, 316 users) ([store](https://chromewebstore.google.com/detail/gklhneccajklhledmencldobkjjpnhkd)) and blunt. One "freezes the underlying page" ([review 2021, 1 person](https://addons.mozilla.org/en-US/firefox/addon/kill-sticky/reviews/1711026/)).
- **Demo:** At 400%, say "the top bar hides everything." It scrolls away; the menu stays reachable.
- **Where:** rami-levy.co.il (28 fixed or sticky rules) and isracard.co.il (38), from a code check on 14 Dec 2026.

## 4. The product: five abilities, each with a one-minute demo

**What and who.** A page fixer for people who see poorly but still read the screen, on desktop Chrome, in Hebrew and English. The agent picks targets and their meaning. Fixed code does the color math, because AI alone "cannot see rendered colors" ([study 2026](https://arxiv.org/html/2608.24913v1)). Validators measure each change on the rendered page. It never fills in forms: an AI agent typed made-up data into a low-vision user's form ([case study 2026, n=1](https://arxiv.org/abs/2606.24870)).

**Groups need opposite things.** Cataract readers read faster on dark pages ([1985 study of 7, via NN/g, secondary](https://www.nngroup.com/articles/dark-mode/)). A reader with astigmatism calls dark mode "torture" ([forum 2020, 1 person](https://news.ycombinator.com/item?id=23496286)). High contrast gives one partially sighted reader headaches ([first-person 2016](https://accessibility.blog.gov.uk/2016/05/26/accessibility-and-me-marian-foley/)). People with CVI ask for flashing highlights ([study 2024, N=7](https://arxiv.org/html/2505.22983v1)); epilepsy and vestibular users need them gone. The best setting often differs from what people prefer ([study 2024, N=134](https://arxiv.org/abs/2409.10841)). No single "low vision mode" fits. Use a personal profile with hard limits ("never flash"), and preview everything.

**Research works on paper only.** No 2023–2026 prototype is available as a product; SpaceXMag and GraphLite exist only as code ([GitHub](https://github.com/Shohan29531/SpaceXMag); [GitHub](https://github.com/accessodu/GraphLite)). A 2026 chart aid improved perceived ease but not accuracy or time ([study 2026, N=22](https://arxiv.org/html/2603.02498v1)), so measure task success.

**A. Fix what is hard to read.** Darken failing text and faint lines. Dim glare. Leave photos and icons alone.
- *Demo:* On a health-fund page at 200%, Dark Reader darkens a photo and hides a checkbox. Turn it off and say "the grey text is hard to read." Only failing elements change, with measured contrast. Switch to "glare": white panels dim.
- *Why others can't:* zoom never changes color; site menus and Dark Reader recolor everything. Fix Contrast is the closest rival: same idea, one global contrast level, no glare fix. Test it first.

**B. Keep it together at my zoom.** Un-stick bars that cover too much. Dock legends, labels and prices beside what they describe.
- *Demo:* At 400%, the header covers half the screen; the legend is off-view. Say "the top bar hides everything." The header scrolls away. Ask "which line is which?" The legend docks beside the chart.
- *Why others can't:* zoom causes this; Safari only hides bars; ZoomText covers four fixed cases.

**C. Show and say what just changed.** Catch the message after an action. Copy it beside the focus and announce it.
- *Demo:* At 400%, press "Add to cart." Nothing moves. Ask "did it work?" The toast appears by the button and NVDA reads it. On reload it works instantly, with no AI call.
- *Why others can't:* zoom pushes the toast further away; magnifiers follow only OS alerts; no extension tries.

**D. Say it in words, not only color.** Add Hebrew or English words to color-only states, show the site's color names, and label chart lines.
- *Demo:* An OS color filter shifts the seat map's hues but adds no words. Turn it off and say "I can't tell which seats are free." Each seat gets "פנוי" or "תפוס," citing the legend.
- *Why others can't:* filters move colors but add no meaning; nothing else adds words.

**E. Remember, re-check, suggest.** Save each accepted fix per site. Re-check its target every visit. Offer fixes on new sites from a one-time profile.
- *Demo:* Reopen yesterday's site: the fixes are there. A fix whose button moved is skipped and reported. On a new site, the profile ("glare, 300%, red-green") offers: "grey labels and a sticky bar here; fix them?"
- *Why others can't:* Chrome remembers only zoom; Stylebot serves coders, never re-checks; site menus work on one site.

**Watch list.** Tweeks (about 7,000 users) saves unchecked AI page code per site ([store](https://chromewebstore.google.com/detail/tweeks-customize-any-webs/fmkancpjcacjodknfjcpmgkccbhedkhc)). iOS 27 Safari builds extensions from a sentence ([MacRumors](https://www.macrumors.com/guide/ios-27-safari/)). Checking is the moat.

**Israel first.** About 24,200 people hold a blind certificate ([CBS 2022](https://www.maariv.co.il/news/israel/article-1012633)), against 834,000 adults reporting difficulty seeing. Safari's builder needs Apple Intelligence, which lacks Hebrew ([Apple](https://www.apple.com/newsroom/2026/05/apple-unveils-new-accessibility-features-and-updates-with-apple-intelligence/)). Gemini skills launched in US English only ([MacRumors](https://macrumors.com/2026/04/14/google-chrome-gemini-skills-library)). Tools break on right-to-left pages: Stylebot's editor did not appear on Bank Hapoalim's site until a 2026 fix ([GitHub](https://github.com/ankit/stylebot/issues/824)); Firefox's reader code never matched Hebrew titles ([GitHub](https://github.com/mozilla/readability/pull/1034)). Keep prices and phone numbers whole, and check letter spacing, which browsers apply badly to Hebrew ([W3C 2023](https://www.w3.org/TR/2023/DNOTE-hebr-gap-20230807)). Sites carry their own menus: Nagich on Walla and Meuhedet, Equally AI on Ynet (code check, 14 Dec 2026). Coexist, and never look like one.

## 5. Verdicts on the ideas to test

| Idea | Verdict | Why |
|---|---|---|
| Stop sticky headers, cookie bars and chat bubbles covering the screen | Sticky headers: **supported** (moderate). Cookie bars, chat bubbles: **already solved** | Severity unmeasured; uBlock lists hide the rest |
| Fix contrast only on failing text | **Supported** (strong need), **partly solved** | Fix Contrast already tries this, with poor ratings; other tools recolor whole pages |
| Thick, always-visible focus outline | **Weak** | No complaint found; Chrome partly covers it. Ship as a default |
| Bring related information together | **Supported** for charts and forms | Four chart studies; price-by-product is inferred |
| Enlarge only tiny buttons | **No evidence** for buttons; weak for text | Field-loss users may want smaller controls ([WCAG note](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)) |
| Calm a busy page, keep forms working | **Supported** (strong) | Reader modes solve articles only |
| Move off-screen messages to where the user looks | **Supported** (moderate) | Clear accounts; no frequency data or web tool |
| Add words or symbols where color is the only signal | **Supported** (strong) | Top survey tasks; no tool adds words |
| Underline color-only links | **Already solved** | One style rule; include it free |
| Label chart lines that differ only by color | **Supported** (moderate) | No tool found; chart research not fully searched |
| Remember each fix per site | **Supported** for non-zoom fixes | Zoom memory exists; nothing re-checks |
| Describe vision once, get help everywhere | **Weak** as auto-apply; **supported** as offer-and-preview | Best settings differ from preferences |

## 6. Needs to drop: free tools cover them, or an extension cannot

**Already solved.** Bigger text with per-site memory: browser zoom. Dark mode everywhere: Dark Reader, with 7 million Chrome users ([store](https://chromewebstore.google.com/detail/eimadpbcbfnmbkopoojfekhnkhdbieeh)). Hiding cookie bars and chat bubbles: the free uBlock lists ([catalog](https://github.com/gorhill/uBlock/blob/master/assets/assets.json)). Article reading: browser reading modes and Apple's Accessibility Reader ([Apple](https://support.apple.com/guide/mac-help/mchl799f6fb9/mac)). Also whole-screen color filters, link underlines and reading rulers.

**Not possible or not wise.** Solving CAPTCHAs defeats them. PDFs sit outside the page. An AI fix arrives after a flashing GIF has played, so pause autoplay with a fixed rule. Do not claim screens are safe after concussion: in a trial, screen use went with slower recovery, 8.0 versus 3.5 days ([study 2021, N=125](https://pmc.ncbi.nlm.nih.gov/articles/PMC8424526)). Do not trust unchecked data read from chart images; extraction "is not always accurate" ([study 2025](https://cs.odu.edu/~sampath/publications/conferences/2024/vis_2024_yash.pdf)). Phone apps are out of reach. Hemianopia layouts have no tested design yet ([survey 2018, N=91](https://pmc.ncbi.nlm.nih.gov/articles/PMC5930067/)).

## 7. What we could not verify

Reddit was unreachable in all eight notes files; AppleVis and Perkins returned errors. The search budget ran out in six files: low vision by condition, color blindness, built-in tools, extensions, Israel and research prototypes. Users' own words are thin: low-vision quotes come from about 25 people at most. Weakest areas: nystagmus and albinism, macular degeneration on the web, and cataract (a 1985 study on old screens). Severity is unmeasured for sticky headers, focus outlines and off-screen messages. Banking, travel and maps have no low-vision evidence. Visualization research on color-blind chart tools was not searched. No Hebrew first-person account, Israeli low-vision survey or Hebrew legibility study was found. No tool or AI assistant was tested by hand. Unconfirmed: Gemini's Hebrew support, iOS 27's final features, whether ZoomText catches web alerts, and the Click-Away Pound sample size.

## Sources

- Fix Contrast, Firstversionist (backed by Polypane). Chrome store listing, version 2.2.0, 24 August 2026; read 14 December 2026. https://chromewebstore.google.com/detail/pbbcgecjmpkglppfjjggkkbhdnlemhkg

Labels: type, year, sample size (N), and how well the notes verified it.

**Studies**
- Wang, Zhao & Kim, low-vision chart use, CHI 2024. Study, N=11; full text read. https://pages.cs.wisc.edu/~yeaseulkim/assets/papers/2024_low-vision.pdf
- Prakash et al., GraphLite, IEEE TVCG 2025. Study, 14 interviews and 26 low-vision users; Android browser; full text read. https://cs.odu.edu/~sampath/publications/conferences/2024/vis_2024_yash.pdf ; code https://github.com/accessodu/GraphLite
- Islam & Billah, SpaceXMag, IMWUT 2023. Study, N=11; phones; abstract read. https://doi.org/10.1145/3596253 ; code https://github.com/Shohan29531/SpaceXMag
- Sechayk et al., on-cursor chart context, CHI 2026. Study, N=22; full text read. https://arxiv.org/html/2603.02498v1
- Wang et al., GazePrompt, CHI 2024. Study, n=13 per study; full text read. https://arxiv.org/html/2402.12772v2
- Sun et al., glaucoma text search, TVST 2017. Study, 49 patients and 45 controls; paper task. https://www.ebi.ac.uk/europepmc/webservices/rest/PMC5491118/fullTextXML
- Wanscher et al. 2026, unchecked AI CSS in an extension. Preprint, 100 trials, no users. https://arxiv.org/html/2608.24913v1
- Lalitha A R, minimal color fixes, 2025. Preprint, 10,000 synthetic pairs, no users; abstract only. https://arxiv.org/abs/2512.05067
- Geddes, Flatla & Connelly, recoloring tools, ASSETS 2023. Study, 235 Reddit posts and N=21; secondary review only. https://a11ybob.com/writing/reviews/69b0a4e4c492cf9b0ae5e7b5
- Barayev et al., CVD in Israeli recruits, BJO 2025. Study, 916,388 recruits; abstract. https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id=39532511&rettype=abstract&retmode=text
- Gamage et al., adults with CVI, ASSETS 2024. Study, N=7. https://arxiv.org/html/2505.22983v1
- While & Sarvghad, polarity, IEEE VIS 2024. Study, N=134. https://arxiv.org/abs/2409.10841
- NN/g, senior usability, 2013. Study, 31 seniors on 29 sites. https://www.nngroup.com/articles/usability-seniors-improvements/
- Richards & Hanson, Web Adaptation Technology, WWW 2004. Deployment study; N not in notes. https://archives.iw3c2.org/www2004/proceedings/docs/1p72.pdf
- Wu et al., accessibility recommenders, 2021. Survey N=100 and 20 older adults; phones. https://www.cs.cmu.edu/~jbigham/pubs/pdfs/2021/recommending-accessibility.pdf
- Mohanbabu, Sechayk & Pavel, Task Mode, 2025. Study, N=12. https://arxiv.org/abs/2507.14769
- Colazzo & Anzillotti, agentic browser with a low-vision user, 2026. Preprint, n=1. https://arxiv.org/abs/2606.24870
- Coral, change narration, 2026. Preprint (round 1). https://arxiv.org/abs/2609.22799
- Sandnes 2023, overflow at magnification. Study, 91 sites (round 1). https://link.springer.com/article/10.1007/s10209-023-01066-y
- Bigham & Cavender, audio CAPTCHA, 2009. Study, 89 blind users (round 1). https://www.cs.cmu.edu/~jbigham/pubs/pdfs/2009/audio-captchas.pdf
- Macnow et al., screens after concussion, 2021. Trial, N=125. https://pmc.ncbi.nlm.nih.gov/articles/PMC8424526
- Costela et al., hemianopia and computers, 2018. Survey, 91 with hemianopia. https://pmc.ncbi.nlm.nih.gov/articles/PMC5930067/
- Legge et al. 1985, polarity and cloudy lenses. Study, 7 participants; via NN/g (secondary). https://www.nngroup.com/articles/dark-mode/

**Surveys and scans**
- Mazur, CVD tasks and aids, Waterloo MSc thesis 2024. Survey, N=381; partial text extraction. https://uwspace.uwaterloo.ca/handle/10012/20713
- WebAIM low-vision survey 2013. N not in notes. https://webaim.org/projects/lowvisionsurvey/
- WebAIM low-vision survey 2018. N=248. https://webaim.org/projects/lowvisionsurvey2/
- WebAIM screen-reader survey #10, 2024. N not in notes. https://webaim.org/projects/screenreadersurvey10/
- WebAIM Million 2026. Scan of one million home pages. https://webaim.org/projects/million/
- Web Almanac 2025. Scan. https://almanac.httparchive.org/en/2025/accessibility
- Click-Away Pound 2019. Survey of UK disabled shoppers; N not found. https://www.clickawaypound.com/downloads/cap19final0502.pdf
- Hudson, Hindmarsh & Weakley 2011. Survey, n=124 over-60s. https://usability.com.au/2011/01/older-web-users-and-text-size/
- Bigham 2014. Survey of 50 people over 55. https://www.cs.cmu.edu/~jbigham/pubs/pdfs/2014/oppaccess.pdf
- CBS Social Survey 2017, via Calcalist (sponsored piece quoting CBS). About 7,300 interviewed. https://www.calcalist.co.il/articles/0,7340,L-3740064,00.html
- CBS 2022 blind certificates, via Maariv. Administrative data. https://www.maariv.co.il/news/israel/article-1012633
- CBS Social Survey 2025, people 65+, via Bizportal. https://www.bizportal.co.il/general/news/article/20046904
- N12 test of Israeli government and health sites, 2020. Audit by the Internet Association and A-2-Z. https://www.mako.co.il/news-money/2020_q4/Article-606a4cced974671026.htm

**Forum posts, reviews and first-person accounts**
- Trading 212 community, 2025. Forum, 1 person. https://community.trading212.com/t/change-candle-colour-on-chart/89105
- Merejkowsky, dev.to comment, 2020. Forum, 1 person. https://dev.to/dmerejkowsky/comment/12d5o
- Hacker News, DanBC, 2016. Forum, 1 person. https://news.ycombinator.com/item?id=11649090
- Hacker News, aasasd, 2020. Forum, 1 person. https://news.ycombinator.com/item?id=23496286
- Creemers, screen-magnifier user, dev.to 2017. First-person, 1 person. https://dev.to/_bigblind/how-to-make-your-website-accessible-to-people-who-use-a-screen-magnifier
- Foley, GDS blog, 2016. First-person, 1 person. https://accessibility.blog.gov.uk/2016/05/26/accessibility-and-me-marian-foley/
- Kill Sticky reviews, Firefox, 2019–2025. Reviews, 3 people ask for per-site memory (e.g. https://addons.mozilla.org/en-US/firefox/addon/kill-sticky/reviews/1765122/); 1 reports frozen scrolling (https://addons.mozilla.org/en-US/firefox/addon/kill-sticky/reviews/1711026/).
- Dark Reader review 2355845, 2025. Review, 1 person. https://addons.mozilla.org/en-US/firefox/addon/darkreader/reviews/2355845/

**Practitioner, persona and standards**
- GOV.UK sticky-elements test, 2018. Practitioner. https://technology.blog.gov.uk/2018/05/21/sticky-elements-functionality-and-accessibility-testing/
- TetraLogical, designing for low vision, 2026. Practitioner. https://tetralogical.com/blog/2026/03/24/designing-for-people-with-low-vision/
- Jim Allan, W3C Low Vision Task Force list, 2015. Expert post. https://lists.w3.org/Archives/Public/public-low-vision-a11y-tf/2015Sep/0019.html
- W3C, Understanding WCAG 2.5.8 Target Size. https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html
- W3C Hebrew Gap Analysis, 2023. https://www.w3.org/TR/2023/DNOTE-hebr-gap-20230807
- Head, safer web animation, A List Apart 2015. Report, 2 interviewees. https://alistapart.com/article/designing-safer-web-animation-for-motion-sensitivity/

**Tools, vendors and documentation**
- Chrome Help, per-site zoom. https://support.google.com/chrome/answer/96810?hl=en
- Chrome Help, Reading mode. https://support.google.com/chrome/answer/14218244?hl=en
- Google Help, focus highlight. https://support.google.com/accessibility/answer/10181515?hl=en ; the "two seconds" detail is from a search summary of https://9to5google.com/2020/09/02/chrome-86-quick-focus-highlight/
- Apple Support, Safari "Hide distracting items." https://support.apple.com/en-il/120682
- Apple developer docs, animated images. Search summary only. https://developer.apple.com/documentation/accessibility/animated-images.md
- Apple Mac Help, Accessibility Reader. https://support.apple.com/guide/mac-help/mchl799f6fb9/mac
- Apple Newsroom, May 2026 accessibility features. https://www.apple.com/newsroom/2026/05/apple-unveils-new-accessibility-features-and-updates-with-apple-intelligence/
- ZoomText User Guide, May 2026. Full text searched. https://support.freedomscientific.com/content/documents/manuals/ZoomText/ZoomText_User_Guide_English_US.pdf
- Dolphin SuperNova 25.01 release page, 2026. https://yourdolphin.com/product/version?id=643
- JAWS 2026 release notes discussion (round 1). https://groups.google.com/g/avipworld/c/AObUPSoMsl4
- Dark Reader, Chrome Web Store. Store data, 14 Dec 2026. https://chromewebstore.google.com/detail/eimadpbcbfnmbkopoojfekhnkhdbieeh ; open "Broken Website" issues: https://github.com/darkreader/darkreader/issues?q=is%3Aissue+is%3Aopen+label%3A%22Broken+Website%22
- Color Enhancer, Chrome Web Store. Store data. https://chromewebstore.google.com/detail/color-enhancer/ipkjmjaledkapilfdigkgfmpekpfnkih
- Name That Color, Chrome Web Store. Store data. https://chromewebstore.google.com/detail/name-that-color/ngalenggcncgpmjeglgjpjndodbakmlj
- Sticky Ducky, Chrome Web Store. Store data. https://chromewebstore.google.com/detail/gklhneccajklhledmencldobkjjpnhkd
- Helperbird, Chrome Web Store. Store data. https://chromewebstore.google.com/detail/ahmapmilbkfamljbpgphfndeemhnajme
- Stylebot releases and RTL issue #824. GitHub. https://github.com/ankit/stylebot/releases ; https://github.com/ankit/stylebot/issues/824
- uBlock Origin list catalog and EasyList Cookie Notices. Filter-list data, Dec 2026. https://github.com/gorhill/uBlock/blob/master/assets/assets.json ; https://ublockorigin.github.io/uAssetsCDN/thirdparties/easylist-cookies.txt
- Lens — AI Reading Adapter, Chrome Web Store. Developer's own claims. https://chromewebstore.google.com/detail/hckaknplfeioegmfhpopjndbiegkjabk
- Tweeks, Chrome Web Store. Store data. https://chromewebstore.google.com/detail/tweeks-customize-any-webs/fmkancpjcacjodknfjcpmgkccbhedkhc
- MacRumors, iOS 27 Safari guide, Aug 2026. https://www.macrumors.com/guide/ios-27-safari/
- MacRumors, Gemini skills in Chrome, Apr 2026. https://macrumors.com/2026/04/14/google-chrome-gemini-skills-library
- Mozilla Readability PR #1034, Oct 2026. GitHub. https://github.com/mozilla/readability/pull/1034
- Futubull, Android Developers story. Vendor. https://developer.android.com/stories/apps/futu
- Direct HTML check of Israeli homepages (Walla, Meuhedet, Ynet, Leumi, Rami Levy, Isracard, Bank Hapoalim), 14 Dec 2026. Research notes; initial HTML only, so later-injected scripts were missed.
