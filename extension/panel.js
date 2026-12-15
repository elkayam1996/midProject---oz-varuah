// Drives the side panel's consent, site access, document drafts, conversation and versioned Agent exchanges.
const AGENT_ORIGIN = "http://127.0.0.1:8005";
const AGENT_URL = `${AGENT_ORIGIN}/inspection-requests`;
const PROTOCOL = "context-v1";
// The quick request: the names of the page's items only, answered before any picture is taken.
const QUICK_URL = `${AGENT_ORIGIN}/quick-requests`;
const QUICK_PROTOCOL = "quick-v1";
const QUICK_WAIT = 10_000;
const QUICK_LINES = 1200; // the service refuses a longer list
const GRANT_PREFIX = "page-sharing:v3:";
const DECLINED_PREFIX = "site-declined:"; // set while the user's last answer to Chrome's question was no, for this browser session
const DECLINED_NOTE = "The site was not allowed. The helper works only in this tab, and only until you leave the site.";
const STOPPED_LINE = "The helper stopped on this site."; // all that is said while no request can be sent
const STOPPED_NOTE = `${STOPPED_LINE} Send a request to start again.`;
const NOT_SHOWN = "I couldn't show it again. Ask your question again."; // the page was not searched to the end
const REQUEST_TIMEOUT = 240_000;
const MAX_CLARIFICATION_ANSWERS = 2;
const form = document.querySelector("#request-form");
const input = document.querySelector("#request");
const send = document.querySelector("#send");
const newRequest = document.querySelector("#new-request");
const cancelRequest = document.querySelector("#cancel-request");
const stopSite = document.querySelector("#stop-site");
const continueHere = document.querySelector("#continue-here");
const siteNoteLine = document.querySelector("#site-note");
const taskLine = document.querySelector("#task-line");
const taskName = document.querySelector("#task-name");
const pageLabel = document.querySelector("#page");
const consentSite = document.querySelector("#consent-site");
const status = document.querySelector("#status");
const questionAnnouncement = document.querySelector("#question-announcement");
const result = document.querySelector("#result");
const resultTitle = document.querySelector("#result-title");
const resultText = document.querySelector("#result-text");
const resultCoverage = document.querySelector("#result-coverage");
const requestLabel = document.querySelector("#request-label");
const generatedDetails = document.querySelector("#generated-details");
const generatedCode = document.querySelector("#generated-code");
const choiceInstructions = document.querySelector("#choice-instructions");
const homepageAnswers = document.querySelector("#homepage-answers");
const choiceAnswers = document.querySelector("#choice-answers");
let choiceRenderKey = "";
const answerHomepage = document.querySelector("#answer-homepage");
const answerStory = document.querySelector("#answer-story");
const preview = document.querySelector("#preview");
const smallerPreview = document.querySelector("#smaller-preview");
const targetCue = document.querySelector("#text-target-cue");
const undoPreview = document.querySelector("#undo-preview");
const previewStatus = document.querySelector("#preview-status");
const focusTarget = document.querySelector("#focus-target");
const clearHighlight = document.querySelector("#clear-highlight");
const showAgainButton = document.querySelector("#show-again");
const readTarget = document.querySelector("#read-target");
const retryTask = document.querySelector("#retry-task");
const readingView = document.querySelector("#reading-view");
const readingTitle = document.querySelector("#reading-title");
const readingContent = document.querySelector("#reading-content");
const largerReadingText = document.querySelector("#larger-reading-text");
const smallerReadingText = document.querySelector("#smaller-reading-text");
const closeReadingButton = document.querySelector("#close-reading");
const voiceTools = document.querySelector("#voice-tools");
const voiceLanguage = document.querySelector("#voice-language");
const microphoneNote = document.querySelector("#microphone-note");
const voiceStatus = document.querySelector("#voice-status");
const playbackStatus = document.querySelector("#playback-status");
const startMicrophone = document.querySelector("#start-microphone");
const stopMicrophone = document.querySelector("#stop-microphone");
const setupMicrophone = document.querySelector("#setup-microphone");
const readAloud = document.querySelector("#read-aloud");
const stopReading = document.querySelector("#stop-reading");
const pageChanged = "The page or active tab changed. Review the current page and send again.";
const inspectionReplaced = "A newer inspection replaced this request. Send again to continue.";
const interrupted = "The panel closed during a request. Use the send button to start a new request.";
const invalidReply = "The Agent returned an invalid or mismatched inspection reply. Send the request again.";
const checking = "Checking the current page…";
const pageCheckFailed = "The current page could not be checked. Open the extension again and retry.";

let windowId;
let page;
let siteOrigin;
let grantedOrigin;
let grantChanges = 0;
let allowedOrigin; // the current site, when Chrome holds the permission for it
let siteDeclined = false; // the user said no for the current site, so Chrome is not asked again
let asking = false; // Chrome's question is open
let blockedSite; // { origin, declined }: the tab is on a site the helper is not allowed on, so its page is not read
// { origin, text, moves? }: the line about site access, shown while the panel shows that site. The "stopped" line has
// `moves` and also shows while no page can be read, until the user switches tabs or a page loads.
let siteNote;
let pageMoves = 0; // tab switches and page loads seen in this window
let conversation = null; // the conversation record of the tab shown (conversation.js)
let ended = 0; // conversations ended in this panel: an answer still being added when one ends is not kept
let entry = { draft: "", message: checking };
let operation;
let choosing; // the entry whose chosen item is being shown now; its question's buttons wait
let showingAgain = false; // a press on "Show it again" is being carried out
let stopping = false; // "Stop helping on this site" is being carried out: nothing else is started meanwhile
let refreshId = 0;
let polling = false;
let lastCheck = 0;
let closed = false;
let writes = Promise.resolve();
let previewTurn = 0;
let cancelPreviewConnection;
let previewBusy = false;
let activeVersion = null;
let activeMeasured = false;
let previewMessage = "";
let previewError = false;
let readingSize = 1.25;
let targetExcerpts = [];
let textEligibility;
let focusDescription;
let recoveryDiagnosis;
let voiceMode;
let voiceState = {};
let replyText = "";
let replyKey = "";
let chosenVoiceLanguage;
let voice = createVoice();

const textValue = (value) => typeof value === "string" && /\S/.test(value);
const uuid = (value) => typeof value === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
const listOf = (check) => (value) => Array.isArray(value) && value.every(check);
const optionalText = (value) => value === null || textValue(value);
const kinds = ["adaptation", "action", "description"];
const stages = ["agent", "programmer", "reviewer"];
const previewCorrections = {
  TEXT_CLIPPED: "Select Send again to request a layout correction.",
  TEXT_SIZE_MISMATCH: "Select Send again to revise the text change.",
  PROTECTED_CONTENT_CHANGED: "Select Send again to revise the change and preserve nearby content.",
};
const inspections = {
  list_regions: { optional: { parent_id: optionalText } },
  inspect_html: { required: { region_id: textValue } },
  inspect_styles: { required: { element_id: textValue }, optional: {
    properties: listOf(textValue), rule_ids: listOf(textValue), include_layout: (value) => typeof value === "boolean",
  } },
  lookup_relationships: { required: { element_id: textValue }, optional: {
    include_accessible_name: (value) => typeof value === "boolean",
  } },
  resolve_target: { required: { selector: textValue } },
  find_by_role: { required: { role: textValue, name: textValue } },
};

/** Check required fields, optional fields and extra keys in a protocol object. */
function validShape(value, required, optional = {}) {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    && Object.entries(required).every(([key, check]) => Object.hasOwn(value, key) && check(value[key]))
    && Object.keys(value).every((key) => Object.hasOwn(required, key)
      || (Object.hasOwn(optional, key) && optional[key](value[key])));
}

/** Validate the context-v1 coverage partition. */
function validCoverage(value) {
  if (!validShape(value, {
    covered: listOf(textValue), pending: listOf(textValue),
    unavailable: listOf((item) => validShape(item, { region_id: textValue, reason: textValue })),
  })) return false;
  const refs = [...value.covered, ...value.pending, ...value.unavailable.map((item) => item.region_id)];
  return refs.length === new Set(refs).size;
}

/** Inputs: the run and a reply's description lines. Work: require known parts, non-empty texts, at least one
 *  item per line, element IDs that were issued and visible in this run, and a name on every item except an
 *  unnamed message. Output: true if every line is valid. */
function validDescriptionLines(run, lines) {
  const parts = ["message", "message_controls", "main", "details", "controls"];
  const visible = run.screenVisibleIds ?? run.screenIds;
  return Array.isArray(lines) && lines.length > 0 && lines.every((line) => validShape(line, {
    part: (part) => parts.includes(part), intro: textValue,
    items: (items) => Array.isArray(items) && items.length > 0 && items.every((item) => validShape(item, {
      element_id: (id) => visible?.has(id), name: optionalText,
    }, { word: textValue }) && (item.name !== null || line.part === "message")),
  }));
}

/** Inputs: a description reply and the items the browser found still true, with their current positions.
 *  Work: leave out items that are no longer true, lines with no items left, and the message's controls if the
 *  message itself is gone. Write each remaining line as its intro and its items; a control also gets its kind word
 *  and position (in the reply's language). Output: { text, leftOut }, the lines on separate rows and whether any
 *  item was left out. */
function composeDescription(reply, items) {
  const hebrew = reply.description_language === "he";
  const vertical = hebrew ? { top: "למעלה", middle: "באמצע", bottom: "למטה" } : { top: "top", middle: "middle", bottom: "bottom" };
  const horizontal = hebrew ? { left: "בצד שמאל", center: "במרכז", right: "בצד ימין" } : { left: "left", center: "center", right: "right" };
  const places = new Map(items.map((item) => [item.element_id, item]));
  const message = reply.description_lines.find((line) => line.part === "message");
  const messageShown = Boolean(message && places.has(message.items[0].element_id));
  const rows = [];
  let total = 0, shown = 0;
  for (const line of reply.description_lines) {
    total += line.items.length;
    const kept = line.part === "message_controls" && !messageShown ? [] : line.items.filter((item) => places.has(item.element_id));
    shown += kept.length;
    const named = kept.filter((item) => item.name).map((item) => {
      if (!item.word) return item.name;
      const place = places.get(item.element_id);
      const where = hebrew ? `${vertical[place.vertical]}, ${horizontal[place.horizontal]}` : `${vertical[place.vertical]} ${horizontal[place.horizontal]}`;
      return `${item.name} (${item.word}, ${where})`;
    });
    if (kept.length) rows.push(named.length ? `${line.intro} ${named.join(", ")}.` : line.intro);
  }
  return { text: rows.join("\n"), leftOut: shown < total };
}

/** Validate requested work without restricting which CSS properties a generic adaptation may use. */
function validObligations(value) {
  return listOf(item => validShape(item, {
    obligation_id: textValue, target_ids: ids => listOf(textValue)(ids) && ids.length > 0,
    source_phrase: textValue, extent: extent => ['visible', 'subtree'].includes(extent),
    subject: subject => ['text', 'headlines', 'links', 'elements'].includes(subject),
    effects: listOf(effect => validShape(effect, { property: textValue,
      value: value => typeof value === 'string' || Number.isFinite(value), mode: mode => ['set', 'multiply'].includes(mode) })),
  }))(value) && new Set(value.map(item => item.obligation_id)).size === value.length;
}

/** Check the document coordinate rectangle used for a requested detail image. */
function validImageBounds(value) {
  return validShape(value, {x: Number.isFinite, y: Number.isFinite,
    width: value => Number.isFinite(value) && value > 0, height: value => Number.isFinite(value) && value > 0});
}

/** Check one remote request against the allowed read-only operations and fields. */
function validInspection(request) {
  const key = request?.operation;
  if (typeof key !== "string" || !Object.hasOwn(inspections, key)) return false;
  const spec = inspections[key];
  return validShape(request, { operation: (value) => value === key, ...spec.required },
    { cursor: optionalText, ...spec.optional });
}

/** Compare operation fields independently of their JSON key order. */
function inspectionKey(request) {
  return JSON.stringify(Object.entries(request).filter(([, value]) => value !== null).sort(([left], [right]) =>
    left.localeCompare(right)));
}

/** Keep browser-issued selectors and target IDs attached to the same observed view. */
function validScreenBinding(run, binding) {
  if (!run.screenMode || !validShape(binding, {
    document_id: value => value === run.identity.document_id, page_version: value => value === run.identity.page_version,
    view_id: value => value === run.screenView, binding_id: textValue,
    targets: listOf(target => validShape(target, { element_id: textValue, selector: textValue, owner_region_id: textValue })),
  })) return false;
  const ids = binding.targets.map(target => target.element_id);
  if (!ids.length || new Set(ids).size !== ids.length || ids.length !== run.screenTargetIds?.length
    || ids.some(id => !run.screenTargetIds.includes(id))) return false;
  if (run.screenBinding && (binding.binding_id !== run.screenBinding.binding_id || binding.targets.some(target =>
    !run.screenBinding.targets.some(original => original.element_id === target.element_id
      && original.selector === target.selector && original.owner_region_id === target.owner_region_id)))) return false;
  return true;
}

