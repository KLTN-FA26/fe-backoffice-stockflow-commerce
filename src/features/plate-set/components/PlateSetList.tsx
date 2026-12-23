"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BellRing, Layers } from "lucide-react";

import { ADMIN_ROUTES, PLATE_SET_PERMISSIONS, WORKSHOP_PERMISSIONS } from "@/constants";
import { PLATE_SET_LABELS } from "@/constants/labels-plate-set";
import { STORAGE_KEYS } from "@/constants/storage-keys";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { usePrintMethodNames } from "@/lib/references/print-method-names";
import { useWorkshopDirectory, workshopWithWarehouse } from "@/lib/references/workshop-options";

import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { HeaderActions } from "@/components/shared/HeaderActions";
import { Button } from "@/components/ui/button";

import { usePlateSetting } from "../queries";
import { PLATE_SET_COPY } from "./copy";
import {
  LOCKED_PLATE_SET_COLUMNS,
  PLATE_SET_COLUMN_KEYS,
  buildPlateSetColumns,
} from "./list/columns";
import { plateSetHeaderFilters } from "./list/header-filters";
import { PlateSetToolbar } from "./list/PlateSetToolbar";
import { usePlateSetListState } from "./list/usePlateSetListState";
import { PlateSettingDialog } from "./PlateSettingDialog";

import type { PlateSet } from "../types";

const L = PLATE_SET_LABELS;

function PlateSetListContent() {
  const router = useRouter();
  const can = usePermissionChecker();
  const canRead = can(PLATE_SET_PERMISSIONS.read);
  const canUpdate = can(PLATE_SET_PERMISSIONS.update);
  const s = usePlateSetListState(canRead);
  const workshops = useWorkshopDirectory(canRead && can(WORKSHOP_PERMISSIONS.read));
  const setting = usePlateSetting(canRead);
  const [settingOpen, setSettingOpen] = useState(false);
  const columnState = useColumnVisibility(
    STORAGE_KEYS.adminPlateSetsColumns,
    PLATE_SET_COLUMN_KEYS,
    {
      locked: LOCKED_PLATE_SET_COLUMNS,
    },
  );
  const methods = usePrintMethodNames();
  const open = (row: PlateSet) => router.push(ADMIN_ROUTES.plateSets.detail(row.id));
  const columns = withHeaderFilters(
    buildPlateSetColumns(open, methods.nameOf).filter((column) =>
      columnState.visible.some((key) => key === column.key),
    ),
    plateSetHeaderFilters(s, can, workshops.items),
  );

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      {canRead && (
        <HeaderActions>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-ink-primary gap-2 font-medium"
            disabled={!setting.data}
            onClick={() => setSettingOpen(true)}
          >
            <BellRing className="size-4" aria-hidden />
            {setting.data
              ? `${L.settings.open}: ${L.settings.current(setting.data.expiryNoticeDays)}`
              : L.settings.open}
          </Button>
        </HeaderActions>
      )}
      {canRead && (
        <PlateSetToolbar
          s={s}
          columns={columnState}
          holderName={(id) => {
            const workshop = workshops.byId(id);
            return workshop && workshopWithWarehouse(workshop);
          }}
        />
      )}
      <ServerTableBody
        query={s.query}
        canRead={canRead}
        columns={columns}
        rowKey={(row) => row.id}
        onRowClick={open}
        emptyInTable
        noun={L.noun}
        errorCopy={PLATE_SET_COPY}
        hasFilters={s.hasFilters}
        onClearFilters={s.clearFilters}
        empty={{
          icon: <Layers className="size-8" />,
          title: L.emptyTitle,
          description: L.emptyDescription,
        }}
        pageSize={s.pageSize}
        onPageChange={s.setPage}
        onPageSizeChange={s.changePageSize}
        stickyHeader
      />
      {settingOpen && setting.data && (
        <PlateSettingDialog
          setting={setting.data}
          canUpdate={canUpdate}
          onClose={() => setSettingOpen(false)}
        />
      )}
    </div>
  );
}

/**
 * Bộ khuôn (kltn-docs 17, BE `PlateSetController`): xem cần `production-plate-sets:READ` (Trưởng phòng KD, Kế toán, Điều
 * phối, Quản trị); thao tác cần `:UPDATE` (Điều phối, Quản trị) — UI-only, BE kiểm lại.
 */
export function PlateSetList() {
  return (
    <PermissionBoundary permissions={[PLATE_SET_PERMISSIONS.viewPage]} variant="list">
      <PlateSetListContent />
    </PermissionBoundary>
  );
}
