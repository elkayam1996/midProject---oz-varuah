// Coordinates page inspection, asset capture and reversible previews for the side panel.
importScripts("vendor/acorn.js", "preview.js", "screen-capture.js");
const CAPTURE_TIMEOUT = 15_000;
const AGENT_ORIGIN = "http://127.0.0.1:8005";
const changed = "The page or active tab changed during capture. Review the current page and send again.";
const inspectionReplaced = "A newer inspection replaced this request. Send again to continue.";
let session;

/** Clear the stored automatic toolbar behavior so action clicks grant activeTab access. */
function configurePanel() {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false }).catch(console.error);
}

chrome.runtime.onInstalled.addListener(configurePanel);
chrome.runtime.onStartup.addListener(configurePanel);
chrome.action.onClicked.addListener((tab) => {
  // Open the clicked tab's panel within the toolbar gesture.
  chrome.sidePanel.open({ windowId: tab.windowId }).catch(console.error);
});
chrome.tabs.onRemoved.addListener((tabId) => {
  chrome.storage.session.remove([`page:${tabId}`, `focus-result:${tabId}`, `conversation:${tabId}`])
    .catch(console.error);
});

const pageEffectTypes = new Set(["preview_apply", "preview_recover", "focus_target", "read_target"]);

/** Accept one page operation from the panel and follow the initiating click's lifetime. */
chrome.runtime.onConnect.addListener((port) => {
  if (!pageEffectTypes.has(port.name)) return;
  if (port.sender?.id !== chrome.runtime.id || port.sender.url !== chrome.runtime.getURL("panel.html")) {
    port.disconnect();
    return;
  }
  let connected = true;
  let received = false;
  let pendingWork;
  port.onDisconnect.addListener(() => { connected = false; pendingWork?.cancel?.(); });
  port.onMessage.addListener(async (message) => {
    if (received || !connected) return;
    received = true;
    let result;
    try {
      if (message?.type !== port.name || !Number.isInteger(message.windowId)) {
        throw new Error("The panel sent an invalid page request.");
      }
      pendingWork = queuePageWork(message, () => connected);
      result = await pendingWork;
    } catch (error) {
      result = { error: error.message };
    }
    if (connected) {
      try { port.postMessage(result); } catch { /* The panel left before Chrome delivered its disconnect. */ }
      port.disconnect();
    }
  });
});

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return false;
  if (message?.type === "acquire_inspection_css") {
    const { page_version, stylesheet_ids } = message;
    if (sender.frameId !== 0 || sender.documentLifecycle !== "active" || !sender.documentId
      || !Number.isInteger(sender.tab?.id) || typeof page_version !== "string"
      || !Array.isArray(stylesheet_ids) || !stylesheet_ids.length
      || stylesheet_ids.some((id) => typeof id !== "string" || !id.startsWith(`${page_version}:sheet:`))
      || new Set(stylesheet_ids).size !== stylesheet_ids.length) return false;
    acquireInspectionCss(sender, page_version, stylesheet_ids).then(reply, () => reply({ sources: [] }));
    return true;
  }
  if (sender.url !== chrome.runtime.getURL("panel.html")
    || !Number.isInteger(message?.windowId)) return false;
  const { type, windowId, page, pageVersion, requests } = message;
  let work;
  if (type === "inspect") work = inspect(windowId);
  else if (["inspection_overview", "inspection_screen", "inspection_items", "inspection_screen_targets", "inspection_screen_detail", "inspection_screen_check", "preview_undo", "preview_status", "text_target_summary", "describe_focus_target",
    "locate_target", "clear_locate"].includes(type)) {
    work = queuePageWork(message);
  }
  else if (type === "inspection_detail" && typeof pageVersion === "string"
    && Array.isArray(requests) && requests.length) work = collectInspection(windowId, page, pageVersion, requests);
  else return false;
  // Of an error's marks only this one is passed on: the panel reacts to any other code in a reply.
  work.then(reply, (error) => reply({ error: error.message, ...(error.noAccess ? { noAccess: true } : {}) }));
  return true;
});

/** Read or create the UUID shared by requests in the current browser session. */
function sessionId() {
  session ??= chrome.storage.session.get("sessionId").then(async ({ sessionId: existing }) => {
    if (existing) return existing;
    const id = crypto.randomUUID();
    await chrome.storage.session.set({ sessionId: id });
    return id;
  }).catch((error) => {
    session = undefined;
    throw error;
  });
  return session;
}

/** Given a window ID, return its selected tab, if it exists. */
async function activeTab(windowId) {
  const [tab] = await chrome.tabs.query({ active: true, windowId });
  return tab;
}

/** Given a string, return a credential-free HTTP(S) URL or throw a capture error. */
function httpUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error("A page source does not have a valid URL. Try another page.");
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("A page source is not a supported HTTP or HTTPS URL. Try another page.");
  }
  return url;
}

/** Given a window ID, read the active top document's identity and revision without capturing it. The error for a tab
 *  Chrome has granted no access to is marked with noAccess. */
