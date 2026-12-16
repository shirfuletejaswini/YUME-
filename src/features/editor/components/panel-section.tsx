import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function PanelHeader({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex h-12 shrink-0 items-center justify-between border-b px-4">
      <h2 className="text-sm font-semibold">{title}</h2>
      {children}
    </div>
  );
}

export function PanelSection({
  title,
  children,
  className,
  action,
}: {
  title?: string;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  return (
    <section className={cn("border-b px-4 py-4 last:border-b-0", className)}>
      {title && (
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {title}
          </h3>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
