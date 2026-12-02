"use client";

import Link from "next/link";
import { MapPin } from "lucide-react";

import { CARTON_LIST_LABELS as L, STOCK_PACKAGE_PERMISSIONS } from "@/constants";
import { useCan } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { useCartonLookupDetail } from "@/features/inventory/carton-queries";
import { cartonLocationHref } from "@/features/inventory/carton-selectors";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { CopyButton } from "@/components/shared/CopyButton";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { StatusDot } from "@/components/shared/StatusDot";
import { Button } from "@/components/ui/button";

import { packageStatusDisplay } from "../carton-cells";
import { CartonContents } from "./CartonContents";
import { CartonDetailTabs } from "./CartonDetailTabs";
import { CartonProfile } from "./CartonProfile";

import type { CartonExtraSlot } from "../../../carton-extra-slot";

type Props = {
  lpn: string;
  /** Khối thêm ở đầu trang ("Nên tìm ở đâu" của trợ lý — kế hoạch v2 FE-4b, xem `carton-extra-slot.ts`). */
  extraSlot?: CartonExtraSlot;
};

function CartonDetailContent({ lpn, extraSlot }: Props) {
  const canRead = useCan(STOCK_PACKAGE_PERMISSIONS.read);
  const query = useCartonLookupDetail(lpn, canRead);
  const carton = query.data;
  if (!canRead) return <LoadErrorState inline error={null} kind="no-read" copy={L.errorCopy} />;
  if (query.isError)
    return (
      <LoadErrorState
        inline
        error={query.error}
        copy={L.detailErrorCopy}
        onRetry={() => void query.refetch()}
      />
    );
  if (!carton) return <PageSkeleton variant="detail" />;
  const locationHref = cartonLocationHref(carton.warehouseCode, carton.locationCode);
  return (
    <>
      {/* Tên hàng là tiêu đề (người đọc nhận ra ngay); LPN — mã để quét / dán — đứng đầu dòng dưới, đủ ký tự */}
      <ObjectHeader
        name={carton.variantName ?? carton.productName ?? carton.sku}
        statusInline
        status={<StatusDot domain="stock" status={packageStatusDisplay(carton.status)} />}
        meta={
          <>
            <span className="text-ink-primary inline-flex items-center gap-1 font-[family-name:var(--font-mono)] font-medium">
              {carton.lpn}
              <CopyButton value={carton.lpn} />
            </span>
            <span>
              {L.detail.sku}{" "}
              <span className="font-[family-name:var(--font-mono)]">{carton.sku}</span>
            </span>
            {carton.unitOfMeasure && <span>{L.detail.unitPack(carton.unitOfMeasure)}</span>}
          </>
        }
        actions={
          locationHref && (
            <Button asChild variant="outline" className="h-(--action-h) px-(--action-px)">
              <Link href={locationHref}>
                <MapPin className="size-3.5" aria-hidden /> {L.detail.viewLocation}
              </Link>
            </Button>
          )
        }
      />
      {extraSlot?.(carton.lpn)}
      <CartonProfile carton={carton} />
      <CartonContents carton={carton} />
      <CartonDetailTabs carton={carton} />
    </>
  );
}

/**
 * Chi tiết một thùng (`/admin/inventory/cartons/{lpn}` — gửi link là mở đúng thùng): thông tin chung, hàng trong thùng,
 * đơn đang giữ, việc đang làm và lịch sử di chuyển (docs 20 §4.1; BE #454, #455). Chỉ đọc — cách ly / gỡ cách ly ở màn
 * Cách ly.
 */
export function CartonDetail(props: Props) {
  return (
    <PermissionBoundary permissions={[STOCK_PACKAGE_PERMISSIONS.viewPage]} variant="detail">
      <div className="surface-soft surface-compact">
        <CartonDetailContent {...props} />
      </div>
    </PermissionBoundary>
  );
}
