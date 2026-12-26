"use client";

import { ArrowRightLeft, UserRoundPlus } from "lucide-react";

import { ASSIGNMENT_LABELS as L } from "@/constants/labels-sales-owner";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { EMPTY_CELL, dateCell, textCell } from "@/components/shared/column-helpers";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { OwnedCustomer } from "../api";
import type { UnownedState } from "../queries";

interface UnownedActions {
  canUpdate: boolean;
  onAssign: (row: OwnedCustomer) => void;
  onTransferAllOf: (owner: { userId: string; name: string }) => void;
}

/** Khách của Sale đã nghỉ thì nói Sale đó và từ ngày nào; khách chưa từng có Sale thì nói họ là khách từ khi nào. */
export function unownedColumns(
  state: UnownedState,
  { canUpdate, onAssign, onTransferAllOf }: UnownedActions,
): ColumnDef<OwnedCustomer>[] {
  const since: ColumnDef<OwnedCustomer>[] =
    state === "NEEDS_ASSIGNMENT"
      ? [
          textCell("former", L.formerOwner, (row) => row.salesOwnerName ?? EMPTY_CELL),
          dateCell("since", L.formerSince, (row) => row.salesOwnerSince),
        ]
      : [dateCell("createdAt", L.customerSince, (row) => row.createdAt)];
  return [
    {
      key: "fullName",
      header: L.customer,
      className: "min-w-48",
      cell: (row) => <CustomerName id={row.customerId} name={row.fullName} />,
    },
    ...since,
    rowActionsColumn<OwnedCustomer>((row) => {
      const { salesOwnerId: userId, salesOwnerName: name } = row;
      return {
        label: L.rowActions(row.fullName),
        actions: [
          {
            label: L.assign,
            icon: UserRoundPlus,
            onSelect: () => onAssign(row),
            disabled: !canUpdate,
          },
          ...(userId && name
            ? [
                {
                  label: L.transferAllOf(name),
                  icon: ArrowRightLeft,
                  onSelect: () => onTransferAllOf({ userId, name }),
                  disabled: !canUpdate,
                },
              ]
            : []),
        ],
      };
    }),
  ];
}
