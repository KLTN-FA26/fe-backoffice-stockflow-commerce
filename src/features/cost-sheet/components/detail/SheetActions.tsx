"use client";

import { ADMIN_ROUTES } from "@/constants";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { FilePlus2, RefreshCw, ShieldCheck, ShieldOff } from "lucide-react";

import { COST_SHEET_DETAIL_LABELS } from "@/constants/labels-cost-sheet";
import { ActionTrigger, ObjectActions } from "@/components/shared/ObjectActions";

import { useSheetsOfSku } from "../../queries";
import { breaksAscending, previousSheetOf } from "../../selectors";
import { emptyCostSheetForm } from "../../input-schemas";
import { EnterCostSheetDialog } from "../form/EnterCostSheetDialog";
import { ExtendSheetDialog } from "./ExtendSheetDialog";
import { MarginOverrideDialog } from "./MarginOverrideDialog";
import { RemoveOverrideDialog } from "./RemoveOverrideDialog";

import type { CostSheetAction } from "../../lifecycle";
import type { CostSheet } from "../../types";

const A = COST_SHEET_DETAIL_LABELS.actions;
type Open = CostSheetAction | null;

/** "Nhập bảng mới" starts from this sheet's breaks and costs (a new sheet, nothing changed until saved). */
const replaceForm = (sheet: CostSheet) => ({
  ...emptyCostSheetForm(sheet.sku),
  breaks: breaksAscending(sheet.breaks).map((b) => ({
    minCartons: String(b.minCartons),
    unitCost: String(Math.round(b.unitCost)),
  })),
});

/** The sheet's actions the lifecycle allows the user; the first is the main button, the rest under "⋯". */
export function SheetActions({ sheet, actions }: { sheet: CostSheet; actions: CostSheetAction[] }) {
  const router = useRouter();
  const [open, setOpen] = useState<Open>(null);
  // The replaced sheet's band, for "Giữ như bảng trước" — read only when the dialog opens
  const history = useSheetsOfSku(sheet.sku, open === "override");
  const previous = history.data ? previousSheetOf(history.data, sheet) : null;
  const close = () => setOpen(null);
  const trigger = (action: CostSheetAction) => {
    const props = {
      extend: { icon: RefreshCw, label: A.extend },
      replace: { icon: FilePlus2, label: A.replace },
      override: { icon: ShieldCheck, label: sheet.override ? A.editOverride : A.override },
      removeOverride: { icon: ShieldOff, label: A.removeOverride, danger: true },
    }[action];
    return <ActionTrigger key={action} {...props} onClick={() => setOpen(action)} />;
  };
  if (actions.length === 0) return null;
  const [first, ...rest] = actions;

  return (
    <>
      <ObjectActions
        primary={trigger(first)}
        menuLabel="Thao tác khác với giá vốn"
        hasMenu={rest.length > 0}
      >
        {rest.map(trigger)}
      </ObjectActions>
      {open === "extend" && (
        <ExtendSheetDialog
          sheet={sheet}
          onClose={close}
          onExtended={(next) => {
            close();
            router.push(ADMIN_ROUTES.costSheets.detail(next.id));
          }}
        />
      )}
      {open === "replace" && (
        <EnterCostSheetDialog
          sku={sheet.sku}
          initial={replaceForm(sheet)}
          replacing
          onClose={close}
        />
      )}
      {open === "override" && (history.data || history.isError) && (
        <MarginOverrideDialog
          sheet={sheet}
          previousBand={previous?.override ?? null}
          onClose={close}
        />
      )}
      {open === "removeOverride" && <RemoveOverrideDialog sheet={sheet} onClose={close} />}
    </>
  );
}
