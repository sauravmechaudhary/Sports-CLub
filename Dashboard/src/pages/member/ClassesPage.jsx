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
import { PageHeader } from "@/components/ui/PageHeader";
import { PageStatus } from "@/components/ui/PageStatus";

import { usePageTitle } from "@/hooks/usePageTitle";

const PAGE_SIZE = 12;

const GROUP_TONES = {
  AVAILABLE: "neutral",
  PENDING: "amber",
  ENROLLED: "green",
  TEACHING: "blue",
};

const REQUEST_TONES = {
  PENDING: "amber",
  APPROVED: "green",
  REJECTED: "red",
  WITHDRAWN: "neutral",
};

const REQUEST_STATUSES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "WITHDRAWN",
];

function useEnrollmentList(load, page, status, version, scope) {
  const [state, setState] = useState({
    data: null,
    error: null,
    loading: true,
  });

  useEffect(() => {
    let active = true;

    setState({
      data: null,
      error: null,
      loading: true,
    });

    const query = {
      page,
      pageSize: PAGE_SIZE,
      ...(status ? { status } : {}),
      ...(scope ? { scope } : {}),
    };

    load(query).then(
      (data) => {
        if (active) {
          setState({
            data,
            error: null,
            loading: false,
          });
        }
      },
      (error) => {
        if (active) {
          setState({
            data: null,
            error,
            loading: false,
          });
        }
      },
    );

    return () => {
      active = false;
    };
  }, [load, page, status, version, scope]);

  return state;
}

function EnrollmentPagination({
  page,
  totalPages,
  onChange,
  disabled,
}) {
  const t = useTranslations("Common");

  if (totalPages <= 1 && page <= 1) return null;

  return (
    <nav
      aria-label={t("pagination")}
      className="mt-4 flex flex-wrap items-center justify-between gap-2"
    >
      <Button
        variant="secondary"
        size="sm"
        disabled={disabled || page <= 1}
        onClick={() => onChange(page - 1)}
      >
        {t("previous")}
      </Button>

      <span className="text-sm text-neutral-700">
        {t("pageOf", {
          page,
          pageCount: Math.max(totalPages, 1),
        })}
      </span>

      <Button
        variant="secondary"
        size="sm"
        disabled={disabled || page >= totalPages}
        onClick={() => onChange(page + 1)}
      >
        {t("next")}
      </Button>
    </nav>
  );
}

function GroupCard({
  group,
  recommended = false,
  disabled,
  onRequest,
  onWithdraw,
}) {
  const t = useTranslations("Enrollment");

  const instructors = group.instructors
    .map((person) =>
      [person.firstName, person.lastName]
        .filter(Boolean)
        .join(" "),
    )
    .join(", ");

  return (
    <Card
      className={
        "flex min-w-0 flex-col gap-3" +
        (recommended
          ? " ring-1 ring-brand-500 !border-brand-500 !bg-brand-500/5"
          : "")
      }
    >
      {recommended && (
        <p className="text-sm font-semibold text-neutral-800">
          <span aria-hidden="true" className="mr-1 text-brand-600">
            ★
          </span>
          {t("matchesInterests")}
        </p>
      )}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="break-words text-lg font-semibold">
          {group.name}
        </h3>

        <Badge tone={GROUP_TONES[group.enrollmentStatus]}>
          {t(`groupStatus.${group.enrollmentStatus}`)}
        </Badge>
      </div>

      <p className="text-sm text-neutral-600">
        {[group.discipline?.name, group.level?.name]
          .filter(Boolean)
          .join(" · ")}
      </p>

      {group.description && (
        <p className="whitespace-pre-wrap break-words text-sm">
          {group.description}
        </p>
      )}

      <dl className="space-y-2 text-sm">
        {group.location && (
          <div>
            <dt className="font-medium">
              {t("location")}
            </dt>
            <dd className="break-words text-neutral-600">
              {group.location}
            </dd>
          </div>
        )}

        {instructors && (
          <div>
            <dt className="font-medium">
              {t("instructors")}
            </dt>
            <dd className="break-words text-neutral-600">
              {instructors}
            </dd>
          </div>
        )}
      </dl>

      <div className="mt-auto pt-2">
        {group.canRequest && (
          <Button
            className="w-full"
            disabled={disabled}
            onClick={() => onRequest(group)}
          >
            {t("requestToJoin")}
          </Button>
        )}

        {group.enrollmentStatus === "PENDING" &&
          group.pendingRequest && (
            <Button
              className="w-full"
              variant="secondary"
              disabled={disabled}
              onClick={() =>
                onWithdraw(
                  group.pendingRequest.id,
                  group.name,
                )
              }
            >
              {t("withdraw")}
            </Button>
          )}
      </div>
    </Card>
  );
}

