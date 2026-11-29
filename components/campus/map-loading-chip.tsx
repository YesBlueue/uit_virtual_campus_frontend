/**
 * Loading overlay for the 3D map: a thin progress bar along the top edge and a
 * small chip with a spinner. `percent` is the real model download progress;
 * omit it while the 3D code itself is still downloading.
 */
export function MapLoadingChip({ percent }: { percent?: number }) {
  const shown = percent === undefined ? undefined : Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div role="status" aria-live="polite" className="pointer-events-none absolute inset-0 z-10 grid place-items-center">
      <div
        className="absolute top-0 left-0 h-[3px] bg-brand-500 transition-[width] duration-300"
        style={{ width: `${shown ?? 4}%` }}
      />
      <div className="flex items-center gap-2.5 rounded-full border border-(--border-default) bg-gray-0 px-4 py-2 shadow-sm">
        <span
          aria-hidden
          className="loading-anim size-4 animate-spin rounded-full border-2 border-brand-100 border-t-brand-500"
        />
        <span className="text-small text-heading">
          Loading 3D map{shown === undefined ? "…" : ` · ${shown}%`}
        </span>
      </div>
    </div>
  );
}
