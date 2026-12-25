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

function EInvoiceDetailContent({ id }: { id: string }) {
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
        actions={<EInvoiceActions invoice={invoice} />}
      />
      <EInvoiceNotices invoice={invoice} />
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
        {canReadProviderCalls && <ProviderCallsCard id={invoice.id} />}
      </div>
    </div>
  );
}

/**
 * Chi tiết hoá đơn điện tử và phát hành (docs 21 §4.1–4.5): thông báo cần đọc trước, hồ sơ, dòng hàng và tổng, rồi các bản
 * điều chỉnh / thay thế, thông báo sai sót, chữ ký số, nhật ký gọi nhà cung cấp.
 */
export function EInvoiceDetail({ id }: { id: string }) {
  return (
    <PermissionBoundary permissions={[EINVOICE_PERMISSIONS.viewPage]}>
      <EInvoiceDetailContent id={id} />
    </PermissionBoundary>
  );
}
