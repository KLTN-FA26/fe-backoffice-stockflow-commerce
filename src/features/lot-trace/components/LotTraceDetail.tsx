"use client";

import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import { ADMIN_ROUTES } from "@/constants";
import { LOT_TRACE_PERMISSIONS } from "@/constants/permissions";
import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { BackLink } from "@/components/shared/BackLink";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";

import { LOT_TRACE_LABELS } from "../labels";
import { useLotTrace } from "../queries";

import { LOT_TRACE_COPY } from "./copy";
import { LotMovementsTab } from "./LotMovementsTab";
import { LotBalancesSection, LotHoldsSection, LotOrdersSection } from "./LotSections";
import { LotSummaryPanel } from "./LotSummaryPanel";

const D = LOT_TRACE_LABELS.detail;
const TABS = ["overview", "movements"] as const;
type Tab = (typeof TABS)[number];

function LotDetailContent({ lotId }: { lotId: string }) {
  // UI-only: BE kiểm lại `inventory-lot-traces:READ` và kho (404 cho lô của kho không được xem).
  const canRead = useCan(LOT_TRACE_PERMISSIONS.read);
  const [warehouseId] = useQueryState("warehouseId", parseAsString);
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(TABS).withDefault("overview"));
  const query = useLotTrace(lotId, warehouseId, canRead);
  useBreadcrumbLabel(
    lotId,
    query.data ? (query.data.lot.lotNumber ?? query.data.lot.sku) : undefined,
  );
  const back = { href: ADMIN_ROUTES.lots.list, label: LOT_TRACE_LABELS.backToList };

  if (!canRead)
    return <LoadErrorState error={null} kind="no-read" copy={LOT_TRACE_COPY} back={back} />;
  if (query.isError)
    return (
      <LoadErrorState
        error={query.error}
        copy={LOT_TRACE_COPY}
        back={back}
        onRetry={() => void query.refetch()}
      />
    );
  if (query.isPending) return <PageSkeleton variant="detail" />;
  const { lot, balances, holds, orders } = query.data;

  return (
    <div className="surface-soft surface-compact space-y-4">
      <h1 className="sr-only">{`${LOT_TRACE_LABELS.pageTitle} ${lot.lotNumber ?? lot.sku}`}</h1>
      <div className="flex flex-wrap items-center gap-3">
        <BackLink href={back.href} label={back.label} />
        <span className="text-ink-primary font-mono text-sm font-semibold">
          {lot.lotNumber ?? lot.sku}
        </span>
      </div>
      <LotSummaryPanel lot={lot} />
      <PageTabs<Tab>
        tabs={TABS.map((value) => ({ value, label: D.tabs[value] }))}
        value={tab}
        onChange={(next) => void setTab(next === "overview" ? null : next)}
        idPrefix="lot-detail"
        ariaLabel={D.tabsLabel}
      />
      <PageTabPanel idPrefix="lot-detail" value={tab}>
        {tab === "overview" ? (
          <div className="space-y-4">
            <LotBalancesSection balances={balances} />
            <LotHoldsSection holds={holds} />
            <LotOrdersSection orders={orders} />
          </div>
        ) : (
          <LotMovementsTab lotId={lot.lotId} warehouseId={warehouseId} />
        )}
      </PageTabPanel>
    </div>
  );
}

/**
 * Chi tiết truy xuất lô (§E10, docs 20 §4.7): nguồn gốc (Đơn sản xuất hoặc "Chưa truy được nguồn gốc"), tồn theo vị trí
 * ("Đang kiểm kê" khi bị ẩn), khoản đang giữ, đơn đã lấy hàng / đã trả lại kệ; tab sổ biến động.
 */
export function LotTraceDetail({ lotId }: { lotId: string }) {
  return (
    <PermissionBoundary permissions={[LOT_TRACE_PERMISSIONS.viewPage, LOT_TRACE_PERMISSIONS.read]}>
      <LotDetailContent lotId={lotId} />
    </PermissionBoundary>
  );
}
