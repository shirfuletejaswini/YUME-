"use client";

import { Check, Copy, ExternalLink, Loader2, Share2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { loadProfile } from "@/features/auth/account";
import { useAuth } from "@/features/auth/use-auth";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

import {
  loadShareSettings,
  portfolioUrl,
  type ShareSettings,
  shareUrl,
  updateShareSettings,
} from "../sharing";

type LoadState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; settings: ShareSettings; username: string };

/**
 * The studio's Share button. Designs in an account get a dialog with the link
 * and portfolio switches; guest designs explain that sharing needs an account.
 */
export function ShareButton({
  projectId,
  title,
  inAccount,
}: {
  projectId: string;
  title: string;
  inAccount: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="h-8 gap-1.5" aria-label="Share">
          <Share2 aria-hidden="true" />
          {/* Icon-only on tablets, where the top bar is tight. */}
          <span className="hidden xl:inline">Share</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        {inAccount ? (
          open && <ShareSettingsPanel projectId={projectId} title={title} />
        ) : (
          <GuestSharePanel projectId={projectId} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function GuestSharePanel({ projectId }: { projectId: string }) {
  const next = encodeURIComponent(`/studio/${projectId}`);
  return (
    <>
      <DialogHeader>
        <DialogTitle>Share needs an account</DialogTitle>
        <DialogDescription>
          This design is saved only in this browser. Create a free account, then move your
          designs into it from the dashboard to get a share link and a portfolio.
        </DialogDescription>
      </DialogHeader>
      <div className="flex justify-end gap-2">
        <Button asChild variant="outline">
          <Link href={`/login?next=${next}`}>Sign in</Link>
        </Button>
        <Button asChild>
          <Link href="/signup">Create account</Link>
        </Button>
      </div>
    </>
  );
}

function ShareSettingsPanel({ projectId, title }: { projectId: string; title: string }) {
  const auth = useAuth();
  const userId = auth.status === "signed-in" ? auth.user.id : null;
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [pending, setPending] = useState<"link" | "portfolio" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const linkId = useId();
  const portfolioId = useId();

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !userId) return;
    let cancelled = false;
    Promise.all([loadShareSettings(supabase, projectId), loadProfile(userId)])
      .then(([settings, profile]) => {
        if (cancelled) return;
        setState(
          settings
            ? { status: "ready", settings, username: profile.username }
            : { status: "error" },
        );
      })
      .catch((reason: unknown) => {
        console.error("Could not load the sharing settings", reason);
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, userId]);

  const change = async (
    which: "link" | "portfolio",
    update: Partial<Pick<ShareSettings, "isPublic" | "inPortfolio">>,
  ) => {
    const supabase = getSupabaseBrowserClient();
    if (state.status !== "ready" || !supabase) return;
    setPending(which);
    setError(null);
    try {
      const settings = await updateShareSettings(
        supabase,
        projectId,
        state.settings,
        update,
      );
      setState({ ...state, settings });
    } catch (reason) {
      console.error("Could not change sharing", reason);
      setError("That change didn't save. Please try again.");
    } finally {
      setPending(null);
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle className="truncate pr-6">Share “{title}”</DialogTitle>
        <DialogDescription>
          Shared designs are read-only: people can look, but not edit.
        </DialogDescription>
      </DialogHeader>

      {state.status === "loading" && (
        <div className="h-36 animate-pulse rounded-xl bg-muted/60" aria-label="Loading" />
      )}
      {state.status === "error" && (
        <p role="alert" className="text-sm text-destructive">
          The sharing settings couldn&apos;t be loaded. Close this and try again.
        </p>
      )}
      {state.status === "ready" && (
        <div className="flex flex-col gap-5">
          <SwitchRow
            id={linkId}
            label="Share link"
            description="Anyone with the link can view this design."
            checked={state.settings.isPublic}
            pending={pending === "link"}
            disabled={pending !== null}
            onChange={(isPublic) => void change("link", { isPublic })}
          />
          {state.settings.isPublic && state.settings.slug && (
            <CopyLink url={shareUrl(window.location.origin, state.settings.slug)} />
          )}

          <SwitchRow
            id={portfolioId}
            label="Show on my portfolio"
            description={
              state.username
                ? "Adds this design to your public portfolio. Turns the link on too."
                : "Pick a username in Settings to get a portfolio."
            }
            checked={state.settings.inPortfolio}
            pending={pending === "portfolio"}
            disabled={pending !== null || !state.username}
            onChange={(inPortfolio) => void change("portfolio", { inPortfolio })}
          />
          {state.username ? (
            <Link
              href={portfolioUrl("", state.username)}
              target="_blank"
              className="-mt-2 inline-flex items-center gap-1 self-start text-xs font-medium underline-offset-4 hover:underline"
            >
              View your portfolio
              <ExternalLink className="size-3" aria-hidden="true" />
            </Link>
          ) : (
            <Link
              href="/settings"
              className="-mt-2 self-start text-xs font-medium underline-offset-4 hover:underline"
            >
              Go to Settings
            </Link>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      )}
    </>
  );
}

function SwitchRow({
  id,
  label,
  description,
  checked,
  pending,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  pending: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex flex-col gap-0.5">
        <Label htmlFor={id} className="gap-1.5">
          {label}
          {pending && (
            <Loader2
              className="size-3.5 animate-spin text-muted-foreground"
              aria-hidden="true"
            />
          )}
        </Label>
        <span className="text-xs text-muted-foreground">{description}</span>
      </div>
      <Switch id={id} checked={checked} disabled={disabled} onCheckedChange={onChange} />
    </div>
  );
}

function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // Clipboard access can be blocked; the field stays selectable instead.
    }
  };

  return (
    <div className="-mt-1 flex gap-2">
      <Input
        value={url}
        readOnly
        aria-label="Share link"
        className="h-9 font-mono text-xs"
        onFocus={(event) => event.currentTarget.select()}
      />
      <Button variant="outline" className="h-9 shrink-0" onClick={() => void copy()}>
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        {copied ? "Copied" : "Copy"}
      </Button>
    </div>
  );
}
