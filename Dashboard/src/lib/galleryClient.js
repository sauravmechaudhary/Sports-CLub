// Browser-local Gallery demonstration client.

import { SITE_URL } from "@/lib/site";

const SITE_ORIGIN = new URL(SITE_URL).origin;
const CHANNEL = "sports-club-gallery-demo";
const VERSION = 1;

const CONNECT_TIMEOUT = 10000;
const REQUEST_TIMEOUT = 30000;

export const GALLERY_BRIDGE_URL =
  SITE_ORIGIN + "/gallery-bridge";

export function createGalleryClient(frame) {
  let disposed = false;
  let ready = false;
  let limits = null;
  let busy = false;

  const pending = new Map();

  let resolveConnection;
  let rejectConnection;

  const connection = new Promise((resolve, reject) => {
    resolveConnection = resolve;
    rejectConnection = reject;
  });

  connection.catch(() => {});

  const connectionTimer = setTimeout(() => {
    rejectConnection(new Error("bridgeTimeout"));
  }, CONNECT_TIMEOUT);

  function onMessage(event) {
    if (disposed) return;

    if (
      event.origin !== SITE_ORIGIN ||
      event.source !== frame.contentWindow
    ) {
      return;
    }

    const message = event.data;

    if (
      !message ||
      message.channel !== CHANNEL ||
      message.version !== VERSION
    ) {
      return;
    }

    if (message.type === "ready") {
      ready = true;
      limits = message.limits;

      clearTimeout(connectionTimer);
      resolveConnection(limits);
      return;
    }

    if (message.type !== "response") return;

    const entry = pending.get(message.id);

    if (!entry) return;

    clearTimeout(entry.timer);
    pending.delete(message.id);

    if (message.ok === true) {
      entry.resolve(message.result);
    } else {
      entry.reject(
        new Error(
          typeof message.error === "string"
            ? message.error
            : "storageError"
        )
      );
    }
  }

  window.addEventListener("message", onMessage);

  async function request(action, payload = {}) {
    if (disposed) {
      throw new Error("bridgeClosed");
    }

    await connection;

    if (disposed || !ready || !frame.contentWindow) {
      throw new Error("bridgeUnavailable");
    }

    if (busy) {
      throw new Error("bridgeBusy");
    }

    busy = true;

    try {
      return await new Promise((resolve, reject) => {
        const id = crypto.randomUUID();

        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error("requestTimeout"));
        }, REQUEST_TIMEOUT);

        pending.set(id, {
          resolve,
          reject,
          timer,
        });

        try {
          frame.contentWindow.postMessage(
            {
              channel: CHANNEL,
              version: VERSION,
              type: "request",
              id,
              action,
              payload,
            },
            SITE_ORIGIN
          );
        } catch {
          clearTimeout(timer);
          pending.delete(id);
          reject(new Error("bridgeUnavailable"));
        }
      });
    } finally {
      busy = false;
    }
  }

  function dispose() {
    if (disposed) return;

    disposed = true;
    ready = false;

    clearTimeout(connectionTimer);

    window.removeEventListener(
      "message",
      onMessage
    );

    rejectConnection(new Error("bridgeClosed"));

    for (const entry of pending.values()) {
      clearTimeout(entry.timer);
      entry.reject(new Error("bridgeClosed"));
    }

    pending.clear();
  }

  return {
    connect: () => connection,

    ping: () => request("ping"),

    list: () => request("list"),

    usage: () => request("usage"),

    add: (file, metadata) =>
      request("add", { file, metadata }),

    addYouTube: (url, metadata) =>
      request("addYouTube", { url, metadata }),

    update: (id, metadata) =>
      request("update", { id, metadata }),

    publish: (id, published) =>
      request("publish", { id, published }),

    remove: (id) =>
      request("delete", { id }),

    dispose,
  };
}
