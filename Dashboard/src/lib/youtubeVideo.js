const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
]);

export function isYouTubeVideoId(value) {
  return typeof value === "string" &&
    VIDEO_ID.test(value);
}

export function parseYouTubeVideoUrl(value) {
  if (
    typeof value !== "string" ||
    value.length > 2048
  ) {
    return null;
  }

  let url;

  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }

  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port
  ) {
    return null;
  }

  const host = url.hostname.toLowerCase();
  const parts = url.pathname.split("/").filter(Boolean);

  let id = null;

  if (host === "youtu.be") {
    if (parts.length === 1) {
      id = parts[0];
    }
  } else if (YOUTUBE_HOSTS.has(host)) {
    if (url.pathname === "/watch") {
      id = url.searchParams.get("v");
    } else if (
      parts.length === 2 &&
      ["shorts", "embed", "live"].includes(parts[0])
    ) {
      id = parts[1];
    }
  }

  return isYouTubeVideoId(id) ? id : null;
}

export function getYouTubeEmbedUrl(id) {
  if (!isYouTubeVideoId(id)) {
    return null;
  }

  return `https://www.youtube-nocookie.com/embed/${id}`;
}
