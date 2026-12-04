"use client";

import Link from "next/link";
import { Printer } from "lucide-react";

import { UI_LABELS } from "@/constants";
import { HeaderActions } from "@/components/shared/HeaderActions";
import { Button } from "@/components/ui/button";

/**
 * Nút "Cấu hình in" của trang biến thể (module 12) — chỉ sản phẩm tuỳ chỉnh. Nằm trên thanh breadcrumb như nút hành
 * động chính của trang danh sách (backoffice-erp-ui A1), kiểu ghost như `HeaderCreateButton`.
 */
export function VariantPrintConfigLink({ href }: { href: string }) {
  return (
    <HeaderActions>
      <Button asChild variant="ghost" size="sm" className="text-ink-primary gap-2 font-medium">
        <Link href={href}>
          <Printer className="size-4" aria-hidden />
          {UI_LABELS.product.variants.printConfigLink}
        </Link>
      </Button>
    </HeaderActions>
  );
}
