"use client";

import { EINVOICE_PERMISSIONS, EINVOICE_ROUTES } from "@/constants/einvoice";
import { EINVOICE_SCOPE_PERMISSIONS } from "@/constants/permissions";
import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { useEInvoice } from "../queries";
import { invoiceReference, lateIssueBadge } from "../selectors";

import { EINVOICE_COPY } from "./copy";
import { CorrectionsCard } from "./CorrectionsCard";
import { EInvoiceActions } from "./EInvoiceActions";
import { ErrorNoticesCard } from "./ErrorNoticesCard";
import { EInvoiceInfoCard } from "./EInvoiceInfoCard";
import { EInvoiceLinesCard } from "./EInvoiceLinesCard";
import { EInvoiceNotices } from "./EInvoiceNotices";
import { EInvoiceStatusDot, LateBadge } from "./primitives";
import { ProviderCallsCard } from "./ProviderCallsCard";
import { SignatureCard } from "./SignatureCard";

import type { ReactNode } from "react";
import type { EInvoiceAction } from "../lifecycle";
import type { EInvoice } from "../types";

function EInvoiceDetailContent({
  id,
  extra,
  sections,
}: {
  id: string;
  extra?: (invoice: EInvoice) => (action: EInvoiceAction) => ReactNode;
  sections?: (invoice: EInvoice) => ReactNode;
}) {
  const canRead = useCan(EINVOICE_PERMISSIONS.read);
  // Nhật ký gọi nhà cung cấp là việc của Kế toán (HOP-DONG-API-1 P-5): không có mã → không hiện, không gọi BE. UI-only,
  // BE kiểm lại (403).
  const canReadProviderCalls = useCan(EINVOICE_SCOPE_PERMISSIONS.providerCalls);
  const query = useEInvoice(id, { enabled: canRead });
  useBreadcrumbLabel(id, query.data ? invoiceReference(query.data) : undefined);
  const back = { href: EINVOICE_ROUTES.list };
  if (!canRead)
    return <LoadErrorState error={null} kind="no-read" copy={EINVOICE_COPY} back={back} />;
  if (query.isError)
    return (
      <LoadErrorState
        error={query.error}
        copy={EINVOICE_COPY}
        back={back}
        onRetry={() => void query.refetch()}
      />
    );
  if (query.isPending) return <PageSkeleton variant="detail" />;
  const invoice = query.data;
  const late = lateIssueBadge(invoice);

  return (
    // Cùng kiểu đầu trang với báo giá (backoffice-erp-ui mục 10–11): số hoá đơn lớn, trạng thái ngay dưới, thao tác bên phải,
    // các thông báo, khung hồ sơ, rồi các mục. Không nút quay lại — breadcrumb dẫn về danh sách.
    <div className="surface-soft surface-compact">
      <ObjectHeader
        name={invoiceReference(invoice)}
        status={<EInvoiceStatusDot status={invoice.status} />}
        meta={late && <LateBadge label={late} />}
        actions={<EInvoiceActions invoice={invoice} extra={extra?.(invoice)} />}
      />
      <div className="mb-5 space-y-3 empty:hidden">
        {invoice.status === "SUBMITTING" && !invoice.warnings.includes("UNKNOWN_TO_PROVIDER") && (
          <p role="status" className="text-ink-secondary text-[0.8125rem]">
            Đang chờ nhà cung cấp trả kết quả — trang tự cập nhật.
          </p>
        )}
        <EInvoiceNotices invoice={invoice} />
      </div>
      <EInvoiceInfoCard invoice={invoice} />
      <div className="space-y-4">
        <EInvoiceLinesCard invoice={invoice} />
        {(invoice.status === "ISSUED" || invoice.status === "REPLACED") && (
          <CorrectionsCard id={invoice.id} />
        )}
        {invoice.status === "ISSUED" && (
          <ErrorNoticesCard
            id={invoice.id}
            provider={invoice.provider}
            errorNoticeSupported={invoice.errorNoticeSupported}
          />
        )}
        {invoice.hasFiles && (invoice.status === "ISSUED" || invoice.status === "REPLACED") && (
          <SignatureCard id={invoice.id} />
        )}
        {sections?.(invoice)}
        {canReadProviderCalls && <ProviderCallsCard id={invoice.id} />}
      </div>
    </div>
  );
}

/**
 * Chi tiết hoá đơn điện tử và phát hành (docs 21 §4.1–4.3, §4.5): sửa / làm mới bên mua, phát hành,
 * kiểm tra lại, gửi lại, mở lại, huỷ nháp, tải XML / PDF; nhật ký gọi nhà cung cấp. `extra` / `sections`
 * gắn điều chỉnh, thay thế, thoả thuận, thông báo sai sót (docs 21 §4.4).
 */
export function EInvoiceDetail(props: {
  id: string;
  extra?: (invoice: EInvoice) => (action: EInvoiceAction) => ReactNode;
  sections?: (invoice: EInvoice) => ReactNode;
}) {
  return (
    <PermissionBoundary permissions={[EINVOICE_PERMISSIONS.viewPage]}>
      <EInvoiceDetailContent {...props} />
    </PermissionBoundary>
  );
}
