import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { SiteHeader } from "@/components/common/site-header";
import { Button } from "@/components/ui/button";
import { HeaderActions } from "@/features/auth/components/header-actions";
import { HomeDesigns } from "@/features/projects/components/home-designs";

export default function HomePage() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader actions={<HeaderActions />} />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 pb-24">
        <section className="flex min-h-[55vh] flex-col justify-center py-12">
          <p className="mb-4 text-xs font-medium tracking-[0.2em] text-plum uppercase">
            Digital fashion design studio
          </p>
          <h1 className="max-w-3xl font-heading text-5xl leading-[1.05] font-medium tracking-tight text-balance sm:text-6xl">
            Where imagination meets the atelier.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-pretty text-muted-foreground">
            Build garments from sleeves, collars and silhouettes. Dress them in fabrics
            and prints. Turn an idea into a complete fashion concept, right in your
            browser.
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Button asChild size="lg" className="h-11 px-5 text-sm">
              <Link href="/studio/new">
                Start a new design
                <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
            <p className="text-sm text-muted-foreground">
              No account needed: designs save in this browser until you sign in.
            </p>
          </div>
        </section>

        <HomeDesigns />
      </main>
    </div>
  );
}
