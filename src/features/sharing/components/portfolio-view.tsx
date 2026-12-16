"use client";

import { Shirt } from "lucide-react";
import Link from "next/link";
import { use, useEffect, useState } from "react";

import { getSupabaseBrowserClient } from "@/lib/supabase/client";

import { getPortfolio, type Portfolio } from "../sharing";
import { PublicMessage } from "./public-message";

const THUMBNAIL_URL_SECONDS = 60 * 60;

type LoadState =
  | { status: "loading" }
  | { status: "missing" }
  | { status: "error" }
  | { status: "ready"; portfolio: Portfolio; thumbnails: Map<string, string> };

export function PortfolioView({ params }: { params: Promise<{ username: string }> }) {
  const { username } = use(params);
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    loadPortfolio(decodeURIComponent(username))
      .then((result) => !cancelled && setState(result))
      .catch((reason: unknown) => {
        console.error("Could not open the portfolio", reason);
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [username]);

  useEffect(() => {
    if (state.status !== "ready") return;
    const { ownerName, username: handle } = state.portfolio;
    document.title = `${ownerName || `@${handle}`} · YUME`;
  }, [state]);

  switch (state.status) {
    case "loading":
      return <PortfolioSkeleton />;
    case "missing":
      return (
        <PublicMessage
          title="No portfolio here"
          body="There's no YUME portfolio at this address. Check the username and try again."
        />
      );
    case "error":
      return (
        <PublicMessage
          title="This portfolio couldn't be loaded"
          body="Check your connection and refresh the page to try again."
        />
      );
    case "ready":
      return (
        <PortfolioContent portfolio={state.portfolio} thumbnails={state.thumbnails} />
      );
  }
}

async function loadPortfolio(username: string): Promise<LoadState> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase || !/^[a-z0-9_]{3,30}$/i.test(username)) return { status: "missing" };
  const portfolio = await getPortfolio(supabase, username);
  if (!portfolio) return { status: "missing" };

  const thumbnails = new Map<string, string>();
  const withThumbnails = portfolio.designs.filter((design) => design.thumbnailPath);
  if (withThumbnails.length > 0) {
    const { data, error } = await supabase.storage.from("thumbnails").createSignedUrls(
      withThumbnails.map((design) => design.thumbnailPath as string),
      THUMBNAIL_URL_SECONDS,
    );
    // Thumbnails are optional: a failure shows placeholders, not an error.
    if (error) console.error("Could not load portfolio thumbnails", error);
    data?.forEach((link, index) => {
      if (link.signedUrl && !link.error)
        thumbnails.set(withThumbnails[index].slug, link.signedUrl);
    });
  }
  return { status: "ready", portfolio, thumbnails };
}

function PortfolioContent({
  portfolio,
  thumbnails,
}: {
  portfolio: Portfolio;
  thumbnails: Map<string, string>;
}) {
  const name = portfolio.ownerName || `@${portfolio.username}`;
  const count = portfolio.designs.length;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 pb-24">
      <div className="flex flex-col gap-1">
        <span className="text-plum-foreground flex size-14 items-center justify-center rounded-full bg-plum font-heading text-2xl">
          {name.replace(/^@/, "").charAt(0).toUpperCase()}
        </span>
        <h1 className="mt-3 font-heading text-3xl font-medium md:text-4xl">{name}</h1>
        <p className="text-sm text-muted-foreground">
          @{portfolio.username} · {count} {count === 1 ? "design" : "designs"}
        </p>
      </div>

      {count === 0 ? (
        <div className="mt-10 flex flex-col items-center rounded-3xl border border-dashed px-6 py-16 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-plum-soft text-plum">
            <Shirt className="size-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 font-heading text-xl font-medium">No designs yet</h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Designs appear here when they&apos;re added from Share › Show on my portfolio
            in the studio.
          </p>
        </div>
      ) : (
        <ul className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
          {portfolio.designs.map((design) => {
            const thumbnail = thumbnails.get(design.slug);
            return (
              <li key={design.slug}>
                <Link
                  href={`/d/${design.slug}`}
                  className="group flex flex-col gap-2 rounded-2xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  <div className="flex aspect-[4/5] items-center justify-center overflow-hidden rounded-2xl bg-muted/70 p-3 transition-colors group-hover:bg-muted">
                    {thumbnail ? (
                      // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL
                      <img
                        src={thumbnail}
                        alt=""
                        className="h-full w-full rounded-lg bg-white object-contain shadow-panel"
                      />
                    ) : (
                      <Shirt
                        className="size-8 text-muted-foreground"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <span className="truncate text-sm font-medium">{design.title}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function PortfolioSkeleton() {
  return (
    <div
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 pb-24"
      aria-label="Loading"
    >
      <div className="size-14 animate-pulse rounded-full bg-muted/70" />
      <div className="mt-3 h-9 w-56 animate-pulse rounded-lg bg-muted/70" />
      <div className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="aspect-[4/5] animate-pulse rounded-2xl bg-muted/50"
          />
        ))}
      </div>
    </div>
  );
}
