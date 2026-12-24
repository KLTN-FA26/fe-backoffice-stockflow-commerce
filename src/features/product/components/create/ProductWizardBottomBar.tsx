"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Save } from "lucide-react";

import { ADMIN_ROUTES, UI_LABELS } from "@/constants";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";

import type { ProductWizard } from "./useProductWizard";

/**
 * Thanh dưới cố định — "Huỷ" / "Quay lại" / "Tiếp tục", bước cuối là "Tạo bản nháp" / "Lưu thay đổi". Đã nhập gì thì "Huỷ" hỏi
 * trước khi bỏ (như trang tạo khách).
 */
export function ProductWizardBottomBar({
  wizard,
  productId,
  dirty,
  isPending,
  onSubmit,
}: {
  wizard: ProductWizard;
  /** Có = đang sửa: "Huỷ" về trang chi tiết; không có = đang tạo: về danh sách. */
  productId?: string;
  dirty: boolean;
  isPending: boolean;
  onSubmit: () => void;
}) {
  const L = UI_LABELS.product.wizard;
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const isEditing = productId !== undefined;
  const leave = () =>
    router.push(productId ? ADMIN_ROUTES.products.detail(productId) : ADMIN_ROUTES.products.list);
  const submitLabel = isPending ? L.saving : isEditing ? L.save : L.create;
  return (
    <div
      data-form-bottom-bar
      className="border-border-default bg-bg-surface/95 fixed right-0 bottom-0 left-0 z-40 border-t px-4 py-3 backdrop-blur lg:left-[240px]"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="text-ink-tertiary text-xs">
          Bước {wizard.currentIndex + 1}/{wizard.steps.length} ·{" "}
          {wizard.steps[wizard.currentIndex]?.label}
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => (dirty ? setLeaving(true) : leave())}
            disabled={isPending}
            className="text-ink-secondary h-(--action-h) rounded-(--action-radius) px-(--action-px)"
          >
            {L.cancel}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={wizard.goBack}
            disabled={wizard.currentIndex === 0}
            className="border-border-default bg-bg-surface text-ink-secondary hover:bg-bg-muted h-(--action-h) rounded-(--action-radius) px-(--action-px) disabled:opacity-40"
          >
            {UI_LABELS.common.back}
          </Button>
          {wizard.isLast ? (
            <Button
              type="button"
              size="sm"
              onClick={onSubmit}
              disabled={isPending}
              className="bg-brand text-ink-inverse hover:bg-brand-hover hover:text-ink-inverse inline-flex h-(--action-h) items-center gap-1.5 rounded-(--action-radius) px-(--action-px)"
            >
              <Save className="size-3.5" />
              {submitLabel}
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              onClick={() => void wizard.goNext()}
              className="bg-brand text-ink-inverse hover:bg-brand-hover hover:text-ink-inverse inline-flex h-(--action-h) items-center gap-1.5 rounded-(--action-radius) px-(--action-px)"
            >
              {L.next}
              <ArrowRight className="size-3.5" />
            </Button>
          )}
        </div>
      </div>
      <ConfirmDialog
        open={leaving}
        onOpenChange={setLeaving}
        title={L.leaveTitle}
        description={L.leaveDescription}
        confirmLabel={L.leave}
        cancelLabel={L.stay}
        onConfirm={leave}
      />
    </div>
  );
}
