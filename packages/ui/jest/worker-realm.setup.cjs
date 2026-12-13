// jest-expo runs every test file in a vm sandbox, so worker_threads delivers kernel messages
// with the host realm's prototypes. @qntx/wallet's protocol check requires plain objects whose
// prototype is the sandbox Object.prototype and rejects them as malformed. Re-create every
// worker message in this realm before listeners see it; the wallet worker is the only
// worker_threads user in these suites.
const { Worker } = require("node:worker_threads");

/**
 * @param {unknown} value
 * @returns {unknown}
 */
const realm = (value) => {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (value instanceof Uint8Array) {
    return value;
  }
  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  }
  if (Array.isArray(value)) {
    return /** @type {unknown[]} */ (value).map((item) => realm(item));
  }
  const entries = Object.entries(/** @type {Record<string, unknown>} */ (value));
  return Object.fromEntries(entries.map(([key, item]) => [key, realm(item)]));
};

/**
 * @param {(value: unknown) => void} listener
 * @returns {(value: unknown) => void}
 */
const wrap = (listener) => (message) => listener(realm(message));
// oxlint-disable-next-line typescript/unbound-method -- both are invoked with .call(this)
const { on, once } = Worker.prototype;
Worker.prototype.on = function (event, listener) {
  return on.call(this, event, event === "message" ? wrap(listener) : listener);
};
Worker.prototype.once = function (event, listener) {
  return once.call(this, event, event === "message" ? wrap(listener) : listener);
};
