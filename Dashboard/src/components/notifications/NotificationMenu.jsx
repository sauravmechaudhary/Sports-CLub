import {
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { useLocation, useNavigate } from "react-router";

import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationContext";
import { cx } from "@/lib/cx";

import { NotificationBell } from "./NotificationBell";
import { NotificationPanel } from "./NotificationPanel";

import { getDestination } from "./notificationDestination";

export function NotificationMenu({ tone = "light" }) {
  const { user } = useAuth();

  const {
    enabled,
    refresh,
    markRead,
    mutating,
  } = useNotifications();

  const navigate = useNavigate();
  const location = useLocation();

  const [open, setOpen] = useState(false);

  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const selectionRef = useRef(false);
  const generationRef = useRef(0);

  const panelId = useId();
  const dark = tone === "dark";

  useEffect(() => {
    generationRef.current += 1;
    setOpen(false);

    return () => {
      generationRef.current += 1;
    };
  }, [location.key]);

  useEffect(() => {
    if (!open) return;

    function handleOutside(event) {
      if (!rootRef.current?.contains(event.target)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }

    function handleResize() {
      if (buttonRef.current?.getClientRects().length === 0) {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleResize);

    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleResize);
    };
  }, [open]);

  function handleToggle() {
    if (open) {
      setOpen(false);
      return;
    }

    setOpen(true);
    void refresh();
  }

  function handleViewAll() {
    setOpen(false);
    navigate("/notifications");
  }

  async function handleSelect(notification) {
    if (mutating || selectionRef.current) return;

    selectionRef.current = true;
    const generation = generationRef.current;

    try {
      if (!notification.read_at) {
        const succeeded = await markRead(notification.id);

        if (!succeeded) return;
      }

      if (generationRef.current !== generation) return;

      setOpen(false);
      navigate(getDestination(notification, user.role));
    } finally {
      selectionRef.current = false;
    }
  }

  if (!enabled) return null;

  return (
    <div
      ref={rootRef}
      className={cx(
        "shrink-0",
        !dark && "relative",
      )}
    >
      <NotificationBell
        tone={tone}
        open={open}
        panelId={panelId}
        onToggle={handleToggle}
        buttonRef={buttonRef}
      />

      {open && (
        <div
          className={cx(
            "absolute z-50",
            dark
              ? "inset-x-3 top-full mt-2"
              : "right-0 top-full mt-2 w-96 max-w-[calc(100vw-2rem)]",
          )}
        >
          <NotificationPanel
            id={panelId}
            onSelect={handleSelect}
            onViewAll={handleViewAll}
          />
        </div>
      )}
    </div>
  );
}
