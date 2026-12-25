import Link from "next/link";

import { DetailPanel } from "./DetailPanel";
import { PanelState } from "./PanelState";

import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";

/**
 * A titled block of a page whose content comes from one call: a placeholder while it loads, the failure with a way to try
 * again, one line when there is nothing to show, else the content. `flush` (the default) is for a table: the table fills
 * the block and drops its own frame.
 */
export function QueryPanel({
  id,
  title,
  count,
  description,
  actions,
  flush = true,
  query,
  failed,
  empty,
  children,
}: {
  /** Anchor for a link that leads straight to this block. */
  id?: string;
  title: string;
  /** Every row there is, also those the block does not show. */
  count?: number;
  description?: ReactNode;
  actions?: ReactNode;
  flush?: boolean;
  query: Pick<UseQueryResult<unknown, unknown>, "isPending" | "isError" | "refetch">;
  /** The sentence for a failed call. */
  failed: string;
  /** Said in place of the content when there is nothing to show; `false` while there is something. */
  empty: ReactNode;
  children: ReactNode;
}) {
  const instead = query.isPending || query.isError || empty;
  return (
    <DetailPanel
      id={id}
      title={title}
      count={count}
      description={description}
      actions={actions}
      flush={flush && !instead}
    >
      {instead ? (
        <PanelState
          pending={query.isPending}
          failed={query.isError && failed}
          empty={empty}
          onRetry={() => void query.refetch()}
        />
      ) : (
        children
      )}
    </DetailPanel>
  );
}

/** How the way out of a block looks: the list it shows a part of, or the page of the same subject. */
export const PANEL_LINK_CLASS = "text-accent-text text-[0.8125rem] hover:underline";

export function PanelLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={PANEL_LINK_CLASS}>
      {children}
    </Link>
  );
}
