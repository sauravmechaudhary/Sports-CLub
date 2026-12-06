import {
  useEffect,
  useRef,
  useState,
} from "react";

import { useFormatter, useTranslations } from "use-intl";
import { useLocation } from "react-router";

import { enrollmentApi } from "@/api/endpoints";
import { errorToActionState } from "@/api/errors";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageStatus } from "@/components/ui/PageStatus";

import { fullName } from "@/lib/names";

const PAGE_SIZE = 12;

export function EnrollmentRequestsPanel({ onChanged }) {
  const t = useTranslations("Enrollment");
  const tCommon = useTranslations("Common");
  const tAll = useTranslations();
  const format = useFormatter();

  const location = useLocation();

  const notificationRequestId =
    new URLSearchParams(location.search).get("requestId");

  const [highlightedRequestId, setHighlightedRequestId] =
    useState(null);

  const sectionRef = useRef(null);

  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);

  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const [rejectItem, setRejectItem] = useState(null);
  const [reason, setReason] = useState("");

  const mutationLock = useRef(false);
  const dialogRef = useRef(null);

  const disabled = busy || loading;
  const reasonLength = Array.from(reason.trim()).length;

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError(null);
    setData(null);

    enrollmentApi.listTeachingRequests({
      page,
      pageSize: PAGE_SIZE,
    }).then(
      (result) => {
        if (!active) return;

        const lastPage = Math.max(result.totalPages, 1);

        if (page > lastPage) {
          setPage(lastPage);
          return;
        }

        setData(result);
        setLoading(false);
      },
      (failure) => {
        if (!active) return;

        setError(failure);
        setLoading(false);
      },
    );

    return () => {
      active = false;
    };
  }, [page, version]);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (rejectItem && dialog && !dialog.open) {
      dialog.showModal();
    }

    if (!rejectItem && dialog?.open) {
      dialog.close();
    }
  }, [rejectItem]);

  useEffect(() => {
    if (location.hash !== "#enrollment-requests-heading") {
      setHighlightedRequestId(null);
      return;
    }

    setPage(1);
    setHighlightedRequestId(notificationRequestId);

    sectionRef.current?.scrollIntoView({
      block: "start",
    });
  }, [
    location.key,
    location.hash,
    notificationRequestId,
  ]);

  useEffect(() => {
    if (
      loading ||
      !data ||
      !highlightedRequestId ||
      location.hash !== "#enrollment-requests-heading"
    ) {
      return;
    }

    const matchingRequest = data.items.find(
      (item) => item.id === highlightedRequestId,
    );

    if (!matchingRequest) return;

    document
      .getElementById(`incoming-request-${matchingRequest.id}`)
      ?.scrollIntoView({ block: "center" });
  }, [
    data,
    loading,
    highlightedRequestId,
    location.hash,
  ]);

  function manualRefresh() {
    setNotice(null);
    refresh();
  }

  function refresh() {
    setLoading(true);
    setVersion((previous) => previous + 1);
  }

  function changePage(nextPage) {
    setLoading(true);
    setPage(nextPage);
  }

  function closeRejection() {
    if (mutationLock.current) return;

    setRejectItem(null);
    setReason("");
  }

  function openRejection(item) {
    if (disabled || mutationLock.current) return;

    setReason("");
    setRejectItem(item);
  }

  async function review(item, decision, rejectionReason = null) {
    if (disabled || mutationLock.current) return;

    mutationLock.current = true;
    setBusy(true);
    setNotice(null);

    try {
      await enrollmentApi.reviewRequest(
        item.id,
        decision,
        rejectionReason,
      );

      setNotice({
        successKey: decision === "APPROVED"
          ? "approveSuccess"
          : "rejectSuccess",
      });

      if (decision === "APPROVED") {
        onChanged?.();
      }
    } catch (failure) {
      setNotice({ error: failure });
    } finally {
      setRejectItem(null);
      setReason("");
      refresh();
      setBusy(false);
      mutationLock.current = false;
    }
  }

  function approve(item) {
    if (
      disabled ||
      !item.classGroup.isActive ||
      !item.classGroup.isPublic
    ) {
      return;
    }

    if (!window.confirm(
      t("approveConfirm", {
        group: item.classGroup.name,
      }),
    )) {
      return;
    }

    review(item, "APPROVED");
  }

  function submitRejection(event) {
    event.preventDefault();

    if (!rejectItem || disabled || reasonLength > 500) {
      return;
    }

    review(
      rejectItem,
      "REJECTED",
      reason.trim() || null,
    );
  }

  return (
    <section
      ref={sectionRef}
      className="mb-6 scroll-mt-4"
      aria-labelledby="enrollment-requests-heading"
    >
      <Card
        actions={
          <Button
            variant="secondary"
            size="sm"
            disabled={disabled}
            onClick={manualRefresh}
          >
            {t("refresh")}
          </Button>
        }
      >
        <div className="mb-4 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="enrollment-requests-heading"
              className="text-xl font-semibold"
            >
              {t("incomingTitle")}
            </h2>

            {data && (
              <Badge tone={data.total > 0 ? "amber" : "neutral"}>
                {t("pendingCount", { count: data.total })}
              </Badge>
            )}
          </div>

          <p className="text-sm text-neutral-600">
            {t("incomingIntro")}
          </p>
        </div>

        {notice && (
          <div
            role={notice.error ? "alert" : "status"}
            className={
              "mb-4 rounded-lg border p-3 text-sm " +
              (notice.error
                ? "border-red-200 bg-red-50 text-red-900"
                : "border-green-200 bg-green-50 text-green-900")
            }
          >
            {notice.error
              ? errorToActionState(notice.error, tAll).message
              : t(notice.successKey)}
          </div>
        )}

        {busy && (
          <p role="status" className="mb-3 text-sm">
            {t("processing")}
          </p>
        )}

        {loading || !data ? (
          <PageStatus
            error={loading ? null : error}
            onRetry={refresh}
          />
        ) : data.items.length === 0 ? (
          <p className="text-sm text-neutral-600">
            {t("noIncoming")}
          </p>
        ) : (
          <>
            <ul className="divide-y divide-neutral-200">
              {data.items.map((item) => {
                const group = item.classGroup;

                const canApprove =
                  group.isActive && group.isPublic;

                return (
                  <li
                    key={item.id}
                    id={`incoming-request-${item.id}`}
                    className={
                      "flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between" +
                      (item.id === highlightedRequestId
                        ? " rounded-lg bg-brand-500/10 ring-1 ring-brand-500 px-3"
                        : "")
                    }
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="break-words font-semibold">
                        {fullName(item.applicant)}
                      </p>

                      <p className="break-words text-sm">
                        {group.name}
                      </p>

                      <p className="text-sm text-neutral-600">
                        {[group.discipline?.name, group.level?.name]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>

                      <p className="text-sm text-neutral-600">
                        {t("requestedAt")}:{" "}
                        {format.dateTime(
                          new Date(item.requestedAt),
                          "weekdayDate",
                        )}
                      </p>

                      {!canApprove && (
                        <p className="text-sm text-amber-800">
                          {t("unavailable")}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Button
                        size="sm"
                        disabled={disabled || !canApprove}
                        onClick={() => approve(item)}
                      >
                        {t("approve")}
                      </Button>

                      <Button
                        variant="danger"
                        size="sm"
                        disabled={disabled}
                        onClick={() => openRejection(item)}
                      >
                        {t("reject")}
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>

            {data.totalPages > 1 && (
              <nav
                aria-label={tCommon("pagination")}
                className="mt-4 flex flex-wrap items-center justify-between gap-2"
              >
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={disabled || page <= 1}
                  onClick={() => changePage(page - 1)}
                >
                  {tCommon("previous")}
                </Button>

                <span className="text-sm text-neutral-600">
                  {tCommon("pageOf", {
                    page,
                    pageCount: data.totalPages,
                  })}
                </span>

                <Button
                  variant="secondary"
                  size="sm"
                  disabled={disabled || page >= data.totalPages}
                  onClick={() => changePage(page + 1)}
                >
                  {tCommon("next")}
                </Button>
              </nav>
            )}
          </>
        )}
      </Card>

      <dialog
        ref={dialogRef}
        aria-labelledby="reject-enrollment-title"
        onCancel={(event) => {
          event.preventDefault();
          closeRejection();
        }}
        onClose={closeRejection}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100vw-2rem))] overflow-y-auto rounded-xl p-0 shadow-xl backdrop:bg-black/40"
      >
        {rejectItem && (
          <form
            onSubmit={submitRejection}
            className="space-y-4 p-5"
          >
            <h2
              id="reject-enrollment-title"
              className="text-xl font-semibold"
            >
              {t("reject")}
            </h2>

            <p className="text-sm text-neutral-700">
              {t("rejectConfirm", {
                group: rejectItem.classGroup.name,
              })}
            </p>

            <p className="font-medium">
              {fullName(rejectItem.applicant)}
            </p>

            <div className="space-y-2">
              <label
                htmlFor="enrollment-rejection-reason"
                className="block text-sm font-medium"
              >
                {t("rejectionReason")}
              </label>

              <textarea
                id="enrollment-rejection-reason"
                rows={4}
                value={reason}
                disabled={busy}
                aria-describedby="enrollment-reason-hint"
                aria-invalid={reasonLength > 500}
                onChange={(event) => setReason(event.target.value)}
                className="w-full rounded-lg border border-neutral-300 bg-white p-3 text-sm"
              />

              <div
                id="enrollment-reason-hint"
                className="flex flex-wrap justify-between gap-2 text-xs"
              >
                <span className="text-neutral-600">
                  {t("reasonHint")}
                </span>

                <span
                  className={
                    reasonLength > 500
                      ? "font-semibold text-red-700"
                      : "text-neutral-600"
                  }
                >
                  {reasonLength}/500
                </span>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="secondary"
                disabled={busy}
                onClick={closeRejection}
              >
                {t("cancel")}
              </Button>

              <Button
                type="submit"
                variant="danger"
                disabled={disabled || reasonLength > 500}
              >
                {busy ? t("processing") : t("reject")}
              </Button>
            </div>
          </form>
        )}
      </dialog>
    </section>
  );
}
