// Launch an isolated Chrome for Testing session and expose the native extension UI through CDP.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { cp, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

/** Wait for an observable Chrome or panel state, failing with the expected outcome. */
export async function until(read, description, attempts = 150) {
  for (let attempt = 0; attempt < attempts; attempt++) {
    const value = await read();
    if (value) return value;
    await delay(100);
  }
  throw new Error(description);
}

/** Load a copy of the extension with a fresh profile, a fixture tab, and an attached worker. */
export async function openChrome(root, binary, { startUrl } = {}) {
  const directory = await mkdtemp(join(tmpdir(), 'measured-preview-'));
  const extension = join(directory, 'extension');
  const profile = join(directory, 'profile');
  let browser;
  let socket;
  const server = createServer(async (request, response) => {
    const path = new URL(request.url, 'http://localhost').pathname;
    if (!/^\/tests\/fixtures\/text-scale-[a-z-]+\.(html|css)$/.test(path)) {
      response.writeHead(404).end();
      return;
    }
    try {
      const type = extname(path) === '.css' ? 'text/css' : 'text/html';
      response.writeHead(200, { 'Content-Type': type });
      response.end(await readFile(join(root, path)));
    } catch {
      response.end();
    }
  });

  /** Shut down the local fixture and remove the temporary profile owned by this test. */
  async function close() {
    socket?.close();
    if (browser?.exitCode === null && !browser?.signalCode) {
      const stopped = once(browser, 'exit');
      const timeout = setTimeout(() => browser.kill('SIGKILL'), 3_000);
      browser.kill();
      try { await stopped; } finally { clearTimeout(timeout); }
    }
    server.closeAllConnections();
    server.close();
    await rm(directory, { recursive: true, force: true });
  }

  try {
    await cp(join(root, 'extension'), extension, { recursive: true });
    await mkdir(profile);
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const origin = `http://127.0.0.1:${server.address().port}`;
    const fixture = startUrl || `${origin}/tests/fixtures/text-scale-home.html`;
    browser = spawn(binary, [
      '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
      '--disable-component-update', '--remote-debugging-port=0',
      '--enable-unsafe-extension-debugging', `--user-data-dir=${profile}`,
      `--disable-extensions-except=${extension}`, `--load-extension=${extension}`, fixture,
    ], { stdio: ['ignore', 'ignore', 'pipe'] });
    let diagnostics = '';
    browser.stderr.on('data', (data) => { diagnostics = (diagnostics + data).slice(-4000); });
    let startupError;
    browser.on('error', (error) => { startupError = error; });
    const port = await until(async () => {
      if (startupError) throw startupError;
      if (browser.exitCode !== null) throw new Error(`Chrome exited: ${diagnostics}`);
      try { return (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; }
      catch { return null; }
    }, 'Chrome did not open its CDP port');
    const endpoint = JSON.parse(await (await fetch(`http://127.0.0.1:${port}/json/version`)).text());
    socket = new WebSocket(endpoint.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', reject, { once: true });
    });
    const pending = new Map();
    const listeners = [];
    let sequence = 0;
    socket.addEventListener('message', ({ data }) => {
      const message = JSON.parse(data);
      const request = pending.get(message.id);
      if (request) {
        clearTimeout(request.timeout);
        pending.delete(message.id);
        if (message.error) request.reject(new Error(message.error.message));
        else request.resolve(message.result);
      } else for (const listener of listeners) listener(message);
    });

    /** Send one CDP command to the browser or an attached target. */
    function send(method, params = {}, sessionId) {
      const id = ++sequence;
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          pending.delete(id);
          reject(new Error(`CDP timed out: ${method}`));
        }, 15_000);
        pending.set(id, { resolve, reject, timeout });
        socket.send(JSON.stringify({ id, method, params, sessionId }));
      });
    }

    /** Evaluate a test observation inside one Chrome target and return plain data. */
    async function evaluate(sessionId, expression) {
      const reply = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId);
      if (reply.exceptionDetails) throw new Error(reply.exceptionDetails.exception?.description || reply.exceptionDetails.text);
      return reply.result.value;
    }

    const targets = async () => (await send('Target.getTargets')).targetInfos;
    const attach = async (targetId) => (await send('Target.attachToTarget', { targetId, flatten: true })).sessionId;
    const candidates = new Set();
    const [worker, page] = await Promise.all([
      until(async () => {
        for (const target of await targets()) {
          if (target.type !== 'service_worker' || !target.url.startsWith('chrome-extension:')
            || !target.url.endsWith('/background.js') || candidates.has(target.targetId)) continue;
          const session = await attach(target.targetId);
          const name = await evaluate(session, 'chrome.runtime.getManifest().name').catch(() => null);
          if (name === 'Accessible Page Assistant') return { ...target, session };
          if (name) candidates.add(target.targetId);
        }
        return null;
      }, 'Worker missing'),
      until(async () => (await targets()).find(({ type, url }) => type === 'page' && (startUrl ? url.startsWith('https:') && new URL(url).hostname === new URL(startUrl).hostname : url === fixture)), 'Fixture tab missing'),
    ]);
    return { origin, extensionId: new URL(worker.url).host, workerSession: worker.session,
      siteSession: await attach(page.targetId), listeners, send, evaluate, targets, attach, close };
  } catch (error) {
    await close();
    throw error;
  }
}
