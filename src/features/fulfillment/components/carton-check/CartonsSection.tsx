"use client";

import { useState } from "react";
import { Printer } from "lucide-react";

import { cartonCheckHoldReasonLabel, UI_LABELS } from "@/constants";
import {
  cartonsWithoutLabel,
  hasLabel,
  printableCartons,
} from "@/features/fulfillment/carton-check-lifecycle";
import { isLiveCarton, sortedCartons } from "@/features/fulfillment/carton-check-selectors";
import { Button } from "@/components/ui/button";

import { Section } from "../primitives";
import { CartonsTable } from "./CartonsTable";
import { PackingSheetButton } from "./PackingSheetButton";
import { RemoveCartonDialog } from "./RemoveCartonDialog";
import { ReprintLabelDialog } from "./ReprintLabelDialog";

import type { CartonCheckAccess } from "@/features/fulfillment/carton-check-lifecycle";
import type { CartonLpnLabelSlot } from "@/features/fulfillment/lpn-label-slot";
import type { Carton, CartonCheckSession } from "@/features/fulfillment/carton-check-types";
import type { LabelPrint } from "./useLabelPrint";

const L = UI_LABELS.cartonCheck;

type Dialog =
  | { kind: "remove"; carton: Carton }
  | { kind: "reprint"; carton: Carton }
  | { kind: "lpn"; lpn: string };

/**
 * Thùng của đơn (docs 08 §5.2; mục 6): Chưa kiểm → Đã quét LPN — chờ quét nhãn → Đã kiểm, Removed là cuối. Nhãn được
 * phát khi bắt đầu phiên (`useLabelPrint`); thùng nhận thêm sau hiện nút "In nhãn thùng mới (n)" (đơn treo: nút tắt kèm
 * câu SPEC §1.4). "In toàn bộ" in phiếu cả phiên (LPN | mã nhãn). In lại, loại thùng qua hộp thoại riêng; thao tác
 * hiện theo `cartonActions` — trạng thái thùng + bảng chuyển trạng thái + mã quyền.
 */
export function CartonsSection({
  session,
  access,
  labelPrint,
  lpnLabelSlot,
}: {
  session: CartonCheckSession;
  access: CartonCheckAccess;
  labelPrint: LabelPrint;
  /** Hộp thoại in lại nhãn LPN (xem `lpn-label-slot.ts`); vắng thì không có nút. */
  lpnLabelSlot?: CartonLpnLabelSlot;
}) {
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const cartons = sortedCartons(session);
  const printable = access.canPrint ? printableCartons(session) : [];
  // "In toàn bộ": luôn bản nhãn mới nhất, bỏ thùng đã loại, còn tới khi bàn giao (anh chốt 02/12)
  const sheetCartons = cartons.some((carton) => isLiveCarton(carton) && hasLabel(carton));
  const unlabeled = access.canWork ? cartonsWithoutLabel(session) : [];
  const toPrint = Math.max(session.labelsToPrint, unlabeled.length);
  const holdText =
    access.held && session.holdReason
      ? L.hold.printBlocked(cartonCheckHoldReasonLabel(session.holdReason))
      : null;

  return (
    <Section
      bare
      title={L.cartons.title}
      description={L.cartons.description}
      actions={
        <>
          {access.canWork && toPrint > 0 && (
            <Button
              type="button"
              size="xs"
              disabled={labelPrint.issuing || access.held}
              title={holdText ?? undefined}
              onClick={() => labelPrint.issue({ all: false })}
            >
              <Printer className="size-3" /> {L.action.printNew(toPrint)}
            </Button>
          )}
          {printable.length > 0 && (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => labelPrint.openPrint({ lpns: undefined, autoGenerate: false })}
            >
              <Printer className="size-3" /> {L.action.printAll} ({printable.length})
            </Button>
          )}
          {access.canPrint && sheetCartons && <PackingSheetButton taskId={session.taskId} />}
          {holdText && toPrint > 0 && (
            <p className="text-ink-tertiary basis-full text-xs">{holdText}</p>
          )}
          {labelPrint.error && (
            <p role="alert" className="text-danger basis-full text-xs">
              {labelPrint.error}
            </p>
          )}
        </>
      }
    >
      {cartons.length === 0 ? (
        <p className="text-ink-secondary text-[0.8125rem]">{L.cartons.empty}</p>
      ) : (
        <CartonsTable
          cartons={cartons}
          session={session}
          access={access}
          handlers={{
            onPrint: (target) => labelPrint.openPrint({ lpns: [target.lpn], autoGenerate: false }),
            onReprint: (target) => setDialog({ kind: "reprint", carton: target }),
            onReprintLpn: lpnLabelSlot
              ? (target) => setDialog({ kind: "lpn", lpn: target.lpn })
              : undefined,
            onRemove: (target) => setDialog({ kind: "remove", carton: target }),
          }}
        />
      )}
      {dialog?.kind === "remove" && (
        <RemoveCartonDialog
          session={session}
          carton={dialog.carton}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === "reprint" && (
        <ReprintLabelDialog
          session={session}
          carton={dialog.carton}
          onClose={() => setDialog(null)}
          onReprinted={(lpn) => {
            setDialog(null);
            labelPrint.openPrint({ lpns: [lpn], autoGenerate: true });
          }}
        />
      )}
      {dialog?.kind === "lpn" &&
        lpnLabelSlot?.({ lpn: dialog.lpn, onClose: () => setDialog(null) })}
    </Section>
  );
}
