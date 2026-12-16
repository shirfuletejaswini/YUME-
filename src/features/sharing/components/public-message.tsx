import { Link2Off } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

/** A full-page message on public pages: a missing link or portfolio. */
export function PublicMessage({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-24 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-plum-soft text-plum">
        <Link2Off className="size-6" aria-hidden="true" />
      </span>
      <h1 className="mt-4 font-heading text-2xl font-medium">{title}</h1>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">{body}</p>
      <Button asChild className="mt-6">
        <Link href="/">Go to YUME</Link>
      </Button>
    </div>
  );
}
