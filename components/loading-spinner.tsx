export function LoadingSpinner() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] w-full items-center justify-center bg-background">
      <div
        className="relative h-10 w-10"
        role="status"
        aria-label="Loading"
      >
        <div className="absolute inset-0 rounded-full border-2 border-muted" />
        <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-primary border-r-primary/40" />
        <span className="sr-only">Loading</span>
      </div>
    </div>
  );
}