/** Bind a reply to the current IDs, and select only a known protocol shape. */
function validateReply(run, reply) {
  const envelope = { protocol_version: (value) => value === PROTOCOL, status: (value) => value === reply.status };
  const identity = Object.fromEntries(Object.entries(run.identity).map(([key, expected]) => [key, (value) => value === expected]));
  const common = { ...envelope, ...identity };
  let valid;
  switch (reply?.status) {
    case "need_screen_targets":
      valid = run.screenMode && validShape(reply, {
        ...envelope,
        continuation: value => validShape(value, { ...identity, continuation_id: uuid,
          resume_stage: stage => stage === "agent" }) && !run.continuations.has(value.continuation_id.toLowerCase()),
        view_id: value => value === run.screenView,
        target_ids: ids => listOf(textValue)(ids) && ids.length > 0 && new Set(ids).size === ids.length
          && ids.every(id => {
            // A change or a "where is it" item may be anywhere on the page; an action needs one in the window.
            const issued = ['adaptation', 'locate'].includes(reply.intent) ? run.screenAdaptationIds ?? run.screenIds
              : reply.intent === 'action' ? run.screenVisibleIds ?? run.screenIds : run.screenIds;
            return issued?.has(id);
          }) && (reply.intent !== 'locate' || ids.length === 1), outcome: textValue,
      }, {intent: value => ['adaptation', 'action', 'locate'].includes(value), obligations: validObligations});
      break;
    case "need_context":
      valid = validShape(reply, {
        ...envelope,
        continuation: (value) => validShape(value, {
          ...identity, continuation_id: uuid, resume_stage: (stage) => stages.includes(stage),
        }) && !run.continuations.has(value.continuation_id.toLowerCase()),
        requests: (value) => listOf(validInspection)(value) && (value.length > 0 || Boolean(reply.screen_detail))
          && new Set(value.map(inspectionKey)).size === value.length
          && value.every((request) => !run.issued.has(inspectionKey(request))),
      }, { discovery_scope: value => run.screenMode && ["viewport", "page"].includes(value),
        screen_detail: value => validShape(value, {view_id: id => id === run.screenView, bounds: validImageBounds}) });
      break;
    case "needs_clarification":
      valid = validShape(reply, { ...common, question: textValue }, {
        screen_choices: value => run.screenMode && uuid(reply.question_id)
          && listOf(choice => validShape(choice, { element_id: id => run.screenIds?.has(id), label: textValue }, {location:textValue}))(value)
          && new Set(value.map(choice => choice.element_id)).size === value.length,
        topic: (value) => value === "homepage_article",
        question_id: (value) => run.resumableClarifications && uuid(value),
        choices: (value) => run.resumableClarifications && uuid(reply.question_id)
          && listOf((choice) => validShape(choice, {
            element_id: textValue, label: textValue, role: textValue, selector: textValue,
          }, { location: textValue }))(value) && value.length <= 8
          && new Set(value.map(({ element_id }) => element_id)).size === value.length,
      });
      break;
    case "context_unavailable":
      valid = validShape(reply, { ...common, kind: (value) => kinds.includes(value), coverage: validCoverage,
        missing: (value) => listOf(textValue)(value) && value.length > 0 }, {
        recovery: (value) => run.verifiedFocus && ["refresh_page", "not_found"].includes(value),
        hint: textValue,
      });
      break;
    case "complete": {
      const fields = {
        description: textValue,
        action: (value) => validShape(value, { type: (kind) => ["click", "focus"].includes(kind), selector: textValue }),
        adaptation: (value) => validShape(value, {
          version: (hash) => typeof hash === "string" && /^[0-9a-f]{64}$/.test(hash),
          origin: (origin) => origin === new URL(run.page.url).origin,
          code: textValue, required_selectors: listOf(textValue),
        }, {
          text_scale: (scale) => validShape(scale, {
            factor: (factor) => Number.isFinite(factor) && factor > 0, selector: textValue, wrap: (wrap) => typeof wrap === "boolean",
            element_ids: (ids) => listOf(textValue)(ids) && ids.length > 0 && new Set(ids).size === ids.length,
          }),
        }),
        locate: (value) => validShape(value, {
          element_id: (id) => run.screenTargetIds?.length === 1 && id === run.screenTargetIds[0], label: textValue,
          kind: (kind) => ["heading", "text", "control", "group", "media"].includes(kind),
        }, { role: textValue }),
      };
      const completed = [...kinds, "locate"]; // only a finished reply can be a "where is it" answer
      valid = completed.includes(reply.kind) && validShape(reply, {
        ...common, kind: (value) => completed.includes(value), coverage: validCoverage, [reply.kind]: fields[reply.kind],
      }, {
        screen_binding: value => validScreenBinding(run, value),
        obligations: validObligations,
        effect_continuation: value => validShape(value, {...identity, continuation_id: uuid,
          resume_stage: stage => stage === 'programmer'}),
        effect_warnings: listOf(textValue),
        screen_view_id: value => run.screenMode && reply.kind === "description" && value === run.screenView,
        description_lines: value => run.screenMode && reply.kind === 'description' && validDescriptionLines(run, value),
        description_language: value => run.screenMode && reply.kind === 'description' && ['en', 'he'].includes(value),
        focus_target_id: (value) => run.verifiedFocus && reply.kind === "action" && reply.action?.type === "focus"
          && textValue(value) && value.startsWith(`${run.identity.document_id}:`),
      });
      if (run.screenMode && reply.kind !== "description" && !reply.screen_binding) valid = false;
      if (reply.kind === "locate" && !run.screenMode) valid = false;
      if (run.screenMode && reply.kind === "description"
        && !(reply.screen_view_id && reply.description_lines && reply.description_language)) valid = false;
      break;
    }
  }
  if (!valid) throw new Error(invalidReply);
}

/** Connect finalized speech to the editable draft through the same saved state as typing. */
function createVoice() {
  return globalThis.ozVoice?.create({
    onStatus(state) {
      voiceState = state;
      renderVoice();
    },
    onTranscript(words) {
      if (closed || !page || operation || previewBusy) return;
      const separator = input.value && !/\s$/.test(input.value) ? " " : "";
      entry.draft = `${input.value}${separator}${words}`;
      save().catch(console.error);
    },
  });
}

/** Render controls and live feedback for the current voice operation. */
function renderVoice() {
  const focused = document.activeElement;
  const allowed = Boolean(page && !closed && !operation && !previewBusy);
  const dictating = ["starting", "listening", "finishing"].includes(voiceState.phase);
  const speaking = voiceState.phase === "speaking";
  voiceTools.hidden = !voice?.canDictate && !voice?.canSpeak;
  microphoneNote.hidden = !voice?.canDictate;
  voiceLanguage.disabled = !page;
  startMicrophone.hidden = !voice?.canDictate || dictating;
  startMicrophone.disabled = !allowed;
  stopMicrophone.hidden = !dictating;
  setupMicrophone.hidden = !voiceState.setup;
  setupMicrophone.disabled = !allowed;
  readAloud.hidden = !voice?.canSpeak || !replyText || speaking;
  readAloud.disabled = !allowed;
  stopReading.hidden = !speaking;
  for (const [element, mode] of [[voiceStatus, "microphone"], [playbackStatus, "playback"]]) {
    const message = voiceMode === mode ? voiceState.message ?? "" : "";
    if (element.textContent !== message) element.textContent = message;
    element.toggleAttribute("data-error", Boolean(message && voiceState.error));
  }
  for (const [former, current] of [[startMicrophone, stopMicrophone], [stopMicrophone, startMicrophone],
    [readAloud, stopReading], [stopReading, readAloud]]) {
    if (focused === former && former.hidden && !current.hidden && !current.disabled) current.focus();
  }
}

/** Invalidate speech and its feedback when the page, request, result or language changes. */
function resetVoice() {
  voice?.reset();
  voiceMode = undefined;
  voiceState = {};
}

/** Present human-readable reply text and keep generated JavaScript in a closed disclosure. */
function renderReply(clarifying) {
  const previous = entry.result;
  const code = previous?.adaptation?.code ?? "";
  const text = previous?.text === code ? "" : previous?.text;
  const summary = text || (code ? "Your page change is ready. Select Preview to try it." : "");
  const key = JSON.stringify([previous?.heading, summary, choiceRenderKey, previous?.adaptation?.version]);
  if (key !== replyKey) {
    resetVoice();
    generatedDetails.open = false;
    replyKey = key;
  }
  // The sentence about a found item is English even when the item's name is Hebrew, so it is laid out as English.
  const located = Boolean(previous?.locate);
  const hebrew = !located && /[א-ת]/.test(summary);
  const language = chosenVoiceLanguage ?? (hebrew || (!summary && /^he\b/i.test(globalThis.navigator?.language ?? "")) ? "he-IL" : "en-US");
  if (voiceLanguage.value !== language) voiceLanguage.value = language;
  replyText = summary;
  result.hidden = !previous;
  result.toggleAttribute("data-question", clarifying);
  resultTitle.textContent = previous?.heading ?? "";
  resultText.lang = hebrew ? "he" : "en";
  resultText.dir = located ? "ltr" : "auto";
  if (resultText.textContent !== summary) resultText.textContent = summary;
  generatedDetails.hidden = !code;
  if (generatedCode.textContent !== code) generatedCode.textContent = code;
  resultCoverage.textContent = previous?.coverage ?? "";
  resultCoverage.hidden = !previous?.coverage;
  renderVoice();
}

/** Render the current draft, progress and result with inert text content. */
function render() {
  pageLabel.textContent = page?.url ?? "Unavailable";
  consentSite.textContent = siteOrigin ?? "this site";
  if (input.value !== entry.draft) input.value = entry.draft;
  input.disabled = !page;
  const clarifying = Boolean(entry.result?.clarification);
  requestLabel.textContent = clarifying ? "Your answer" : "What would you like help with?";
  send.textContent = siteOrigin && grantedOrigin === siteOrigin ? (clarifying ? "Send answer" : "Send") : "Allow and send";
  send.disabled = !siteOrigin || previewBusy || asking || stopping || operation?.text === input.value.trim();
  stopSite.hidden = !siteOrigin || allowedOrigin !== siteOrigin;
  stopSite.disabled = Boolean(operation || choosing) || showingAgain || stopping || previewBusy;
  continueHere.hidden = !blockedSite;
  continueHere.disabled = asking;
  // Without a readable page only a "stopped" line shows, without its words about sending a request.
  const note = siteNote && (siteNote.origin === siteOrigin || (!siteOrigin && siteNote.moves === pageMoves))
    ? (siteOrigin ? siteNote.text : STOPPED_LINE) : "";
  if (siteNoteLine.textContent !== note) siteNoteLine.textContent = note;
  taskLine.hidden = !conversation;
  // Cut by whole characters, so an emoji is not split.
  const task = conversation ? Array.from(conversation.task).slice(0, 80).join("") : "";
  if (taskName.textContent !== task) taskName.textContent = task;
  newRequest.hidden = !page || !(clarifying || conversation);
  newRequest.disabled = Boolean(operation) || previewBusy;
  cancelRequest.hidden = !operation;
  homepageAnswers.hidden = clarificationState(entry.result)?.topic !== "homepage_article";
  renderChoices();
  choiceInstructions.hidden = homepageAnswers.hidden && choiceAnswers.hidden;
  if (!homepageAnswers.hidden) {
    const hebrew = /[א-ת]/.test(entry.result.text);
    answerHomepage.textContent = hebrew ? "הכותרת והתקציר בעמוד הזה" : "The headline and summary on this page";
    answerStory.textContent = hebrew ? "גוף הכתבה לאחר פתיחתה" : "The body text inside the story";
    answerHomepage.lang = answerStory.lang = hebrew ? "he" : "en";
    answerHomepage.disabled = answerStory.disabled = Boolean(operation || previewBusy || stopping);
  }
  if (clarifying) input.setAttribute("aria-describedby", "result-text");
  else input.removeAttribute("aria-describedby");
  // Said while a chosen item is shown. It is not stored: a panel that closes meanwhile restores the question as it was.
  const finding = choosing === entry;
  const message = finding ? "Finding it…" : entry.message;
  // Announce the actual question once, while the visible status keeps the short instruction.
  const announcement = clarifying && !operation && !finding && !entry.error ? entry.result.text : "";
  status.setAttribute("aria-live", announcement ? "off" : "polite");
  if (questionAnnouncement.textContent !== announcement) questionAnnouncement.textContent = announcement;
  if (status.textContent !== message) status.textContent = message;
  status.toggleAttribute("data-error", Boolean(entry.error && !finding));
  renderReply(clarifying);
  preview.hidden = !entry.result?.adaptation;
  preview.disabled = previewBusy || Boolean(operation) || Boolean(activeVersion && activeVersion !== entry.result?.adaptation?.version)
    || Boolean(entry.result?.adaptation?.text_scale && !textEligibility?.preview?.eligible)
    || Boolean(entry.result?.screenBinding && recoveryDiagnosis);
  const smaller = recoveryDiagnosis?.actions.includes('smaller') && recoveryDiagnosis.smaller_factors?.length;
  smallerPreview.hidden = !smaller;
  smallerPreview.disabled = previewBusy || Boolean(operation) || Boolean(activeVersion);
  if(smaller)smallerPreview.textContent=`Try ${Math.max(...recoveryDiagnosis.smaller_factors)}× text`;
  const targetText = entry.result?.adaptation?.text_scale && targetExcerpts.length
    ? `Selected text begins: ${targetExcerpts.join(" · ")}` : "";
  if (targetCue.textContent !== targetText) targetCue.textContent = targetText;
  targetCue.hidden = !targetText;
  if (targetText) preview.setAttribute("aria-describedby", "text-target-cue");
  else preview.removeAttribute("aria-describedby");
  undoPreview.hidden = !activeVersion;
  undoPreview.disabled = previewBusy || Boolean(operation && !operation.correction);
  focusTarget.hidden = !entry.result?.focus;
  clearHighlight.hidden = !entry.result?.locate?.shown;
  clearHighlight.disabled = previewBusy || Boolean(operation);
  const item = lastFound()?.item;
  showAgainButton.hidden = !item || !page || !ozItemMemory.onPage(item, page.url) || grantedOrigin !== siteOrigin
    || clarifying || Boolean(entry.result?.locate?.shown);
  showAgainButton.disabled = previewBusy || Boolean(operation || choosing) || showingAgain || stopping;
  readTarget.hidden = !entry.result?.adaptation?.text_scale;
  retryTask.hidden = !entry.retry || !entry.task;
  readTarget.disabled = retryTask.disabled = previewBusy || Boolean(operation);
  readTarget.disabled ||= !textEligibility?.reading?.eligible;
  retryTask.disabled ||= stopping;
  if(recoveryDiagnosis)readTarget.disabled ||= !recoveryDiagnosis.actions.includes('read');
  focusTarget.disabled = previewBusy || Boolean(operation) || !focusDescription?.name;
  focusTarget.textContent = focusDescription?.name ? `Move focus to ${focusDescription.name}` : "Move focus to the page";
  if (readTarget.hidden) clearReading();
  if (previewStatus.textContent !== previewMessage) previewStatus.textContent = previewMessage;
  previewStatus.toggleAttribute("data-error", previewError);
}

