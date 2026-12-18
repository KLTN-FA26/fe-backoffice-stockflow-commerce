"use client";

import { useState } from "react";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { Shapes } from "lucide-react";

import { PRINT_METHOD_PERMISSIONS, PRINT_TYPE_LABELS as T } from "@/constants";

import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { printMethodActions } from "@/features/print-method/lifecycle";
import { usePrintProductTypes } from "@/features/print-method/queries";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";
import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { MembersDialog } from "./MembersDialog";
import { typeColumns } from "./type-columns";
import { TypeFormDialog } from "./TypeFormDialog";
import { TypeStatusDialog } from "./TypeStatusDialog";
import { UnmatchedTable } from "./UnmatchedTable";

import type { PrintProductType } from "@/features/print-method/types";

const TABS = ["types", "unmatched"] as const;
type Tab = (typeof TABS)[number];
const IN_TABLE = "rounded-none border-0 bg-transparent py-10 whitespace-normal";
const PREFIX = "print-types";

type Dialog =
  | { kind: "form"; type: PrintProductType | null }
  | { kind: "members"; type: PrintProductType }
  | { kind: "status"; type: PrintProductType };

function ProductTypesContent() {
  const actions = printMethodActions(usePermissionChecker());
  const query = usePrintProductTypes({ enabled: actions.read });
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(TABS).withDefault("types"));
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);
  if (query.isError) return <LoadErrorState error={query.error} copy={T.errorCopy} onRetry={() => void query.refetch()} />;
  if (query.isPending && actions.read) return <PageSkeleton variant="list" />;
  const types = query.data ?? [];
  const columns = typeColumns({
    onMembers: (type) => setDialog({ kind: "members", type }),
    onEdit: actions.edit ? (type) => setDialog({ kind: "form", type }) : null,
    onToggle: actions.edit ? (type) => setDialog({ kind: "status", type }) : null,
  });

  return (
    <div className="surface-soft space-y-4">
      <h1 className="sr-only">{T.listTitle}</h1>
      <HeaderActions>
        <HeaderCreateButton
          onClick={() => actions.create && setDialog({ kind: "form", type: null })}
          disabled={!actions.create}
          aria-label={T.createAria}
          tooltip={actions.create ? T.createTooltip : T.createDenied}
        />
      </HeaderActions>
      <PageTabs<Tab>
        tabs={[
          { value: "types", label: T.tabTypes, count: types.length },
          { value: "unmatched", label: T.tabUnmatched },
        ]}
        value={tab}
        onChange={(next) => void setTab(next === "types" ? null : next)}
        idPrefix={PREFIX}
        ariaLabel={T.tabsLabel}
      />
      <PageTabPanel idPrefix={PREFIX} value={tab}>
        {tab === "types" ? (
          <DataTable
            data={types}
            columns={columns}
            rowKey={(row) => row.id}
            onRowClick={(type) => setDialog({ kind: "members", type })}
            stickyHeader
            pageSize={20}
            emptyState={
              <EmptyState
                className={IN_TABLE}
                icon={<Shapes className="size-8" />}
                title={T.emptyTitle}
                description={T.emptyDescription}
              />
            }
          />
        ) : (
          <UnmatchedTable types={types} canEdit={actions.edit} />
        )}
      </PageTabPanel>
      <TypeFormDialog open={dialog?.kind === "form"} type={dialog?.kind === "form" ? dialog.type : null} onClose={close} />
      <MembersDialog type={dialog?.kind === "members" ? dialog.type : null} canEdit={actions.edit} onClose={close} />
      {dialog?.kind === "status" && <TypeStatusDialog type={dialog.type} onClose={close} />}
    </div>
  );
}

/** Loại sản phẩm in (FE-02 §B2): xem cần `product-print-methods:VIEW_PAGE`; tạo / sửa / bật tắt / gán tay cần CREATE / UPDATE. */
export function ProductTypesPage() {
  return (
    <PermissionBoundary permissions={[PRINT_METHOD_PERMISSIONS.viewPage]} variant="list">
      <ProductTypesContent />
    </PermissionBoundary>
  );
}
