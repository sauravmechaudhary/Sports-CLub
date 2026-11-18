import { cx } from "@/lib/cx";

/** A white box with an optional heading, used to group content on a page. */
export function Card({ title, description, actions, className, children }) {
  return (
    <section
      className={cx(
        "rounded-xl border border-neutral-200 bg-white p-4 sm:p-6",
        className,
      )}
      aria-label={title}
    >
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            {title && <h2 className="text-lg font-semibold">{title}</h2>}
            {description && (
              <p className="mt-1 text-sm text-neutral-600">{description}</p>
            )}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}
