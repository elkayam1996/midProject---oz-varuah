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
  chrome.storage.session.remove([`page:${tabId}`, `focus-result:${tabId}`]).catch(console.error);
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
  else if (type === "capture") work = capture(windowId, page);
  else if (["inspection_overview", "inspection_screen", "inspection_screen_targets", "inspection_screen_detail", "inspection_screen_check", "preview_undo", "preview_status", "text_target_summary", "describe_focus_target"].includes(type)) {
    work = queuePageWork(message);
  }
  else if (type === "inspection_detail" && typeof pageVersion === "string"
    && Array.isArray(requests) && requests.length) work = collectInspection(windowId, page, pageVersion, requests);
  else return false;
  work.then(reply, (error) => reply({ error: error.message }));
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

/** Given a window ID, read the active top document's identity and revision without capturing it. */
async function inspect(windowId) {
  const tab = await activeTab(windowId);
  if (!Number.isInteger(tab?.id)) throw new Error("Open a web page to get started.");
  if (tab.pendingUrl && tab.pendingUrl !== tab.url) throw new Error("The current page is loading. Wait for it to finish.");
  if (tab.url && !/^https?:\/\//i.test(tab.url)) {
    throw new Error("Chrome restricts access to this page. Open an HTTP or HTTPS web page.");
  }

  const [injection] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    files: ["dom-map.js", "css-map.js", "visible-map.js", "effect-coverage.js", "capture.js"],
    world: "ISOLATED",
  }).catch((error) => {
    if (/cannot access contents|host permission/i.test(error.message)) {
      throw new Error("Chrome hasn’t granted access to this tab. Click the assistant’s toolbar button on this page and try again.");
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

/** Given a CSS token, decode its escapes according to CSS string and identifier syntax. */
function cssUnescape(value) {
  return value.replace(/\\(?:([\da-f]{1,6})(?:\r\n|[\t\n\f\r ])?|(\r\n|[\n\r\f])|([\s\S]))/gi,
    (_match, hex, newline, character) => {
      if (newline) return "";
      if (!hex) return character;
      const point = Number.parseInt(hex, 16);
      return String.fromCodePoint(point && point <= 0x10ffff
        && !(point >= 0xd800 && point <= 0xdfff) ? point : 0xfffd);
    });
}

/** Given complete CSS source, extract top-level import URLs without following strings or comments. */
function cssImports(text) {
  const tokens = /\/\*[\s\S]*?(?:\*\/|$)|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|@(?:[\w-]|\\(?:[\da-f]{1,6}(?:\r\n|[\t\n\f\r ])?|[\s\S]))+|\\(?:[\da-f]{1,6}(?:\r\n|[\t\n\f\r ])?|[\s\S])|[{}()]/gi;
  const importSource = /^(?:[\t\n\f\r ]|\/\*[\s\S]*?\*\/)*(?:"((?:\\[\s\S]|[^"\\])*)"|'((?:\\[\s\S]|[^'\\])*)'|url\((?:[\t\n\f\r ]|\/\*[\s\S]*?\*\/)*(?:"((?:\\[\s\S]|[^"\\])*)"|'((?:\\[\s\S]|[^'\\])*)'|((?:\\(?:[\da-f]{1,6}(?:\r\n|[\t\n\f\r ])?|[^\r\n\f])|[^\s"'()\\])+))(?:[\t\n\f\r ]|\/\*[\s\S]*?\*\/)*\))/i;
  const urls = [];
  let depth = 0;
  for (const token of text.matchAll(tokens)) {
    const value = token[0];
    if (value === "{" || value === "(") depth++;
    if (value === "}" || value === ")") depth = Math.max(0, depth - 1);
    if (depth || value[0] !== "@" || cssUnescape(value).toLowerCase() !== "@import") continue;

    const source = importSource.exec(text.slice(token.index + value.length));
    if (!source) throw new Error("A stylesheet has an import URL that could not be read. Try another page.");
    urls.push(cssUnescape(source.slice(1).find((part) => part !== undefined)));
  }
  return urls;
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

/** Given CSS and its captured applicability, include both as text in the existing asset schema. */
function stylesheetText(text, asset) {
  if (!asset.disabled && !asset.media) return text;
  const state = [
    asset.disabled ? "This stylesheet is disabled." : "",
    asset.media ? `Media query ${JSON.stringify(asset.media).replaceAll("*/", "* /")}.` : "",
  ].filter(Boolean).join(" ");
  return `${text}\n/* ${state} */`;
}

/** Given copied HTML and CSS references, collect complete stylesheets or list missing hosts. */
async function collect(raw, signal) {
  const pageUrl = httpUrl(raw.url);
  const snapshot = { url: pageUrl.href, html: raw.html, css: [], javascript: [] };
  const missing = new Map();
  const seen = new Set();
  for (const asset of raw.css) {
    if (asset.linked) {
      const url = httpUrl(asset.url);
      url.hash = "";
      seen.add(url.href);
    }
  }
  /** Given a stylesheet, add its source and follow any unseen imports. */
  async function add(asset) {
    const url = httpUrl(asset.url);
    const isLinked = asset.text === undefined;
    if (isLinked) {
      url.hash = "";
      if (seen.has(url.href)) return;
      seen.add(url.href);

      // A site's assets must not borrow the Agent's built-in loopback host permission.
      if (url.origin === AGENT_ORIGIN
        || (url.protocol === "http:" && url.hostname === "127.0.0.1" && url.origin !== pageUrl.origin)) {
        throw new Error("A page resource uses a protected local address. Open a page with resources from its own site or a public host.");
      }
      const pattern = hostPattern(url);
      if (!await chrome.permissions.contains({ origins: [pattern] })) {
        missing.set(url.origin, pattern);
        return;
      }
    }

    const text = isLinked ? await download(url, signal) : asset.text;
    snapshot.css.push({ url: url.href, text: stylesheetText(text, asset) });

    if (!asset.importsCaptured) {
      for (const href of cssImports(text)) {
        await add({ url: new URL(href, url).href });
      }
    }
  }

  for (const asset of raw.css) await add(asset);
  if (missing.size) {
    return { missingOrigins: [...missing.keys()], patterns: [...new Set(missing.values())] };
  }
  return { snapshot };
}

/** Given the original page, capture that document, recheck it after asset reads and return the snapshot. */
async function capture(windowId, expected) {
  const page = await inspect(windowId);
  if (!samePage(expected, page) || !page.chromeDocumentId) throw new Error(changed);

  const [injection] = await chrome.scripting.executeScript({
    target: { tabId: page.tabId, documentIds: [page.chromeDocumentId] },
    world: "ISOLATED",
    func: () => globalThis.ozPageCapture.capture(),
  }).catch(() => { throw new Error(changed); });

  const raw = injection?.result;
  if (raw?.error) return { error: raw.error };
  if (injection?.documentId !== page.chromeDocumentId || raw?.documentId !== page.documentId || raw.url !== page.url) {
    throw new Error(changed);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CAPTURE_TIMEOUT);
  try {
    const collected = await collect(raw, controller.signal);
    const id = await sessionId();
    const latest = await inspect(windowId);
    if (!samePage(expected, latest)) throw new Error(changed);
    return { ...collected, sessionId: id, pageVersion: raw.pageVersion };
  } finally {
    clearTimeout(timeout);
  }
}
