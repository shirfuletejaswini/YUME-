"use client";

import { HardDriveUpload, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { getLocalImage } from "@/features/editor/lib/uploads/image-store";

import { importGuestDesigns } from "../import-guest";
import { getLocalWorkspace, type Workspace } from "../workspace";

type Phase =
  | { kind: "idle" }
  | { kind: "moving"; done: number; total: number }
  | { kind: "finished"; moved: number; failed: number };

function designs(count: number): string {
  return count === 1 ? "1 design" : `${count} designs`;
}

/**
 * Offers to move designs saved in this browser (as a guest) into the account.
 * Hidden when there are none.
 */
export function GuestImportBanner({
  account,
  onImported,
}: {
  account: Extract<Workspace, { kind: "cloud" }>;
  onImported: () => void;
}) {
  const [guestCount, setGuestCount] = useState(0);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });

  useEffect(() => {
    let cancelled = false;
    getLocalWorkspace()
      .projects.list()
      .then((list) => !cancelled && setGuestCount(list.length))
      .catch((error: unknown) => console.error("Could not list browser designs", error));
    return () => {
      cancelled = true;
    };
  }, [phase.kind]);

  const move = async () => {
    setPhase({ kind: "moving", done: 0, total: guestCount });
    const result = await importGuestDesigns({
      local: getLocalWorkspace().projects,
      getLocalImage,
      account: account.projects,
      importImage: (image) => account.images.importImage(image),
      onProgress: (done, total) => setPhase({ kind: "moving", done, total }),
    });
    setPhase({ kind: "finished", ...result });
    onImported();
  };

  if (phase.kind === "finished") {
    return (
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-plum-soft/60 px-5 py-4 text-sm"
      >
        <p>
          {phase.moved > 0 && `Moved ${designs(phase.moved)} to your account.`}
          {phase.failed > 0 &&
            ` ${designs(phase.failed)} couldn't be moved and ${phase.failed === 1 ? "is" : "are"} still saved in this browser.`}
        </p>
        {phase.failed > 0 ? (
          <Button size="sm" variant="outline" onClick={() => void move()}>
            Try again
          </Button>
        ) : (
          <Button size="sm" variant="ghost" onClick={() => setPhase({ kind: "idle" })}>
            Dismiss
          </Button>
        )}
      </div>
    );
  }

  if (guestCount === 0) return null;
  const moving = phase.kind === "moving";

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card px-5 py-4">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-plum-soft text-plum">
          <HardDriveUpload className="size-5" />
        </span>
        <div>
          <p className="text-sm font-medium">
            {designs(guestCount)} saved in this browser
          </p>
          <p className="text-sm text-muted-foreground">
            Move {guestCount === 1 ? "it" : "them"} to your account to open{" "}
            {guestCount === 1 ? "it" : "them"} on any device. Uploaded images come along.
          </p>
        </div>
      </div>
      <Button onClick={() => void move()} disabled={moving}>
        {moving ? (
          <>
            <Loader2 className="animate-spin" />
            Moving {Math.min(phase.done + 1, phase.total)} of {phase.total}…
          </>
        ) : (
          "Move to my account"
        )}
      </Button>
    </div>
  );
}
