/**
 * The one document behind a queue of one. The counting call already asks for a page of one row, so when the total is 1
 * that row is the whole queue: the home page names it and opens it directly, with no extra request. A row the reader does
 * not understand, or a page the viewer may not open, leaves the queue as it was: a link to its list.
 */
import type { z } from "zod";
import type { PermissionCode } from "@/lib/auth";

export interface WorkQueueItem {
  /** "QT-20261222-9803 · Công ty Bánh Mì Việt". */
  text: string;
  href: string;
}

/** Reads the first row of the counting call; `null` when that row does not say which document it is. */
export type WorkItemReader = (first: unknown) => WorkQueueItem | null;

export interface WorkItemKind {
  /** What the document's own page asks for: without it the link would end on a "no access" page. */
  permissions: readonly PermissionCode[];
  read: WorkItemReader;
}

type Named = readonly [href: string, ...names: (string | null | undefined)[]];

/** `describe` gives the page of the document, then the words that name it. */
export function itemKind<T extends z.ZodType>(
  permissions: readonly PermissionCode[],
  shape: T,
  describe: (row: z.output<T>) => Named,
): WorkItemKind {
  return {
    permissions,
    read: (first) => {
      const parsed = shape.safeParse(first);
      if (!parsed.success) return null;
      const [href, ...names] = describe(parsed.data);
      const text = names.filter(Boolean).join(" · ");
      return text ? { href, text } : null;
    },
  };
}
