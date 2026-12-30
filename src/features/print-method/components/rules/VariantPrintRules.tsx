import Link from "next/link";
import { Printer } from "lucide-react";

import { PRINT_RULES_LABELS as R } from "@/constants";

import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";

import { EffectiveTemplateCard } from "./EffectiveTemplateCard";
import { ExceptionsPanel } from "./ExceptionsPanel";

import type { EffectiveRules } from "@/features/print-method/types";

/**
 * Quy cách in của một biến thể (FE-02 §B5, §B3): từng mẫu in với lựa chọn in và nguồn giá trị, rồi ngoại lệ riêng của
 * biến thể. MỘT khối cho hai nơi, trang "Tra quy cách in" và trang chi tiết biến thể, để hai nơi luôn nói giống nhau.
 */
export function VariantPrintRules({
  rules,
  canEdit,
  configHref,
}: {
  rules: EffectiveRules;
  /** `product-print-methods:UPDATE`: thêm / sửa / xoá ngoại lệ. */
  canEdit: boolean;
  /** Trang cấu hình in của biến thể; null = người xem không mở được. */
  configHref: string | null;
}) {
  return (
    <div className="space-y-4">
      {rules.templates.length === 0 && (
        <EmptyState
          title={R.noTemplates}
          description={R.noTemplatesDescription}
          action={
            configHref && (
              <Button asChild variant="outline" size="sm" className="gap-1.5">
                <Link href={configHref}>
                  <Printer className="text-dot-info size-3.5" aria-hidden />
                  {R.openConfig}
                </Link>
              </Button>
            )
          }
        />
      )}
      {rules.templates.map((template) => (
        <EffectiveTemplateCard key={template.templateId} template={template} />
      ))}
      <ExceptionsPanel
        variantId={rules.variantId}
        // Hộp gọi tên kiểu vùng in theo mặt: lấy hình dạng của mẫu đầu tiên có khai
        shape={rules.templates.find((template) => template.shape)?.shape ?? null}
        canEdit={canEdit}
      />
    </div>
  );
}
