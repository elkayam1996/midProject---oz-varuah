// Start the real service worker with packaged scripts and caller-provided Chrome APIs in a Node VM.
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const vm = require("node:vm");

/** Load background.js and its importScripts dependencies into the same isolated worker context. */
module.exports = function loadWorker(globals) {
  const context = vm.createContext(globals);
  function load(path) {
    const file = resolve(__dirname, "../../extension", path);
    vm.runInContext(readFileSync(file, "utf8"), context, { filename: file });
  }
  context.importScripts = (...paths) => paths.forEach(load);
  load("background.js");
};
