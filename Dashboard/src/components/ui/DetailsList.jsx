/** Label/value pairs, e.g. on a profile page. Empty values show a dash. */
export function DetailsList({ items }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[max-content_1fr]">
      {items.map((item) => (
        <div key={item.label} className="contents">
          <dt className="text-sm font-medium text-neutral-600">{item.label}</dt>
          <dd className="break-words">{item.value || "–"}</dd>
        </div>
      ))}
    </dl>
  );
}
