"use client";

import { INVENTORY_LABELS } from "@/constants/inventory";
import { QUARANTINE_RETURN_LABELS } from "@/constants/labels-quarantine-returns";

import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import { quarantineActionError } from "../quarantine-errors";
import { useQuarantinedReturns } from "../quarantine-queries";
import { returnListColumns } from "./quarantine-return-columns";

const L = QUARANTINE_RETURN_LABELS;
const IN_TABLE = "rounded-none border-0 bg-transparent whitespace-normal";

/**
 * WF-05 (docs 20 §4.4 bước 3, 17 §4.15 bước 63): đơn có hàng hoàn đã xác nhận và còn thùng ở khu cách ly, theo phiếu
 * nhập hàng hoàn — chọn một dòng để đối chiếu LPN. BE chỉ trả phiếu đã xác nhận và thùng thật sự đang cách ly, mỗi thùng
 * ở đúng một phiếu.
 */
export function QuarantineReturnList({ onOpen }: { onOpen: (receiptId: string) => void }) {
  const returns = useQuarantinedReturns();
  return (
    <DetailSection title={L.title} bare>
      {/* Sát dưới tiêu đề mục như câu mô tả của các mục khác */}
      <p className="text-ink-secondary -mt-3 mb-3 text-[0.8125rem]">{L.hint}</p>
      {returns.isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : returns.isError ? (
        <EmptyState
          title={L.loadError}
          description={quarantineActionError(returns.error).detail}
          action={
            <Button type="button" variant="outline" onClick={() => void returns.refetch()}>
              {INVENTORY_LABELS.retry}
            </Button>
          }
        />
      ) : (
        <DataTable
          data={returns.data ?? []}
          columns={returnListColumns(onOpen)}
          rowKey={(entry) => entry.origin.returnReceiptId}
          label={L.caption}
          onRowClick={(entry) => onOpen(entry.origin.returnReceiptId)}
          emptyState={
            <EmptyState className={IN_TABLE} title={L.empty} description={L.emptyDescription} />
          }
        />
      )}
    </DetailSection>
  );
}
