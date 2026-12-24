// Shared loading / empty / error blocks so every page that fetches
// data handles all three states the same, accessible way.

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <p role="status" aria-live="polite" className="py-10 text-center text-white/60">
      <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-accent border-t-transparent align-[-2px]" aria-hidden="true" />
      {label}
    </p>
  );
}

export function Empty({ message }: { message: string }) {
  return (
    <p className="rounded-2xl border border-dashed border-white/15 bg-surface px-6 py-10 text-center text-white/60">
      {message}
    </p>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-2xl border border-red-500/40 bg-red-500/10 px-6 py-6 text-center">
      <p className="font-semibold text-red-300">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white transition hover:bg-accentDark"
        >
          Try again
        </button>
      )}
    </div>
  );
}