/** Present the server's original browser choices without replacing focused buttons on every render. */
function renderChoices() {
  const clarification = clarificationState(entry.result);
  const choices = clarification?.choices ?? [];
  const quick = clarification?.quick;
  // A later quick question can offer the same items; its view ID makes sure the buttons use that question's view.
  const key = JSON.stringify([clarification?.ticket?.question_id, quick?.view_id, choices]);
  if (key !== choiceRenderKey) {
    choiceRenderKey = key;
    choiceAnswers.replaceChildren(...choices.map((choice) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dir = "auto";
      const title = document.createElement("span");
      title.className = "choice-title";
      title.textContent = choice.label;
      title.lang = /[א-ת]/.test(choice.label) ? "he" : "en";
      if (choice.location) {
        const location = document.createElement("span");
        location.className = "choice-location";
        location.dir = "auto";
        location.textContent = choice.location;
        button.replaceChildren(title, location);
      } else button.replaceChildren(title);
      const answer = choice.location ? `${choice.label} (${choice.location})` : choice.label;
      button.addEventListener("click", () => {
        if (operation || previewBusy || stopping || choosing === entry) return;
        if (quick) chooseQuickItem(quick, choice).catch(console.error);
        else startInspection(answer, false, choice.element_id).catch(console.error);
      });
      return button;
    }));
  }
  choiceAnswers.hidden = choices.length === 0;
  for (const button of choiceAnswers.children) {
    button.disabled = Boolean(operation || previewBusy || stopping || choosing === entry);
  }
}

/** Store a draft and status in order under the active tab's document identity. */
function save() {
  render();
  if (!page) return writes;
  const key = `page:${page.tabId}`;
  const record = { ...entry, documentId: page.documentId, url: page.url };
  writes = writes.catch(console.error).then(() => chrome.storage.session.set({ [key]: record }));
  return writes;
}

/** Ask the local worker about this window and optionally the exact selected document. */
function ask(type, fields = {}) {
  return chrome.runtime.sendMessage({ type, windowId, ...fields });
}

/** Keep the selected browser binding on every subsequent read or effect. */
function screenEffectFields() {
  return entry.result?.screenBinding ? {screenBinding:entry.result.screenBinding,requestId:entry.result.requestId,
    obligations:entry.result.obligations ?? []} : {};
}

/** Follow one explicit page operation until the worker responds or the panel leaves. */
function requestPageEffect(type, page, pageVersion, fields) {
  const port = chrome.runtime.connect({ name: type });
  let cancel;
  return new Promise((resolve, reject) => {
    cancel = () => {
      port.disconnect();
      reject(new Error("The panel closed or changed pages before the action finished."));
    };
    cancelPreviewConnection = cancel;
    port.onMessage.addListener(resolve);
    port.onDisconnect.addListener(() => {
      const detail = chrome.runtime.lastError?.message;
      reject(new Error(detail || "The page connection closed. Check the current page and try again."));
    });
    port.postMessage({ type, windowId, page, pageVersion, ...fields });
  }).finally(() => {
    if (cancelPreviewConnection === cancel) cancelPreviewConnection = undefined;
    port.disconnect();
  });
}

/** Drop in-flight preview feedback when the panel selects a different document. */
function resetPreview() {
  cancelPreviewConnection?.();
  previewTurn++;
  activeVersion = null;
  activeMeasured = false;
  previewBusy = false;
  previewMessage = "";
  previewError = false;
  targetExcerpts = [];
  textEligibility = undefined;
  focusDescription = undefined;
  recoveryDiagnosis = undefined;
  clearReading();
}

/** Show a browser-read sample of what Preview will affect, kept only in this panel. */
async function explainTextTarget() {
  const expected = page;
  const selected = entry.result;
  const adaptation = entry.result?.adaptation;
  const pageVersion = entry.observation;
  if (!expected || !adaptation?.text_scale || !pageVersion) return;
  const sample = await ask("text_target_summary", { page: expected, adaptation, pageVersion, ...screenEffectFields() }).catch(() => null);
  if (closed || !samePage(expected, page) || pageVersion !== entry.observation
    || selected !== entry.result || adaptation.version !== entry.result?.adaptation?.version) return;
  const eligibility = (value) => value && typeof value.eligible === "boolean"
    && (value.eligible || textValue(value.reason));
  textEligibility = eligibility(sample?.preview) && eligibility(sample?.reading) ? sample : {
    preview: { eligible: false, reason: sample?.error || "Chrome could not verify the selected text. Try again." },
    reading: { eligible: false, reason: sample?.error || "Chrome could not verify the selected text. Try again." },
  };
  targetExcerpts = listOf(textValue)(sample?.excerpts) ? sample.excerpts : [];
  const { preview: scaling, reading } = textEligibility;
  entry.result.heading = scaling.eligible ? "Text adaptation ready to preview"
    : reading.eligible ? "Selected text available to read" : "Selected text unavailable";
  entry.result.text = scaling.eligible ? "Select Preview to try larger text. Chrome will check the result; you can undo it afterward."
    : reading.eligible ? "This text can be read in the panel. Chrome cannot enlarge this selection in place."
    : "Chrome could not verify readable text for this selection. Try a new request that names or quotes the text.";
  entry.message = scaling.eligible || reading.eligible ? "Browser checks finished." : "The selected text could not be verified.";
  if (!scaling.eligible) { previewError = true; previewMessage = scaling.reason; }
  if (!scaling.eligible && !reading.eligible) entry.retry = Boolean(entry.task);
  await save().catch(console.error);
}

/** Name the independently checked control before presenting the focus button. */
async function explainFocusTarget() {
  const expected = page;
  const selected = entry.result;
  const pageVersion = entry.observation;
  if (!expected || !selected?.focus || !pageVersion) return;
  const details = await ask("describe_focus_target", { page: expected, pageVersion, ...selected.focus, ...screenEffectFields() }).catch(() => null);
  if (closed || !samePage(expected, page) || pageVersion !== entry.observation || selected !== entry.result) return;
  focusDescription = textValue(details?.name) ? details : undefined;
  if (!focusDescription) {
    previewError = true;
    previewMessage = details?.error || "Chrome could not verify the control. Try the request again.";
    entry.retry = Boolean(entry.task);
  }
  render();
}

/** Return the short word for the kind of item, for the card and the sentence. Input: {kind, role?}. Work: look at
 *  the role first, then at the kind. Output: the word. */
function kindWord(found) {
  const byRole = { button: "Button", link: "Link", textbox: "Text field", searchbox: "Text field", combobox: "List",
    listbox: "List", checkbox: "Checkbox", radio: "Option", tab: "Tab", menuitem: "Menu item", heading: "Heading" };
  const byKind = { heading: "Heading", text: "Text", group: "Section", media: "Picture", control: "Control" };
  return Object.hasOwn(byRole, found.role ?? "") ? byRole[found.role] : byKind[found.kind];
}

/** Input: a found item {label, kind, role?}. Work: quote its name and add its kind. A right-to-left name is isolated,
 *  so that its own punctuation stays with it inside the English sentence. Output: the text. */
function foundName(found) {
  const label = /[\u0590-\u08ff]/.test(found.label) ? `\u2068${found.label}\u2069` : found.label;
  return `“${label}” (${kindWord(found).toLowerCase()})`;
}

/** Build the sentences that say where the found element is and what state its highlight is in. Input:
 *  entry.result.locate, after the page has reported a position. Work: for a covered item nothing is outlined, so only
 *  what to do is said. Output: the sentences. */
function locateText(found) {
  // The same words as BEHIND_DIALOG in visible-map.js.
  if (found.covered) return "It's under the site's message. Close the message, then ask again.";
  const vertical = { top: "near the top of the page", middle: "around the middle of the page", bottom: "near the bottom of the page" };
  const horizontal = { left: "on the left", center: "in the center", right: "on the right" };
  const state = found.shown ? "It is highlighted on the page." : "The highlight is removed.";
  return `${foundName(found)} is ${vertical[found.position.vertical]}, ${horizontal[found.position.horizontal]}. ${state}`;
}

/** Input: a result whose highlight is no longer on its page. Work: say so and drop the remove button. Output: none. */
async function markHighlightRemoved(selected) {
  if (selected !== entry.result || !selected.locate.shown) return;
  selected.locate.shown = false;
  selected.text = locateText(selected.locate);
  await save().catch(console.error);
}

/** Ask the page to highlight the found element, then put the checked result into the entry and save it. Input: none;
 *  reads the current page and entry. Work: the answer is ignored if the panel, page or result changed meanwhile.
 *  Output: none. */
async function showLocated() {
  const expected = page;
  const selected = entry.result;
  const pageVersion = entry.observation;
  if (!expected || !selected?.locate || !pageVersion) return;
  const found = selected.locate;
  const receipt = await ask("locate_target", { page: expected, pageVersion, screenBinding: selected.screenBinding,
    label: found.label, kind: kindWord(found) }).catch(() => null);
  if (closed || !samePage(expected, page) || pageVersion !== entry.observation || selected !== entry.result) return;
  if (receipt?.shown || receipt?.covered) {
    Object.assign(found, { shown: receipt.shown, covered: receipt.covered, position: receipt.position });
    selected.text = locateText(found);
  } else {
    entry.error = true;
    entry.message = receipt?.error || "Chrome could not highlight it. Send the request again.";
    entry.retry = Boolean(entry.task);
    selected.text = `${foundName(found)} was found, but it could not be highlighted.`;
  }
  await save().catch(console.error);
}

/** Discard the locally read text when this result no longer belongs to the panel. */
function clearReading() {
  if (readingView.hidden) return;
  readingView.hidden = true;
  readingContent.replaceChildren();
}

/** Render only inert text and preserve the language and direction of the supplied blocks. */
function openReading(blocks) {
  if (!Array.isArray(blocks) || !blocks.length) throw new Error("There is no selected text to read.");
  const elements = blocks.map(({ text, kind, dir, lang }) => {
    const block = document.createElement(kind === "heading" ? "h3" : "p");
    block.textContent = text;
    block.dir = ["ltr", "rtl"].includes(dir) ? dir : "auto";
    if (lang) block.lang = lang;
    return block;
  });
  readingContent.replaceChildren(...elements);
  readingView.hidden = false;
  readingTitle.focus();
}

/** Carry out one explicit focus or reading selection and report the observed result. */
async function usePageTarget(type) {
  if (closed || !page || operation || previewBusy) return;
  const expected = page;
  const selected = entry.result;
  const pageVersion = entry.observation;
  const focusing = type === "focus_target";
  const fields = focusing ? selected?.focus : { adaptation: selected?.adaptation };
  if (focusing ? !fields || !focusDescription?.name : !fields.adaptation?.text_scale || !textEligibility?.reading?.eligible) return;
  const turn = ++previewTurn;
  previewBusy = true;
  previewError = false;
  previewMessage = focusing ? "Moving focus…" : "Reading the selected text…";
  render();
  try {
    const reply = await requestPageEffect(type, expected, pageVersion, {...fields,...screenEffectFields()});
    if (closed || turn !== previewTurn || !samePage(expected, page)
      || pageVersion !== entry.observation || selected !== entry.result) return;
    if (reply?.error) throw new Error(reply.error);
    if (focusing) {
      if (!textValue(reply?.name)) throw new Error("Chrome could not verify the control.");
      previewMessage = reply.pageHasFocus ? `Focused ${reply.name}.` : `Selected ${reply.name}. Return to the web page to use it.`;
    } else {
      previewMessage = "";
      openReading(reply?.blocks);
    }
  } catch (error) {
    if (closed || turn !== previewTurn || pageVersion !== entry.observation || selected !== entry.result) return;
    previewError = true;
    previewMessage = error.message;
    entry.retry = Boolean(entry.task);
  } finally {
    if (!closed && turn === previewTurn) {
      previewBusy = false;
      render();
    }
  }
}

/** Discover an existing preview when this panel opens or returns to its document. */
async function restorePreview(expected) {
  const turn = previewTurn;
  const state = await ask("preview_status", { page: expected }).catch(() => null);
  if (closed || turn !== previewTurn || !samePage(expected, page) || !(state?.version || state?.error)) return;
  showPreviewState(state, Boolean(expected.textScaleState?.version));
  render();
}

