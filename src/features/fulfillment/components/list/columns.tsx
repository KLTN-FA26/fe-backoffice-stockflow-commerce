"use client";

import Link from "next/link";
import { Eye, UserCog } from "lucide-react";

import { ADMIN_ROUTES, FULFILLMENT_COLUMNS, ORDER_PERMISSIONS, UI_LABELS } from "@/constants";
import { allowedFulfillmentActions } from "@/features/fulfillment/lifecycle";
import { CELL, dateCell, statusCell } from "@/components/shared/column-helpers";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";

import { assigneeLabel, orderLabel, taskCode } from "../primitives";
import { RedeliveryTaskBadge } from "../RedeliveryTaskBadge";
import { COLUMN_LABELS } from "./constants";

import type { FulfillmentActor } from "@/features/fulfillment/lifecycle";
import type { FulfillmentTask } from "@/features/fulfillment/types";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { FulfillmentScope } from "../primitives";

const C = FULFILLMENT_COLUMNS;

function dateTimeCell(
  key: string,
  getValue: (row: FulfillmentTask) => string | null | undefined,
): ColumnDef<FulfillmentTask> {
  return dateCell(key, COLUMN_LABELS[key] ?? key, getValue, { withTime: true });
}

export interface TaskColumnContext {
  scope: FulfillmentScope;
  actor: FulfillmentActor;
  onAssign: (task: FulfillmentTask) => void;
  /** Link chi tiết task — trong tab theo kho (`WORKSPACE_PATHS.pickingTask`). */
  detailHref: (taskId: string) => string;
}

/** Cột bảng task — chỉ field có trong BE `FulfillmentTaskResponse` (số đơn, tên người gán đi kèm task). */
export function buildTaskColumns({
  scope,
  actor,
  onAssign,
  detailHref,
}: TaskColumnContext): ColumnDef<FulfillmentTask>[] {
  return [
    {
      key: C.TASK,
      header: COLUMN_LABELS[C.TASK] ?? C.TASK,
      cell: (row) => (
        <Link
          href={detailHref(row.taskId)}
          title={row.taskId}
          className={`${CELL.code} hover:underline`}
          onClick={(event) => event.stopPropagation()}
        >
          {taskCode(row.taskId, row.taskNumber)}
        </Link>
      ),
    },
    statusCell<FulfillmentTask>(
      C.PICK_STATUS,
      COLUMN_LABELS[C.PICK_STATUS] ?? C.PICK_STATUS,
      (row) => row.pickStatus,
      "pick",
    ),
    statusCell<FulfillmentTask>(
      C.PACK_STATUS,
      COLUMN_LABELS[C.PACK_STATUS] ?? C.PACK_STATUS,
      (row) => row.packStatus,
      "pack",
    ),
    {
      key: C.ORDER,
      header: COLUMN_LABELS[C.ORDER] ?? C.ORDER,
      cell: (row) => (
        <div className="flex flex-col items-start gap-1">
          {/* Đọc được đơn (sales-orders:READ) thì số đơn là link sang chi tiết đơn; không thì chỉ là chữ */}
          {actor.can(ORDER_PERMISSIONS.read) ? (
            <Link
              href={ADMIN_ROUTES.orders.detail(row.orderId)}
              title={row.orderId}
              className={`${CELL.code} hover:underline`}
              onClick={(event) => event.stopPropagation()}
            >
              {orderLabel(row.orderId, row.orderNumber)}
            </Link>
          ) : (
            <span className={CELL.ref} title={row.orderId}>
              {orderLabel(row.orderId, row.orderNumber)}
            </span>
          )}
          {/* D58 §2.G: task giao lại hàng hoàn */}
          <RedeliveryTaskBadge task={row} />
        </div>
      ),
    },
    {
      key: C.ASSIGNEE,
      header: COLUMN_LABELS[C.ASSIGNEE] ?? C.ASSIGNEE,
      cell: (row) => (
        <span className={CELL.name} title={row.assignedUserId ?? undefined}>
          {assigneeLabel(row.assignedUserId, row.assignedUserName, actor.userId)}
        </span>
      ),
    },
    dateTimeCell(C.ASSIGNED_AT, (row) => row.assignedAt),
    dateTimeCell(C.STARTED_AT, (row) => row.startedAt),
    dateTimeCell(C.PICKED_AT, (row) => row.pickedAt),
    dateTimeCell(C.PACKED_AT, (row) => row.packedAt),
    {
      key: C.ACTIONS,
      header: "Thao tác",
      align: "right",
      className: "w-20",
      // Xem luôn có; giao việc chỉ khi lifecycle cho phép
      cell: (row) => {
        const canAssign =
          scope === "picking" &&
          allowedFulfillmentActions(row, actor).some((a) => a.code === "assign");
        return (
          <RowActionsMenu
            label={`Thao tác — task ${taskCode(row.taskId, row.taskNumber)}`}
            actions={[
              { label: "Xem chi tiết", icon: Eye, href: detailHref(row.taskId) },
              ...(canAssign
                ? [
                    {
                      label: UI_LABELS.fulfillment.action.assign,
                      icon: UserCog,
                      onSelect: () => onAssign(row),
                    },
                  ]
                : []),
            ]}
          />
        );
      },
    },
  ];
}
