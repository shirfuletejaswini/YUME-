"use client";

import { PenLine } from "lucide-react";
import Link from "next/link";
import { use, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/use-auth";
import {
  type DesignDocument,
  designDocumentSchema,
  VIEW_NAMES,
  VIEW_ORDER,
  type ViewId,
} from "@/features/editor/lib/document";
import { createCloudImageLibrary } from "@/features/projects/cloud-images";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

import { getSharedDesign, isShareSlug, type SharedDesign } from "../sharing";
import { PublicMessage } from "./public-message";

/** Views are drawn at up to twice the artboard size for sharp screens. */
const MAX_RENDER_SCALE = 2;

type LoadState =
  | { status: "loading" }
  | { status: "missing" }
  | { status: "error" }
  | {
      status: "ready";
      design: SharedDesign;
      document: DesignDocument;
      images: Partial<Record<ViewId, string>>;
    };

export function SharedDesignView({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    const urls: string[] = [];
    loadSharedDesign(slug)
      .then((result) => {
        const made = result.status === "ready" ? Object.values(result.images) : [];
        if (cancelled) {
          made.forEach((url) => URL.revokeObjectURL(url));
          return;
        }
        urls.push(...made);
        setState(result);
      })
      .catch((reason: unknown) => {
        console.error("Could not open the shared design", reason);
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [slug]);

  useEffect(() => {
    if (state.status === "ready") document.title = `${state.design.title} · YUME`;
  }, [state]);

  switch (state.status) {
    case "loading":
      return <SharedDesignSkeleton />;
    case "missing":
      return (
        <PublicMessage
          title="This link isn't available"
          body="The designer may have turned sharing off, or the link is mistyped."
        />
      );
    case "error":
      return (
        <PublicMessage
          title="This design couldn't be loaded"
          body="Check your connection and refresh the page to try again."
        />
      );
    case "ready":
      return <SharedDesignContent {...state} />;
  }
}

async function loadSharedDesign(slug: string): Promise<LoadState> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase || !isShareSlug(slug)) return { status: "missing" };
  const design = await getSharedDesign(supabase, slug);
  if (!design) return { status: "missing" };
  const parsed = designDocumentSchema.safeParse(design.document);
  if (!parsed.success) return { status: "error" };

  // Fabric needs the DOM, so the renderer loads only in the browser.
  const { renderView, canvasToBlob } = await import("@/features/export/render-view");
  const library = createCloudImageLibrary(supabase, design.ownerId);
  const scale = Math.min(MAX_RENDER_SCALE, Math.max(1, window.devicePixelRatio || 1));
  const images: Partial<Record<ViewId, string>> = {};
  for (const view of parsed.data.views) {
    const canvas = await renderView(view.canvas, {
      artboard: parsed.data.artboard,
      scale,
      background: "#ffffff",
      getImageUrls: (ids) => library.getUrls(ids),
    });
    images[view.id] = URL.createObjectURL(await canvasToBlob(canvas));
  }
  return { status: "ready", design, document: parsed.data, images };
}

function SharedDesignContent({
  design,
  document,
  images,
}: Extract<LoadState, { status: "ready" }>) {
  const auth = useAuth();
  const isOwner = auth.status === "signed-in" && auth.user.id === design.ownerId;
  const views = VIEW_ORDER.filter((id) => images[id]);
  const [viewId, setViewId] = useState<ViewId>(
    views.includes(document.activeViewId) ? document.activeViewId : views[0],
  );
  const designer = design.ownerName || design.ownerUsername;
  const updated = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
    new Date(design.updatedAt),
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-heading text-3xl font-medium break-words md:text-4xl">
            {design.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {designer && (
              <>
                by{" "}
                {design.inPortfolio && design.ownerUsername ? (
                  <Link
                    href={`/u/${design.ownerUsername}`}
                    className="font-medium text-foreground underline-offset-4 hover:underline"
                  >
                    {designer}
                  </Link>
                ) : (
                  <span className="font-medium text-foreground">{designer}</span>
                )}
                {" · "}
              </>
            )}
            Updated {updated}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {views.length > 1 && (
            <div
              role="radiogroup"
              aria-label="Design view"
              className="flex items-center gap-0.5 rounded-xl bg-muted/70 p-1"
            >
              {views.map((id) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={id === viewId}
                  onClick={() => setViewId(id)}
                  className={cn(
                    "h-8 rounded-lg px-3 text-xs font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                    id === viewId
                      ? "bg-background text-foreground shadow-panel"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {VIEW_NAMES[id]}
                </button>
              ))}
            </div>
          )}
          {isOwner && (
            <Button asChild variant="outline">
              <Link href={`/studio/${design.id}`}>
                <PenLine aria-hidden="true" />
                Edit design
              </Link>
            </Button>
          )}
        </div>
      </div>

      <div className="mt-6 flex justify-center rounded-3xl bg-canvas-surround p-4 md:p-8">
        {/* eslint-disable-next-line @next/next/no-img-element -- a local blob URL */}
        <img
          src={images[viewId]}
          alt={`${design.title}, ${VIEW_NAMES[viewId].toLowerCase()} view`}
          width={document.artboard.width}
          height={document.artboard.height}
          className="h-auto max-h-[78vh] w-auto max-w-full rounded-md bg-white shadow-panel"
        />
      </div>

      <div className="mt-10 flex flex-col items-center gap-3 text-center">
        <p className="text-sm text-muted-foreground">
          Designed with YUME, the fashion design studio.
        </p>
        <Button asChild variant="outline">
          <Link href="/studio/new">Start your own design</Link>
        </Button>
      </div>
    </div>
  );
}

function SharedDesignSkeleton() {
  return (
    <div
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 pb-24"
      aria-label="Loading"
    >
      <div className="h-10 w-72 animate-pulse rounded-lg bg-muted/70" />
      <div className="mt-2 h-4 w-48 animate-pulse rounded bg-muted/60" />
      <div className="mt-6 h-[70vh] animate-pulse rounded-3xl bg-muted/50" />
    </div>
  );
}