/** Present the measured outcome and keep a local finding for a user-requested revision. */
function showPreviewState(state, measured = false) {
  activeVersion = state.version ?? null;
  activeMeasured = Boolean(activeVersion && (state.verified || state.acceptedWithWarnings || measured));
  previewError = Boolean(state.error || state.cleanupPending || state.acceptedWithWarnings);
  recoveryDiagnosis=state.diagnosis;
  if(recoveryDiagnosis?.actions.includes('refresh'))entry.retry=Boolean(entry.task);
  if(state.receipt&&entry.result)entry.result.executionReceipt=state.receipt;
  if (state.cleanupPending) previewMessage = "Some changes still need cleanup. Select Undo preview.";
  else if (state.error) {
    const recovery = previewCorrections[state.code];
    const original = entry.result?.request;
    const wrappingFailed = state.code === "TEXT_CLIPPED" && entry.result?.adaptation?.text_scale?.wrap;
    if (recovery && original && entry.result.adaptation?.text_scale && !wrappingFailed && !entry.result.screenBinding) {
      entry.previewFeedback = { request: original, prompt: entry.result.prompt, clarifications: entry.result.clarifications,
        report: { code: state.code, message: state.error.slice(0, 400) } };
    }
    if (state.code === "TARGET_CHANGED") entry.retry = Boolean(entry.task);
    const next = recoveryDiagnosis ? (recoveryDiagnosis.actions.includes('smaller')?'Try the offered smaller size or read the selected text.'
      : recoveryDiagnosis.actions.includes('read')?'Read the selected text in the panel or refresh the request.':'Refresh the request after resolving the page condition.')
      : wrappingFailed ? "Read the selected text in the panel or ask to enlarge a smaller area."
      : recovery || (state.code === "TARGET_CHANGED" ? "Select Send to inspect the current text." : "");
    const message = state.code === "TEXT_SIZE_MISMATCH" ? "The page blocked the planned text enlargement." : state.error;
    const restored = recovery && !activeVersion ? " Preview was undone." : "";
    previewMessage = `${message}${restored}${next ? ` ${next}` : ""}`;
  } else if (state.checkingLayout) previewMessage = state.warning || 'Preview is active. Checking the new layout. You can undo it.';
  else if (state.acceptedWithWarnings) previewMessage = state.receipt?.actual.factor
    ? `Text is ${state.receipt.actual.factor}×. It may overlap, be clipped, cover other content, or change the layout. You can undo it.`
    : 'Text change is active, but Chrome could not confirm the requested size. The layout may be affected. You can undo it.';
  else if (state.verified) previewMessage = state.receipt?.outcome==='recovered'
    ? `Smaller preview verified at ${state.receipt.actual.factor}×. The original request was ${state.receipt.expected.factor}×. You can undo it.`
    : "Preview verified. The selected text is larger and fits.";
  else previewMessage = activeVersion ? "Preview is active." : "Preview undone.";
  if (state.effectReceipt && activeVersion) {
    if (entry.result) entry.result.effectReceipt = state.effectReceipt;
    const outcomes = state.effectReceipt.obligations ?? [];
    const lines = outcomes.flatMap(item => {
      const requested = entry.result?.obligations?.find(obligation => obligation.obligation_id === item.obligation_id);
      const label = requested?.source_phrase || 'Selected region';
      return (item.effects ?? []).map(effect => {
        const checked = effect.satisfied + effect.unsatisfied;
        const remaining = effect.unavailable + effect.unknown;
        return `${label}: ${effect.property} — ${effect.satisfied} of ${effect.expected} satisfy the request${remaining ? `; ${remaining} could not be measured` : ''}${!checked && !effect.expected ? '; no matching content was found' : ''}.`;
      });
    });
    if (entry.result && lines.length) entry.result.coverage = [...lines,...(entry.result.effectWarnings || [])].join('\n');
    previewMessage = state.effectReceipt.complete && !entry.result?.effectWarnings?.length ? 'Preview is active. The measured changes satisfy the request.'
      : 'Preview is active. Some requested changes are incomplete or could not be measured. You can undo it.';
  }
}

/** Read a persisted question, including the previous panel's string-only format. */
function clarificationState(previous) {
  const pending = previous?.clarification;
  if (typeof pending !== "string") return pending;
  const homepage = /lead headline and summary on this page, or the body text|לכותרת ולתקציר בעמוד הזה, או לטקסט בגוף הכתבה/i;
  const [original] = pending.split("\n\nUser's clarification: ", 1);
  return { original, answers: [], topic: homepage.test(previous.text) ? "homepage_article" : undefined };
}

/** Preserve a question for the same document while clearing stale previews and request progress. */
function interruptedEntry(draft, message, previous, task = entry.task) {
  return { draft, message, error: true, ...(task ? { task, retry: true } : {}),
    ...(previous?.clarification ? { result: previous } : {}) };
}

/** Apply the checked result or undo the active preview, displaying only current-document feedback. */
async function changePreview(type) {
  if (type === 'preview_undo' && operation?.correction) void cancelInspection();
  if (closed || !page || previewBusy || operation) return;
  const expected = page;
  const recovering = type === "preview_recover";
  const applying = type === "preview_apply" || recovering;
  const adaptation = entry.result?.adaptation;
  const pageVersion = entry.observation;
  if (applying && (!adaptation || (adaptation.text_scale && !textEligibility?.preview?.eligible))) return;
  const factor=recovering&&recoveryDiagnosis?.actions.includes('smaller')?Math.max(...recoveryDiagnosis.smaller_factors):null;
  if(recovering&&!factor)return;
  const turn = ++previewTurn;
  previewBusy = true;
  previewError = false;
  previewMessage = applying ? "Applying preview…" : "Undoing preview…";
  render();
  try {
    const state = applying ? await requestPageEffect(type, expected, pageVersion, { adaptation,...screenEffectFields(),...(recovering?{factor}:{}) }) : await ask(type, { page: expected });
    const latest = await probePage();
    if (closed || turn !== previewTurn) return;
    if (!samePage(expected, latest)) { transitionPage(); return; }
    if (!state || !Object.hasOwn(state, "version")) throw new Error(state?.error || "Chrome could not read the preview state.");
    if (!state.error) delete entry.previewFeedback;
    showPreviewState(state, applying && Boolean(adaptation.text_scale));
    if (applying && latest.observationVersion !== pageVersion) {
      await refresh();
      if (closed || turn !== previewTurn) return;
      if (activeVersion) showPreviewState(state, Boolean(adaptation.text_scale));
    } else if (entry.previewFeedback || entry.retry) await save();
    if (applying && state.effectReceipt?.has_gaps && entry.result?.effectContinuation) {
      // The correction starts after the apply operation has released its button/port state.
      previewBusy = false;
      void correctPreviewEffects(state).catch(console.error);
    }
  } catch (error) {
    if (closed || turn !== previewTurn) return;
    const state = await ask("preview_status", { page: expected }).catch(() => null);
    if (closed || turn !== previewTurn) return;
    if (state && Object.hasOwn(state, "version")) showPreviewState(state, activeMeasured);
    previewError = true;
    previewMessage = error.message;
    if (error.message === inspectionReplaced || error.message === pageChanged) entry.retry = Boolean(entry.task);
  } finally {
    if (!closed && turn === previewTurn) {
      previewBusy = false;
      render();
    }
  }
}

/** Resume measured partial results within the shared budget, keeping Preview and Undo available. */
async function correctPreviewEffects(state) {
  const original = entry;
  const saved = original.result;
  const context = saved?.effectContext;
  const continuation = saved?.effectContinuation;
  if (!context || !continuation || operation || !activeVersion || activeVersion !== saved.adaptation.version
    || (context.correctionCount || 0) >= 5 || (context.processingRemaining ?? REQUEST_TIMEOUT) <= 0) return;
  resetVoice();
  const turn = previewTurn;
  const run = {...context, page, origin:siteOrigin, correction:true, startedAt:Date.now(),
    correctionCount:(context.correctionCount || 0)+1, processingRemaining:context.processingRemaining ?? REQUEST_TIMEOUT,
    text:original.task?.request || entry.draft,
    prompt:original.task?.prompt || entry.draft, clarifications:original.task?.clarifications || [],
    traceId:continuation.request_id, controller:new AbortController(), continuations:new Set(), issued:new Set(),
    screenIds:new Set(context.screenIds), screenVisibleIds:new Set(context.screenVisibleIds || context.screenIds),
    screenAdaptationIds:new Set(context.screenAdaptationIds || context.screenIds)};
  delete saved.effectContinuation; // Each correction consumes its own one-use continuation.
  operation = run;
  const current = () => ownsPage(run) && turn === previewTurn;
  run.timeout = setTimeout(() => {
    if (!current()) return;
    void cancelInspection();
    entry.message = 'The correction took too long. Your current preview is still available.';
    render();
  }, run.processingRemaining);
  entry.message = 'Checking the missing changes. Your current preview and Undo remain available…';
  recordPhase(run, 'effect correction');
  render();
  let switched = false, nextCorrection;
  try {
    const reply = await post(run, `${AGENT_URL}/${continuation.request_id}/effect-receipt`, {
      protocol_version:PROTOCOL, continuation, artifact_version:saved.adaptation.version, receipt:state.effectReceipt,
    });
    if (!current()) return;
    await continueInspection(reply);
    if (!current()) return;
    const replacement = run.replacement;
    if (replacement?.status !== 'complete' || !replacement.adaptation) {
      entry.message = 'Your partial preview remains available. The automatic correction could not complete the remaining changes.';
      return;
    }
    if ((context.seenVersions || [saved.adaptation.version]).includes(replacement.adaptation.version)) {
      entry.message = 'Your current preview remains available; the correction repeated an earlier change.';
      return;
    }
    previewBusy = true;
    previewMessage = 'Applying the corrected preview…';
    render();
    const undone = await ask('preview_undo', {page:run.page});
    if (!current()) return;
    if (!undone || undone.version || undone.error || undone.cleanupPending)
      throw new Error('The current preview could not be fully undone. Undo remains available.');
    switched = true;
    activeVersion = null;
    const next = inspectionEntry(replacement, run);
    const adapted = next.result;
    const applied = await requestPageEffect('preview_apply', run.page, run.identity.page_version, {
      adaptation:adapted.adaptation, screenBinding:adapted.screenBinding, requestId:adapted.requestId,
      obligations:adapted.obligations || [],
    });
    if (!current()) return;
    if (!applied?.version || applied.error || applied.cleanupPending) {
      await ask('preview_undo', {page:run.page});
      if (!current()) return;
      throw new Error(applied?.error || 'The replacement could not be applied.');
    }
    if(adapted.effectContext)
      adapted.effectContext.processingRemaining=Math.max(0,run.processingRemaining-(Date.now()-run.startedAt));
    entry = next;
    showPreviewState(applied, Boolean(adapted.adaptation.text_scale));
    entry.message = applied.effectReceipt?.complete && !adapted.effectWarnings?.length ? 'The requested changes were completed.'
      : 'The corrected preview is active. See the measured results below.';
    switched = false;
    if(applied.effectReceipt?.has_gaps && adapted.effectContinuation) nextCorrection=applied;
  } catch (error) {
    if (!current()) return;
    if (switched) {
      const clean = await ask('preview_status', {page:run.page}).catch(() => null);
      if (!current()) return;
      if (clean && !clean.version && !clean.cleanupPending) {
        const restored = await requestPageEffect('preview_apply', run.page, run.identity.page_version, {
          adaptation:saved.adaptation, screenBinding:saved.screenBinding, requestId:saved.requestId,
          obligations:saved.obligations || [],
        }).catch(failure => ({error:failure.message}));
        if (!current()) return;
        entry = original;
        showPreviewState(restored, Boolean(saved.adaptation.text_scale));
      } else if (clean) showPreviewState(clean);
    }
    entry.message = activeVersion ? 'The automatic correction did not finish. Your current preview and Undo remain available.'
      : `The automatic correction did not finish. ${error.message}`;
  } finally {
    clearTimeout(run.timeout);
    if (operation === run) {
      operation = undefined;
      previewBusy = false;
      recordPhase(run, 'complete');
      render();
      await save().catch(console.error);
    }
  }
  // Re-enter only after releasing this turn; Undo/cancel/new inspection wins over a queued correction.
  if(nextCorrection && !closed && turn===previewTurn && !operation && activeVersion===nextCorrection.version)
    void correctPreviewEffects(nextCorrection).catch(console.error);
}

/** Read the worker's page identity or its user-facing error. */
async function probePage() {
  return (await ask("inspect").catch(() => null)) ?? { error: pageCheckFailed };
}

/** Compare route context independently of fragments used by maps and in-page links. */
function sameRoute(left, right) {
  return typeof left === "string" && typeof right === "string" && left.split("#", 1)[0] === right.split("#", 1)[0];
}

/** Require the same tab and browser document, with an unchanged path and query. */
function samePage(left, right) {
  return Boolean(left && right && left.tabId === right.tabId && left.documentId === right.documentId
    && left.chromeDocumentId === right.chromeDocumentId && sameRoute(left.url, right.url));
}

/** Reject a failed probe or a different document with its corresponding status. */
function requireDocument(expected, latest) {
  if (latest.error) throw new Error(latest.error);
  if (!samePage(expected, latest)) throw new Error(pageChanged);
}

/** Inputs: a found item's description and a page's address. Output: none; throws when that is not the page the item was
 *  found on, which can happen with no new document. */
function requirePlace(item, url) {
  if (!ozItemMemory.onPage(item, url)) throw new Error(pageChanged);
}

/** Check that the run still owns the page and origin displayed in this panel. */
function ownsPage(run) {
  return !closed && operation === run && run.origin === siteOrigin && samePage(run.page, page);
}

/** Input: an origin. Output: Chrome's permission pattern for that site: scheme and host name, with no port. */
function sitePattern(origin) {
  const { protocol, hostname } = new URL(origin);
  return `${protocol}//${hostname}/*`;
}

/** Input: an origin. Output: true when Chrome holds the permission for that site; false when it does not or Chrome
 *  fails to say. */
async function siteAllowed(origin) {
  try {
    return await chrome.permissions.contains({ origins: [sitePattern(origin)] });
  } catch {
    return false;
  }
}

/** Input: an origin. Work: open Chrome's own permission question for that site. It must be called inside a press,
 *  so Chrome is called before any wait. Output: true when the user agreed, false when they said no, null when Chrome
 *  could not ask or is already asking. */
async function askForSite(origin) {
  if (asking) return null;
  asking = true;
  try {
    const answer = chrome.permissions.request({ origins: [sitePattern(origin)] });
    render();
    return await answer;
  } catch {
    return null;
  } finally {
    asking = false;
    render();
  }
}

/** Input: the site of a press on Send. Work: ask Chrome to allow the helper there and keep the answer: an allowed site,
 *  or a "no" with its note for this browser session. A question Chrome could not ask keeps nothing. Must be called
 *  inside the press. Output: none. */
async function allowSite(origin) {
  const agreed = await askForSite(origin);
  if (agreed === false) {
    siteNote = { origin, text: DECLINED_NOTE };
    chrome.storage.session.set({ [`${DECLINED_PREFIX}${origin}`]: true }).catch(console.error);
  } else if (siteNote?.origin === origin) siteNote = undefined; // an earlier "stopped" line is over
  if (siteOrigin !== origin) return;
  if (agreed) allowedOrigin = origin;
  if (agreed === false) siteDeclined = true;
  render();
}

/** Inputs: an earlier page's address, or nothing, and the address a tab is on. Output: true when the tab is on a web
 *  page of another website (origin). A page that is not http or https is no website. */
function otherSite(earlier, address) {
  return Boolean(earlier) && /^https?:\/\//i.test(address) && new URL(address).origin !== new URL(earlier).origin;
}

/** Input: a conversation record or null. Output: the address of its last page, or undefined. */
const lastPage = (record) => record?.turns.at(-1)?.page.url;

/** Input: a page the panel showed. Output: its tab's title; '' when Chrome fails or the tab has moved to another page,
 *  and null when it has moved to another website. */