function ClassDiscoverySection({
  headingId,
  title,
  description,
  groups,
  page,
  onPageChange,
  recommended = false,
  emptyMessage,
  disabled,
  onRetry,
  onRequest,
  onWithdraw,
}) {
  return (
    <section aria-labelledby={headingId}>
      <h2
        id={headingId}
        className="text-xl font-semibold"
      >
        {title}
      </h2>

      {description && (
        <p className="mt-1 text-sm text-neutral-600">
          {description}
        </p>
      )}

      <div className="mt-4">
        {!groups.data ? (
          <PageStatus
            error={groups.error}
            onRetry={onRetry}
          />
        ) : (
          <>
            {groups.data.items.length === 0 ? (
              <Card>
                <p className="text-neutral-600">
                  {emptyMessage}
                </p>
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {groups.data.items.map((group) => (
                  <GroupCard
                    key={group.id}
                    group={group}
                    recommended={recommended}
                    disabled={disabled}
                    onRequest={onRequest}
                    onWithdraw={onWithdraw}
                  />
                ))}
              </div>
            )}

            <EnrollmentPagination
              page={page}
              totalPages={groups.data.totalPages}
              onChange={onPageChange}
              disabled={disabled}
            />
          </>
        )}
      </div>
    </section>
  );
}

function HistoryItem({
  item,
  disabled,
  onWithdraw,
  highlighted = false,
}) {
  const t = useTranslations("Enrollment");
  const format = useFormatter();

  const groupName = item.classGroup?.name || "—";

  function dateLabel(value) {
    return format.dateTime(
      new Date(value),
      "weekdayDate",
    );
  }

  return (
    <li
      id={`enrollment-request-${item.id}`}
      className={
        "flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between" +
        (highlighted
          ? " rounded-lg bg-brand-500/10 ring-1 ring-brand-500 px-3"
          : "")
      }
    >
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="break-words font-semibold">
            {groupName}
          </h3>

          <Badge tone={REQUEST_TONES[item.status]}>
            {t(`requestStatus.${item.status}`)}
          </Badge>
        </div>

        <p className="text-sm text-neutral-600">
          {t("requestedAt")}:{" "}
          {dateLabel(item.requestedAt)}
        </p>

        {item.resolvedAt && (
          <p className="text-sm text-neutral-600">
            {t("resolvedAt")}:{" "}
            {dateLabel(item.resolvedAt)}
          </p>
        )}

        {item.status === "REJECTED" &&
          item.rejectionReason && (
            <div className="rounded-lg bg-neutral-50 p-3 text-sm">
              <p className="font-medium">
                {t("rejectionReasonLabel")}
              </p>

              <p className="mt-1 whitespace-pre-wrap break-words">
                {item.rejectionReason}
              </p>
            </div>
          )}
      </div>

      {item.canWithdraw && (
        <Button
          variant="secondary"
          size="sm"
          disabled={disabled}
          onClick={() =>
            onWithdraw(item.id, groupName)
          }
        >
          {t("withdraw")}
        </Button>
      )}
    </li>
  );
}

