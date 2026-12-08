import {
  Clock,
  Download,
  Layers,
  Mail,
  Images,
  ScrollText,
  SignalHigh,
  Swords,
  UserRound,
  Users,
} from "lucide-react";
import { Link } from "react-router";
import { useTranslations } from "use-intl";

import { peopleApi } from "@/api/endpoints";
import { Badge } from "@/components/ui/Badge";
import { PageHeader } from "@/components/ui/PageHeader";
import { useApi } from "@/hooks/useApi";
import { usePageTitle } from "@/hooks/usePageTitle";

/** Admin start page; also the "More" tab of the bottom navigation on phones. */
export function AdminHubPage() {
  const t = useTranslations("Admin.hub");
  const tNav = useTranslations("Nav");
  usePageTitle(t("title"));
  // The links work without this number, so a failed request just hides the banner.
  const { data } = useApi(peopleApi.pendingCount, []);
  const pending = data?.count ?? 0;

  const links = [
    {
      href: "/admin/people",
      title: tNav("people"),
      text: t("peopleDesc"),
      icon: Users,
    },
    {
      href: "/admin/groups",
      title: tNav("groups"),
      text: t("groupsDesc"),
      icon: Layers,
    },
    {
      href: "/admin/sessions",
      title: tNav("sessions"),
      text: t("sessionsDesc"),
      icon: Clock,
    },
    {
      href: "/admin/disciplines",
      title: tNav("disciplines"),
      text: t("disciplinesDesc"),
      icon: Swords,
    },
    {
      href: "/admin/levels",
      title: tNav("levels"),
      text: t("levelsDesc"),
      icon: SignalHigh,
    },
    {
      href: "/admin/export",
      title: tNav("export"),
      text: t("exportDesc"),
      icon: Download,
    },
    {
      href: "/admin/audit-log",
      title: tNav("auditLog"),
      text: t("auditLogDesc"),
      icon: ScrollText,
    },
    {
      href: "/admin/messages",
      title: tNav("messages"),
      text: t("messagesDesc"),
      icon: Mail,
    },
    {
      href: "/admin/gallery",
      title: tNav("gallery"),
      text: t("galleryDesc"),
      icon: Images,
    },
    {
      href: "/profile",
      title: tNav("profile"),
      text: t("profileDesc"),
      icon: UserRound,
    },
  ];

  return (
    <>
      <PageHeader title={t("title")} description={t("intro")} />
      {pending > 0 && (
        <Link
          to="/admin/people?status=PENDING"
          className="mb-6 flex min-h-11 items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 font-medium text-amber-900"
        >
          <Badge tone="amber">{pending}</Badge>
          {t("pending", { count: pending })}
        </Link>
      )}
      <ul className="grid gap-3 sm:grid-cols-2">
        {links.map(({ href, title, text, icon: Icon }) => (
          <li key={href}>
            <Link
              to={href}
              className="flex h-full items-start gap-3 rounded-xl border border-neutral-200 bg-white p-4 hover:border-brand-600"
            >
              <Icon
                aria-hidden
                className="mt-0.5 size-6 shrink-0 text-brand-700"
              />
              <span>
                <span className="block font-semibold">{title}</span>
                <span className="text-sm text-neutral-600">{text}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