async function pageTitle(shown) {
  const tab = await chrome.tabs.get(shown.tabId).catch(() => null);
  if (otherSite(shown.url, tab?.url)) return null;
  return sameRoute(tab?.url, shown.url) ? tab.title ?? "" : "";
}

/** Input: the page of the answered request, the request's text, the kind of answer, for a found item its
 *  description, and the count of ended conversations from when the answer was begun (now, when not given). Work: add
 *  the request and the answer the panel shows to that tab's conversation and show its task. Nothing is added when the
 *  panel no longer shows that page, when the tab is on another website, or when a conversation was ended meanwhile. A
 *  storage failure goes to the console and never changes the answer. Output: none. */
async function remember(expected, asked, kind, item, endings = ended) {
  if (closed || !samePage(expected, page)) return;
  const text = entry.result?.text ?? entry.message; // read now: the panel may move on while Chrome is asked
  const again = entry.task?.again; // set when "Show it again" asked this request once more
  const title = await pageTitle(expected);
  if (title === null || endings !== ended) return;
  try {
    const record = await ozConversation.addRequest(expected.tabId,
      { page: { url: expected.url, title }, asked, answer: { kind, text }, ...(item ? { item } : {}),
        ...(again ? { again: { recent: again.recent } } : {}) });
    if (endings !== ended || page?.tabId !== expected.tabId) return;
    conversation = record;
    render();
  } catch (error) {
    console.error(error);
  }
}

/** Input: a tab. Work: forget its conversation, also an answer that is still being added to it. Output: none. */
async function endConversation(tabId) {
  ended++;
  if (page?.tabId === tabId) conversation = null;
  await ozConversation.end(tabId).catch(console.error);
}

/** Input: a press on "Stop helping on this site". Work: nothing while a request, a preview step, a chosen item being
 *  shown, a "Show it again" look or an earlier press is running; until this press is done, nothing else is started.
 *  Clean the page first, because without the access the helper may no longer reach it: undo an active change (and stop
 *  there if that fails) and remove the highlight. Then end the tab's conversation, give up the site's permission and
 *  sharing agreement and empty the panel. Output: none. */
async function stopHelping() {
  const origin = siteOrigin, shown = page, moves = pageMoves;
  // A chosen item or one being looked for would be highlighted after the page was cleaned.
  if (!origin || operation || previewBusy || choosing || showingAgain || stopping) return;
  stopping = true;
  render();
  try {
    if (activeVersion) {
      await changePreview("preview_undo");
      if (activeVersion) return; // the panel already says what to do
    }
    // The conversation is that tab's, so it ends also when the panel has moved on during the press.
    await Promise.all([ask("clear_locate", { page: shown }).catch(() => {}), endConversation(shown.tabId)]);
    await chrome.permissions.remove({ origins: [sitePattern(origin)] });
    // Set before anything else can happen: a page check may already find that the page can no longer be read.
    siteNote = { origin, text: STOPPED_NOTE, moves };
    render();
    await chrome.storage.session.remove(`${GRANT_PREFIX}${origin}`);
    if (closed || siteOrigin !== origin) return;
    // refresh() does not read these again for the same document.
    allowedOrigin = grantedOrigin = undefined;
    entry = { draft: "", message: "" };
    await save();
    await refresh();
  } finally {
    stopping = false;
    render();
  }
}

/** Recheck the page shown on the first click before saving agreement for that exact origin. */
async function grantConsent(run) {
  const latest = await probePage();
  if (!ownsPage(run)) return;
  requireDocument(run.page, latest);
  await chrome.storage.session.set({ [`${GRANT_PREFIX}${run.origin}`]: true }).catch(() => {
    throw new Error("Chrome could not remember sharing permission. Select Allow and send to try again.");
  });
  if (ownsPage(run)) grantedOrigin = run.origin;
}

/** Revoke the local operation and ask the Agent to release its correlated checkpoint. */
async function cancelInspection() {
  const run = operation;
  operation = undefined;
  if (!run) return;
  clearTimeout(run.timeout);
  run.controller.abort();
  if (run.correction) {
    cancelPreviewConnection?.();
    previewBusy = false;
    const canceledTurn = ++previewTurn;
    // Undo/apply may already be queued in Chrome. Reconcile after that work without touching a newer request.
    void ask('preview_status', {page:run.page}).then(state => {
      if (closed || operation || previewTurn !== canceledTurn || !samePage(page,run.page)) return;
      if (state && Object.hasOwn(state,'version')) showPreviewState(state);
      render();
    }).catch(console.error);
  }
  if (run.started) {
    const { request_id, session_id } = run.identity;
    await fetch(`${AGENT_URL}/${request_id}?session_id=${session_id}`, {
      method: "DELETE", credentials: "omit", redirect: "error", keepalive: true,
    }).catch(() => {}); // An unreachable Agent also expires its checkpoint.
  }
}

/** Hide a page whose identity could not be checked. Its saved draft remains in session storage. */
function showUnavailable(error) {
  resetVoice();
  if (operation) void cancelInspection();
  resetPreview();
  page = undefined;
  siteOrigin = undefined;
  grantedOrigin = undefined;
  allowedOrigin = undefined;
  conversation = null;
  entry = { draft: "", message: error, error: true };
  render();
}

/** Input: a site the helper is not allowed on {origin, declined}. Output: the panel's line about it. */
function blockedText({ origin, declined }) {
  return declined ? "The helper cannot see this site." : `The helper is not allowed on ${new URL(origin).host} yet.`;
}

/** Input: the number of a page check that found the page unusable. Work: end the shown tab's conversation when the tab
 *  is on another website, also when its page cannot be read. Output: {tab, record} with the conversation it still has,
 *  or null when a newer check took over. */
async function endOnOtherSite(sequence) {
  const [tab] = await chrome.tabs.query({ active: true, windowId }).catch(() => []);
  const record = tab ? await ozConversation.load(tab.id).catch(() => null) : null;
  if (closed || sequence !== refreshId) return null;
  if (!otherSite(lastPage(record), tab?.url)) return { tab, record };
  await endConversation(tab.id);
  return { tab, record: null };
}

/** Input: the worker's error for a tab it may not read, and the number of this page check. Work: when the tab is on an
 *  http or https site that is not allowed, say so, keep in view a conversation of that website and offer the button.
 *  Any other case shows the error. Output: none. */
async function showNoAccess(error, sequence) {
  const shown = await endOnOtherSite(sequence);
  if (!shown) return;
  const { tab, record } = shown;
  const origin = /^https?:\/\//i.test(tab?.url) ? new URL(tab.url).origin : undefined;
  const blocked = Boolean(origin) && !await siteAllowed(origin);
  // The "no" is read from the session, so it outlasts a page check with another error and a tab switch.
  const key = `${DECLINED_PREFIX}${origin}`;
  const declined = blocked && (await chrome.storage.session.get([key]).catch(() => ({})))[key] === true;
  if (closed || sequence !== refreshId) return;
  if (!blocked) {
    blockedSite = undefined;
    return showUnavailable(error);
  }
  const site = { origin, declined };
  showUnavailable(blockedText(site));
  entry.error = false; // the helper has not been allowed here; nothing failed
  conversation = record;
  blockedSite = site;
  render();
}

/** Input: a failed page check's answer and the number of that check. Work: show why the page cannot be used. Output:
 *  none. */
function showPageError({ error, noAccess }, sequence) {
  if (noAccess) return showNoAccess(error, sequence);
  blockedSite = undefined;
  showUnavailable(error);
  return endOnOtherSite(sequence);
}

/** Drop old observations and restore only the matching document's draft and status. */
async function refresh() {
  const sequence = ++refreshId;
  // Taken before the page is read: only a highlight that was already showing then can be found missing by this read.
  const highlighted = entry.result?.locate?.shown ? entry.result : null;
  let next = await probePage();
  if (closed || sequence !== refreshId) return;
  const previous = page;
  if (samePage(previous, next)) {
    page = next;
    pageLabel.textContent = next.url;
    if (previous.url !== next.url) render(); // the part after "#" changed, which can make it another page to "Show it again"
    // Escape, a press on the page and the page hiding the item all end the same way: the page shows no such highlight.
    if (highlighted && next.highlight !== undefined && next.highlight !== highlighted.screenBinding?.binding_id) {
      await markHighlightRemoved(highlighted);
    }
    const observation = operation?.identity?.page_version ?? entry.observation;
    if (observation && next.observationVersion !== observation) {
      resetVoice();
      void cancelInspection();
      entry = interruptedEntry(entry.draft, inspectionReplaced, entry.result);
      await save().catch(console.error);
    }
    if (activeMeasured && !previewBusy && next.textScaleState) {
      showPreviewState(next.textScaleState, true);
      if (entry.previewFeedback) await save().catch(console.error);
      else render();
    }
    return;
  }
  resetVoice();
  if (previous && (operation || entry.result || entry.pending)) {
    void cancelInspection();
    entry = interruptedEntry(entry.draft, next.error ?? pageChanged, entry.result);
    await save().catch(console.error);
    if (closed || sequence !== refreshId) return;
  }
  if (next.error) return showPageError(next, sequence);
  blockedSite = undefined;
  await writes.catch(console.error);
  const key = `page:${next.tabId}`;
  const focusKey = `focus-result:${next.tabId}`;
  const origin = new URL(next.url).origin;
  const grantKey = `${GRANT_PREFIX}${origin}`;
  const declinedKey = `${DECLINED_PREFIX}${origin}`;
  const grantRevision = grantChanges;
  const records = await chrome.storage.session.get([key, grantKey, focusKey, declinedKey]).catch(() => ({}));
  if (closed || sequence !== refreshId) return;
  if (grantRevision !== grantChanges) return refresh();
  const stored = records[key];
  if (stored?.documentId === next.documentId && stored.result) {
    const latest = await probePage();
    if (closed || sequence !== refreshId) return;
    if (grantRevision !== grantChanges) return refresh();
    if (latest.error) return showPageError(latest, sequence);
    if (!samePage(next, latest)) return refresh();
    next = latest;
  }
  const [allowed, remembered] = await Promise.all([siteAllowed(origin),
    ozConversation.load(next.tabId).catch(() => null)]);
  if (closed || sequence !== refreshId) return;
  if (grantRevision !== grantChanges) return refresh();
  const superseded = operation && !samePage(operation.page, next) ? operation : undefined;
  if (superseded) void cancelInspection();
  resetPreview();
  page = next;
  conversation = remembered;
  if (otherSite(lastPage(remembered), next.url)) void endConversation(next.tabId); // it clears `conversation` too
  siteOrigin = origin;
  allowedOrigin = allowed ? origin : undefined;
  siteDeclined = records[declinedKey] === true;
  grantedOrigin = records[grantKey] === true || allowed ? origin : undefined;
  const storedForDocument = stored?.documentId === next.documentId;
  const draft = storedForDocument ? stored.draft : "";
  // The old run may have saved its draft in this tab's storage slot while the read was pending.
  let restoreDraft = storedForDocument && superseded?.page.tabId === next.tabId;
  if (storedForDocument) {
    const urlChanged = stored.url && !sameRoute(stored.url, next.url);
    const replaced = stored.observation && stored.observation !== next.observationVersion;
    if (urlChanged || (replaced && !stored.result?.clarification)) {
      entry = stored.result || stored.observation || stored.pending
        ? interruptedEntry(draft, urlChanged ? pageChanged : inspectionReplaced, null, stored.task ?? null)
        : stored;
      restoreDraft = true;
    } else if (stored.pending || replaced) {
      entry = interruptedEntry(draft, stored.result?.clarification ? "Continue with Send answer." : interrupted,
        stored.result, stored.task ?? null);
      restoreDraft = true;
    } else entry = stored;
  } else {
    entry = { draft, message: "" };
  }
  const receipt = records[focusKey];
  if (receipt) {
    if (receipt.documentId === next.documentId && sameRoute(receipt.url, next.url)
      && receipt.pageVersion === next.observationVersion && textValue(receipt.message)) {
      entry.message = receipt.message;
      entry.error = receipt.error === true;
      if (entry.error) entry.retry = Boolean(entry.task);
    }
    void chrome.storage.session.remove(focusKey).catch(console.error);
  }
  if (restoreDraft) await save();
  else render();
  void restorePreview(next);
  void explainTextTarget();
  void explainFocusTarget();
}

/** Correlate evidence or a reply with the selected document and this inspection. */
async function requireCurrent(run) {
  if (!ownsPage(run)) return false;
  const latest = await probePage();
  if (!ownsPage(run)) return false;
  requireDocument(run.page, latest);
  if (run.onlyOn) requirePlace(run.onlyOn, latest.url);
  if (latest.observationVersion !== run.identity.page_version) throw new Error(inspectionReplaced);
  page = latest;
  return true;
}

/** Post one inspection message without credentials and read a JSON reply or correlated error. A service error
 *  is thrown with its sentences as the message and its code as `code`. */
async function post(run, url, payload, signal = run.controller.signal) {
  run.started = true;
  const response = await fetch(url, {
    method: "POST", credentials: "omit", redirect: "error", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload), signal,
  });
  if (response.status === 404 || response.status === 405) {
    throw new Error("The Agent no longer serves this inspection route. Restart it from the current project and select Send again.");
  }
  const value = await response.json().catch(() => {
    signal.throwIfAborted(); // Time that ran out while the reply was read is a timeout, not a bad reply.
    throw new Error(invalidReply);
  });
  if (!response.ok) {
    const error = value?.error;
    if (error?.request_id !== run.identity.request_id || !textValue(error.message) || !textValue(error.next_action)) {
      throw new Error(invalidReply);
    }
    throw Object.assign(new Error(`${error.message} ${error.next_action}`), { code: error.code });
  }
  return value;
}

