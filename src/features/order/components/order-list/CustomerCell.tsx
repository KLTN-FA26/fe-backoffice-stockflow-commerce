"use client";

import { Filter } from "lucide-react";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { CELL } from "@/components/shared/column-helpers";
import { Button } from "@/components/ui/button";

import { isValidOrderCustomerId } from "../../schemas";

interface CustomerCellProps {
  customerId: string | null;
  /** Tên khách BE kèm sẵn (BE-15); thiếu thì hiện mã khách, không hiện cả UUID. */
  customerName?: string | null;
  customerCode?: string | null;
  onFilter: (customerId: string) => void;
}

const NAME_CLASS = `${CELL.name} line-clamp-2 break-words`;

/**
 * Tên khách (mở trang khách, mã khách ở tooltip) + nút lọc nhanh theo khách. Bộ lọc BE chỉ nhận UUID →
 * id không phải UUID (vd dữ liệu mock `CUS-…`) chỉ hiển thị, không có nút lọc.
 * bo-17: tên dài xuống tối đa hai dòng thay vì cắt ở 160px; phễu chỉ hiện khi rê
 * chuột qua dòng hoặc khi nút có focus bàn phím — không còn một phễu trên mỗi dòng. Nút vẫn trong thứ tự tab, có tên truy cập.
 */
export function CustomerCell({
  customerId,
  customerName,
  customerCode,
  onFilter,
}: CustomerCellProps) {
  // Dữ liệu mock `CUS-…` là mã đọc được: giữ nguyên, không có trang khách nào để mở
  if (!customerId || !isValidOrderCustomerId(customerId))
    return (
      <CustomerName
        id={null}
        name={customerName}
        code={customerCode ?? customerId}
        className={NAME_CLASS}
      />
    );
  return (
    // Phễu nổi ở mép phải ô (không chiếm chỗ của tên khi đang ẩn), nền theo nền dòng đang rê chuột
    <span className="relative block">
      <CustomerName
        id={customerId}
        name={customerName}
        code={customerCode}
        className={NAME_CLASS}
      />
      <Button
        variant="ghost"
        size="icon-xs"
        className="text-ink-tertiary hover:text-ink-primary bg-bg-subtle hover:bg-bg-muted absolute top-1/2 right-0 -translate-y-1/2 opacity-0 transition-opacity group-hover/row:opacity-100 focus-visible:opacity-100"
        // Không tên / mã: "khách này" — không đọc UUID cho trình đọc màn hình (BO-UX-6)
        aria-label={`Lọc đơn của khách ${customerName || customerCode || "này"}`}
        onClick={(event) => {
          event.stopPropagation();
          onFilter(customerId);
        }}
      >
        <Filter className="size-3" />
      </Button>
    </span>
  );
}
