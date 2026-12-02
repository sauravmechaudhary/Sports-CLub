import { ArrowLeft } from "lucide-react";
import { useEffect, useRef } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { useTranslations } from "use-intl";

import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { cx } from "@/lib/cx";
import { IN_POPUP, tellSite } from "@/lib/embed";
import { SITE_URL } from "@/lib/site";

// Heights of the level bars (Beginner → Advanced), in pixels.
const STEP_HEIGHTS = [22, 43, 64];

// The "Log in" / "Create account" tabs, shown on those two pages only.
const TABS = [
  { href: "/login", label: "login" },
  { href: "/signup", label: "signup" },
];

/**
 * The login pop-up, styled like the public website's (frontend/): "Back to home" and
 * the language switch above a two-part box, the club panel with the sword photo on the
 * left and the page (log in, create account, forgot password, …) on the right.
 * The public website's "Log in" and "Join the club" buttons show this in a pop-up over
 * the website (pop-up mode, see lib/embed.js): there the page is see-through around the
 * box, and "Back to home", Esc or a click outside the box close the pop-up.
 */
export function AuthLayout() {
  const t = useTranslations("Auth.layout");
  const { pathname } = useLocation();
  const showTabs = TABS.some((tab) => tab.href === pathname);
  const pressedOutside = useRef(false);

  // Pop-up mode: the website shows the pop-up once it is drawn, and Esc closes it.
  useEffect(() => {
    if (!IN_POPUP) return undefined;
    tellSite({ type: "ready" });
    const onKey = (event) => {
      if (event.key === "Escape" && !event.defaultPrevented)
        tellSite({ type: "close" });
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Pop-up mode: a click on the dark area (the elements marked data-outside) closes it.
  // Only when the press started there too, so selecting text in a field and letting go
  // outside the box doesn't close it.
  const isOutside = (target) =>
    target instanceof Element && target.hasAttribute("data-outside");
  const outsideClicks = IN_POPUP && {
    onPointerDown: (event) => {
      pressedOutside.current = isOutside(event.target);
    },
    onClick: (event) => {
      if (pressedOutside.current && isOutside(event.target))
        tellSite({ type: "close" });
    },
  };

  return (
    <div
      data-outside
      {...outsideClicks}
      className={cx(
        "min-h-dvh px-3 py-3 sm:px-4 sm:py-6",
        !IN_POPUP && "bg-navy",
      )}
    >
      <div data-outside className="mx-auto max-w-5xl">
        <div
          data-outside
          className="mb-3 flex items-center justify-between gap-3 sm:mb-4"
        >
          <a
            href={SITE_URL}
            onClick={goHome}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-white/30 px-3 text-sm font-semibold text-white/85 hover:bg-white/10 hover:text-white"
          >
            <ArrowLeft aria-hidden className="size-4" />
            {t("backHome")}
          </a>
          <LanguageSwitcher tone="dark" />
        </div>

        <div className="grid overflow-hidden rounded-2xl bg-white shadow-[0_30px_80px_rgba(0,0,0,0.55)] md:grid-cols-[1.1fr_1fr]">
          <ClubPanel />
          <main className="flex min-w-0 flex-col justify-center gap-5 p-5 sm:p-9">
            {showTabs && (
              <nav
                aria-label={t("tabsLabel")}
                className="flex gap-1 border-b border-neutral-200"
              >
                {TABS.map((tab) => (
                  <NavLink
                    key={tab.href}
                    to={tab.href}
                    end
                    className={({ isActive }) =>
                      cx(
                        "-mb-px border-b-[3px] px-3.5 py-2.5 text-lg font-semibold",
                        isActive
                          ? "border-brand-500 text-ink"
                          : "border-transparent text-neutral-500 hover:text-ink",
                      )
                    }
                  >
                    {t(tab.label)}
                  </NavLink>
                ))}
              </nav>
            )}
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}

/**
 * Links to the website's Home. In pop-up mode they ask the website to close the pop-up
 * and show Home, instead of loading the website inside the pop-up.
 */
function goHome(event) {
  if (!IN_POPUP) return;
  event.preventDefault();
  tellSite({ type: "close", home: true });
}

/** Left half: club name, short intro and the three levels, over the sword photo. */
function ClubPanel() {
  const t = useTranslations("Auth.layout");
  return (
    <div className="relative overflow-hidden bg-navy text-white md:min-h-[600px]">
      {/* Phone: a strip under the text. Desktop: along the bottom of the panel. */}
      <img
        src="/login-bg.avif"
        alt=""
        aria-hidden
        className="pointer-events-none absolute left-0 top-[70px] w-[130%] max-w-none select-none md:-bottom-4 md:-left-[6%] md:top-auto md:w-[150%]"
      />
      {/* Dark at the top so the text is easy to read, lighter where the sword is. */}
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(11,16,32,1) 0%, rgba(11,16,32,0.85) 40%, rgba(11,16,32,0.25) 70%, rgba(11,16,32,0.55) 100%)",
        }}
      />

      <div className="relative flex flex-col gap-7 px-5 pt-6 sm:px-9 sm:pt-9">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-500">
            {t("eyebrow")}
          </p>
          <p className="mb-3 mt-2 font-display text-[2.6rem] font-bold uppercase leading-[0.95] sm:text-6xl">
            <a
              href={SITE_URL}
              onClick={goHome}
              className="hover:text-brand-500"
            >
              {t("brand")}
            </a>
          </p>
          <p className="max-w-[32ch] text-base leading-relaxed text-white/90 sm:text-lg">
            {t("lead")}
          </p>
        </div>

        {/* Desktop only: there is no room for the level bars on a phone. */}
        <div className="hidden max-w-sm flex-col gap-2.5 md:flex">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/70">
            {t("levelsTitle")}
          </p>
          <ol className="grid grid-cols-3 items-end gap-1.5">
            {STEP_HEIGHTS.map((height, index) => (
              <li key={height} className="flex flex-col gap-1.5">
                <span
                  aria-hidden
                  className="block rounded-t bg-gradient-to-b from-brand-500 to-brand-500/35"
                  style={{ height }}
                />
                <span className="text-[13px] font-semibold">
                  {t(`levels.${index + 1}`)}
                </span>
              </li>
            ))}
          </ol>
          <p className="text-[13px] text-white/70">{t("levelsNote")}</p>
        </div>
      </div>

      {/* Phone only: room for the sword strip under the text. */}
      <div className="h-[140px] md:hidden" />
    </div>
  );
}