/** Check the live endpoint versions before sending a request or any page evidence. */
async function requireInspectionService(run) {
  const timeout = setTimeout(() => run.controller.abort(), 7_000);
  try {
    const response = await fetch(`${AGENT_ORIGIN}/inspection-capabilities?verified_focus=true`, {
      method: "GET", credentials: "omit", redirect: "error", signal: run.controller.signal,
    }).catch(() => { throw new Error("The local Agent did not answer. Check that it is running and select Send again."); });
    const capabilities = await response.json().catch(() => null);
    if (capabilities?.error?.code === "INCOMPATIBLE_VALIDATION") {
      throw new Error("The Validation service is unavailable or outdated. Start or restart Validation and select Send again.");
    }
    if (!response.ok || capabilities?.protocol_version !== PROTOCOL || capabilities.measured_text_scale !== true
      || capabilities.structured_clarifications !== true) {
      throw new Error("The local Agent serves an older inspection contract. Restart it from the current project and select Send again.");
    }
    if (capabilities.screen_observation_v1 !== true) {
      throw new Error("The local services do not support visible-screen requests yet. Restart the updated services and try again.");
    }
    run.screenMode = capabilities.screen_observation_v1 === true;
    run.verifiedFocus = capabilities.verified_focus === true;
    run.resumableClarifications = capabilities.resumable_clarifications === true;
    run.quickMode = capabilities.quick_requests_v1 === true;
    run.conversationMode = capabilities.conversation_v1 === true;
  } finally {
    clearTimeout(timeout);
  }
}

/** Turn a validated terminal reply into an inert result and a short status. */
function display(reply, run) {
  if (reply.status === "needs_clarification") {
    const key = (value) => value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    if (run.clarifications.length >= MAX_CLARIFICATION_ANSWERS
      || run.clarifications.some(({ question }) => key(question) === key(reply.question))) {
      return { error: true, message: "The Agent could not identify the text from your answers.",
        result: { heading: "Page target unclear", text: "Try a new request that names the heading or section you want to change." } };
    }
    const choices = reply.screen_choices ?? reply.choices ?? [];
    return { message: "",
      result: { heading: "A question for you", text: reply.question,
        clarification: { original: run.prompt, answers: run.clarifications, topic: reply.topic,
          ...(reply.question_id ? { choices, ticket: {
            ...run.identity, question_id: reply.question_id,
            ...(run.screenMode ? { view_id: run.screenView, element_ids: [...run.screenIds],
              adaptation_element_ids: [...(run.screenAdaptationIds ?? run.screenIds)],
              ...(run.screenVisibleIds ? { visible_element_ids: [...run.screenVisibleIds] } : {}) } : {}),
          } } : {}) } } };
  }
  if (reply.status === "context_unavailable") {
    if (reply.recovery === "refresh_page") {
      return { error: true, retry: true, message: "The page details changed while I was checking them.",
        result: { heading: "Page details changed", text: "Select Try again to check the current page with the same request." } };
    }
    // Nothing on the page changed. Say what happened in the request's language, then what the service wrote for the
    // person (reply.hint). A hint in the other language is left out: nothing here translates. The reply's reasons
    // (reply.missing) are for diagnosis and are never shown.
    const hebrew = /[א-ת]/.test(run.prompt), notFound = reply.recovery === "not_found";
    const [missed, failed, again] = hebrew ? ["לא מצאתי את זה בדף הזה.", "לא הצלחתי לעשות את זה.", "אפשר לנסות שוב."]
      : ["I couldn't find it on this page.", "I couldn't do that.", "Try again."];
    const hint = reply.hint && /[א-ת]/.test(reply.hint) === hebrew ? reply.hint : "";
    return { error: true, retry: true,
      message: [notFound ? missed : failed, hint || (notFound ? "" : again)].filter(Boolean).join(" ") };
  }
  const coverage = reply.coverage.pending.length || reply.coverage.unavailable.length
    ? "Some page details remain pending or unavailable." : "";
  if (reply.kind === "locate") {
    const { label, kind, role } = reply.locate;
    return { message: "I found it.", result: { heading: "Found it", text: "Showing it on the page…", coverage,
      locate: { label, kind, role, shown: false } } };
  }
  if (reply.kind === "description") {
    // A screen description shows the lines the browser just checked; the others show the service's text.
    const checked = run.shownDescription, hebrew = reply.description_language === "he";
    const notes = [reply.coverage.pending.length || reply.coverage.unavailable.length
        ? (hebrew ? "לא ניתן היה לבדוק חלקים מסוימים בדף הזה." : "Some parts of this page could not be checked.") : "",
      checked?.leftOut ? (hebrew ? "משהו בדף השתנה בזמן שקראתי אותו, ולכן השמטתי אותו."
        : "Something on the page changed while I was reading it, so I left it out.") : ""];
    return { message: "Agent response ready.", result: { heading: "Page description",
      text: checked?.text ?? reply.description, coverage: notes.filter(Boolean).join("\n") } };
  }
  if (reply.kind === "action") {
    if (reply.focus_target_id) {
      return { message: "I found a matching control.", result: { heading: "Page control", coverage,
        text: "Use the Move focus button to continue on the page.",
        focus: { selector: reply.action.selector, elementId: reply.focus_target_id } } };
    }
    const control = run.controlCandidates?.find(({ selector }) => selector === reply.action.selector);
    return { message: "The Agent identified a page control.", result: { heading: "Page control", coverage,
      text: control ? `Look for ${control.label} on the page, or ask me to move focus to it.`
        : "Ask me to move focus to the control or describe where to find it on the page." } };
  }
  if (reply.adaptation.text_scale) {
    return { message: "Checking the selected text in Chrome…", result: { heading: "Checking selected text",
      text: "Chrome is checking which operations are available for this selection.", adaptation: reply.adaptation, coverage } };
  }
  return { message: "", result: { heading: "Page change ready",
    text: "Select Preview to try this change on the page.", adaptation: reply.adaptation, coverage } };
}

/** Retain only the identity and intent needed to measure and correct a preview, never image bytes. */
function inspectionEntry(reply, run) {
  const next = {draft:entry.draft, task:entry.task, observation:run.identity.page_version, ...display(reply,run)};
  if (next.result && reply.screen_binding) {
    next.result.screenBinding = reply.screen_binding;
    next.result.requestId = run.identity.request_id;
  }
  if (next.result?.adaptation) {
    next.result.request = run.text;
    next.result.prompt = run.prompt;
    next.result.clarifications = run.clarifications;
    next.result.obligations = reply.obligations || [];
    next.result.effectWarnings = reply.effect_warnings || [];
    if (reply.effect_warnings?.length)
      next.result.coverage = [next.result.coverage, ...reply.effect_warnings].filter(Boolean).join('\n');
    if (reply.effect_continuation) {
      next.result.effectContinuation = reply.effect_continuation;
      next.result.effectContext = {identity:run.identity, screenMode:run.screenMode, screenView:run.screenView,
        correctionCount:run.correctionCount || 0,
        seenVersions:[...new Set([...(run.seenVersions || []),reply.adaptation.version])],
        processingRemaining:Math.max(0,(run.processingRemaining ?? REQUEST_TIMEOUT)-(Date.now()-(run.startedAt ?? Date.now()))),
        screenIds:[...(run.screenIds || [])], screenVisibleIds:[...(run.screenVisibleIds || run.screenIds || [])],
        screenAdaptationIds:[...(run.screenAdaptationIds || run.screenIds || [])],
        screenTargetIds:run.screenTargetIds, screenBinding:reply.screen_binding,
        verifiedFocus:run.verifiedFocus, resumableClarifications:run.resumableClarifications};
    }
  }
  return next;
}

/** Validate one reply, collect its exact requested evidence, or display its terminal result. */
async function continueInspection(reply) {
  const run = operation;
  while (run && ownsPage(run)) {
    validateReply(run, reply);
    if (reply.status === "need_screen_targets") {
      const continuation = reply.continuation;
      run.continuations.add(continuation.continuation_id.toLowerCase());
      run.screenTargetIds = reply.target_ids;
      run.screenBinding = undefined; // A new issued selection creates a new exact binding, including scope repairs.
      if (!await requireCurrent(run)) return;
      entry.message = "Checking the selected items on the page…";
      recordPhase(run, "exact target confirmation");
      render();
      const details = await ask("inspection_screen_targets", { page: run.page, pageVersion: continuation.page_version,
        viewId: reply.view_id, targetIds: reply.target_ids, obligations:reply.obligations || [], intent:reply.intent });
      if (!ownsPage(run)) return;
      if (details?.error) throw new Error(details.error);
      if (!validScreenBinding(run, details?.binding) || !details.evidence
        || details.evidence.document_id !== continuation.document_id || details.evidence.page_version !== continuation.page_version) {
        throw new Error("That item changed on the page before I could use it. Send the request again.");
      }
      run.screenBinding = details.binding;
      if (!await requireCurrent(run)) return;
      recordPhase(run, "Agent processing");
      reply = await post(run, `${AGENT_URL}/${continuation.request_id}/screen-targets`, {
        protocol_version: PROTOCOL, continuation, binding: details.binding, regions: details.regions, evidence: details.evidence,
        obligations:reply.obligations || [],
      });
      continue;
    }
    if (reply.status !== "need_context") {
      if (!await requireCurrent(run)) return;
      if (run.correction) { run.replacement = reply; return; }
      if (reply.screen_view_id) {
        const fresh = await ask("inspection_screen_check", { page: run.page, pageVersion: run.identity.page_version,
          viewId: reply.screen_view_id, lines: reply.description_lines });
        if (!ownsPage(run)) return;
        run.shownDescription = Array.isArray(fresh?.items) ? composeDescription(reply, fresh.items) : undefined;
        if (fresh?.error || !run.shownDescription?.text) throw new Error(fresh?.error
          || "The visible page changed before its description was ready. Send the request again.");
      }
      textEligibility = undefined;
      recoveryDiagnosis = undefined;
      entry = inspectionEntry(reply,run);
      if (entry.result?.clarification) {
        if (entry.draft.trim() === run.text) entry.draft = "";
      }
      await save();
      if (entry.result?.adaptation?.text_scale || entry.result?.focus) recordPhase(run, "browser preflight");
      await explainTextTarget();
      await explainFocusTarget();
      if (entry.result?.locate) recordPhase(run, "page highlight");
      await showLocated();
      if (ownsPage(run)) {
        const kind = entry.result?.clarification ? "question" : reply.status !== "complete" ? "unavailable"
          : { locate: "found", description: "description", adaptation: "change", action: "action" }[reply.kind];
        // run.prompt is the first request, also when this answers a question about it.
        // A found item is described from its line in the list taken for this request, when it is there.
        // The line must have the answer's name too: an element can get new text after the list was taken.
        const line = reply.kind === "locate" ? run.listing?.sources.findIndex(({ element_id, label }) =>
          element_id === reply.locate.element_id && label === reply.locate.label) : undefined;
        await remember(run.page, run.prompt, kind,
          line >= 0 ? ozItemMemory.describe(run.listing.items, line + 1, run.page.url) : undefined);
      }
      if (operation === run) {
        recordPhase(run, "complete");
        operation = undefined;
        render();
      }
      return;
    }
    const { continuation, requests } = reply;
    recordPhase(run, "page capture");
    run.continuations.add(continuation.continuation_id.toLowerCase());
    requests.forEach((request) => run.issued.add(inspectionKey(request)));
    if (!await requireCurrent(run)) return;
    entry.message = reply.discovery_scope === "page" ? "Looking beyond the current screen for more context…"
      : reply.discovery_scope === "viewport" ? "Checking more details in the visible area…" : "Collecting selected page details…";
    render();
    const evidence = requests.length ? await ask("inspection_detail", { page: run.page, pageVersion: continuation.page_version, requests })
      : {document_id:continuation.document_id, page_version:continuation.page_version, results:[]};
    if (!ownsPage(run)) return;
    if (evidence?.error) throw new Error(evidence.error);
    if (evidence?.document_id !== continuation.document_id || evidence.page_version !== continuation.page_version
      || !Array.isArray(evidence.results) || evidence.results.length !== requests.length || evidence.results.some((item, index) =>
        item?.document_id !== continuation.document_id || item.page_version !== continuation.page_version
        || !validInspection(item.request) || inspectionKey(item.request) !== inspectionKey(requests[index]))) {
      throw new Error("The collected page details did not match this inspection. Send the request again.");
    }
    if (reply.screen_detail) {
      const detail = await ask('inspection_screen_detail', {page:run.page, pageVersion:continuation.page_version,
        viewId:reply.screen_detail.view_id, bounds:reply.screen_detail.bounds});
      if (!ownsPage(run)) return;
      if (detail?.error) throw new Error(detail.error);
      const image = detail?.image ?? detail;
      if (!image || !textValue(image.data) || !validImageBounds(image.bounds))
        throw new Error('The requested page image could not be captured.');
      evidence.screen_images = [image];
    }
    if (!await requireCurrent(run)) return;
    entry.message = "Waiting for the Agent…";
    recordPhase(run, "Agent processing");
    render();
    reply = await post(run, `${AGENT_URL}/${continuation.request_id}/context`, {
      protocol_version: PROTOCOL, continuation, evidence,
    });
  }
}

/** Inputs: a list from the page and a line number. Output: that line as the panel uses it: the page's own name as
 *  label, the element's kind and role, and the name of its section, when it has one, as location. Names and role are
 *  the ones kept in the browser for showing, not the ones sent to the model. */
function quickItem(listing, n) {
  const { inside } = listing.items[n - 1];
  const { element_id, kind, role, label } = listing.sources[n - 1];
  return { n, element_id, label, kind, ...(role ? { role } : {}),
    ...(inside ? { location: listing.sources[inside - 1].label } : {}) };
}

/** Inputs: a list from the page and the ID of the document it should be of. Output: true when the list is of that
 *  document and has its lines, their sources and the view they came from. */
function usableList(listing, documentId) {
  return Boolean(listing && !listing.error && listing.document_id === documentId && textValue(listing.page_version)
    && textValue(listing.view_id) && Array.isArray(listing.items) && listing.items.length
    && listing.sources?.length === listing.items.length);
}

/** Check a quick reply against the request and the number of lines that were sent. Output: true when usable. */
function validQuickReply(reply, count, run) {
  const line = (n) => Number.isInteger(n) && n >= 1 && n <= count;
  if (reply?.protocol_version !== QUICK_PROTOCOL || reply.request_id !== run.traceId) return false;
  if (reply.status === "found") return line(reply.item);
  if (reply.status === "ask") return textValue(reply.question) && Array.isArray(reply.choices)
    && reply.choices.every(line) && new Set(reply.choices).size >= 2;
  return reply.status === "missing" || reply.status === "other";
}

