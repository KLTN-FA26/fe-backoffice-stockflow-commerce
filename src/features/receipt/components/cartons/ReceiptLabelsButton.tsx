"use client";

import { useState } from "react";
import { Printer } from "lucide-react";

import {
  CARTON_PRINT_LABELS as P,
  RECEIPT_CARTON_ERROR_MESSAGES,
  RECEIPT_CARTON_LIMITS,
  STOCK_PACKAGE_PERMISSIONS,
} from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { liveCartons } from "@/features/receipt/carton-selectors";
import { Button } from "@/components/ui/button";

import { PrintLabelsDialog } from "./PrintLabelsDialog";

import type { GoodsReceipt } from "@/features/receipt/types";

/**
 * Nút "In nhãn LPN" ở đầu trang phiếu nhận: in nhãn mọi thùng còn hiệu lực của cả phiếu một lần (theo LPN, BE tối đa
 * `labelsMax`). Quyền `inventory-stock-packages:CREATE` — UI-only, Backend phải re-check.
 */
export function ReceiptLabelsButton({
  receipt,
  className,
}: {
  receipt: GoodsReceipt;
  className?: string;
}) {
  const can = usePermissionChecker();
  const [open, setOpen] = useState(false);
  const lpns = receipt.lines.flatMap((line) => liveCartons(line).map((carton) => carton.lpn));
  if (!can(STOCK_PACKAGE_PERMISSIONS.create) || lpns.length === 0) return null;
  const tooMany = lpns.length > RECEIPT_CARTON_LIMITS.labelsMax;
  return (
    <>
      <Button
        type="button"
        variant="outline"
        disabled={tooMany}
        title={tooMany ? RECEIPT_CARTON_ERROR_MESSAGES.STOCK_PACKAGE_LABELS_TOO_MANY : undefined}
        onClick={() => setOpen(true)}
        className={className}
      >
        <Printer className="text-dot-info size-3.5" /> {P.receiptAction}
      </Button>
      {open && (
        <PrintLabelsDialog
          target={{ lpns }}
          description={P.receiptDescription(lpns.length)}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
