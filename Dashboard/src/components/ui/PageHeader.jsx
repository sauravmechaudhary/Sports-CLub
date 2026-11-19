import { ChevronLeft } from "lucide-react";
import { Link } from "react-router";

/** Page title with optional description, action buttons and a back link ({ href, label }). */
export function PageHeader({ title, description, actions, back }) {
  return (
    <header className="mb-6">
      {back && (
        <Link
          to={back.href}
          className="-ml-2 mb-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
        >
          <ChevronLeft aria-hidden className="size-4" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {title}
          </h1>
          {description && (
            <div className="mt-1 text-neutral-600">{description}</div>
          )}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}
