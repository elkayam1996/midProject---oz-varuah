# Voice input and clearer panel

The user requested microphone input and audio playback for the existing page
description, then added a panel redesign and understandable clarification choices.
Article summarization is outside this increment. This document records that scope
and the implementation decisions used to deliver it locally.

## Experience

- A compact header identifies the assistant and current site.
- The response appears above the composer. When clarification is needed, show a
  prominent question, large choices, and the option to answer in the composer.
- Choices use observed article titles, section headings, control names, and plain
  location hints. HTML tag names, selectors, CSS fragments, and pixel coordinates
  are implementation details, not useful choices. Keep exact original choice IDs.
- The composer offers an English/Hebrew voice-language selector, Start microphone,
  Stop microphone, and the existing Send/Allow and send action. Recognition fills
  an editable draft; sending remains an explicit action as it is today.
- Read aloud and Stop reading play the current human-readable reply/question.
  Replay uses Read aloud again. Never speak generated JavaScript. Speech stops
  when the page, question, result, language, or request changes, or the panel closes.
- Preserve typed input, reading text, preview, Undo, and existing consent behavior.
  Explain sharing briefly, with complete details available in an expandable area.

## Approach

Use Chrome's SpeechRecognition (including the prefixed implementation) for input
and chrome.tts for playback. The project specification already identifies these
APIs. This requires no new service credentials or dependencies. A hosted speech
service would add configuration and backend work; on-device-only recognition has
different language/device availability, so neither is part of this increment.
Recognition may use the browser's remote service; say so next to the microphone.
Available playback voices depend on the device. Report unsupported languages or
permission/network failures with an actionable message; do not silently pretend
the requested language is available.

Side panels can lack permission-prompt UI. Provide a small extension setup page
opened by a deliberate user action when microphone permission is needed. It asks
for audio only, immediately stops the permission-check stream, and directs the
user back to their page. Do not request access automatically or store recordings.

The UI design uses a white reading surface, pale blue-gray background (#F1F5F9),
navy text (#183247), deep teal primary actions (#12645E), slate secondary text
(#475569), and clear focus blue (#2459C7). Use a legible local humanist sans-serif
stack (Avenir Next, Segoe UI, system sans-serif), 17–18px body text, comfortable
line height, and large labeled controls. A single strong question block supplies
hierarchy; avoid decorating every row as a card. Honor RTL text and narrow panels.

```text
Accessible Page Assistant        Current site

Which article do you mean?
Choose one, or tell me below.
[ Actual article title                       ]
  Near the top of the page
[ Another article title                      ]
  Lower on the page
[ Read aloud ] [ Stop reading ]

Your answer
[ Type a request or answer…                   ]
Voice language [ English / עברית ]
[ Start microphone ]              [ Send ]
Sharing notice · expandable details
```

## Implementation and verification

Keep speech in a dedicated extension module. Keep human-readable screen choices
in a dedicated backend helper, with only small integration edits to the existing
workflow. Improve the model's question-writing instructions without modifying
selection or continuation authority. The observed labels and ancestry are the
source of names, not new model inventions. Fallbacks must remain honest when no
title is available; duplicate choices need a useful distinction.

Implement first, demonstrate in Chrome second, then add targeted regression tests,
following the project's established order. Use a separate builder and reviewer.
Verify narrow and enlarged layouts, Hebrew text, question/answer choice IDs,
permission failures, late recognition events after navigation, playback stopping,
and preservation of typed requests. Distinguish mocked speech lifecycle checks
from actual device speech. Human microphone accuracy and audible voice quality
require a listening trial and must not be claimed from mocks.

References: [SpeechRecognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition),
[Chrome TTS](https://developer.chrome.com/docs/extensions/reference/api/tts),
[side-panel permission discussion](https://groups.google.com/a/chromium.org/g/chromium-extensions/c/cJmdMLmpbjg/m/vTqZxqATCQAJ).
