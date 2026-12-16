/** Placeholder while an auth form waits for the URL's query parameters. */
export function AuthCardSkeleton() {
  return (
    <div
      className="h-96 w-full max-w-sm animate-pulse rounded-2xl bg-muted/60"
      aria-label="Loading"
    />
  );
}
