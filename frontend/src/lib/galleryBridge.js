// Frontend-only Gallery demonstration bridge.
// This is not a server-enforced authorization boundary.

import { DASHBOARD_URL } from "./authLinks.js";

import {
  GALLERY_LIMITS,
  listGalleryMedia,
  addGalleryMedia,
  addYouTubeGalleryMedia,
  updateGalleryMedia,
  setGalleryPublished,
  deleteGalleryMedia,
  getGalleryStorageUsage,
} from "./galleryStorage.js";

const DASHBOARD_ORIGIN = new URL(DASHBOARD_URL).origin;

const CHANNEL = "sports-club-gallery-demo";
const VERSION = 1;

const ERROR_CODES = new Set([
  "storageUnavailable",
  "storageAborted",
  "storageError",
  "invalidCategory",
  "invalidCaption",
  "captionTooLong",
  "invalidFile",
  "invalidYouTubeUrl",
  "unsupportedFileType",
  "fileTooLarge",
  "itemLimitReached",
  "storageLimitReached",
  "mediaNotFound",
  "invalidPublishStatus",
  "invalidRequest",
  "unsupportedAction",
]);

function normalizeError(error) {
  if (error?.name === "QuotaExceededError") {
    return "storageLimitReached";
  }

  if (ERROR_CODES.has(error?.message)) {
    return error.message;
  }

  return "storageError";
}

function validateId(id) {
  if (
    typeof id !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  ) {
    throw new Error("invalidRequest");
  }

  return id;
}

async function execute(action, payload) {
  switch (action) {
    case "ping":
      return {
        version: VERSION,
        limits: GALLERY_LIMITS,
      };

    case "list":
      return listGalleryMedia();

    case "usage":
      return getGalleryStorageUsage();

    case "add":
      return addGalleryMedia(
        payload.file,
        payload.metadata
      );

    case "addYouTube":
      return addYouTubeGalleryMedia(
        payload.url,
        payload.metadata
      );

    case "update":
      return updateGalleryMedia(
        validateId(payload.id),
        payload.metadata
      );

    case "publish":
      return setGalleryPublished(
        validateId(payload.id),
        payload.published
      );

    case "delete":
      return deleteGalleryMedia(
        validateId(payload.id)
      );

    default:
      throw new Error("unsupportedAction");
  }
}

export function startGalleryBridge() {
  // The bridge is intended for the dedicated iframe only.
  if (window.parent === window) {
    return () => {};
  }

  let active = true;
  let busy = false;

  function send(message) {
    if (!active) return;

    window.parent.postMessage(
      {
        channel: CHANNEL,
        version: VERSION,
        ...message,
      },
      DASHBOARD_ORIGIN
    );
  }

  async function onMessage(event) {
    if (!active) return;

    if (
      event.origin !== DASHBOARD_ORIGIN ||
      event.source !== window.parent
    ) {
      return;
    }

    const request = event.data;

    if (
      !request ||
      request.channel !== CHANNEL ||
      request.version !== VERSION ||
      request.type !== "request" ||
      typeof request.id !== "string" ||
      request.id.length > 100 ||
      typeof request.action !== "string"
    ) {
      return;
    }

    if (busy) {
      send({
        type: "response",
        id: request.id,
        ok: false,
        error: "bridgeBusy",
      });
      return;
    }

    busy = true;

    try {
      const result = await execute(
        request.action,
        request.payload ?? {}
      );

      send({
        type: "response",
        id: request.id,
        ok: true,
        result,
      });
    } catch (error) {
      send({
        type: "response",
        id: request.id,
        ok: false,
        error: normalizeError(error),
      });
    } finally {
      busy = false;
    }
  }

  window.addEventListener("message", onMessage);

  send({
    type: "ready",
    limits: GALLERY_LIMITS,
  });

  return () => {
    active = false;
    window.removeEventListener(
      "message",
      onMessage
    );
  };
}
