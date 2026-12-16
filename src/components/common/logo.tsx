import { cn } from "@/lib/utils";

type LogoProps = {
  className?: string;
  /** Hide the wordmark and show only the monogram (e.g. collapsed rails). */
  markOnly?: boolean;
};

/** YUME brand mark: a needle-and-thread "Y" monogram plus the serif wordmark. */
export function Logo({ className, markOnly = false }: LogoProps) {
  return (
    <span
      className={cn("inline-flex items-center gap-2 text-ink", className)}
      aria-label="YUME"
      role="img"
    >
      <svg
        viewBox="0 0 32 32"
        className="size-7 shrink-0"
        aria-hidden="true"
        focusable="false"
      >
        <rect width="32" height="32" rx="9" className="fill-plum" />
        <path
          d="M9.5 8.5 16 17v6.5M22.5 8.5 16 17"
          fill="none"
          stroke="var(--yume-ivory)"
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M16 23.5c2.6 0 4.6-1.3 5.6-3.4"
          fill="none"
          stroke="var(--yume-ivory)"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeDasharray="1.5 1.75"
        />
      </svg>
      {!markOnly && (
        <span
          aria-hidden="true"
          className="font-heading text-xl font-semibold tracking-[0.18em]"
        >
          YUME
        </span>
      )}
    </span>
  );
}
