"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, FileText, Loader2 } from "lucide-react";

import { ADMIN_ROUTES, LOAD_STATUS, SHIPMENT_PERMISSIONS, UI_LABELS } from "@/constants";
import { saveFile } from "@/lib/api/file-download";
import { useCan } from "@/lib/auth";
import { openFile } from "@/lib/files/open-blob";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { shippingErrorMessage } from "@/features/shipping/errors";
import {
  useDownloadManifestPdf,
  useDownloadManifestXlsx,
} from "@/features/shipping/handover-docs-mutations";
import { useManifest } from "@/features/shipping/queries";
import { ActionTrigger } from "@/components/shared/ObjectActions";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { SplitActions } from "@/components/shared/SplitActions";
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
  const fetchFile = (kind: "pdf" | "xlsx", onSuccess: typeof openFile) => {
    setError(null);
    const run = kind === "pdf" ? pdf : xlsx;
    run.mutate(
      {
        loadId: id,
        fallbackName: kind === "pdf" ? P.pdfFileName(code) : P.xlsxFileName(code),
      },
      { onSuccess, onError: (failure) => setError(shippingErrorMessage(failure)) },
    );
  };

  return (
    // Giao diện kiểu Vercel (globals.css `.surface-soft`): không tiêu đề hiển thị — breadcrumb đã dẫn về chuyến;
    // gợi ý + hai nút tải thành một hàng.
    <div className="surface-soft surface-compact">
      <h1 className="sr-only">{`${M.title} · ${code}`}</h1>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-ink-secondary text-[0.8125rem]">
          {manifest.status === LOAD_STATUS.DISPATCHED || manifest.status === LOAD_STATUS.COMPLETED
            ? P.hintDispatched
            : P.hint}
        </p>
        <div className="flex items-center gap-2">
          {/* PDF: "Xem PDF" mở tab mới (nút chính), "Tải PDF" lưu về máy trong "▾" */}
          <SplitActions
            primary={
              <ActionTrigger
                icon={FileText}
                label={P.viewPdf}
                loading={pdf.isPending}
                onClick={() => fetchFile("pdf", openFile)}
              />
            }
            menuLabel={P.pdfMoreActions}
            hasMenu
          >
            <ActionTrigger
              icon={Download}
              label={P.downloadPdf}
              loading={pdf.isPending}
              onClick={() => fetchFile("pdf", saveFile)}
            />
          </SplitActions>
          <Button
            variant="outline"
            size="sm"
            disabled={xlsx.isPending}
            onClick={() => fetchFile("xlsx", saveFile)}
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
