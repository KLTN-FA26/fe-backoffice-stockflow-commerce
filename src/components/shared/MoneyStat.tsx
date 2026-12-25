import Link from "next/link";
import { cn } from "cn";

import { UI_LABELS } from "@/constants";

import { moneyDisplay } from "@/lib/format/money";

import { Button } from "@/components/ui/button";

import { StatDelta } from "./StatDelta";

import type { StatChange } from "./StatDelta";

type Tone = "danger" | "warning" | "info" | "positive" | "neutral";

/** A thin line on top carries the tone; the words and figures stay ink (design-tokens: bright colours are for dots). */
const TONE_BAR: Record<Tone, string> = {
  danger: "border-t-dot-danger",
  warning: "border-t-dot-warning",
  info: "border-t-dot-info",
  positive: "border-t-dot-positive",
  neutral: "border-t-border-strong",
};

const TILE_CLASS =
  "border-border-default bg-bg-surface block w-full min-w-0 rounded-[var(--card-radius)] border border-t-2 p-[var(--card-pad)] text-left shadow-[var(--card-shadow)]";
const PRESSABLE_CLASS = "hover:bg-bg-subtle transition-colors";

/** What the tile says: an amount of money, or a figure of another kind (a count of papers) as the caller writes it. */
type MoneyStatFigure =
  | {
      /** `null`: not known, so `emptyText` stands in its place and never a made-up 0. */
      amount: number | null;
      emptyText?: string;
      value?: undefined;
    }
  | { value: string; amount?: undefined; emptyText?: undefined };

/** Where the tile leads: a page, something on this page, or nowhere (a viewer without the right to open the rows). */
type MoneyStatTarget =
  { href?: string | undefined; onSelect?: undefined } | { href?: undefined; onSelect: () => void };

/**
 * A figure tile (owner, 05/12): the label, the short form big ("263,1 triệu", "1,25 tỷ") and the full figure small beneath
 * it ("263.145.000 ₫"; one line only under a million). No description. `extra` is one more figure the business asks for
 * ("Trong đó đợt ký 13.365.000 ₫"), whole and never cut short. The whole tile opens the rows its figure is made of.
 */
export function MoneyStat({
  label,
  amount,
  emptyText = "",
  value,
  tone = "neutral",
  delta,
  extra,
  className,
  href,
  onSelect,
}: {
  label: string;
  tone?: Tone;
  delta?: StatChange | undefined;
  extra?: string | undefined;
  className?: string;
} & MoneyStatFigure &
  MoneyStatTarget) {
  const { short, fullBelow } =
    value !== undefined
      ? { short: value, fullBelow: null }
      : amount === null
        ? { short: emptyText, fullBelow: null }
        : moneyDisplay(amount);
  const classes = cn(TILE_CLASS, TONE_BAR[tone], className);
  const content = (
    <>
      <p className="text-ink-secondary truncate text-xs font-medium">{label}</p>
      <div className="mt-2 flex min-w-0 items-center justify-between gap-2">
        <p className="text-ink-primary truncate font-[family-name:var(--font-mono)] text-xl leading-none font-semibold tracking-tight tabular-nums">
          {short}
        </p>
        {delta && <StatDelta {...delta} />}
      </div>
      {fullBelow && (
        <p className="text-ink-tertiary mt-1 truncate font-[family-name:var(--font-mono)] text-xs tabular-nums">
          {fullBelow}
        </p>
      )}
      {extra && <p className="text-ink-secondary mt-1 text-xs tabular-nums">{extra}</p>}
    </>
  );
  if (href === undefined && onSelect === undefined) return <div className={classes}>{content}</div>;

  // One name for the whole tile: the short form is dropped, everything else the tile shows is said.
  const change = delta && [delta.text, delta.hint].filter(Boolean).join(" ");
  const name = [`${label}: ${fullBelow ?? short}`, change, extra].filter(Boolean).join(", ");
  if (href !== undefined)
    return (
      <Link href={href} aria-label={name} className={cn(classes, PRESSABLE_CLASS)}>
        {content}
      </Link>
    );
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={name}
      className={cn(classes, PRESSABLE_CLASS)}
    >
      {content}
    </button>
  );
}

/** The tile of a figure that did not arrive: its label stays, the way to try again stands where the figure would. */
export function MoneyStatFailed({
  label,
  message,
  onRetry,
}: {
  label: string;
  message: string;
  onRetry: () => void;
}) {
  const { retry } = UI_LABELS.common;
  return (
    <div role="alert" className={cn(TILE_CLASS, TONE_BAR.neutral)}>
      <p className="text-ink-secondary truncate text-xs font-medium">{label}</p>
      <p className="text-ink-secondary mt-2 text-[0.8125rem]">
        {message}
        <Button
          type="button"
          variant="link"
          size="sm"
          className="ml-1.5 h-auto p-0"
          aria-label={`${retry}: ${label}`}
          onClick={onRetry}
        >
          {retry}
        </Button>
      </p>
    </div>
  );
}
