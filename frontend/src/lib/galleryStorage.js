// Browser-local Gallery demonstration.
// Media never leaves the browser through this storage module.

import { parseYouTubeVideoUrl } from "./youtubeVideo.js";

const DB_NAME = "sports-club-gallery-demo";
const DB_VERSION = 1;
const STORE = "media";

export const GALLERY_LIMITS = Object.freeze({
  photoBytes: 5 * 1024 * 1024,
  videoBytes: 50 * 1024 * 1024,
  totalBytes: 200 * 1024 * 1024,
  maxItems: 50,
  captionLength: 300,
});

const PHOTO_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const VIDEO_TYPES = new Set([
  "video/mp4",
  "video/webm",
]);

const CATEGORIES = new Set(["training", "events"]);

function fail(code) {
  throw new Error(code);
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(new Error("storageUnavailable"));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "id" });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };

    request.onerror = () => {
      reject(request.error || new Error("storageUnavailable"));
    };
  });
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transaction(mode, operation) {
  const db = await openDatabase();

  try {
    const tx = db.transaction(STORE, mode);

    const completed = new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = () => reject(
        tx.error || new Error("storageAborted")
      );
      tx.onerror = () => reject(
        tx.error || new Error("storageError")
      );
    });

    // Attach a rejection handler immediately.
    completed.catch(() => {});

    try {
      const result = await operation(tx.objectStore(STORE));
      await completed;
      return result;
    } catch (error) {
      try {
        tx.abort();
      } catch {
        // Transaction may already have finished.
      }

      await completed.catch(() => {});
      throw error;
    }
  } finally {
    db.close();
  }
}

function validateMetadata(input) {
  if (!input || !CATEGORIES.has(input.category)) {
    fail("invalidCategory");
  }

  const caption = {};

  for (const lang of ["en", "fi"]) {
    const value = input.caption?.[lang] ?? "";

    if (typeof value !== "string") {
      fail("invalidCaption");
    }

    const text = value.trim();

    if (text.length > GALLERY_LIMITS.captionLength) {
      fail("captionTooLong");
    }

    caption[lang] = text;
  }

  return {
    category: input.category,
    caption,
  };
}

function validateMedia(file) {
  if (!(file instanceof Blob) || file.size === 0) {
    fail("invalidFile");
  }

  let type;
  let maxBytes;

  if (PHOTO_TYPES.has(file.type)) {
    type = "photo";
    maxBytes = GALLERY_LIMITS.photoBytes;
  } else if (VIDEO_TYPES.has(file.type)) {
    type = "video";
    maxBytes = GALLERY_LIMITS.videoBytes;
  } else {
    fail("unsupportedFileType");
  }

  if (file.size > maxBytes) {
    fail("fileTooLarge");
  }

  return type;
}

export async function listGalleryMedia({
  publishedOnly = false,
} = {}) {
  const items = await transaction(
    "readonly",
    (store) => requestResult(store.getAll())
  );

  return items
    .filter((item) => !publishedOnly || item.published)
    .sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt) ||
      b.id.localeCompare(a.id)
    );
}

export async function addGalleryMedia(file, input) {
  const type = validateMedia(file);
  const metadata = validateMetadata(input);

  const now = new Date().toISOString();

  const item = {
    id: crypto.randomUUID(),
    type,
    name: typeof file.name === "string"
      ? file.name.slice(0, 255)
      : "media",
    mimeType: file.type,
    size: file.size,
    blob: file,
    ...metadata,
    published: false,
    createdAt: now,
    updatedAt: now,
  };

  return transaction("readwrite", async (store) => {
    const items = await requestResult(store.getAll());

    if (items.length >= GALLERY_LIMITS.maxItems) {
      fail("itemLimitReached");
    }

    const usedBytes = items.reduce(
      (total, existing) => total + existing.size,
      0
    );

    if (usedBytes + file.size > GALLERY_LIMITS.totalBytes) {
      fail("storageLimitReached");
    }

    await requestResult(store.add(item));
    return item;
  });
}

export async function addYouTubeGalleryMedia(url, input) {
  const youtube = parseYouTubeVideoUrl(url);

  if (!youtube) {
    fail("invalidYouTubeUrl");
  }

  const metadata = validateMetadata(input);
  const now = new Date().toISOString();

  const item = {
    id: crypto.randomUUID(),
    type: "video",
    source: "youtube",
    youtube,
    name: `YouTube - ${youtube}`,
    mimeType: null,
    size: 0,
    ...metadata,
    published: false,
    createdAt: now,
    updatedAt: now,
  };

  return transaction("readwrite", async (store) => {
    const items = await requestResult(store.getAll());

    if (items.length >= GALLERY_LIMITS.maxItems) {
      fail("itemLimitReached");
    }

    await requestResult(store.add(item));
    return item;
  });
}

export async function updateGalleryMedia(id, input) {
  const metadata = validateMetadata(input);

  return transaction("readwrite", async (store) => {
    const item = await requestResult(store.get(id));

    if (!item) {
      fail("mediaNotFound");
    }

    const updated = {
      ...item,
      ...metadata,
      updatedAt: new Date().toISOString(),
    };

    await requestResult(store.put(updated));
    return updated;
  });
}

export async function setGalleryPublished(id, published) {
  if (typeof published !== "boolean") {
    fail("invalidPublishStatus");
  }

  return transaction("readwrite", async (store) => {
    const item = await requestResult(store.get(id));

    if (!item) {
      fail("mediaNotFound");
    }

    const updated = {
      ...item,
      published,
      updatedAt: new Date().toISOString(),
    };

    await requestResult(store.put(updated));
    return updated;
  });
}

export async function deleteGalleryMedia(id) {
  return transaction("readwrite", async (store) => {
    const item = await requestResult(store.get(id));

    if (!item) {
      fail("mediaNotFound");
    }

    await requestResult(store.delete(id));
    return { id };
  });
}

export async function getGalleryStorageUsage() {
  const items = await listGalleryMedia();

  return {
    itemCount: items.length,
    publishedCount: items.filter(
      (item) => item.published
    ).length,
    totalBytes: items.reduce(
      (total, item) => total + item.size,
      0
    ),
    limits: GALLERY_LIMITS,
  };
}
