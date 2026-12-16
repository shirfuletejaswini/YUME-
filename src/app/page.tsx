import { Logo } from "@/components/common/logo";

/**
 * Temporary home page for Phase 0 (foundation). It intentionally has no
 * calls-to-action: the studio, auth and dashboard routes arrive in later
 * phases (see docs/PLAN.md), and we don't ship buttons that go nowhere.
 */
export default function HomePage() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center px-6 py-6">
        <Logo />
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 pb-24">
        <p className="mb-4 text-xs font-medium tracking-[0.2em] text-plum uppercase">
          Digital fashion design studio
        </p>
        <h1 className="max-w-3xl font-heading text-5xl leading-[1.05] font-medium tracking-tight text-balance sm:text-6xl">
          Where imagination meets the atelier.
        </h1>
        <p className="mt-6 max-w-xl text-lg text-pretty text-muted-foreground">
          Build garments from sleeves, collars and silhouettes. Dress them in fabrics and
          prints. Turn an idea into a complete fashion concept, right in your browser.
        </p>
        <p className="mt-10 inline-flex w-fit items-center gap-2 rounded-full bg-plum-soft px-3 py-1 text-sm text-plum">
          <span className="size-1.5 rounded-full bg-plum" aria-hidden="true" />
          The studio is in development
        </p>
      </main>
    </div>
  );
}
