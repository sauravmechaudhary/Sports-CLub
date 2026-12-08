import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Upload,
  Images,
  RefreshCw,
  ExternalLink,
} from "lucide-react";

import {
  useLocale,
  useTranslations,
} from "use-intl";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { useGalleryManager } from "@/hooks/useGalleryManager";
import { usePageTitle } from "@/hooks/usePageTitle";
import { SITE_URL } from "@/lib/site";
import {
  parseYouTubeVideoUrl,
  getYouTubeEmbedUrl,
} from "@/lib/youtubeVideo";

const ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/webm",
];

const FIELD_CLASS =
  "mt-1 min-h-11 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm disabled:opacity-60";

function emptyMetadata() {
  return {
    category: "training",
    caption: { en: "", fi: "" },
  };
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KiB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}

function useObjectUrl(blob) {
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!(blob instanceof Blob)) {
      setPreview(null);
      return;
    }

    const url = URL.createObjectURL(blob);
    setPreview({ blob, url });

    return () => URL.revokeObjectURL(url);
  }, [blob]);

  return preview && preview.blob === blob ? preview.url : null;
}

function MediaPreview({ blob, type, label, youtube }) {
  const t = useTranslations("Gallery");
  const url = useObjectUrl(blob);
  const [failedUrl, setFailedUrl] = useState(null);

  const embedUrl = getYouTubeEmbedUrl(youtube);

  if (embedUrl) {
    return (
      <iframe
        src={embedUrl}
        title={label || t("youtubePreview")}
        className="aspect-video w-full rounded-lg bg-black"
        allow="encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
      />
    );
  }

  if (!url) return null;

  if (failedUrl === url) {
    return (
      <div className="rounded-lg bg-neutral-100 p-6 text-center text-sm text-neutral-600">
        {t("previewUnavailable")}
      </div>
    );
  }

  return type === "video" ? (
    <video
      src={url}
      controls
      playsInline
      preload="metadata"
      aria-label={label}
      onError={() => setFailedUrl(url)}
      className="aspect-video w-full rounded-lg bg-black object-contain"
    />
  ) : (
    <img
      src={url}
      alt={label}
      loading="lazy"
      onError={() => setFailedUrl(url)}
      className="aspect-video w-full rounded-lg bg-neutral-100 object-contain"
    />
  );
}

function MetadataFields({
  value,
  onChange,
  disabled,
  maxLength,
}) {
  const t = useTranslations("Gallery");

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm font-medium sm:col-span-2">
        {t("category")}
        <select
          className={FIELD_CLASS}
          value={value.category}
          disabled={disabled}
          onChange={event => onChange({
            ...value,
            category: event.target.value,
          })}
        >
          <option value="training">{t("training")}</option>
          <option value="events">{t("events")}</option>
        </select>
      </label>

      {["en", "fi"].map(lang => (
        <label key={lang} className="min-w-0 text-sm font-medium">
          {t(lang === "en" ? "captionEn" : "captionFi")}
          <textarea
            className={FIELD_CLASS}
            rows={2}
            maxLength={maxLength}
            disabled={disabled}
            value={value.caption[lang]}
            onChange={event => onChange({
              ...value,
              caption: {
                ...value.caption,
                [lang]: event.target.value,
              },
            })}
          />
          <span className="block text-right text-xs text-neutral-500">
            {value.caption[lang].length}/{maxLength}
          </span>
        </label>
      ))}
    </div>
  );
}

