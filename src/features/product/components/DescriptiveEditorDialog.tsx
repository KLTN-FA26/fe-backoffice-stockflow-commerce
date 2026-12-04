"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import { DialogScrollArea } from "@/components/shared/DialogScrollArea";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { Button } from "@/components/ui/button";
import { Select, SelectItem, SelectValue } from "@/components/shared/combobox-select";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";

import { attributeErrorMessage } from "../attribute-errors";
import { useAttributes } from "../attribute-queries";
import { useProductAttributes, useReplaceProductDescriptives } from "../variant-queries";
import { ProductSelectTrigger } from "./form-controls";

import type { Attribute } from "../attribute-schemas";
import type { ProductAttributes } from "../axes-schemas";

/**
 * Khai báo thuộc tính mô tả của sản phẩm (BE `PUT /products/{id}/descriptive-attributes` — cả danh sách
 * thay thế toàn bộ, danh sách rỗng = xoá hết). Chỉ khai báo sản phẩm có thuộc tính nào; giá trị nhập ở
 * từng quy cách (kltn-docs 13 chốt lại 2026-12-04) — gỡ một thuộc tính ở đây thì giá trị của nó ở mọi
 * quy cách cũng mất (BE ON DELETE CASCADE).
 */
export function DescriptiveEditorDialog({
  productId,
  open,
  onOpenChange,
}: {
  productId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <FormDialog open={open} onOpenChange={onOpenChange}>
      {open && <Loader productId={productId} onDone={() => onOpenChange(false)} />}
    </FormDialog>
  );
}

function Loader({ productId, onDone }: { productId: string; onDone: () => void }) {
  const attributesQuery = useProductAttributes(productId);
  const dictionary = useAttributes({});
  if (attributesQuery.data && dictionary.data) {
    return (
      <Form
        productId={productId}
        current={attributesQuery.data}
        attributes={dictionary.data.items}
        onDone={onDone}
      />
    );
  }
  const failed = attributesQuery.isError || dictionary.isError;
  return (
    <FormDialogBody
      title="Thuộc tính mô tả"
      description={
        failed
          ? "Không tải được thuộc tính của sản phẩm hoặc từ điển thuộc tính (cần quyền xem thuộc tính)."
          : "Đang tải…"
      }
      submitLabel="Lưu"
      canSubmit={false}
      isPending={false}
      error={null}
      onSubmit={onDone}
      onCancel={onDone}
    />
  );
}

function Form({
  productId,
  current,
  attributes,
  onDone,
}: {
  productId: string;
  current: ProductAttributes;
  attributes: readonly Attribute[];
  onDone: () => void;
}) {
  const [chosenIds, setChosenIds] = useState<string[]>(() =>
    current.descriptives.map((d) => d.attributeId),
  );
  const [error, setError] = useState<string | null>(null);
  const save = useReplaceProductDescriptives();
  const byId = new Map(attributes.map((a) => [a.attributeId, a]));
  const axisIds = new Set(current.axes.map((a) => a.attributeId));
  const chosen = new Set(chosenIds);
  const addable = attributes.filter(
    (a) => a.active && !axisIds.has(a.attributeId) && !chosen.has(a.attributeId),
  );

  return (
    <FormDialogBody
      title="Thuộc tính mô tả"
      description="Sản phẩm có những thông số nào (chất liệu, định lượng giấy…). Giá trị nhập ở trang chi tiết từng quy cách. Một thuộc tính không thể vừa là trục vừa là thuộc tính mô tả; gỡ thuộc tính thì giá trị của nó ở mọi quy cách cũng mất."
      submitLabel="Lưu danh sách"
      canSubmit
      isPending={save.isPending}
      error={error}
      onSubmit={() => {
        setError(null);
        save.mutate(
          {
            productId,
            attributes: chosenIds.map((attributeId, sortOrder) => ({ attributeId, sortOrder })),
          },
          { onSuccess: onDone, onError: (e) => setError(attributeErrorMessage(e, "descriptives")) },
        );
      }}
      onCancel={onDone}
    >
      <DialogScrollArea>
        {chosenIds.length === 0 && (
          <p className="text-ink-tertiary text-xs">Chưa có thuộc tính mô tả nào.</p>
        )}
        {chosenIds.map((attributeId) => {
          const attribute = byId.get(attributeId);
          return (
            <div
              key={attributeId}
              className="border-border-default flex items-center justify-between gap-2 rounded-[var(--r-sm)] border px-3 py-2"
            >
              <span className="text-ink-primary text-[0.8125rem] font-medium">
                {attribute?.name ?? attributeId}
                {attribute?.unit && <span className="text-ink-tertiary"> ({attribute.unit})</span>}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Gỡ thuộc tính ${attribute?.name ?? ""}`}
                onClick={() => setChosenIds((all) => all.filter((id) => id !== attributeId))}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          );
        })}
        {addable.length > 0 && (
          <Select value="" onValueChange={(id) => setChosenIds((all) => [...all, id])}>
            <ProductSelectTrigger aria-label="Thêm thuộc tính mô tả">
              <Plus className="size-3.5" />
              <SelectValue placeholder="Thêm thuộc tính mô tả" />
            </ProductSelectTrigger>
            <TitledSelectContent title={"Thuộc tính mô tả"}>
              {addable.map((a) => (
                <SelectItem key={a.attributeId} value={a.attributeId}>
                  {a.name} ({a.code})
                </SelectItem>
              ))}
            </TitledSelectContent>
          </Select>
        )}
      </DialogScrollArea>
    </FormDialogBody>
  );
}
