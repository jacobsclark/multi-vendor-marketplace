export function Loading() {
  return (
    <p className="muted" data-testid="loading">
      Loading…
    </p>
  );
}

export function ErrorMessage({ error }: { error: Error | string }) {
  return (
    <p className="alert alert-error" role="alert" data-testid="error-message">
      {typeof error === 'string' ? error : error.message}
    </p>
  );
}
