import { Logo } from "@/components/common/logo";

/** Loading state shaped like the studio, to avoid layout jumps. */
export function StudioSkeleton() {
  return (
    <div
      className="flex h-dvh flex-col bg-background"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="flex h-14 shrink-0 items-center border-b bg-card px-4">
        <Logo markOnly />
      </div>
      <div className="flex flex-1 items-center justify-center bg-canvas-surround">
        <div className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
          <span className="size-6 animate-spin rounded-full border-2 border-plum/20 border-t-plum" />
          Opening the studio…
        </div>
      </div>
    </div>
  );
}