export function GalleryPage() {
  const t = useTranslations("Gallery");
  const locale = useLocale();

  usePageTitle(t("title"));

  const manager = useGalleryManager();

  const {
    items,
    limits,
    usage,
    loading,
    busy,
    connected,
    error,
  } = manager;

  const inputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [mediaSource, setMediaSource] = useState("device");
  const [youtubeUrl, setYoutubeUrl] = useState("");

  const youtubeId = parseYouTubeVideoUrl(youtubeUrl);
  const [metadata, setMetadata] = useState(emptyMetadata);
  const [filter, setFilter] = useState("all");
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editMetadata, setEditMetadata] = useState(emptyMetadata);

  const disabled = loading || busy || !connected;
  const maxLength = limits?.captionLength ?? 300;

  const visibleItems = items.filter(item =>
    filter === "all" ||
    (filter === "published" && item.published) ||
    (filter === "drafts" && !item.published)
  );

  const storagePercent = limits
    ? Math.min(100, usage.totalBytes / limits.totalBytes * 100)
    : 0;

  function changeMediaSource(value) {
    if (disabled || value === mediaSource) return;

    clearFile();
    setYoutubeUrl("");
    setDragging(false);
    setNotice(null);
    setMediaSource(value);
  }

  function selectFile(selected) {
    if (disabled || !selected) return;

    setLocalError(null);
    setNotice(null);

    if (!ACCEPTED_TYPES.includes(selected.type)) {
      setLocalError("unsupportedFileType");
      return;
    }

    const maxBytes = selected.type.startsWith("video/")
      ? limits.videoBytes
      : limits.photoBytes;

    if (!selected.size) {
      setLocalError("invalidFile");
      return;
    }

    if (selected.size > maxBytes) {
      setLocalError("fileTooLarge");
      return;
    }

    setFile(selected);
  }

  function clearFile() {
    setFile(null);
    setLocalError(null);

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  async function upload(event) {
    event.preventDefault();

    if (disabled) return;

    if (mediaSource === "youtube" && !youtubeId) {
      setLocalError("invalidYouTubeUrl");
      return;
    }

    if (mediaSource === "device" && !file) return;

    setNotice(null);
    setLocalError(null);

    if (usage.itemCount >= limits.maxItems) {
      setLocalError("itemLimitReached");
      return;
    }

    if (
      mediaSource === "device" &&
      usage.totalBytes + file.size > limits.totalBytes
    ) {
      setLocalError("storageLimitReached");
      return;
    }

    const success = mediaSource === "youtube"
      ? await manager.addYouTubeMedia(youtubeUrl, metadata)
      : await manager.addMedia(file, metadata);

    if (success) {
      clearFile();
      setYoutubeUrl("");
      setMetadata(emptyMetadata());
      setFilter("all");
      setNotice("draftSaved");
    }
  }

  function beginEdit(item) {
    setEditingId(item.id);
    setEditMetadata({
      category: item.category,
      caption: { ...item.caption },
    });
    setNotice(null);
  }

  async function saveEdit(event, id) {
    event.preventDefault();
    setNotice(null);

    if (await manager.updateMedia(id, editMetadata)) {
      setEditingId(null);
      setNotice("changesSaved");
    }
  }

  async function togglePublished(item) {
    setNotice(null);

    if (await manager.publishMedia(item.id, !item.published)) {
      setNotice(item.published ? "unpublishedNotice" : "publishedNotice");
    }
  }

  async function deleteItem(item) {
    if (!window.confirm(t("confirmDelete", { name: item.name }))) {
      return;
    }

    setNotice(null);

    if (await manager.removeMedia(item.id)) {
      if (editingId === item.id) setEditingId(null);
      setNotice("deletedNotice");
    }
  }

  function errorMessage(code) {
    const known = [
      "unsupportedFileType",
      "invalidYouTubeUrl",
      "invalidFile",
      "fileTooLarge",
      "itemLimitReached",
      "storageLimitReached",
      "captionTooLong",
      "bridgeTimeout",
      "requestTimeout",
    ];

    return t(`errors.${known.includes(code) ? code : "generic"}`);
  }

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <a
            href={`${SITE_URL}/gallery`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 text-sm font-semibold hover:bg-neutral-100"
          >
            <ExternalLink aria-hidden className="size-4" />
            {t("viewGallery")}
          </a>
        }
      />

      <div className="space-y-5">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">{t("localTitle")}</p>
          <p className="mt-1">{t("localDescription")}</p>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          {[
            ["totalMedia", usage.itemCount],
            ["published", usage.publishedCount],
            ["drafts", usage.draftCount],
          ].map(([label, count]) => (
            <Card key={label} className="min-w-0">
              <p className="break-words text-xs text-neutral-600 sm:text-sm">
                {t(label)}
              </p>
              <p className="mt-2 text-2xl font-bold">
                {loading || !connected ? "—" : count}
              </p>
            </Card>
          ))}
        </div>

        <Card title={t("storage")}>
          {limits && (
            <>
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <span>
                  {formatBytes(usage.totalBytes)} / {formatBytes(limits.totalBytes)}
                </span>
                <span>{usage.itemCount} / {limits.maxItems}</span>
              </div>

              <progress
                value={storagePercent}
                max={100}
                aria-label={t("storage")}
                className="mt-3 h-2 w-full overflow-hidden rounded-full accent-brand-600"
              />
            </>
          )}

          {loading && (
            <p role="status" className="text-sm text-neutral-600">
              {t("connecting")}
            </p>
          )}

          {!loading && (
            <Button
              className="mt-3"
              variant="secondary"
              disabled={busy}
              onClick={connected ? manager.refresh : manager.reconnect}
            >
              <RefreshCw aria-hidden className="size-4" />
              {t(connected ? "refresh" : "reconnect")}
            </Button>
          )}
        </Card>

        {(error || localError) && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            {errorMessage(error || localError)}
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-900"
          >
            {t(notice)}
          </div>
        )}

        <Card title={t("uploadTitle")}>
          <form onSubmit={upload} className="space-y-4">
            <fieldset disabled={disabled}>
              <legend className="mb-2 text-sm font-medium">
                {t("mediaSource")}
              </legend>

              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  ["device", "deviceUpload"],
                  ["youtube", "youtubeLink"],
                ].map(([value, label]) => (
                  <Button
                    key={value}
                    type="button"
                    variant={mediaSource === value ? "primary" : "secondary"}
                    aria-pressed={mediaSource === value}
                    disabled={disabled}
                    onClick={() => changeMediaSource(value)}
                  >
                    {t(label)}
                  </Button>
                ))}
              </div>
            </fieldset>

            {mediaSource === "device" ? (
              <>
            <div
              onDragOver={event => {
                event.preventDefault();
                if (!disabled) setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={event => {
                event.preventDefault();
                setDragging(false);

                if (disabled) return;

                if (event.dataTransfer.files.length !== 1) {
                  setLocalError("invalidFile");
                  return;
                }

                selectFile(event.dataTransfer.files[0]);
              }}
              className={`rounded-xl border-2 border-dashed p-6 text-center ${
                dragging
                  ? "border-brand-600 bg-amber-50"
                  : "border-neutral-300 bg-neutral-50"
              }`}
            >
              <Upload
                aria-hidden
                className="mx-auto mb-3 size-8 text-brand-700"
              />

              <p className="font-medium">{t("dropFile")}</p>

              <input
                ref={inputRef}
                type="file"
                accept={ACCEPTED_TYPES.join(",")}
                disabled={disabled}
                className="sr-only"
                tabIndex={-1}
                aria-label={t("browseFiles")}
                onChange={event => {
                  selectFile(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />

              <Button
                variant="secondary"
                className="mt-3"
                disabled={disabled}
                onClick={() => inputRef.current?.click()}
              >
                {t("browseFiles")}
              </Button>

              <p className="mt-3 text-xs text-neutral-600">
                {t("fileRules")}
              </p>
            </div>

            {file && (
              <div className="space-y-2 rounded-lg border border-neutral-200 p-3">
                <MediaPreview
                  blob={file}
                  type={file.type.startsWith("video/") ? "video" : "photo"}
                  label={file.name}
                />

                <p className="break-all text-sm font-medium">
                  {file.name}
                </p>

                <p className="text-xs text-neutral-600">
                  {formatBytes(file.size)}
                </p>

                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={clearFile}
                >
                  {t("removeSelection")}
                </Button>
              </div>
            )}

              </>
            ) : (
              <div className="space-y-3">
                <label className="block text-sm font-medium">
                  {t("youtubeUrl")}
                  <input
                    type="url"
                    className={FIELD_CLASS}
                    value={youtubeUrl}
                    maxLength={2048}
                    disabled={disabled}
                    placeholder="https://www.youtube.com/watch?v=..."
                    aria-invalid={!!youtubeUrl.trim() && !youtubeId}
                    onChange={event => {
                      setYoutubeUrl(event.target.value);
                      setLocalError(null);
                      setNotice(null);
                    }}
                  />
                </label>

                <p className="text-xs text-neutral-600">
                  {t("youtubeHelp")}
                </p>

                {youtubeUrl.trim() && !youtubeId && (
                  <p role="status" className="text-sm text-red-700">
                    {t("errors.invalidYouTubeUrl")}
                  </p>
                )}

                {youtubeId && (
                  <div className="space-y-2 rounded-lg border border-neutral-200 p-3">
                    <MediaPreview
                      key={youtubeId}
                      type="video"
                      youtube={youtubeId}
                      label={t("youtubePreview")}
                    />

                    <p className="text-xs text-neutral-600">
                      {t("youtubePreviewHelp")}
                    </p>

                    <p className="text-xs text-neutral-600">
                      {t("youtubeStorage")}
                    </p>
                  </div>
                )}
              </div>
            )}

            <MetadataFields
              value={metadata}
              onChange={setMetadata}
              disabled={disabled}
              maxLength={maxLength}
            />

            <div className="flex justify-end">
              <Button
                type="submit"
                disabled={
                  disabled ||
                  !!localError ||
                  (mediaSource === "device" && !file) ||
                  (mediaSource === "youtube" && !youtubeId)
                }
              >
                {t(busy ? "working" : "saveDraft")}
              </Button>
            </div>
          </form>
        </Card>

        <Card title={t("libraryTitle")}>
          <div
            role="group"
            aria-label={t("filter")}
            className="mb-4 flex flex-wrap gap-2"
          >
            {["all", "published", "drafts"].map(value => (
              <Button
                key={value}
                variant={filter === value ? "primary" : "secondary"}
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
              >
                {t(value)}
              </Button>
            ))}
          </div>

          {loading ? (
            <p role="status">{t("connecting")}</p>
          ) : !connected ? (
            <p className="text-sm text-neutral-600">
              {t("reconnectRequired")}
            </p>
          ) : visibleItems.length === 0 ? (
            <div className="py-10 text-center">
              <Images
                aria-hidden
                className="mx-auto mb-3 size-10 text-neutral-400"
              />
              <p className="font-semibold">{t("emptyTitle")}</p>
              <p className="mt-1 text-sm text-neutral-600">
                {t("emptyDescription")}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {visibleItems.map(item => (
                <article
                  key={item.id}
                  className="min-w-0 space-y-3 rounded-xl border border-neutral-200 p-3"
                >
                  <MediaPreview
                    blob={item.blob}
                    type={item.type}
                    youtube={item.source === "youtube" ? item.youtube : undefined}
                    label={item.caption[locale] || item.name}
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={item.published ? "green" : "amber"}>
                      {t(item.published ? "published" : "draft")}
                    </Badge>
                    <Badge>{t(item.category)}</Badge>
                    <Badge>{t(item.type)}</Badge>
                    {item.source === "youtube" && (
                      <Badge>YouTube</Badge>
                    )}
                  </div>

                  <p className="break-all text-sm font-semibold">
                    {item.name}
                  </p>

                  <p className="text-xs text-neutral-600">
                    {item.source === "youtube"
                      ? t("youtubeHosted")
                      : formatBytes(item.size)}
                  </p>

                  {item.source === "youtube" && (
                    <p className="text-xs text-neutral-600">
                      {t("youtubeStorage")}
                    </p>
                  )}

                  {editingId === item.id ? (
                    <form
                      className="space-y-3"
                      onSubmit={event => saveEdit(event, item.id)}
                    >
                      <MetadataFields
                        value={editMetadata}
                        onChange={setEditMetadata}
                        disabled={disabled}
                        maxLength={maxLength}
                      />

                      <div className="flex flex-wrap gap-2">
                        <Button type="submit" disabled={disabled}>
                          {t("saveChanges")}
                        </Button>

                        <Button
                          variant="secondary"
                          disabled={busy}
                          onClick={() => setEditingId(null)}
                        >
                          {t("cancel")}
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div className="space-y-1 break-words text-sm">
                        <p>
                          <strong>EN:</strong>{" "}
                          {item.caption.en || "—"}
                        </p>
                        <p>
                          <strong>FI:</strong>{" "}
                          {item.caption.fi || "—"}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="secondary"
                          disabled={disabled}
                          onClick={() => beginEdit(item)}
                        >
                          {t("edit")}
                        </Button>

                        <Button
                          variant={item.published ? "secondary" : "primary"}
                          disabled={disabled}
                          onClick={() => togglePublished(item)}
                        >
                          {t(item.published ? "unpublish" : "publish")}
                        </Button>

                        <Button
                          variant="danger"
                          disabled={disabled}
                          onClick={() => deleteItem(item)}
                        >
                          {t("delete")}
                        </Button>
                      </div>
                    </>
                  )}
                </article>
              ))}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
