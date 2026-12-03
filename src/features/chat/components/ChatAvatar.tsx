import { cn } from "cn";

/**
 * Initials avatar (§4.3: the mockup's coloured avatars are not kept — no new colours; initials on a muted neutral).
 * Decorative: the name is always written next to it.
 */
export function ChatAvatar({
  initials,
  size = "md",
  className,
}: {
  initials: string;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "bg-bg-muted text-ink-secondary inline-grid shrink-0 place-items-center rounded-full font-semibold",
        size === "xs" && "size-5 text-[0.5625rem]",
        size === "sm" && "size-[1.875rem] text-[0.6875rem]",
        size === "md" && "size-10 text-[0.8125rem]",
        size === "lg" && "size-11 text-sm",
        className,
      )}
    >
      {initials}
    </span>
  );
}
