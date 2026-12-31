import { Undo2 } from "lucide-react";

import { QUOTE_SUPPLEMENT_LABELS as L } from "@/constants/labels-quote-amendment";

import { LINE_ACTION } from "../form/line-cell-classes";
import { SupplementBefore, SupplementRoleTag } from "./SupplementLineMarks";
import { SupplementRemovedRows } from "./SupplementRemovedRows";

import type { SupplementLines } from "./useSupplementLines";

/** What a supplementary quote adds to the form's table of goods (`QuoteLinesEditor.supplement`); null on any other quote. */
export function supplementEditorProps(supplement: SupplementLines | null) {
  if (!supplement) return null;
  return {
    tag: (index: number) => <SupplementRoleTag role={supplement.roleOf(index)} />,
    lead: (index: number) => (
      <SupplementBefore role={supplement.roleOf(index)} {...supplement.beforeOf(index)} />
    ),
    hidden: supplement.isRemoved,
    canRemove: supplement.canRemove,
    removeLine: supplement.removeLine,
    /** The order lines taken off, each with its way back. */
    removedRows: (columns: number) => (
      <SupplementRemovedRows
        lines={supplement.removed}
        columns={columns}
        action={(line) => (
          <button
            type="button"
            className={`${LINE_ACTION} mt-1`}
            aria-label={`${L.restore} ${line.sku}`}
            onClick={() => supplement.restore(line.orderLineId)}
          >
            <Undo2 className="size-3" aria-hidden="true" />
            {L.restore}
          </button>
        )}
      />
    ),
    orderTotalBefore: supplement.orderTotalBefore,
  };
}
