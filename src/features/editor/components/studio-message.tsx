import Link from "next/link";

import { Logo } from "@/components/common/logo";
import { Button } from "@/components/ui/button";

type StudioMessageProps = {
  title: string;
  description: string;
  action?: { label: string; href: string; reload?: boolean };
};

/** Full-page message for studio states such as "not found" or errors. */
export function StudioMessage({ title, description, action }: StudioMessageProps) {
  return (
    <div className="flex h-dvh flex-col bg-background">
      <header className="flex h-14 items-center px-4">
        <Link href="/" aria-label="YUME home">
          <Logo />
        </Link>
      </header>
      <main className="flex flex-1 items-center justify-center px-6">
        <div className="max-w-sm text-center">
          <h1 className="font-heading text-2xl font-medium">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{description}</p>
          <div className="mt-6 flex justify-center gap-2">
            <Button variant="outline" asChild>
              <Link href="/">Back home</Link>
            </Button>
            {action &&
              (action.reload ? (
                <Button asChild>
                  <a href={action.href}>{action.label}</a>
                </Button>
              ) : (
                <Button asChild>
                  <Link href={action.href}>{action.label}</Link>
                </Button>
              ))}
          </div>
        </div>
      </main>
    </div>
  );
}
