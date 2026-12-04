"use client";

import { useEffect, useState } from "react";
import { Printer } from "lucide-react";

import { cartonCheckHoldReasonLabel, UI_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { cartonCheckErrorMessage } from "@/features/fulfillment/carton-check-errors";
import {
  cartonsWithoutLabel,
  printableCartons,
} from "@/features/fulfillment/carton-check-lifecycle";
import { usePrintCartonSet } from "@/features/fulfillment/carton-check-mutations";
import { isLiveCarton } from "@/features/fulfillment/carton-check-selectors";
import { ActionTrigger, ObjectActions } from "@/components/shared/ObjectActions";
import { PrintPreviewDialog } from "@/components/shared/PrintPreviewDialog";

import { PackingSheetAction } from "./PackingSheetAction";

import type { CartonCheckAccess } from "@/features/fulfillment/carton-check-lifecycle";
import type { CartonCheckSession } from "@/features/fulfillment/carton-check-types";
import type { LabelPrint } from "./useLabelPrint";

const A = UI_LABELS.cartonCheck.action;
const P = UI_LABELS.cartonCheck.printSet;

/**
 * "In bộ mẫu in" (BE-1, XUAT3-KT): MỘT nút chính tạo MỘT file PDF (nhãn 100 × 150 mm từng thùng + bảng "In toàn bộ"), mở
 * trong hộp xem trước để In / Tải xuống. BE ghi lần in (người, lúc) ngay khi tạo file → dòng "Đã in {giờ} · {tên}" bên dưới
 * đọc từ `printSet` của phiên. Các cách in khác gom vào nút ▾ dính liền (nút chia — luật chung của owner 04/12/2026): "In
 * nhãn thùng mới (n)", "In nhãn các thùng đã có nhãn (n)", "In toàn bộ". Đơn treo: nút chính tắt kèm lý do (BE
 * `PACK_ORDER_ON_HOLD`). Không cần là người bắt đầu phiên (`canPrintSet`). UI-only — Backend phải re-check.
 */
export function PrintSetActions({
  session,
  access,
  labelPrint,
}: {
  session: CartonCheckSession;
  access: CartonCheckAccess;
  labelPrint: LabelPrint;
}) {
  const printSet = usePrintCartonSet();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pdf, setPdf] = useState<{ url: string; fileName: string } | null>(null);

  useEffect(() => (pdf ? () => URL.revokeObjectURL(pdf.url) : undefined), [pdf]);

  const holdText =
    access.held && session.holdReason
      ? UI_LABELS.cartonCheck.hold.printBlocked(cartonCheckHoldReasonLabel(session.holdReason))
      : undefined;
  const unlabeled = access.canWork ? cartonsWithoutLabel(session) : [];
  const toPrint = Math.max(session.labelsToPrint, unlabeled.length);
  const printable = access.canPrint ? printableCartons(session) : [];
  const sheetCartons = session.cartons.some(
    (carton) => isLiveCarton(carton) && carton.labelVersion > 0,
  );
  const showNew = access.canWork && toPrint > 0;
  const showAll = printable.length > 0;
  const showSheet = access.canPrint && sheetCartons;
  const hasMenu = showNew || showAll || showSheet;

  const generate = () => {
    setError(null);
    printSet.mutate(session.taskId, {
      onSuccess: ({ blob, fileName }) => setPdf({ url: URL.createObjectURL(blob), fileName }),
      onError: (failure) => setError(cartonCheckErrorMessage(failure, { context: "print" })),
    });
  };
  const close = () => {
    setOpen(false);
    setPdf(null);
    setError(null);
  };

  const printed = session.printSet;
  if (!access.canPrintSet && !hasMenu) return null;

  return (
    <div className="space-y-1.5">
      <ObjectActions
        split
        fullWidth
        menuLabel={A.printMore}
        hasMenu={hasMenu}
        primary={
          access.canPrintSet ? (
            <ActionTrigger
              icon={Printer}
              label={A.printSet}
              disabled={access.held}
              title={holdText}
              onClick={() => {
                setOpen(true);
                generate();
              }}
            />
          ) : undefined
        }
      >
        {showNew && (
          <ActionTrigger
            icon={Printer}
            label={A.printNew(toPrint)}
            disabled={labelPrint.issuing || access.held}
            title={holdText}
            onClick={() => labelPrint.issue({ all: false })}
          />
        )}
        {showAll && (
          <ActionTrigger
            icon={Printer}
            label={`${A.printAll} (${printable.length})`}
            onClick={() => labelPrint.openPrint({ lpns: undefined, autoGenerate: false })}
          />
        )}
        {showSheet && <PackingSheetAction taskId={session.taskId} />}
      </ObjectActions>
      {printed && (
        <p className="text-ink-tertiary text-center text-xs">
          {P.printedLine(formatDateTime(printed.printedAt), printed.printedByName)}
        </p>
      )}
      {holdText && access.canPrintSet && (
        <p className="text-ink-tertiary text-center text-xs">{holdText}</p>
      )}
      {labelPrint.error && (
        <p role="alert" className="text-danger text-center text-xs">
          {labelPrint.error}
        </p>
      )}
      {open && (
        <PrintPreviewDialog
          labels={P}
          description={P.description}
          file={pdf}
          isPending={printSet.isPending}
          error={error}
          onGenerate={generate}
          onClose={close}
        />
      )}
    </div>
  );
}
