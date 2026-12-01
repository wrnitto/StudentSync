export function Loading() {
  return <p className="muted">Loading…</p>;
}

export function ErrorMessage({ error }) {
  if (!error) return null;
  return (
    <p className="alert alert-error" role="alert">
      {error.message || String(error)}
    </p>
  );
}