/** Input: the observation a list came from and one item of it. Work: ask Chrome to confirm that exact element,
 *  then show stage 1's highlight. Nothing is shown if the page changed, a new request or Cancel took over, or the
 *  panel moved on to another entry ("Start new request"), while Chrome was asked. Output: true when the panel still
 *  shows that page and its found item, so there is an answer to remember, else false. Throws the page code's own
 *  sentence when it cannot be confirmed. With `onlyOn` (a description), it also throws when the tab no longer shows
 *  the page that item was found on. */
async function showQuickItem(seen, found, onlyOn) {
  const expected = page, owner = operation, asked = entry;
  const details = await ask("inspection_screen_targets", { page: expected, pageVersion: seen.page_version,
    viewId: seen.view_id, targetIds: [found.element_id], obligations: [], intent: "locate" });
  if (closed || operation !== owner || entry !== asked || !samePage(expected, page)) return false;
  if (details?.error) throw new Error(details.error);
  const binding = details?.binding, target = binding?.targets?.[0];
  if (binding?.document_id !== seen.document_id || binding.page_version !== seen.page_version
    || binding.view_id !== seen.view_id || !textValue(binding.binding_id) || binding.targets?.length !== 1
    || target.element_id !== found.element_id || !textValue(target.selector) || !textValue(target.owner_region_id)) {
    throw new Error("That item changed on the page before I could use it. Send the request again.");
  }
  if (onlyOn) {
    const latest = await probePage();
    if (closed || operation !== owner || entry !== asked) return false;
    requireDocument(expected, latest);
    page = latest;
    requirePlace(onlyOn, latest.url);
  }
  textEligibility = undefined;
  recoveryDiagnosis = undefined;
  // The same entry display() builds for a found item, so showing it is stage 1's code.
  entry = { draft: entry.draft, task: entry.task, observation: seen.page_version, message: "I found it.",
    result: { heading: "Found it", text: "Showing it on the page…", coverage: "", screenBinding: binding,
      locate: { label: found.label, kind: found.kind, ...(found.role ? { role: found.role } : {}), shown: false } } };
  const shown = entry.result;
  await save();
  await showLocated();
  return !closed && samePage(expected, page) && entry.result === shown;
}

/** Input: a quick question's observation and the chosen item. Work: highlight it with no request to the service.
 *  Until that is done the question's buttons wait and the status says the item is being found. A shown item is
 *  remembered as the answer to the first request, unless a conversation ended after the press. A failure is shown and
 *  the question stays, so another choice can be pressed. Output: none. */
async function chooseQuickItem(seen, choice) {
  const selected = entry.result, asked = entry, expected = page, endings = ended;
  choosing = asked;
  render();
  try {
    // A question of a repeated request is answered only on the page of the item that was to be shown again.
    if (await showQuickItem(seen, choice, asked.task?.again?.item)) {
      await remember(expected, selected.clarification.original, "found", choice.item, endings);
    }
  } catch (error) {
    // A request sent meanwhile keeps the same question as its result, so check for it too.
    if (closed || operation || selected !== entry.result) return;
    entry = interruptedEntry(entry.draft, error.message, selected);
    await save();
  } finally {
    // A choice pressed for a later question meanwhile is left waiting.
    if (choosing === asked) choosing = undefined;
    render();
  }
}

/** Input: the run of a new request. Work: send the names of the page's items with the request to the quick route,
 *  then highlight the item it names or show its question. No picture is taken.
 *  Output: true when the caller must stop (the request was answered, or the run no longer owns the page); false when
 *  nothing was answered: the run is as if this had not been tried, except that `quickTried` says why. */
async function tryQuick(run) {
  /** Input: why the quick answer is not used. Work: note it on the run and clear what else this attempt put there,
   *  because the quick route keeps nothing on the service. Output: false. */
  function giveUp(reason) {
    console.info("oz-inspection", JSON.stringify({ request_id: run.traceId, stage: "quick answer",
      outcome: "fallback", reason }));
    Object.assign(run, { identity: undefined, started: false, quickTried: reason });
    return false;
  }

  /** Input: none. Work: end the run after its answer is shown, unless something else took over. Output: true. */
  function finish() {
    if (operation === run) {
      recordPhase(run, "complete");
      operation = undefined;
      render();
    }
    return true;
  }

  entry.message = "Looking at the page…";
  recordPhase(run, "list capture");
  render();
  const listing = await ask("inspection_items", { page: run.page, query: run.prompt });
  if (!ownsPage(run)) return true;
  // The worker's error can be raw code text, so it is not shown: the full request runs and reports what it finds.
  if (listing?.error) return giveUp("list error");
  if (!usableList(listing, run.page.documentId) || !uuid(listing.sessionId)) return giveUp("unusable list");
  run.listing = listing; // a found item is described from its line here, also when the full request finds it
  if (listing.items.length > QUICK_LINES) return giveUp("long list");
  run.identity = { request_id: run.traceId, session_id: listing.sessionId, document_id: listing.document_id,
    page_version: listing.page_version };
  refreshId++; // Ignore a polling check begun before the new observation was recorded.
  if (!await requireCurrent(run)) return true;

  entry.message = "Finding it…";
  recordPhase(run, "quick answer");
  render();
  let reply;
  try {
    // Only the items leave the browser; the element IDs and the rest of the list stay here.
    reply = await post(run, QUICK_URL, { protocol_version: QUICK_PROTOCOL, request_id: run.traceId,
      session_id: listing.sessionId, text: run.prompt, items: listing.items, clarifications: run.clarifications,
      ...(run.recent ? { recent: run.recent } : {}) },
    AbortSignal.any([run.controller.signal, AbortSignal.timeout(QUICK_WAIT)]));
  } catch (error) {
    if (error.name === "TimeoutError" && !run.controller.signal.aborted) return giveUp("slow");
    if (["INVALID_MODEL_OUTPUT", "REQUEST_TIMEOUT"].includes(error.code)) return giveUp("service");
    throw error;
  }
  if (!validQuickReply(reply, listing.items.length, run)) return giveUp("invalid");
  if (reply.status === "missing" || reply.status === "other") {
    // For "Show it again" this is the last word, so it must still be about the page shown.
    if (run.quickOnly && !await requireCurrent(run)) return true;
    return giveUp(reply.status);
  }
  if (reply.status === "found") {
    if (!await requireCurrent(run)) return true;
    recordPhase(run, "page highlight");
    if (await showQuickItem(listing, quickItem(listing, reply.item), run.onlyOn)) {
      await remember(run.page, run.prompt, "found", ozItemMemory.describe(listing.items, reply.item, run.page.url));
    }
    return finish();
  }
  if (run.clarifications.length >= MAX_CLARIFICATION_ANSWERS) return giveUp("questions");
  // Each choice keeps its description, for when it is pressed: the list is not kept with the question.
  const choices = reply.choices.map((n) => ({ ...quickItem(listing, n),
    item: ozItemMemory.describe(listing.items, n, run.page.url) }));
  // Two buttons that read the same cannot be chosen between; the full request shows where each item is.
  if (new Set(choices.map(({ label, location }) => JSON.stringify([label, location]))).size !== choices.length) {
    return giveUp("same buttons");
  }
  if (!await requireCurrent(run)) return true;
  const { document_id, page_version, view_id } = listing;
  entry = { draft: entry.draft, task: entry.task, observation: page_version, message: "",
    result: { heading: "A question for you", text: reply.question, clarification: { original: run.prompt,
      answers: run.clarifications, choices, quick: { document_id, page_version, view_id } } } };
  if (entry.draft.trim() === run.text) entry.draft = "";
  await save();
  if (ownsPage(run)) await remember(run.page, run.prompt, "question");
  return finish();
}

/** Input: the run of a "Show it again" request that the quick attempt did not answer. Work: stop here, with no full
 *  request. Only a "missing" or "other" answer is a search that found nothing: it is worded as the full request words
 *  it and added to the conversation. After anything else the page was not searched to the end. Output: none. */
async function endShowAgain(run) {
  const searched = run.quickTried === "missing" || run.quickTried === "other";
  entry = searched
    ? { draft: entry.draft, task: entry.task, ...display({ status: "context_unavailable", recovery: "not_found" }, run) }
    : interruptedEntry(entry.draft, NOT_SHOWN);
  await save().catch(console.error);
  if (searched && ownsPage(run)) await remember(run.page, run.prompt, "unavailable");
  if (operation !== run) return;
  recordPhase(run, "complete");
  operation = undefined;
  render();
}

/** Output: the last turn of the conversation whose answer was a found item, or undefined. */
function lastFound() {
  return conversation?.turns.findLast((turn) => turn.answer?.kind === "found");
}

/** Input: a press on "Show it again", which is about the last found item and is offered only on its page. Work: take a
 *  fresh list of the page and, when fixed code is sure which line the item is, highlight it with no request to the
 *  service; otherwise ask that turn's question again as one quick request, with only what was said before it was first
 *  asked. Nothing is highlighted or sent when the tab has moved to another page meanwhile. A request, another entry or
 *  another document that comes meanwhile takes over. Output: none. */
async function showAgain() {
  if (showAgainButton.hidden || showAgainButton.disabled) return;
  const turn = lastFound(), expected = page;
  const { item } = turn;
  // What was said before the request was first asked, so that a follow-up is understood as it was then. A turn of a
  // repeated request keeps it; other turns have it in the conversation. Read before this press adds to it.
  const repeat = { item, recent: turn.again?.recent ?? ozConversation.recent(ozConversation.before(conversation, turn)) };
  showingAgain = true;
  // No observation: the page check would take the new list for a newer inspection that replaced this entry's.
  const asked = entry = { draft: entry.draft, message: "Looking at the page…", pending: true };
  const overtaken = () => closed || Boolean(operation) || entry !== asked || !samePage(expected, page);
  try {
    await save();
    if (overtaken()) return;
    // The name goes as the query: on a very large page, what matches it is listed first.
    const listing = await ask("inspection_items", { page: expected, query: item.name }).catch(() => null);
    refreshId++; // Ignore a polling check begun before the new observation was recorded.
    if (overtaken()) return;
    const n = usableList(listing, expected.documentId) ? ozItemMemory.findAgain(listing.items, item) : null;
    if (!n) return startInspection(turn.asked, false, undefined, repeat);
    await showQuickItem(listing, quickItem(listing, n), item);
  } catch (error) {
    if (overtaken()) return;
    entry = { draft: entry.draft, message: error.message, error: true };
    await save();
  } finally {
    showingAgain = false;
    render();
  }
}

/** Emit safe stage timings locally; omit page addresses, selected text and user answers. */
function recordPhase(run, next) {
  const now = Date.now();
  if (run.stage) console.info("oz-inspection", JSON.stringify({ request_id: run.traceId, stage: run.stage,
    duration_ms: now - run.stageStarted, outcome: next === "failed" ? "failed" : "finished" }));
  run.stage = next;
  run.stageStarted = now;
}

/** Start a request from the send button, recording first-time site agreement before capture. `repeat` {item, recent} is
 *  given by "Show it again": only that conversation is sent, and nothing is sent or shown away from the item's page.
 *  Both also hold for what follows that request: "Try again" and an answer to its question. The same words typed and
 *  sent keep them only on the item's page; elsewhere they are a new request. The press itself, and "Try again" of it,
 *  send only the quick request; a reply the user types to its question is their own request. */