async function inspect(windowId) {
  const tab = await activeTab(windowId);
  if (!Number.isInteger(tab?.id)) throw new Error("Open a web page to get started.");
  if (tab.pendingUrl && tab.pendingUrl !== tab.url) throw new Error("The current page is loading. Wait for it to finish.");
  if (tab.url && !/^https?:\/\//i.test(tab.url)) {
    throw new Error("Chrome restricts access to this page. Open an HTTP or HTTPS web page.");
  }

  const [injection] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    // The spotlight is loaded here too, so that its Escape listener is ahead of any that the page adds later.
    files: ["dom-map.js", "css-map.js", "visible-map.js", "effect-coverage.js", "help-style.js", "spotlight.js", "item-list.js", "capture.js"],
    world: "ISOLATED",
  }).catch((error) => {
    if (/cannot access contents|host permission/i.test(error.message)) {
      const refused = new Error("Chrome hasn’t granted access to this tab. Click the assistant’s toolbar button on this page and try again.");
      throw Object.assign(refused, { noAccess: true });
    }
    throw new Error("Chrome couldn’t check this page. Open the assistant from the toolbar and try again.");
  });
  const latest = await activeTab(windowId);
  const url = injection?.result?.url;
  if (!url || latest?.id !== tab.id || (latest.pendingUrl && latest.pendingUrl !== latest.url)
    || (tab.url && !sameRoute(tab.url, latest.url))) throw new Error(changed);
  // Embedded frames can still be loading after the top document is available for exact inspection.
  if (latest.status === "loading" && !["interactive", "complete"].includes(injection.result.readyState)) {
    throw new Error(tab.status === "loading" ? "The current page is loading. Wait for it to finish." : changed);
  }
  httpUrl(url);
  return { ...injection.result, tabId: tab.id, chromeDocumentId: injection.documentId };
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

/** Collect a compact overview or one read-only batch in the original Chrome document. */
async function collectInspection(windowId, expected, version, requests, options = {}) {
  const page = await inspect(windowId);
  if (!samePage(expected, page) || !page.chromeDocumentId) throw new Error(changed);
  if (version !== undefined && version !== page.observationVersion) throw new Error(inspectionReplaced);

  const [injection] = await chrome.scripting.executeScript({
    target: { tabId: page.tabId, documentIds: [page.chromeDocumentId] }, world: "ISOLATED",
    args: [version ?? null, requests ?? null, options],
    func: (version, requests, options) => globalThis.ozPageCapture?.observeInspection(version, requests, options),
  });
  if (injection?.documentId !== page.chromeDocumentId) throw new Error(changed);
  const { result } = injection;
  const id = requests ? undefined : await sessionId();
  const latest = await inspect(windowId);
  if (!samePage(page, latest)) throw new Error(changed);
  if (result && (result.document_id !== latest.documentId || (!requests && !sameRoute(result.url, latest.url)))) {
    throw new Error(changed);
  }
  if (!result || result.page_version !== latest.observationVersion
    || (version !== undefined && result.page_version !== version)) {
    throw new Error(inspectionReplaced);
  }
  return requests ? result : { overview: result, sessionId: id };
}

/** Given a URL, format its host permission without a port or path restriction. */
function hostPattern(url) {
  return `${url.protocol}//${url.hostname}/*`;
}

/** Determine whether an inspection download would borrow access to another local origin. */
function protectedInspectionOrigin(url, pageUrl) {
  const host = url.hostname.replace(/\.$/, "");
  const loopback = /(?:^|\.)localhost$|^127\.|^0\.0\.0\.0$|^\[(?:::1|::|::ffff:7f[\da-f]{2}:[\da-f]+)\]$/i.test(host);
  return url.origin === AGENT_ORIGIN || (loopback && url.origin !== pageUrl.origin);
}

/** Resolve only CSS map references issued to the sending top document, then read permitted sources. */
async function acquireInspectionCss(sender, version, ids) {
  const pageUrl = httpUrl(sender.url);
  const target = { tabId: sender.tab.id, documentIds: [sender.documentId] };
  const [injection] = await chrome.scripting.executeScript({
    target, world: "ISOLATED", args: [version, ids],
    func: (version, ids) => globalThis.ozPageCapture?.stylesheetSources(version, ids),
  });
  const verified = injection?.result;
  if (injection?.documentId !== sender.documentId || verified?.url !== pageUrl.href
    || verified?.sources?.length !== ids.length
    || verified.sources.some(({ stylesheet_id }, index) => stylesheet_id !== ids[index])) return { sources: [] };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CAPTURE_TIMEOUT);
  const sources = [];
  try {
    for (const verifiedSource of verified.sources) {
      const { stylesheet_id } = verifiedSource;
      try {
        if (controller.signal.aborted) throw new Error("Page resources took too long to load. Try again.");
        const url = httpUrl(verifiedSource.url);
        if (protectedInspectionOrigin(url, pageUrl)) throw new Error("The stylesheet uses a protected local origin.");
        if (!await chrome.permissions.contains({ origins: [hostPattern(url)] })) {
          throw new Error("Chrome has no existing host permission to download this stylesheet.");
        }
        sources.push({ stylesheet_id, text: await download(url, controller.signal) });
      } catch (error) {
        sources.push({ stylesheet_id, unavailable_reason: error.message });
      }
    }
    return { sources };
  } finally {
    clearTimeout(timeout);
  }
}

/** Fetch and decode a complete permitted stylesheet. */
async function download(url, signal) {
  try {
    const response = await fetch(url.href, {
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      cache: "no-store",
      signal,
    });
    const contentType = response.headers.get("Content-Type") || "";
    const mediaType = contentType.split(";", 1)[0].trim().toLowerCase();
    if (!response.ok || !response.body || (contentType && mediaType !== "text/css")) {
      throw new Error();
    }

    const charset = /\bcharset\s*=\s*"?([\w-]+)/i.exec(contentType)?.[1] || "utf-8";
    const decoder = new TextDecoder(charset, { fatal: true });
    return decoder.decode(await response.arrayBuffer());
  } catch (error) {
    if (signal.aborted) throw new Error("Page resources took too long to load. Try again.");
    throw new Error(`A required resource could not be read from ${url.origin}. Open a page whose resources load without signing in or redirecting, then try again.`);
  }
}
