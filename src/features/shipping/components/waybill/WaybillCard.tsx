"use client";

import Link from "next/link";
import { FileUp } from "lucide-react";

import {
  ADMIN_ROUTES,
  FULFILLMENT_WAYBILL_IMPORT_PERMISSIONS,
  LOAD_STATUS,
  UI_LABELS,
} from "@/constants";
import { useCan } from "@/lib/auth";
import { Alert } from "@/components/shared/Alert";
import { Button } from "@/components/ui/button";

import { InfoItem } from "../primitives";
import { WaybillCodes } from "./WaybillCodes";

import type { Load } from "@/features/shipping/types";

const W = UI_LABELS.shipping.waybill.card;

/** Chuyến đã đặt xe và còn sống — lúc đó mới có mã vận đơn để xem (docs 09 §4.4). */
function showsWaybill(status: Load["status"]): boolean {
  return (
    status === LOAD_STATUS.VEHICLE_BOOKED ||
    status === LOAD_STATUS.LOADING ||
    status === LOAD_STATUS.DISPATCHED
  );
}

/**
 * Mã vận đơn của chuyến (docs 09 §4.4; NC-2): CHỈ ĐỌC — hệ thống cấp một lần khi ghi nhận đặt xe, không nhập tay, không sửa, không
 * có lịch sử đổi mã. Chuyến cũ giữ mã cũ. Liên kết "Đặt xe hàng loạt từ file" cho người có quyền nhập file (chưa rời kho).
 */
export function WaybillCard({ load }: { load: Load }) {
  const canImport = useCan(FULFILLMENT_WAYBILL_IMPORT_PERMISSIONS.create);
  if (!showsWaybill(load.status)) return null;
  const dispatched = load.status === LOAD_STATUS.DISPATCHED;

  return (
    <section className="border-border-default bg-bg-surface rounded-[var(--card-radius)] border p-[var(--card-pad)]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-ink-primary text-[0.9375rem] font-semibold">{W.title}</h2>
        {canImport && !dispatched && (
          <Button type="button" size="sm" variant="outline" asChild>
            <Link href={ADMIN_ROUTES.loads.waybillImport}>
              <FileUp className="size-3.5" /> {W.importLink}
            </Link>
          </Button>
        )}
      </div>
      {load.waybillNo ? (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <InfoItem label={W.number} value={load.waybillNo} mono />
          </div>
          <WaybillCodes value={load.waybillNo} />
          <p className="text-ink-tertiary mt-2 text-xs">{W.hint}</p>
        </>
      ) : (
        <Alert tone="warning">
          <p>{W.missing}</p>
        </Alert>
      )}
    </section>
  );
}
