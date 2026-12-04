"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, Loader2 } from "lucide-react";

import { ADMIN_ROUTES, LOAD_STATUS, SHIPMENT_PERMISSIONS, UI_LABELS } from "@/constants";
import { useCan } from "@/lib/auth";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { shippingErrorMessage } from "@/features/shipping/errors";
import {
  useDownloadManifestPdf,
  useDownloadManifestXlsx,
} from "@/features/shipping/handover-docs-mutations";
import { useManifest } from "@/features/shipping/queries";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { Button } from "@/components/ui/button";

import { ManifestDocument } from "./manifest/ManifestDocument";
import { RefetchErrorNotice } from "./primitives";
import { ShippingLoadError } from "./ShippingLoadError";
import { ShippingPermissionGate } from "./ShippingPermissionGate";

const M = UI_LABELS.shipping.manifest;
const P = UI_LABELS.shipping.pack.manifest;
const ACTION = "h-(--action-h) rounded-(--action-radius) px-(--action-px)";

function ManifestBody({ id }: { id: string }) {
  const canRead = useCan(SHIPMENT_PERMISSIONS.read);
  const query = useManifest(id, canRead);
  const pdf = useDownloadManifestPdf();
  const xlsx = useDownloadManifestXlsx();
  const [error, setError] = useState<string | null>(null);
  useBreadcrumbLabel(id, query.data?.loadCode);
  const backHref = ADMIN_ROUTES.loads.detail(id);

  if (!canRead)
    return <ShippingLoadError error={null} kind="no-read" backHref={ADMIN_ROUTES.loads.list} />;
  if (query.isPending) {
    // Mất mạng khi chưa có dữ liệu → báo mạng, không skeleton mãi
    if (query.fetchStatus === "paused") {
      return (
        <ShippingLoadError
          error={null}
          kind="network"
          backHref={backHref}
          onRetry={() => void query.refetch()}
        />
      );
    }
    return <PageSkeleton variant="detail" />;
  }
  const manifest = query.data;
  if (!manifest) {
    return (
      <ShippingLoadError
        error={query.error}
        backHref={backHref}
        onRetry={() => void query.refetch()}
      />
    );
  }
  const code = manifest.loadCode;
  const download = (kind: "pdf" | "xlsx") => {
    setError(null);
    const run = kind === "pdf" ? pdf : xlsx;
    run.mutate(
      {
        loadId: id,
        fallbackName: kind === "pdf" ? P.pdfFileName(code) : P.xlsxFileName(code),
      },
      { onError: (failure) => setError(shippingErrorMessage(failure)) },
    );
  };

  return (
    // Giao diện kiểu Vercel (globals.css `.surface-soft`): không tiêu đề hiển thị — breadcrumb đã dẫn về chuyến;
    // gợi ý + hai nút tải thành một hàng.
    <div className="surface-soft surface-compact">
      <h1 className="sr-only">{`${M.title} · ${code}`}</h1>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-ink-secondary text-[0.8125rem]">
          {manifest.status === LOAD_STATUS.DISPATCHED ? P.hintDispatched : P.hint}
        </p>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={pdf.isPending}
            onClick={() => download("pdf")}
            className={ACTION}
          >
            {pdf.isPending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Download className="size-3.5" />
            )}{" "}
            {P.downloadPdf}
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={xlsx.isPending}
            onClick={() => download("xlsx")}
            className={ACTION}
          >
            {xlsx.isPending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <FileSpreadsheet className="size-3.5" />
            )}{" "}
            {P.exportExcel}
          </Button>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-danger mb-3 text-[0.8125rem]">
          {error}
        </p>
      )}
      {query.isError && <RefetchErrorNotice onRetry={() => void query.refetch()} />}
      <ManifestDocument manifest={manifest} />
    </div>
  );
}

/** Biên bản bàn giao của một xe: xem trên màn, tải PDF (in để ký) và xuất Excel — cả hai do máy chủ sinh (SPEC 04/12/2026 §5.2–5.3). */
export function ManifestScreen({ id }: { id: string }) {
  return (
    <ShippingPermissionGate permissions={[SHIPMENT_PERMISSIONS.viewPage]}>
      <ManifestBody id={id} />
    </ShippingPermissionGate>
  );
}
