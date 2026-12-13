// Connect two test endpoints with ordered messages and peer disconnect notifications.
module.exports = function previewPort(name, sender) {
  let closed = false;
  function event() {
    let listener;
    return { addListener(callback) { listener = callback; }, emit(value) { listener?.(value); } };
  }
  function endpoint(peer) {
    return { name, onMessage: event(), onDisconnect: event(),
      postMessage(message) {
        if (closed) throw new Error("Disconnected port");
        const copy = structuredClone(message);
        queueMicrotask(() => peer().onMessage.emit(copy));
      },
      disconnect() {
        if (closed) return;
        closed = true;
        queueMicrotask(() => peer().onDisconnect.emit());
      },
    };
  }
  const panel = endpoint(() => worker);
  const worker = endpoint(() => panel);
  worker.sender = sender;
  return { panel, worker, get closed() { return closed; } };
};
