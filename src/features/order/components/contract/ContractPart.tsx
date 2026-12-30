import { useId } from "react";
import { cn } from "cn";

import type { ReactNode } from "react";

/**
 * One part of the contract's sheet: its title with what there is to say about it, its own buttons at the right, then the
 * content. Written (`DraftSection`) or read, the four parts carry the same titles in the same order as the printed paper:
 * delivery, payment, terms, signers.
 */
export function ContractPart({
  id,
  title,
  marks,
  note,
  actions,
  children,
}: {
  /** Where a link or a "still missing" reason scrolls to. */
  id?: string;
  title: string;
  /** Tags read out with the title. */
  marks?: ReactNode;
  /** One line under the title. */
  note?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <section id={id} aria-labelledby={titleId} className={cn("min-w-0", id && "scroll-mt-20")}>
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-(--table-line) px-4 py-2">
        <div className="min-w-0">
          <h3
            id={titleId}
            className="text-ink-primary flex flex-wrap items-center gap-2 text-sm font-semibold"
          >
            {title}
            {marks}
          </h3>
          {note && <p className="text-ink-secondary mt-0.5 text-xs">{note}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}
