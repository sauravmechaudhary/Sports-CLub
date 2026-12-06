import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { USE_MOCK } from "@/api/client";
import { notificationsApi } from "@/api/endpoints";
import { useAuth } from "@/context/AuthContext";

const NotificationContext = createContext(null);

const POLL_INTERVAL = 60_000;
const LATEST_LIMIT = 5;

function isAbortError(error) {
  return error?.name === "AbortError";
}

export function NotificationProvider({ children }) {
  const { user, status } = useAuth();

  const userId = user?.id;
  const enabled =
    !USE_MOCK &&
    status === "ready" &&
    Boolean(userId);

  const [unreadCount, setUnreadCount] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [mutating, setMutating] = useState(false);
  const [revision, setRevision] = useState(0);
  const [refreshRevision, setRefreshRevision] = useState(0);

  const lifetimeRef = useRef(null);
  const refreshRef = useRef(null);
  const mutationRef = useRef(null);

  const refresh = useCallback(async () => {
    const lifetime = lifetimeRef.current;

    if (
      !enabled ||
      !lifetime ||
      lifetime.signal.aborted ||
      mutationRef.current
    ) {
      return;
    }

    if (refreshRef.current) {
      return refreshRef.current;
    }

    const options = {
      expectedUserId: userId,
      signal: lifetime.signal,
    };

    setLoading(true);

    const task = Promise.resolve().then(async () => {
      try {
        const [countResult, listResult] =
          await Promise.all([
            notificationsApi.unreadCount(options),
            notificationsApi.list(
              {
                page: 1,
                limit: LATEST_LIMIT,
                status: "all",
              },
              options,
            ),
          ]);

        if (
          lifetime.signal.aborted ||
          lifetimeRef.current !== lifetime ||
          mutationRef.current
        ) {
          return;
        }

        setUnreadCount(countResult.unreadCount);
        setNotifications(listResult.notifications);
        setRefreshRevision((value) => value + 1);
        setError(null);
      } catch (requestError) {
        if (
          !lifetime.signal.aborted &&
          lifetimeRef.current === lifetime &&
          !isAbortError(requestError)
        ) {
          setError(requestError);

          if (
            requestError?.status === 401 ||
            requestError?.status === 403
          ) {
            setUnreadCount(null);
            setNotifications([]);
          }
        }
      } finally {
        if (refreshRef.current === task) {
          refreshRef.current = null;
        }

        if (
          !lifetime.signal.aborted &&
          lifetimeRef.current === lifetime
        ) {
          setLoading(false);
        }
      }
    });

    refreshRef.current = task;
    return task;
  }, [enabled, userId]);

  useEffect(() => {
    setUnreadCount(null);
    setNotifications([]);
    setLoading(false);
    setError(null);
    setMutating(false);
    setRevision(0);
    setRefreshRevision(0);

    if (!enabled) return;

    const lifetime = new AbortController();
    lifetimeRef.current = lifetime;

    function refreshWhenVisible() {
      if (document.visibilityState === "visible") {
        void refresh();
      }
    }

    refreshWhenVisible();

    const intervalId = window.setInterval(
      refreshWhenVisible,
      POLL_INTERVAL,
    );

    window.addEventListener(
      "focus",
      refreshWhenVisible,
    );

    document.addEventListener(
      "visibilitychange",
      refreshWhenVisible,
    );

    return () => {
      lifetime.abort();

      window.clearInterval(intervalId);

      window.removeEventListener(
        "focus",
        refreshWhenVisible,
      );

      document.removeEventListener(
        "visibilitychange",
        refreshWhenVisible,
      );

      if (lifetimeRef.current === lifetime) {
        lifetimeRef.current = null;
        refreshRef.current = null;
        mutationRef.current = null;
      }
    };
  }, [enabled, refresh]);

  const runMutation = useCallback(
    async (operation) => {
      const lifetime = lifetimeRef.current;

      if (
        !enabled ||
        !lifetime ||
        lifetime.signal.aborted ||
        mutationRef.current
      ) {
        return false;
      }

      const mutation = {};
      mutationRef.current = mutation;

      setMutating(true);
      setError(null);

      let succeeded = false;

      try {
        // Finish any earlier refresh before changing read status.
        if (refreshRef.current) {
          await refreshRef.current;
        }

        lifetime.signal.throwIfAborted();

        await operation({
          expectedUserId: userId,
          signal: lifetime.signal,
        });

        if (
          lifetime.signal.aborted ||
          lifetimeRef.current !== lifetime
        ) {
          return false;
        }

        succeeded = true;
        setRevision((value) => value + 1);
      } catch (requestError) {
        if (
          !lifetime.signal.aborted &&
          lifetimeRef.current === lifetime &&
          !isAbortError(requestError)
        ) {
          setError(requestError);

          if (
            requestError?.status === 401 ||
            requestError?.status === 403
          ) {
            setUnreadCount(null);
            setNotifications([]);
          }
        }
      } finally {
        if (mutationRef.current === mutation) {
          mutationRef.current = null;
        }

        if (
          !lifetime.signal.aborted &&
          lifetimeRef.current === lifetime
        ) {
          setMutating(false);
        }
      }

      if (
        succeeded &&
        !lifetime.signal.aborted &&
        lifetimeRef.current === lifetime
      ) {
        await refresh();

        return (
          !lifetime.signal.aborted &&
          lifetimeRef.current === lifetime
        );
      }

      return false;
    },
    [enabled, userId, refresh],
  );

  const markRead = useCallback(
    (id) =>
      runMutation((options) =>
        notificationsApi.markRead(id, options),
      ),
    [runMutation],
  );

  const markUnread = useCallback(
    (id) =>
      runMutation((options) =>
        notificationsApi.markUnread(id, options),
      ),
    [runMutation],
  );

  const markAllRead = useCallback(
    () =>
      runMutation((options) =>
        notificationsApi.markAllRead(options),
      ),
    [runMutation],
  );

  const value = useMemo(
    () => ({
      enabled,
      unreadCount,
      notifications,
      loading,
      error,
      mutating,
      revision,
      refreshRevision,
      refresh,
      markRead,
      markUnread,
      markAllRead,
    }),
    [
      enabled,
      unreadCount,
      notifications,
      loading,
      error,
      mutating,
      revision,
      refreshRevision,
      refresh,
      markRead,
      markUnread,
      markAllRead,
    ],
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);

  if (!context) {
    throw new Error(
      "useNotifications requires NotificationProvider",
    );
  }

  return context;
}
