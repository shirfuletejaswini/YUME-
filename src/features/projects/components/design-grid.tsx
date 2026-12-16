"use client";

import { Copy, ImageOff, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { type FormEvent, type ReactNode, useEffect, useState } from "react";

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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import type { ProjectRepository } from "../project-repository";
import {
  PROJECT_TITLE_MAX_LENGTH,
  type ProjectSummary,
  projectTitleSchema,
} from "../project-schema";

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

type DesignGridProps = {
  repository: ProjectRepository;
  title: string;
  /** Small text beside the title, e.g. where the designs are saved. */
  note?: string;
  /** Change to reload the list (e.g. after importing designs). */
  reloadKey?: number;
  /** Shown when there are no designs; nothing is rendered without it. */
  emptyState?: ReactNode;
  /** Explains what deleting removes, e.g. "from this browser". */
  deleteScope: string;
};

/** Designs, most recently edited first, with rename, duplicate and delete. */
export function DesignGrid({
  repository,
  title,
  note,
  reloadKey = 0,
  emptyState,
  deleteScope,
}: DesignGridProps) {
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<ProjectSummary | null>(null);
  const [deleting, setDeleting] = useState<ProjectSummary | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    repository
      .list()
      .then((list) => {
        if (cancelled) return;
        setProjects(list);
        setLoadFailed(false);
      })
      .catch((reason: unknown) => {
        console.error("Could not list designs", reason);
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [repository, reloadKey]);

  const run = async (action: () => Promise<void>, failure: string) => {
    setActionError(null);
    try {
      await action();
    } catch (reason) {
      console.error(failure, reason);
      setActionError(failure);
    }
  };

  const duplicate = (project: ProjectSummary) =>
    run(async () => {
      const copy = await repository.duplicate(project.id);
      setProjects((list) => (list ? [copy, ...list] : [copy]));
    }, `“${project.title}” couldn't be duplicated. Please try again.`);

  const confirmDelete = () => {
    if (!deleting) return;
    const target = deleting;
    setDeleteOpen(false);
    void run(async () => {
      await repository.remove(target.id);
      setProjects((list) => list?.filter((item) => item.id !== target.id) ?? null);
    }, `“${target.title}” couldn't be deleted. Please try again.`);
  };

  if (loadFailed) {
    return (
      <p role="alert" className="text-sm text-destructive">
        Your designs couldn&apos;t be loaded. Check your connection and that this site may
        store data, then reload the page.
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
  if (projects.length === 0) return emptyState ?? null;

  return (
    <section aria-labelledby="design-grid-title">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 id="design-grid-title" className="font-heading text-2xl font-medium">
          {title}
        </h2>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </div>
      {actionError && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {actionError}
        </p>
      )}
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {projects.map((project) => (
          <li key={project.id} className="group relative">
            <Link
              href={`/studio/${project.id}`}
              className="block rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <div className="flex aspect-[4/5] items-center justify-center overflow-hidden rounded-2xl border bg-canvas-surround p-3 transition-shadow duration-200 group-hover:shadow-float">
                {project.thumbnail ? (
                  // eslint-disable-next-line @next/next/no-img-element -- data or signed URL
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
                <DropdownMenuItem onSelect={() => setRenaming(project)}>
                  <Pencil />
                  Rename
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void duplicate(project)}>
                  <Copy />
                  Duplicate
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() => {
                    setDeleting(project);
                    setDeleteOpen(true);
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

      <RenameDialog
        project={renaming}
        onClose={() => setRenaming(null)}
        onRename={(project, newTitle) =>
          run(async () => {
            await repository.rename(project.id, newTitle);
            setProjects(
              (list) =>
                list?.map((item) =>
                  item.id === project.id ? { ...item, title: newTitle } : item,
                ) ?? null,
            );
          }, `“${project.title}” couldn't be renamed. Please try again.`)
        }
      />

      {/* The target is kept after closing so the title doesn't blank mid-animation. */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{deleting?.title}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the design {deleteScope}. It can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmDelete}>
              Delete design
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

function RenameDialog({
  project,
  onClose,
  onRename,
}: {
  project: ProjectSummary | null;
  onClose: () => void;
  onRename: (project: ProjectSummary, title: string) => Promise<void>;
}) {
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!project) return;
    const value = new FormData(event.currentTarget).get("title");
    const parsed = projectTitleSchema.safeParse(typeof value === "string" ? value : "");
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a name");
      return;
    }
    onClose();
    if (parsed.data !== project.title) await onRename(project, parsed.data);
  };

  return (
    <Dialog
      open={project !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
        setError(null);
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <form onSubmit={onSubmit} noValidate>
          <DialogHeader>
            <DialogTitle>Rename design</DialogTitle>
            <DialogDescription>
              Give this design a name you&apos;ll recognize.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 flex flex-col gap-1.5">
            <Label htmlFor="rename-title">Name</Label>
            <Input
              id="rename-title"
              name="title"
              defaultValue={project?.title}
              maxLength={PROJECT_TITLE_MAX_LENGTH}
              autoFocus
              onFocus={(event) => event.currentTarget.select()}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "rename-title-error" : undefined}
              className="h-10"
            />
            {error && (
              <p id="rename-title-error" className="text-xs text-destructive">
                {error}
              </p>
            )}
          </div>
          <DialogFooter className="mt-6">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
