"use client";

import { useState } from "react";

import { UI_LABELS } from "@/constants";
import { sortedCartons } from "@/features/fulfillment/carton-check-selectors";

import { Section } from "../primitives";
import { CartonsTable } from "./CartonsTable";
import { RemoveCartonDialog } from "./RemoveCartonDialog";
import { ReprintLabelDialog } from "./ReprintLabelDialog";

import type { ReactNode } from "react";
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
 * Thùng của đơn (docs 08 §5.2; BE-1 04/12/2026): Chưa kiểm → Đã kiểm ("Đã kiểm thùng"), "Cần in lại nhãn" khi nhãn hiện tại
 * chưa in, Đã loại là cuối. Nhãn được phát khi bắt đầu phiên (`useLabelPrint`); các nút in cả phiên (Tạo / In mẫu in, In
 * nhãn các thùng đã có nhãn) nằm ở góc phải trên (`CartonCheckHeaderActions`). In lại, loại thùng qua hộp thoại riêng; thao tác
 * hiện theo `cartonActions` — trạng thái thùng + bảng chuyển trạng thái + mã quyền.
 */
export function CartonsSection({
  session,
  access,
  labelPrint,
  lpnLabelSlot,
  actions,
}: {
  session: CartonCheckSession;
  access: CartonCheckAccess;
  labelPrint: LabelPrint;
  /** Hộp thoại in lại nhãn LPN (xem `lpn-label-slot.ts`); vắng thì không có nút. */
  lpnLabelSlot?: CartonLpnLabelSlot;
  /** Nút bên phải tiêu đề mục (mở / thu ô "Thử quét" khi phiên đã kiểm xong). */
  actions?: ReactNode;
}) {
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const cartons = sortedCartons(session);
  return (
    <Section bare title={L.cartons.title} actions={actions}>
      {cartons.length === 0 ? (
        <p className="text-ink-secondary text-[0.8125rem]">{L.cartons.empty}</p>
      ) : (
        <CartonsTable
          cartons={cartons}
          session={session}
          access={access}
          handlers={{
            onPrint: (target) => labelPrint.openPrint({ lpns: [target.lpn] }),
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
          onReprinted={(lpn, tab) => {
            setDialog(null);
            labelPrint.openPrint({ lpns: [lpn], tab });
          }}
        />
      )}
      {dialog?.kind === "lpn" &&
        lpnLabelSlot?.({ lpn: dialog.lpn, onClose: () => setDialog(null) })}
    </Section>
  );
}
