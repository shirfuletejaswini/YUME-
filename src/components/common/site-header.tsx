import Link from "next/link";
import type { ReactNode } from "react";

import { Logo } from "./logo";

/** The top bar of YUME's pages outside the studio. */
export function SiteHeader({ actions }: { actions?: ReactNode }) {
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-6">
      <Link
        href="/"
        aria-label="YUME home"
        className="rounded-lg focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <Logo />
      </Link>
      {actions}
    </header>
  );
}
