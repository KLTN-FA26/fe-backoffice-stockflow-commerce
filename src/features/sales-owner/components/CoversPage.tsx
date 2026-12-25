"use client";

import { useState } from "react";
import { CalendarClock } from "lucide-react";
import { parseAsStringLiteral, useQueryState } from "nuqs";

import { COVERS_LABELS as L, SALES_OWNER_LABELS } from "@/constants/labels-sales-owner";
import { SALES_OWNER_PERMISSIONS, STAFF_COVER_PERMISSIONS } from "@/constants/sales-owner";

import { useAuthStore, useCan } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useAssignableSales } from "@/lib/references/sales-agents";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";
import { ListToolbar } from "@/components/shared/ListToolbar";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";
import { Button } from "@/components/ui/button";

import { coverErrorMessage } from "../errors";
import { useCancelCover } from "../mutations";
import { useCovers } from "../queries";
import { todayInVietnam } from "../selectors";

import { COVERS_COPY } from "./copy";
import { coverColumns } from "./cover-columns";
import { CoverCreateDialog } from "./CoverCreateDialog";

import type { StaffCover } from "../types";

const TABS_ID = "covers";
const VIEWS = ["all", "valid"] as const;
type CoverView = (typeof VIEWS)[number];
const VIEW_TABS = VIEWS.map((value) => ({ value, label: L.tabs[value] }));

/** Which list is empty: nothing in force now leads on to the rest, no cover at all says whose covers the page holds. */
function CoversEmpty({
  view,
  isManager,
  onShowAll,
}: {
  view: CoverView;
  isManager: boolean;
  onShowAll: () => void;
}) {
  const inForce = view === "valid";
  return (
    <EmptyState
      className="rounded-none border-0 bg-transparent py-10 whitespace-normal"
      icon={<CalendarClock className="size-8" />}
      title={inForce ? L.empty.valid : isManager ? L.empty.manager : L.empty.sales}
      description={inForce ? L.empty.validHint : undefined}
      action={
        inForce ? (
          <Button type="button" variant="outline" size="sm" onClick={onShowAll}>
            {L.empty.showAll}
          </Button>
        ) : undefined
      }
    />
  );
}

function CoversContent() {
  const me = useAuthStore((s) => s.user);
  const canCreate = useCan(STAFF_COVER_PERMISSIONS.create);
  const canUpdate = useCan(STAFF_COVER_PERMISSIONS.update);
  // Quản lý: lập / huỷ lịch cho mọi người (BR-S07). UI-only — Backend phải re-check
  // (hợp đồng: "Manager" trên FE = người có customer-sales-owners:UPDATE)
  const isManager = useCan(SALES_OWNER_PERMISSIONS.update);
  // D42: người vắng / người thay chỉ là Sale đang làm
  const sales = useAssignableSales(canCreate);
  const [view, setView] = useQueryState("view", parseAsStringLiteral(VIEWS).withDefault("valid"));
  const query = useCovers({ active: view === "valid" || undefined });
  const [creating, setCreating] = useState(false);
  const [cancelling, setCancelling] = useState<StaffCover | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cancel = useCancelCover();
  const self = { userId: me?.userId ?? "", name: me?.fullName ?? me?.username ?? "Bạn" };

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{SALES_OWNER_LABELS.nav.covers}</h1>
      {canCreate && (
        <HeaderActions>
          <HeaderCreateButton
            aria-label={L.createAria}
            tooltip={L.createTooltip}
            onClick={() => setCreating(true)}
          />
        </HeaderActions>
      )}
      <ListToolbar
        controlsIn="summary"
        tools={
          <PageTabs
            inline
            idPrefix={TABS_ID}
            ariaLabel={L.tabsLabel}
            tabs={VIEW_TABS}
            value={view}
            onChange={(next) => void setView(next)}
          />
        }
        note={isManager ? L.note.manager : L.note.sales}
        summaryItems={[]}
        onResetAll={() => void setView(null)}
        resetDisabled
      />
      <PageTabPanel idPrefix={TABS_ID} value={view}>
        {query.isPending ? (
          <PageSkeleton variant="list" />
        ) : query.isError || query.data === null ? (
          <LoadErrorState
            error={query.error}
            copy={COVERS_COPY}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <DataTable
            key={view}
            stickyHeader
            data={query.data}
            columns={coverColumns({
              today: todayInVietnam(),
              ctx: { userId: me?.userId ?? null, canUpdate, isManager },
              onCancel: (cover) => {
                setError(null);
                setCancelling(cover);
              },
            })}
            rowKey={(cover) => cover.id}
            emptyState={
              <CoversEmpty
                view={view}
                isManager={isManager}
                onShowAll={() => void setView("all")}
              />
            }
          />
        )}
      </PageTabPanel>
      {creating && (
        <CoverCreateDialog
          self={self}
          isManager={isManager}
          sales={sales.options ?? []}
          onClose={() => setCreating(false)}
        />
      )}
      <ConfirmDialog
        open={!!cancelling}
        onOpenChange={(open) => !open && setCancelling(null)}
        title="Huỷ lịch người thay"
        description={
          cancelling
            ? `Huỷ lịch ${cancelling.coverUserName ?? "người thay"} lo thay ${cancelling.userName ?? "Sale"}. Việc với khách quay về người phụ trách ngay.`
            : ""
        }
        confirmLabel="Huỷ lịch"
        closeOnConfirm={false}
        loading={cancel.isPending}
        error={error}
        onConfirm={() =>
          cancelling &&
          cancel.mutate(cancelling.id, {
            onSuccess: () => setCancelling(null),
            onError: (e) => setError(coverErrorMessage(e)),
          })
        }
      />
    </div>
  );
}

/**
 * "Lịch người thay" (`/admin/sales/covers`, BR-S07) — Sale và quản lý (`staff-covers:READ`). Quản lý thấy mọi lịch; Sale
 * chỉ thấy lịch mình vắng hoặc mình lo thay, và BE có thể bỏ `reason` (cột "Lý do" hiện "—"). Mở ra ở "Còn hiệu lực"
 * (`active` của BE bỏ lịch đã hết và đã huỷ); tab nằm trên URL (`?view=all`).
 */
export function CoversPage() {
  return (
    <PermissionBoundary permissions={[STAFF_COVER_PERMISSIONS.read]} variant="list">
      <CoversContent />
    </PermissionBoundary>
  );
}