export function ClassesPage() {
  const t = useTranslations("Enrollment");
  const tAll = useTranslations();

  usePageTitle(t("title"));

  const [groupPage, setGroupPage] = useState(1);
  const [recommendedPage, setRecommendedPage] = useState(1);
  const location = useLocation();
  const notificationParams = new URLSearchParams(location.search);
  const requestedStatus = notificationParams.get("status");
  const notificationRequestId = notificationParams.get("requestId");

  const notificationStatus = REQUEST_STATUSES.includes(requestedStatus)
    ? requestedStatus
    : "";

  const [historyPage, setHistoryPage] = useState(1);
  const [status, setStatus] = useState(notificationStatus);
  const [highlightedRequestId, setHighlightedRequestId] = useState(null);

  const historyRef = useRef(null);
  const [version, setVersion] = useState(0);

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const mutationLock = useRef(false);

  const recommended = useEnrollmentList(
    enrollmentApi.listAvailableGroups,
    recommendedPage,
    "",
    version,
    "recommended",
  );

  const groups = useEnrollmentList(
    enrollmentApi.listAvailableGroups,
    groupPage,
    "",
    version,
    "other",
  );

  const interests =
    recommended.data?.interests ??
    groups.data?.interests ??
    [];

  const hasInterests = interests.length > 0;

  const history = useEnrollmentList(
    enrollmentApi.listOwnRequests,
    historyPage,
    status,
    version,
  );

  const loading =
    recommended.loading ||
    groups.loading ||
    history.loading;
  const disabled = busy || loading;

  useEffect(() => {
    if (
      groups.data &&
      groupPage > Math.max(groups.data.totalPages, 1)
    ) {
      setGroupPage(
        Math.max(groups.data.totalPages, 1),
      );
    }
  }, [groups.data, groupPage]);

  useEffect(() => {
    if (
      recommended.data &&
      recommendedPage >
        Math.max(recommended.data.totalPages, 1)
    ) {
      setRecommendedPage(
        Math.max(recommended.data.totalPages, 1),
      );
    }
  }, [recommended.data, recommendedPage]);

  useEffect(() => {
    if (
      history.data &&
      historyPage > Math.max(history.data.totalPages, 1)
    ) {
      setHistoryPage(
        Math.max(history.data.totalPages, 1),
      );
    }
  }, [history.data, historyPage]);

  useEffect(() => {
    if (location.hash !== "#enrollment-history") return;

    setStatus(notificationStatus);
    setHistoryPage(1);
    setHighlightedRequestId(notificationRequestId);

    historyRef.current?.scrollIntoView({
      block: "start",
    });
  }, [
    location.key,
    location.hash,
    notificationStatus,
    notificationRequestId,
  ]);

  useEffect(() => {
    if (
      !highlightedRequestId ||
      !history.data ||
      history.loading ||
      status !== notificationStatus ||
      location.hash !== "#enrollment-history"
    ) {
      return;
    }

    const matchingRequest = history.data.items.find(
      (item) => item.id === highlightedRequestId,
    );

    if (!matchingRequest) return;

    document
      .getElementById(`enrollment-request-${matchingRequest.id}`)
      ?.scrollIntoView({ block: "center" });
  }, [
    highlightedRequestId,
    history.data,
    history.loading,
    status,
    notificationStatus,
    location.hash,
  ]);

  function manualRefresh() {
    setNotice(null);
    refresh();
  }

  function refresh() {
    setVersion((previous) => previous + 1);
  }

  async function mutate(action, successKey) {
    if (mutationLock.current || disabled) return;

    mutationLock.current = true;
    setBusy(true);
    setNotice(null);

    try {
      await action();

      setNotice({
        status: "success",
        message: t(successKey),
      });

      setHistoryPage(1);
    } catch (error) {
      setNotice(errorToActionState(error, tAll));
    } finally {
      refresh();
      setBusy(false);
      mutationLock.current = false;
    }
  }

  function requestToJoin(group) {
    if (disabled || !group.canRequest) return;

    if (!window.confirm(
      t("requestConfirm", { group: group.name }),
    )) {
      return;
    }

    mutate(
      () => enrollmentApi.requestToJoin(group.id),
      "requestSuccess",
    );
  }

  function withdrawRequest(requestId, groupName) {
    if (disabled) return;

    if (!window.confirm(
      t("withdrawConfirm", { group: groupName }),
    )) {
      return;
    }

    mutate(
      () => enrollmentApi.withdrawRequest(requestId),
      "withdrawSuccess",
    );
  }

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("intro")}
        actions={
          <Button
            variant="secondary"
            disabled={disabled}
            onClick={manualRefresh}
          >
            {t("refresh")}
          </Button>
        }
      />

      {notice && (
        <div
          role={notice.status === "error" ? "alert" : "status"}
          className={
            "mb-4 rounded-lg border p-3 text-sm " +
            (notice.status === "error"
              ? "border-red-200 bg-red-50 text-red-900"
              : "border-green-200 bg-green-50 text-green-900")
          }
        >
          {notice.message}
        </div>
      )}

      {busy && (
        <p
          role="status"
          className="mb-4 text-sm text-neutral-600"
        >
          {t("processing")}
        </p>
      )}

      <div className="space-y-6">
        {hasInterests && (
          <section aria-labelledby="member-interests-heading">
            <h2
              id="member-interests-heading"
              className="mb-3 text-sm font-semibold"
            >
              {t("yourInterests")}
            </h2>

            <div className="flex flex-wrap gap-2">
              {interests.map((interest) => (
                <span
                  key={interest.id}
                  className="rounded-full border border-brand-500 bg-brand-500/10 px-3 py-1.5 text-sm font-medium"
                >
                  {interest.name}
                </span>
              ))}
            </div>
          </section>
        )}

        {(hasInterests || !recommended.data) && (
          <ClassDiscoverySection
            headingId="recommended-classes-heading"
            title={t("recommendedTitle")}
            description={t("recommendedDescription")}
            groups={recommended}
            page={recommendedPage}
            onPageChange={setRecommendedPage}
            recommended
            emptyMessage={t("noRecommendedGroups")}
            disabled={disabled}
            onRetry={refresh}
            onRequest={requestToJoin}
            onWithdraw={withdrawRequest}
          />
        )}

        <div className={hasInterests ? "border-t border-neutral-200 pt-6" : ""}>
          <ClassDiscoverySection
            headingId="discover-classes-heading"
            title={t(
              hasInterests ? "otherClassesTitle" : "discoverTitle"
            )}
            description={
              hasInterests ? t("otherClassesDescription") : undefined
            }
            groups={groups}
            page={groupPage}
            onPageChange={setGroupPage}
            emptyMessage={t(
              hasInterests ? "noOtherGroups" : "noGroups"
            )}
            disabled={disabled}
            onRetry={refresh}
            onRequest={requestToJoin}
            onWithdraw={withdrawRequest}
          />
        </div>

        <div
          id="enrollment-history"
          ref={historyRef}
          className="scroll-mt-4"
        >
        <Card
          title={t("historyTitle")}
          actions={
            <select
              aria-label={t("allStatuses")}
              className="min-h-11 rounded-lg border border-neutral-300 bg-white px-3 text-sm"
              value={status}
              disabled={busy}
              onChange={(event) => {
                setStatus(event.target.value);
                setHistoryPage(1);
                setHighlightedRequestId(null);
              }}
            >
              <option value="">
                {t("allStatuses")}
              </option>

              {REQUEST_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {t(`requestStatus.${value}`)}
                </option>
              ))}
            </select>
          }
        >
          {!history.data ? (
            <PageStatus
              error={history.error}
              onRetry={refresh}
            />
          ) : (
            <>
              {history.data.items.length === 0 ? (
                <p className="text-neutral-600">
                  {t("noRequests")}
                </p>
              ) : (
                <ul className="divide-y divide-neutral-200">
                  {history.data.items.map((item) => (
                    <HistoryItem
                      key={item.id}
                      item={item}
                      disabled={disabled}
                      highlighted={item.id === highlightedRequestId}
                      onWithdraw={withdrawRequest}
                    />
                  ))}
                </ul>
              )}

              <EnrollmentPagination
                page={historyPage}
                totalPages={history.data.totalPages}
                onChange={setHistoryPage}
                disabled={disabled}
              />
            </>
          )}
        </Card>
        </div>
      </div>
    </>
  );
}
