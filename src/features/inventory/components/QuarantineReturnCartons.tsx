"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { QUARANTINE_RETURN_LABELS } from "@/constants/labels-quarantine-returns";
import { RETURN_ROUTES } from "@/constants/returns";

import { formatDateTime } from "@/lib/format/date";

import { DeliveryFailureCaseDot } from "@/components/backoffice/DeliveryFailureCaseDot";
import { EmptyCell } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";
import { Button } from "@/components/ui/button";

import { returnCartonColumns } from "./quarantine-return-columns";

import type { QuarantinedReturn } from "../quarantine-return-schemas";

const L = QUARANTINE_RETURN_LABELS;
const S = L.selected;
const LINK = "text-accent-text hover:underline font-[family-name:var(--font-mono)]";

function Code({ href, text }: { href: string | null; text: string | null | undefined }) {
  if (!text) return <EmptyCell />;
  return href ? (
    <Link href={href} className={LINK}>
      {text}
    </Link>
  ) : (
    <span>{text}</span>
  );
}

/**
 * WF-05 (docs 20 §4.4 bước 3, 17 §4.15): một phiếu nhập hàng hoàn đang xử lý — đơn, shipment / yêu cầu trả, ca giao
 * thất bại, và LPN dự kiến của phiếu với trạng thái xử lý từng thùng. Quét LPN ở ô trên để đối chiếu; mở thùng để gỡ
 * cách ly / ghi giảm.
 */
export function QuarantineReturnCartons({
  entry,
  onBack,
  onOpen,
}: {
  entry: QuarantinedReturn;
  onBack: () => void;
  onOpen: (lpn: string) => void;
}) {
  const { origin } = entry;
  return (
    <div className="space-y-[var(--card-pad)]">
      <Button type="button" variant="ghost" size="sm" onClick={onBack}>
        <ArrowLeft className="size-3.5" aria-hidden="true" /> {S.back}
      </Button>
      <DetailPanel title={origin.orderNumber ?? origin.returnReceiptNumber ?? L.title}>
        <FactGrid columns={4}>
          <Fact label={S.order} mono>
            <Code
              text={origin.orderNumber}
              href={origin.orderId ? ADMIN_ROUTES.orders.detail(origin.orderId) : null}
            />
          </Fact>
          {origin.returnRequestId ? (
            <Fact label={S.returnRequest} mono>
              <Code text={origin.rmaNumber} href={RETURN_ROUTES.detail(origin.returnRequestId)} />
            </Fact>
          ) : (
            <Fact label={S.shipment} mono>
              <Code
                text={origin.shipmentCode}
                href={origin.shipmentId ? ADMIN_ROUTES.shipments.detail(origin.shipmentId) : null}
              />
            </Fact>
          )}
          <Fact label={S.receipt} mono>
            <Code
              text={origin.returnReceiptNumber}
              href={RETURN_ROUTES.receipts.detail(origin.returnReceiptId)}
            />
          </Fact>
          <Fact label={S.failureCase}>
            <DeliveryFailureCaseDot
              status={origin.deliveryFailureCaseStatus}
              orderId={origin.orderId}
            />
          </Fact>
          <Fact label={S.receivedAt}>
            {origin.receivedAt ? formatDateTime(origin.receivedAt) : <EmptyCell />}
          </Fact>
        </FactGrid>
      </DetailPanel>
      <DataTable
        data={entry.cartons}
        columns={returnCartonColumns(onOpen)}
        rowKey={(carton) => carton.lpn}
        caption={S.caption}
        onRowClick={(carton) => onOpen(carton.lpn)}
      />
    </div>
  );
}
