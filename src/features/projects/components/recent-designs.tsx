"use client";

import { ImageOff, MoreHorizontal, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { getLocalProjects } from "../local-projects";
import type { ProjectSummary } from "../project-schema";

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

/** Guest designs saved in this browser, most recently edited first. */
export function RecentDesigns() {
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ProjectSummary | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getLocalProjects()
      .list()
      .then((list) => !cancelled && setProjects(list))
      .catch((reason: unknown) => {
        console.error("Could not list designs", reason);
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setDialogOpen(false);
    try {
      await getLocalProjects().remove(target.id);
      setProjects((list) => list?.filter((item) => item.id !== target.id) ?? null);
    } catch (reason) {
      console.error("Could not delete design", reason);
      setError(true);
    }
  };

  if (error) {
    return (
      <p className="text-sm text-destructive">
        Your designs couldn&apos;t be loaded. Check that this site may store data in your
        browser.
      </p>
    );
  }
  if (projects === null) {
    return (
      <div
        className="h-40 animate-pulse rounded-2xl bg-muted/60"
        aria-label="Loading designs"
      />
    );
  }
  if (projects.length === 0) return null;

  return (
    <section aria-labelledby="recent-designs">
      <div className="mb-4 flex items-baseline justify-between">
        <h2 id="recent-designs" className="font-heading text-2xl font-medium">
          Your designs
        </h2>
        <p className="text-xs text-muted-foreground">Saved in this browser</p>
      </div>
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {projects.map((project) => (
          <li key={project.id} className="group relative">
            <Link
              href={`/studio/${project.id}`}
              className="block rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <div className="flex aspect-[4/5] items-center justify-center overflow-hidden rounded-2xl border bg-canvas-surround p-3 transition-shadow duration-200 group-hover:shadow-float">
                {project.thumbnail ? (
                  // eslint-disable-next-line @next/next/no-img-element -- local data URL
                  <img
                    src={project.thumbnail}
                    alt=""
                    className="max-h-full max-w-full rounded-sm shadow-panel"
                  />
                ) : (
                  <ImageOff
                    className="size-6 text-muted-foreground/50"
                    strokeWidth={1.5}
                  />
                )}
              </div>
              <p className="mt-2 truncate pr-8 text-sm font-medium">{project.title}</p>
              <p className="text-xs text-muted-foreground">
                {dateFormatter.format(new Date(project.updatedAt))}
              </p>
            </Link>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Options for ${project.title}`}
                  className="absolute right-0 bottom-5"
                >
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() => {
                    setPendingDelete(project);
                    setDialogOpen(true);
                  }}
                >
                  <Trash2 />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </li>
        ))}
      </ul>

      {/* The target is kept after closing so the title doesn't blank mid-animation. */}
      <AlertDialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{pendingDelete?.title}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the design from this browser. It can&apos;t be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => void confirmDelete()}>
              Delete design
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
