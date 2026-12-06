import { Outlet } from "react-router";
import { useTranslations } from "use-intl";

import { useAuth } from "@/context/AuthContext";
import { NotificationMenu } from "@/components/notifications/NotificationMenu";
import { NotificationProvider } from "@/context/NotificationContext";
import { fullName } from "@/lib/names";

import { AppNav } from "./AppNav";

/** Layout for every page that requires login: sidebar on desktop, bottom bar on phones. */
export function AppLayout() {
  const t = useTranslations("Nav");
  const { user } = useAuth();

  return (
    <NotificationProvider key={user.id}>
      <div className="min-h-dvh md:flex">
        <a
          href="#main"
          className="sr-only z-50 rounded-lg bg-white px-4 py-3 font-semibold focus:not-sr-only focus:fixed focus:left-2 focus:top-2"
        >
          {t("skipToContent")}
        </a>
        <AppNav role={user.role} name={fullName(user)} />
        {/* Bottom padding on phones leaves room for the fixed bottom navigation. */}
        <main
          id="main"
          className="min-w-0 flex-1 px-4 pb-28 pt-4 md:px-8 md:pb-10 md:pt-8"
        >
          <div className="mx-auto max-w-5xl">
            <div className="mb-3 hidden justify-end md:flex">
              <NotificationMenu />
            </div>
            <Outlet />
          </div>
        </main>
      </div>
    </NotificationProvider>
  );
}
