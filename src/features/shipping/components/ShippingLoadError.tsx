"use client";

import Link from "next/link";

import {
  ADMIN_ROUTES,
  SHIPMENT_PERMISSIONS,
  SHIPPING_ERROR_MESSAGES,
  UI_LABELS,
} from "@/constants";
import { ApiError } from "@/lib/api/error";
import { classifyLoadError } from "@/lib/api/load-error";
import { useCan } from "@/lib/auth";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";

import type { LoadErrorKind } from "@/lib/api/load-error";

const { common, loadError, shipping } = UI_LABELS;

const COPY: Record<LoadErrorKind, { title: string; description: string }> = {
  "not-found": { title: shipping.notFoundTitle, description: shipping.notFoundDescription },
  forbidden: { title: loadError.forbiddenTitle, description: shipping.forbiddenDescription },
  "no-read": { title: loadError.noReadTitle, description: shipping.noReadDescription },
  "invalid-data": {
    title: loadError.invalidDataTitle,
    description: loadError.invalidDataDescription,
  },
  network: { title: loadError.networkTitle, description: loadError.networkDescription },
  server: { title: loadError.serverTitle, description: loadError.serverDescription },
  permissions: { title: loadError.permissionsTitle, description: loadError.permissionsDescription },
};

interface ShippingLoadErrorProps {
  /** `null` = không có data → coi như không tìm thấy. */
  error: unknown;
  kind?: LoadErrorKind;
  onRetry?: () => void;
  /** Trong vùng nội dung: không vẽ PageHeader, không có nút quay lại. */
  inline?: boolean;
  /** Nơi nút "Quay lại danh sách" dẫn tới; mặc định danh sách lô giao. */
  backHref?: string;
}

/** Trạng thái lỗi các màn xếp xe & bàn giao — 403 / 404 / 5xx / mất mạng tách riêng (api-conventions §8). */
export function ShippingLoadError({
  error,
  kind: forcedKind,
  onRetry,
  inline = false,
  backHref = ADMIN_ROUTES.shipments.list,
}: ShippingLoadErrorProps) {
  const kind = forcedKind ?? (error ? classifyLoadError(error) : "not-found");
  const apiErr = error instanceof ApiError ? error : undefined;
  // Tìm theo mã chuyến đúng dạng của hệ thống (BR-24) mà sai số kiểm tra → BE 400 `WAYBILL_CHECK_DIGIT_INVALID`: nói đúng lý do,
  // không để rơi vào "Không tìm thấy" của mọi 400
  const checkDigit = apiErr?.code === "WAYBILL_CHECK_DIGIT_INVALID";
  const copy = checkDigit
    ? {
        title: shipping.waybillCheckDigitTitle,
        description: SHIPPING_ERROR_MESSAGES.WAYBILL_CHECK_DIGIT_INVALID,
      }
    : COPY[kind];
  const isPermissionKind = kind === "forbidden" || kind === "no-read";
  const canRetry =
    onRetry !== undefined && kind !== "not-found" && !isPermissionKind && !checkDigit;
  const canOpenList = useCan(SHIPMENT_PERMISSIONS.viewPage);
  const back =
    isPermissionKind && !canOpenList
      ? { href: ADMIN_ROUTES.home, label: common.backToHome }
      : { href: backHref, label: common.backToList };

  const body = (
    <>
      <EmptyState
        title={copy.title}
        description={
          // BR-SEC-002: có quyền nhưng không phụ trách kho của chứng từ — nói đúng lý do
          apiErr?.code === "OUT_OF_DATA_SCOPE"
            ? SHIPPING_ERROR_MESSAGES.OUT_OF_DATA_SCOPE
            : copy.description
        }
        action={
          <div className="flex items-center gap-2">
            {canRetry && (
              <Button variant="outline" size="sm" onClick={onRetry}>
                {common.retry}
              </Button>
            )}
            {!inline && (
              <Button variant="outline" size="sm" asChild>
                <Link href={back.href}>{back.label}</Link>
              </Button>
            )}
          </div>
        }
      />
      {kind !== "not-found" && apiErr?.traceId && (
        <p className="text-ink-tertiary mt-2 text-center text-xs">
          {common.traceId}:{" "}
          <span className="font-[family-name:var(--font-mono)]">{apiErr.traceId}</span>
        </p>
      )}
    </>
  );
  if (inline) return body;
  return (
    // Cùng khung kiểu Vercel với trang chi tiết — không tiêu đề hiển thị, breadcrumb đã có.
    <div className="surface-soft surface-compact">
      <h1 className="sr-only">{shipping.pageTitle}</h1>
      {body}
    </div>
  );
}
