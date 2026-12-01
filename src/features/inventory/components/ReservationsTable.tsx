import { INVENTORY_LABELS, reservationStatusDisplay } from "@/constants/inventory";

import { formatDateTime } from "@/lib/format/date";

import { CELL } from "@/components/shared/column-helpers";
import { StatusDot } from "@/components/shared/StatusDot";

import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { CartonFigure } from "./CartonFigure";

import type { StockReservation } from "../types";

const { missing } = INVENTORY_LABELS;
const time = (value?: string | null) => (value ? formatDateTime(value) : missing);

/** Backend reservation rows as sent: the order number (issue #286; dash when an old hold has none — never the raw id), dashes for omitted fields. */
export function ReservationsTable({ items }: { items: readonly StockReservation[] }) {
  return (
    <Table>
      <TableCaption className="sr-only">{INVENTORY_LABELS.reservationsTitle}</TableCaption>
      <TableHeader className="bg-bg-subtle">
        <TableRow>
          {[
            INVENTORY_LABELS.order,
            INVENTORY_LABELS.location,
            INVENTORY_LABELS.lot,
            INVENTORY_LABELS.quantity,
            INVENTORY_LABELS.status,
            INVENTORY_LABELS.reservedAt,
            INVENTORY_LABELS.releaseReason,
            INVENTORY_LABELS.closedAt,
          ].map((label) => (
            <TableHead
              key={label}
              scope="col"
              className={label === INVENTORY_LABELS.quantity ? "text-right" : undefined}
            >
              {label}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((hold) => (
          <TableRow key={hold.reservationId}>
            <TableCell className={CELL.code}>{hold.orderNumber ?? missing}</TableCell>
            <TableCell className={CELL.code}>{hold.locationCode}</TableCell>
            <TableCell className={CELL.code}>{hold.lotNumber ?? missing}</TableCell>
            <TableCell className="text-right font-mono tabular-nums">
              <CartonFigure cartons={hold.cartons} units={hold.quantity} />
            </TableCell>
            <TableCell>
              <StatusDot domain="stock" status={reservationStatusDisplay(hold.status)} />
            </TableCell>
            <TableCell className="tabular-nums">{time(hold.reservedAt)}</TableCell>
            <TableCell className="font-mono text-xs">{hold.releaseReason ?? missing}</TableCell>
            <TableCell className="tabular-nums">{time(hold.closedAt)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
