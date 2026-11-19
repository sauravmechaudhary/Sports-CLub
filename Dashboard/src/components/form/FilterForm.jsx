import { useSearchParams } from "react-router";

/**
 * A filter form whose values live in the URL (?q=…&role=…), so filtered lists can be
 * bookmarked and shared. Submitting replaces the query string and goes back to page 1.
 */
export function FilterForm({ className, children }) {
  const [searchParams, setSearchParams] = useSearchParams();

  function handleSubmit(event) {
    event.preventDefault();
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) {
      if (typeof value === "string" && value.trim())
        params.set(key, value.trim());
    }
    setSearchParams(params);
  }

  // A new key when the URL changes resets the fields' defaultValues (e.g. after "Clear").
  return (
    <form
      key={searchParams.toString()}
      onSubmit={handleSubmit}
      className={className}
    >
      {children}
    </form>
  );
}
