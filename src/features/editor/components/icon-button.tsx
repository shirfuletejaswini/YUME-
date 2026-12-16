"use client";

import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";

import { Button } from "@/components/ui/button";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import { formatShortcut, getShortcut, type ShortcutAction } from "../lib/shortcuts";

type IconButtonProps = Omit<ComponentProps<typeof Button>, "children"> & {
  icon: LucideIcon;
  label: string;
  shortcut?: ShortcutAction;
  active?: boolean;
  tooltipSide?: "top" | "right" | "bottom" | "left";
};

/** Icon-only button with an accessible label and a tooltip showing its shortcut. */
export function IconButton({
  icon: Icon,
  label,
  shortcut,
  active,
  tooltipSide = "bottom",
  className,
  ...props
}: IconButtonProps) {
  const definition = shortcut ? getShortcut(shortcut) : undefined;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={label}
          aria-pressed={active}
          className={cn(
            "text-foreground/80 hover:text-foreground",
            active && "bg-plum-soft text-plum hover:bg-plum-soft hover:text-plum",
            className,
          )}
          {...props}
        >
          <Icon />
        </Button>
      </TooltipTrigger>
      <TooltipContent side={tooltipSide} className="flex items-center gap-2">
        {label}
        {definition && (
          <KbdGroup>
            {formatShortcut(definition).map((part) => (
              <Kbd key={part}>{part}</Kbd>
            ))}
          </KbdGroup>
        )}
      </TooltipContent>
    </Tooltip>
  );
}
