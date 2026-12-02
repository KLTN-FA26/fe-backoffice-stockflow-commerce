"use client";

import { useState } from "react";
import { ListChecks, PauseCircle } from "lucide-react";

import { HELD_ORDER_COLUMNS as C, PUTAWAY_HELD_ORDER_LABELS } from "@/constants";
import { orderStatusDisplay } from "@/features/putaway/redelivery-selectors";
import { useHeldOrders } from "@/features/putaway/redelivery-queries";

import { CELL } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";
import { IN_TABLE_EMPTY_CLASS } from "@/components/backoffice/ServerTableBody";
import { EmptyState } from "@/components/shared/EmptyState";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";
import { StatusDot } from "@/components/shared/StatusDot";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { HeldOrderLpnDrawer } from "./HeldOrderLpnDrawer";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { HeldOrder, PutawayTrip } from "@/features/putaway/types";

const L = PUTAWAY_HELD_ORDER_LABELS;

function columns(open: (orderId: string) => void): ColumnDef<HeldOrder>[] {
  return [
    {
      key: C.ORDER,
      header: L.columns.order,
      cell: (o) => <span className={CELL.code}>{o.orderNumber}</span>,
    },
    {
      key: C.STATUS,
      header: L.columns.status,
      cell: (o) => <StatusDot domain="order" status={orderStatusDisplay(o.status)} />,
    },
    {
      key: C.ELIGIBLE,
      header: L.columns.eligible,
      align: "right",
      cell: (o) => <span className="tabular-nums">{o.eligible}</span>,
    },
    {
      key: C.LOCATION,
      header: L.columns.location,
      cell: (o) => <span className={CELL.ref}>{o.locations.join(", ")}</span>,
    },
    rowActionsColumn(
      (o) => ({
        label: L.viewLpnsOf(o.orderNumber),
        actions: [{ label: L.viewLpns, icon: ListChecks, onSelect: () => open(o.orderId) }],
      }),
      C.ACTIONS,
    ),
  ];
}

/**
 * Khu "Đơn hàng đang tạm giữ" trên màn lập chuyến (WF-05 giao lại, chốt 2026-12-02): đơn ON_HOLD có thùng hãng hoàn về
 * đang chờ ở khu xuất hàng của kho của chuyến. Bấm dòng hoặc "⋯ → Xem LPN" mở panel LPN bên phải để quét vào chuyến.
 * Quét thủ công phía trên vẫn dùng như cũ cho các thùng chờ cất thông thường.
 */
export function HeldOrdersSection({ trip, onStale }: { trip: PutawayTrip; onStale: () => void }) {
  const held = useHeldOrders(trip.warehouseId, trip.id);
  const [openId, setOpenId] = useState<string | null>(null);
  const orders = held.data ?? [];
  const opened = orders.find((o) => o.orderId === openId);

  let body;
  if (held.isPending) body = <Skeleton className="h-32 w-full rounded-(--card-radius)" />;
  else if (held.isError)
    body = (
      <EmptyState
        title={L.loadFailed}
        action={
          <Button type="button" variant="outline" onClick={() => void held.refetch()}>
            {L.retry}
          </Button>
        }
      />
    );
  else
    body = (
      <DataTable
        data={orders}
        columns={columns(setOpenId)}
        rowKey={(o) => o.orderId}
        caption={L.title}
        onRowClick={(o) => setOpenId(o.orderId)}
        emptyState={<EmptyState className={IN_TABLE_EMPTY_CLASS} title={L.empty} />}
      />
    );

  return (
    <DetailSection bare title={L.title} icon={PauseCircle}>
      <p className="text-ink-tertiary mb-3 text-xs">{L.description}</p>
      {body}
      <HeldOrderLpnDrawer
        tripId={trip.id}
        order={opened}
        open={openId !== null}
        onClose={() => setOpenId(null)}
        onStale={onStale}
      />
    </DetailSection>
  );
}
