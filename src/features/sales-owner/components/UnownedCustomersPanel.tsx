"use client";

import { useState } from "react";
import { parseAsStringLiteral, useQueryState } from "nuqs";

import { ASSIGNMENT_LABELS as L, SALES_OWNER_STATE_LABELS } from "@/constants/labels-sales-owner";

import { ChangeSalesOwnerDialog } from "@/components/backoffice/ChangeSalesOwnerDialog";
import { DataTable } from "@/components/shared/DataTable";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { PanelState } from "@/components/shared/PanelState";
import { SegmentedControl } from "@/components/shared/SegmentedControl";

import { UNOWNED_STATES, useUnownedCustomers } from "../queries";
import { unownedColumns } from "./unowned-columns";

import type { OwnedCustomer } from "../api";
import type { UnownedState } from "../queries";

const PAGE_SIZES = [10, 20, 50];
/** Cùng khoá và giá trị với tham số BE, nên hàng việc ở trang chủ mở đúng nhóm nó đã đếm. */
const GROUP = parseAsStringLiteral(UNOWNED_STATES).withDefault("NEEDS_ASSIGNMENT");

/**
 * "Cần giao người phụ trách" (BR-S08, ca #7, #8): khách của Sale đã nghỉ / bị khoá chờ Manager giao, và khách chưa từng có
 * người phụ trách (ca #2); hai nhóm nằm cạnh nhau kèm số. Giao nhanh từng khách (gợi ý Sale còn trống nhất), hoặc chuyển
 * mọi khách của người cũ trong một lô. Nhóm đang chọn không còn ai thì khối chỉ còn một dòng.
 */
export function UnownedCustomersPanel({
  canUpdate,
  onTransferAllOf,
}: {
  canUpdate: boolean;
  onTransferAllOf: (owner: { userId: string; name: string }) => void;
}) {
  const [state, setState] = useQueryState("salesOwnerState", GROUP);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(PAGE_SIZES[0] ?? 10);
  const [assigning, setAssigning] = useState<OwnedCustomer | null>(null);
  const query = useUnownedCustomers({ state, page, size });
  // Two reads of one row: both numbers stand still while the list below changes group
  const totals: Record<UnownedState, number | undefined> = {
    NEEDS_ASSIGNMENT: useUnownedCustomers({ state: "NEEDS_ASSIGNMENT", page: 0, size: 1 }).data
      ?.totalElements,
    UNASSIGNED: useUnownedCustomers({ state: "UNASSIGNED", page: 0, size: 1 }).data?.totalElements,
  };
  const data = query.data;
  const none = data?.totalElements === 0;

  return (
    <>
      <DetailPanel
        title={SALES_OWNER_STATE_LABELS.NEEDS_ASSIGNMENT}
        description={none ? L.none[state] : undefined}
        actions={
          <SegmentedControl
            pill
            label={L.groupBy}
            value={state}
            onChange={(next) => {
              void setState(next);
              setPage(0);
            }}
            options={UNOWNED_STATES.map((value) => {
              const total = totals[value];
              const label = L.groups[value];
              return { value, label: total === undefined ? label : L.groupCount(label, total) };
            })}
          />
        }
        flush={!!data}
      >
        {none ? null : data ? (
          <DataTable
            data={data.items}
            columns={unownedColumns(state, { canUpdate, onAssign: setAssigning, onTransferAllOf })}
            rowKey={(row) => row.customerId}
            pageSizeOptions={PAGE_SIZES}
            serverPagination={{
              ...data,
              onPageChange: setPage,
              onPageSizeChange: (next) => {
                setSize(next);
                setPage(0);
              },
            }}
          />
        ) : (
          <PanelState
            pending={query.isPending}
            failed={query.isError && L.loadFailed}
            empty={L.none[state]}
            onRetry={() => void query.refetch()}
          />
        )}
      </DetailPanel>
      {assigning && (
        <ChangeSalesOwnerDialog
          customerId={assigning.customerId}
          customerName={assigning.fullName}
          assign
          defaultReason={state === "NEEDS_ASSIGNMENT" ? "STAFF_LEFT" : ""}
          onClose={() => setAssigning(null)}
        />
      )}
    </>
  );
}
