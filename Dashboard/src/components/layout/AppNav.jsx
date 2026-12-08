import { SITE_URL } from "@/lib/site";
import {
  CalendarDays,
  Clock,
  Download,
  Ellipsis,
  GraduationCap,
  Layers,
  LogOut,
  Mail,
  Images,
  ScrollText,
  SignalHigh,
  Swords,
  UserRound,
  Users,
} from "lucide-react";
import { Link, useLocation } from "react-router";
import { useTranslations } from "use-intl";

import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { NotificationMenu } from "@/components/notifications/NotificationMenu";
import { Logo } from "@/components/ui/Logo";
import { useAuth } from "@/context/AuthContext";
import { cx } from "@/lib/cx";

const ITEMS = {
  calendar: { key: "calendar", href: "/calendar", icon: CalendarDays },
  classes: { key: "classes", href: "/classes", icon: Layers },
  teaching: { key: "teaching", href: "/teaching", icon: GraduationCap },
  profile: { key: "profile", href: "/profile", icon: UserRound },
  people: { key: "people", href: "/admin/people", icon: Users },
  groups: { key: "groups", href: "/admin/groups", icon: Layers },
  sessions: { key: "sessions", href: "/admin/sessions", icon: Clock },
  disciplines: { key: "disciplines", href: "/admin/disciplines", icon: Swords },
  levels: { key: "levels", href: "/admin/levels", icon: SignalHigh },
  export: { key: "export", href: "/admin/export", icon: Download },
  auditLog: { key: "auditLog", href: "/admin/audit-log", icon: ScrollText },
  messages: { key: "messages", href: "/admin/messages", icon: Mail },
  gallery: { key: "gallery", href: "/admin/gallery", icon: Images },
  more: { key: "more", href: "/admin", icon: Ellipsis },
};

// What each role sees. The bottom bar on phones has room for at most five items, so
// admins get a "More" page with the rest.
const SIDEBAR = {
  MEMBER: ["calendar", "classes", "profile"],
  INSTRUCTOR: ["calendar", "classes", "teaching", "profile"],
  ADMIN: [
    "calendar",
    "people",
    "groups",
    "sessions",
    "disciplines",
    "levels",
    "export",
    "auditLog",
    "messages",
    "gallery",
    "profile",
  ],
};
const BOTTOM_BAR = {
  MEMBER: ["calendar", "classes", "profile"],
  INSTRUCTOR: ["calendar", "classes", "teaching", "profile"],
  ADMIN: ["calendar", "people", "groups", "sessions", "more"],
};

/** The item whose link is the longest match for the current URL is the active one. */
function activeKey(pathname, keys) {
  return keys
    .filter(
      (key) =>
        pathname === ITEMS[key].href ||
        pathname.startsWith(`${ITEMS[key].href}/`),
    )
    .sort((a, b) => ITEMS[b].href.length - ITEMS[a].href.length)[0];
}

export function AppNav({ role, name }) {
  const t = useTranslations("Nav");
  const { pathname } = useLocation();
  const sidebarActive = activeKey(pathname, SIDEBAR[role]);
  const bottomActive = activeKey(pathname, BOTTOM_BAR[role]);

  return (
    <>
      {/* Phones: top bar with the app name, language and log out */}
      <header className="relative flex items-center justify-between gap-2 bg-navy px-3 py-2 text-white md:hidden">
        <a
          href={`${SITE_URL}/`}
          className="flex min-w-0 items-center gap-2 font-display text-sm font-bold uppercase sm:text-lg leading-tight tracking-wide transition-opacity hover:opacity-80"
        >
          <Logo />
          {t("appName")}
        </a>
        <div className="flex shrink-0 items-center gap-1">
          <NotificationMenu tone="dark" />
          <LanguageSwitcher tone="dark" />
          {/* Icon only, so the app name has room on narrow phones. */}
          <LogoutButton label={t("logout")} iconOnly />
        </div>
      </header>

      {/* Desktop: sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col bg-navy text-white md:sticky md:top-0 md:flex md:h-dvh">
        <a
          href={`${SITE_URL}/`}
          className="flex items-center gap-2.5 px-6 py-5 font-display text-xl font-bold uppercase leading-tight tracking-wide transition-opacity hover:opacity-80"
        >
          <Logo />
          {t("appName")}
        </a>
        <nav aria-label={t("main")} className="flex-1 overflow-y-auto px-3">
          <ul className="flex flex-col gap-1">
            {SIDEBAR[role].map((key) => {
              const { href, icon: Icon } = ITEMS[key];
              const active = key === sidebarActive;
              return (
                <li key={key}>
                  <Link
                    to={href}
                    aria-current={active ? "page" : undefined}
                    className={cx(
                      "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium",
                      active
                        ? "bg-white/10 text-brand-500"
                        : "text-white/75 hover:bg-white/10 hover:text-white",
                    )}
                  >
                    <Icon aria-hidden className="size-5" />
                    {t(key)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="border-t border-white/10 p-4">
          <LanguageSwitcher tone="dark" className="mb-3" />
          <p className="mb-2 truncate text-sm text-white/75">
            {t("signedInAs", { name })}
          </p>
          <LogoutButton label={t("logout")} />
        </div>
      </aside>

      {/* Phones: bottom navigation */}
      <nav
        aria-label={t("main")}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="flex">
          {BOTTOM_BAR[role].map((key) => {
            const { href, icon: Icon } = ITEMS[key];
            const active = key === bottomActive;
            return (
              <li key={key} className="flex-1">
                <Link
                  to={href}
                  aria-current={active ? "page" : undefined}
                  className={cx(
                    "flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium",
                    active ? "text-brand-700" : "text-neutral-600",
                  )}
                >
                  <Icon aria-hidden className="size-6" />
                  {t(key)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

/** iconOnly: shows just the icon; the label stays available to screen readers and as a tooltip. */
function LogoutButton({ label, iconOnly = false }) {
  const { logout } = useAuth();

  return (
    <button
      type="button"
      onClick={async () => {
        await logout();
        window.location.replace(`${SITE_URL}/?auth=login`);
      }}
      aria-label={iconOnly ? label : undefined}
      title={iconOnly ? label : undefined}
      className={cx(
        "flex min-h-11 items-center gap-2 rounded-lg text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white",
        iconOnly ? "min-w-11 justify-center" : "px-3",
      )}
    >
      <LogOut aria-hidden className="size-5" />
      {!iconOnly && label}
    </button>
  );
}