async function startInspection(text, retrying = false, choiceId, repeat) {
  if (closed || !page || !siteOrigin || previewBusy || stopping || operation?.text === text) return;
  resetVoice();
  previewMessage = activeVersion ? "A preview is active on this page." : "";
  previewError = false;
  const needsConsent = grantedOrigin !== siteOrigin;
  const feedback = entry.previewFeedback?.request === text ? entry.previewFeedback : undefined;
  const held = entry.task?.again?.item; // the page a repeated request stays on
  const retry = entry.task?.request === text && (retrying || (entry.retry && (!held || ozItemMemory.onPage(held, page.url))))
    ? entry.task : undefined;
  const previous = entry.result;
  const clarification = retry ? undefined : clarificationState(previous);
  const prompt = retry?.prompt ?? clarification?.original ?? feedback?.prompt ?? text;
  const clarifications = retry?.clarifications ?? (clarification ? [...clarification.answers, {
    question: previous.text, answer: text, ...(clarification.topic ? { topic: clarification.topic } : {}),
  }] : feedback?.clarifications ?? []);
  const again = repeat ?? (retry ?? (clarification ? entry.task : undefined))?.again;
  const quickOnly = Boolean(repeat || (retrying && retry?.quickOnly));
  void cancelInspection();
  const run = { page, origin: siteOrigin, text, prompt, clarifications, startedAt:Date.now(), traceId: clarification?.ticket?.request_id ?? crypto.randomUUID(),
    controller: new AbortController(), continuations: new Set(), issued: new Set(), onlyOn: again?.item, quickOnly };
  operation = run;
  recordPhase(run, "service checks");
  run.timeout = setTimeout(() => {
    if (!ownsPage(run)) return;
    const stage = run.stage;
    recordPhase(run, "failed");
    void cancelInspection();
    entry = interruptedEntry(entry.draft, `The request took too long during ${stage}. Select Send again to retry.`, previous);
    save().catch(console.error);
  }, REQUEST_TIMEOUT);
  clearReading();
  targetExcerpts = [];
  textEligibility = undefined;
  focusDescription = undefined;
  entry = { draft: input.value, task: { request: text, prompt, clarifications, ...(again ? { again } : {}),
      ...(quickOnly ? { quickOnly } : {}) },
    message: "Checking the local services…", pending: true,
    ...(clarification ? { result: previous } : {}) };
  try {
    await save().catch(() => { throw new Error("Chrome could not save the request in this session. Try again."); });
    if (!ownsPage(run)) return;
    await requireInspectionService(run);
    if (!ownsPage(run)) return;
    if (needsConsent) {
      recordPhase(run, "sharing permission");
      entry.message = "Saving sharing permission…";
      render();
      await grantConsent(run);
      if (!ownsPage(run)) return;
    }
    if (clarification?.ticket) {
      const ticket = clarification.ticket;
      if (ticket.view_id) {
        if (!run.screenMode) throw new Error("The Agent no longer supports this screen question. Start a new request.");
        run.screenView = ticket.view_id;
        run.screenIds = new Set(ticket.element_ids);
        run.screenAdaptationIds = new Set(ticket.adaptation_element_ids ?? ticket.element_ids);
        if (ticket.visible_element_ids) run.screenVisibleIds = new Set(ticket.visible_element_ids);
      }
      run.identity = Object.fromEntries(["request_id", "session_id", "document_id", "page_version"].map((key) => [key, ticket[key]]));
      if (!run.resumableClarifications) throw new Error("The Agent no longer supports this question. Start a new request.");
      if (!await requireCurrent(run)) return;
      entry.message = "Checking your choice against the original page…";
      recordPhase(run, "clarification");
      render();
      const reply = await post(run, `${AGENT_URL}/${ticket.request_id}/answer`, {
        session_id: ticket.session_id, document_id: ticket.document_id, page_version: ticket.page_version,
        question_id: ticket.question_id, answer: text, ...(choiceId ? { choice_id: choiceId } : {}),
      });
      if (ownsPage(run)) await continueInspection(reply);
      return;
    }
    if (previous?.clarification?.quick) {
      // Looking at the page again ends the view a quick question's buttons point into. The question stays, without
      // them, and is answered by typing; it is saved first, in case the panel closes during the look.
      delete previous.clarification.choices;
      delete previous.clarification.quick;
      await save();
      if (!ownsPage(run)) return;
    }
    if (run.conversationMode && conversation) {
      // The page is noted when the person asks something, not while they only browse: its title is settled by now,
      // and pages they never asked about are not kept.
      const title = await pageTitle(run.page);
      // The tab can be on another website before the page check has seen it: that conversation ends and is not sent.
      const record = title === null ? await endConversation(run.page.tabId).then(() => null)
        : await ozConversation.addPage(run.page.tabId, { url: run.page.url, title })
          .catch((error) => { console.error(error); return conversation; });
      if (!ownsPage(run)) return;
      conversation = record;
      const recent = record ? again?.recent ?? ozConversation.recent(record) : [];
      if (recent.length) run.recent = recent;
    }
    if (run.quickMode && !feedback && await tryQuick(run)) return;
    if (!ownsPage(run)) return;
    if (run.quickOnly) return await endShowAgain(run);
    entry.message = run.quickTried ? "Looking more closely…" : "Mapping the current page…";
    recordPhase(run, "page capture");
    render();
    const mapped = await ask("inspection_screen", { page: run.page, query: prompt });
    if (!ownsPage(run)) return;
    if (mapped.error) throw new Error(mapped.error);
    const { overview, sessionId, screen_observation } = mapped;
    if (run.screenMode) {
      if (!screen_observation || screen_observation.document_id !== overview?.document_id
        || screen_observation.page_version !== overview.page_version || !textValue(screen_observation.view_id)
        || !Array.isArray(screen_observation.elements) || !textValue(screen_observation.image?.data)) {
        throw new Error("Chrome could not capture a consistent visible screen. Refresh the request.");
      }
      run.screenView = screen_observation.view_id;
      // The browser issues rendered targets even when viewport paint covers them.
      run.screenAdaptationIds = new Set(screen_observation.elements.map(item => item.element_id));
      run.screenIds = new Set(screen_observation.elements.filter(item => ["visible", "partial"].includes(item.visibility)).map(item => item.element_id));
      run.screenVisibleIds = new Set(screen_observation.elements.filter(item => item.in_viewport !== false
        && ['visible','partial'].includes(item.visibility)).map(item => item.element_id));
    }
    if (overview?.document_id !== run.page.documentId || !sameRoute(overview.url, run.page.url)
      || !textValue(overview.page_version) || !uuid(sessionId)) {
      throw new Error(pageChanged);
    }
    run.identity = { request_id: run.traceId, session_id: sessionId,
      document_id: overview.document_id, page_version: overview.page_version };
    refreshId++; // Ignore a polling check begun before the new observation was recorded.
    if (!await requireCurrent(run)) return;
    entry.message = "Waiting for the Agent…";
    recordPhase(run, "Agent planning");
    render();
    const compatibleOverview = { ...overview };
    run.controlCandidates = overview.control_candidates;
    if (!run.verifiedFocus) delete compatibleOverview.control_candidates;
    else if (!run.resumableClarifications && compatibleOverview.control_candidates) {
      compatibleOverview.control_candidates = compatibleOverview.control_candidates.map(({ location, ...candidate }) => candidate);
    }
    const reply = await post(run, AGENT_URL, { protocol_version: PROTOCOL,
      request_id: run.identity.request_id, session_id: sessionId, text: prompt, instructions: [], overview: compatibleOverview,
      structured_clarifications: true, clarifications,
      ...(run.screenMode ? { screen_observation } : {}),
      ...(run.recent ? { recent: run.recent } : {}),
      ...(run.verifiedFocus ? { verified_focus: true } : {}),
      ...(run.resumableClarifications ? { resumable_clarifications: true } : {}),
      ...(feedback ? { preview_feedback: feedback.report } : {}) });
    if (ownsPage(run)) await continueInspection(reply);
  } catch (error) {
    if (!ownsPage(run)) return;
    recordPhase(run, "failed");
    if (run.identity) {
      try {
        if (!await requireCurrent(run)) return;
      } catch (currentError) {
        error = currentError;
      }
      if (!ownsPage(run)) return;
    }
    void cancelInspection();
    const message = error instanceof TypeError && run.started
      ? "The local Agent could not be reached. Check that it is running and retry."
      : error.message;
    entry = interruptedEntry(entry.draft, message, previous);
    await save().catch(console.error);
    await refresh();
  } finally {
    clearTimeout(run.timeout);
  }
}

/** Preserve the latest draft without changing which text an in-flight request used. */
input.addEventListener("input", () => {
  entry.draft = input.value;
  save().catch(console.error);
});

voiceLanguage.addEventListener("change", () => {
  chosenVoiceLanguage = voiceLanguage.value;
  resetVoice();
  renderVoice();
});
startMicrophone.addEventListener("click", () => {
  if (startMicrophone.hidden || startMicrophone.disabled) return;
  voiceMode = "microphone";
  voice.startDictation(voiceLanguage.value);
});
stopMicrophone.addEventListener("click", () => voice?.stopDictation());
setupMicrophone.addEventListener("click", async () => {
  if (setupMicrophone.hidden || setupMicrophone.disabled) return;
  try {
    await chrome.tabs.create({ url: chrome.runtime.getURL("microphone.html"), windowId });
  } catch {
    voiceState = { ...voiceState, message: "Chrome could not open microphone setup. Select Set up microphone to try again." };
    renderVoice();
  }
});
readAloud.addEventListener("click", () => {
  if (readAloud.hidden || readAloud.disabled) return;
  voiceMode = "playback";
  const choices = (clarificationState(entry.result)?.choices ?? []).map(({ label, location }) =>
    location ? `${label}. ${location}.` : `${label}.`);
  if (!homepageAnswers.hidden) choices.push(answerHomepage.textContent, answerStory.textContent);
  void voice.speak([replyText, ...choices].join("\n"), voiceLanguage.value);
});
stopReading.addEventListener("click", () => voice?.stopPlayback());

preview.addEventListener("click", () => changePreview("preview_apply").catch(console.error));
smallerPreview.addEventListener("click", () => changePreview("preview_recover").catch(console.error));
undoPreview.addEventListener("click", () => changePreview("preview_undo").catch(console.error));
focusTarget.addEventListener("click", () => usePageTarget("focus_target").catch(console.error));
readTarget.addEventListener("click", () => usePageTarget("read_target").catch(console.error));
clearHighlight.addEventListener("click", async () => {
  const selected = entry.result;
  if (!selected?.locate?.shown || operation || previewBusy) return;
  const receipt = await ask("clear_locate", { page }).catch(() => null);
  if (receipt?.shown === false) return markHighlightRemoved(selected);
  // Not confirmed. A page that is gone takes its result with it, and one that no longer shows the highlight marks it.
  await refresh();
  if (selected !== entry.result || !selected.locate.shown) return;
  Object.assign(entry, { error: true, message: "I couldn't remove the highlight. Press Escape on the page." });
  await save().catch(console.error);
});
showAgainButton.addEventListener("click", () => showAgain().catch(console.error));
retryTask.addEventListener("click", () => {
  if (!entry.retry || !entry.task || operation || previewBusy || stopping) return;
  input.value = entry.task.request;
  startInspection(entry.task.request, true).catch(console.error);
});
cancelRequest.addEventListener("click", () => {
  if (!operation) return;
  void cancelInspection();
  entry = interruptedEntry(entry.draft, "Request canceled.", entry.result);
  save().catch(console.error);
  input.focus();
});
closeReadingButton.addEventListener("click", () => {
  clearReading();
  readTarget.focus();
});

/** Adjust the reading view without modifying the website or the user's browser zoom. */
function changeReadingSize(change) {
  readingSize = Math.max(1, Math.min(2, readingSize + change));
  readingContent.style.setProperty("--reading-size", `${readingSize}rem`);
  smallerReadingText.disabled = readingSize <= 1;
  largerReadingText.disabled = readingSize >= 2;
}
smallerReadingText.addEventListener("click", () => changeReadingSize(-0.25));
largerReadingText.addEventListener("click", () => changeReadingSize(0.25));
for (const button of [answerHomepage, answerStory]) {
  button.addEventListener("click", () => {
    if (homepageAnswers.hidden || operation || previewBusy || stopping) return;
    input.value = button.textContent;
    startInspection(button.textContent).catch(console.error);
  });
}
stopSite.addEventListener("click", () => stopHelping().catch(console.error));

/** Input: a press on "Allow on this site". Work: ask Chrome to allow the helper on the tab's site,
 *  before any wait. A "no" is kept for this browser session, as on Send; an agreement ends an earlier one. Agreed: read
 *  the page. Refused: say so. Output: none. */
continueHere.addEventListener("click", async () => {
  if (!blockedSite || asking) return;
  const { origin } = blockedSite;
  const agreed = await askForSite(origin);
  if (agreed === null) return;
  const key = `${DECLINED_PREFIX}${origin}`;
  await (agreed ? chrome.storage.session.remove(key) : chrome.storage.session.set({ [key]: true })).catch(console.error);
  if (closed) return;
  if (siteOrigin === origin) siteDeclined = !agreed;
  if (agreed) {
    if (siteNote?.origin === origin) siteNote = undefined; // an earlier line about this site is over
    blockedSite = undefined;
    await refresh();
  } else if (blockedSite?.origin === origin) {
    blockedSite.declined = true;
    entry.message = blockedText(blockedSite);
    render();
  }
});
newRequest.addEventListener("click", () => {
  if (!page || !(entry.result?.clarification || conversation) || operation || previewBusy) return;
  resetVoice();
  entry = { draft: "", message: "" };
  void endConversation(page.tabId);
  ask("clear_locate", { page }).catch(() => {});
  save().catch(console.error);
  input.focus();
});

/** Input: a press on Send. Work: the first time on a site, ask Chrome to allow the helper there; whatever the answer,
 *  treat the press as the sharing agreement and start the request with the text that was there. Output: none. */
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (closed || !page || !siteOrigin) return;
  const text = input.value.trim();
  if (!text) {
    entry = { ...entry, message: "Enter a request before sending.", error: true };
    render();
    input.focus();
    return;
  }
  if (asking || stopping) return; // a second question would open over the first; Stop takes the site away
  if (allowedOrigin !== siteOrigin && !siteDeclined) {
    const origin = siteOrigin;
    await allowSite(origin); // no wait before this: Chrome asks only during the press
    if (closed || siteOrigin !== origin) return;
  }
  startInspection(text).catch(console.error);
});

/** Check the active document after browser events and during ongoing work. */
function checkPage() {
  if (closed || windowId === undefined || polling) return;
  polling = true;
  lastCheck = Date.now();
  refresh().catch(console.error).finally(() => { polling = false; });
}

/** Invalidate the prior page immediately on navigation or a tab switch. */
function transitionPage() {
  refreshId++;
  resetVoice();
  resetPreview();
  if (operation || entry.result || entry.pending) {
    void cancelInspection();
    entry = interruptedEntry(entry.draft, pageChanged, entry.result);
    save().catch(console.error);
  }
  page = undefined;
  siteOrigin = undefined;
  grantedOrigin = undefined;
  allowedOrigin = undefined;
  blockedSite = undefined;
  conversation = null;
  entry = { draft: "", message: checking };
  render();
  refresh().catch(console.error);
}

chrome.tabs.onActivated.addListener((info) => {
  if (closed || info.windowId !== windowId) return;
  pageMoves++;
  transitionPage();
});
chrome.tabs.onUpdated.addListener((_tabId, change, tab) => {
  if (closed || tab.windowId !== windowId || !tab.active) return;
  if (change.status === "loading") {
    pageMoves++;
    render();
  }
  if (change.url && page && !sameRoute(change.url, page.url)) transitionPage();
  else if (change.url) refresh().catch(console.error);
  else if (change.status) {
    if (change.status === "loading") {
      resetVoice();
      renderVoice();
    }
    checkPage();
  }
});
/** Reflect grants made in other panels without letting older storage reads override them. */
chrome.storage.onChanged.addListener((changes, area) => {
  if (closed || area !== "session" || !Object.keys(changes).some((key) => key.startsWith(GRANT_PREFIX))) return;
  grantChanges++;
  const local = changes[`${GRANT_PREFIX}${siteOrigin}`];
  if (local) {
    grantedOrigin = local.newValue === true ? siteOrigin : undefined;
    render();
  }
});
window.addEventListener("pagehide", () => {
  closed = true;
  voice?.dispose();
  cancelPreviewConnection?.();
  refreshId++;
  void cancelInspection();
});
window.addEventListener("pageshow", (event) => {
  if (!event.persisted) return;
  closed = false;
  voice = createVoice();
  transitionPage();
});

chrome.windows.getCurrent().then((window) => {
  windowId = window.id;
  checkPage();
  setInterval(() => {
    if (operation || entry.result || Date.now() - lastCheck >= 3_000) checkPage();
  }, 700);
}).catch(console.error);
