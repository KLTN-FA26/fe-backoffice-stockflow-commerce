"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";

import { DialogScrollArea } from "@/components/shared/DialogScrollArea";
import { Fact, FactGrid } from "@/components/shared/DetailPanel";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

import { attributeErrorMessage } from "../../attribute-errors";
import { useAttributes } from "../../attribute-queries";
import { descriptiveEntryFromDraft } from "../../axes-schemas";
import {
  useApplyDescriptiveValuesToAll,
  useReplaceVariantDescriptiveValues,
  useVariantDescriptiveValues,
} from "../../variant-queries";
import { DescriptiveValueEditor } from "../DescriptiveValueEditor";

import type { Attribute } from "../../attribute-schemas";
import type { DescriptiveDraft, ProductDescriptive } from "../../axes-schemas";

/** Giá trị đang có của một thuộc tính trên quy cách; `null` = quy cách chưa có giá trị. */
export function descriptiveValueText(d: ProductDescriptive): string | null {
  if (d.values.length > 0) return d.values.map((v) => v.label).join(", ");
  if (d.text) return d.text;
  if (d.number != null) return `${d.number}${d.unit ? ` ${d.unit}` : ""}`;
  if (d.bool != null) return d.bool ? "Có" : "Không";
  return null;
}

/**
 * Thông số mô tả của quy cách (kltn-docs 13 chốt lại 2026-12-04): sản phẩm khai báo có những thuộc tính nào, mỗi quy
 * cách giữ giá trị của riêng nó — trang quy cách trên sàn hiện đúng các giá trị này. BE
 * `GET|PUT /products/{id}/variants/{variantId}/descriptive-values`; "Áp dụng cho mọi quy cách" là
 * `PUT /products/{id}/descriptive-values` (mọi quy cách không ngừng dùng). UI-only — BE re-check quyền / trạng thái.
 */
export function VariantDescriptiveValues({
  productId,
  variantId,
  canRead,
  canEdit,
}: {
  productId: string;
  variantId: string;
  /** `product-products:READ`. */
  canRead: boolean;
  /** `product-products:UPDATE` và sản phẩm nhận thay đổi. */
  canEdit: boolean;
}) {
  const query = useVariantDescriptiveValues(productId, variantId, canRead);
  const [editing, setEditing] = useState(false);

  if (!canRead) {
    return (
      <p className="text-ink-tertiary text-[0.8125rem]">
        Bạn không có quyền xem thông số của quy cách.
      </p>
    );
  }
  if (query.isLoading)
    return <p className="text-ink-tertiary text-[0.8125rem]">Đang tải thông số…</p>;
  if (query.isError || !query.data) {
    return (
      <p role="alert" className="text-danger text-[0.8125rem]">
        {attributeErrorMessage(query.error, "load")}
      </p>
    );
  }
  const declared = query.data;

  return (
    <div className="space-y-3">
      {declared.length === 0 ? (
        <p className="text-ink-tertiary text-[0.8125rem]">
          Sản phẩm chưa khai báo thuộc tính mô tả nào — khai báo ở trang sản phẩm.
        </p>
      ) : (
        <FactGrid columns={3}>
          {declared.map((d) => (
            <Fact key={d.attributeId} label={d.name}>
              {descriptiveValueText(d) ?? "—"}
            </Fact>
          ))}
        </FactGrid>
      )}
      {canEdit && declared.length > 0 && (
        <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
          <Pencil className="size-3.5" aria-hidden /> Sửa thông số
        </Button>
      )}
      <FormDialog open={editing} onOpenChange={setEditing}>
        {editing && (
          <Loader
            productId={productId}
            variantId={variantId}
            declared={declared}
            onDone={() => setEditing(false)}
          />
        )}
      </FormDialog>
    </div>
  );
}

function Loader(props: {
  productId: string;
  variantId: string;
  declared: ProductDescriptive[];
  onDone: () => void;
}) {
  const dictionary = useAttributes({});
  if (dictionary.data) return <Form {...props} attributes={dictionary.data.items} />;
  return (
    <FormDialogBody
      title="Thông số của quy cách"
      description={
        dictionary.isError
          ? "Không tải được từ điển thuộc tính (cần quyền xem thuộc tính)."
          : "Đang tải…"
      }
      submitLabel="Lưu"
      canSubmit={false}
      isPending={false}
      error={null}
      onSubmit={props.onDone}
      onCancel={props.onDone}
    />
  );
}

const draftOf = (d: ProductDescriptive): DescriptiveDraft => ({
  attributeId: d.attributeId,
  dataType: d.dataType,
  valueIds: d.values.map((v) => v.valueId),
  text: d.text ?? "",
  number: d.number == null ? "" : String(d.number),
  bool: d.bool ?? null,
});

/** Ô để trống = quy cách không có giá trị thuộc tính đó (BE: thuộc tính không gửi thì không có giá trị). */
const isBlank = (d: DescriptiveDraft) =>
  d.valueIds.length === 0 && !d.text.trim() && !d.number.trim() && d.bool === null;

function Form({
  productId,
  variantId,
  declared,
  attributes,
  onDone,
}: {
  productId: string;
  variantId: string;
  declared: ProductDescriptive[];
  attributes: readonly Attribute[];
  onDone: () => void;
}) {
  const [drafts, setDrafts] = useState<DescriptiveDraft[]>(() => declared.map(draftOf));
  const [toAll, setToAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = useReplaceVariantDescriptiveValues();
  const apply = useApplyDescriptiveValuesToAll();
  const byId = new Map(attributes.map((a) => [a.attributeId, a]));
  const results = drafts.map((d) => (isBlank(d) ? null : descriptiveEntryFromDraft(d)));
  const patch = (index: number, next: Partial<DescriptiveDraft>) =>
    setDrafts((all) => all.map((d, i) => (i === index ? { ...d, ...next } : d)));
  const onError = (e: unknown) => setError(attributeErrorMessage(e, "descriptives"));

  return (
    <FormDialogBody
      title="Thông số của quy cách"
      description="Giá trị riêng của quy cách này; ô để trống thì trang quy cách trên sàn không hiện thông số đó."
      submitLabel={toAll ? "Áp dụng cho mọi quy cách" : "Lưu thông số"}
      canSubmit={results.every((r) => r === null || "entry" in r)}
      isPending={save.isPending || apply.isPending}
      error={error}
      onSubmit={() => {
        setError(null);
        const values = results.flatMap((r) => (r && "entry" in r ? [r.entry] : []));
        if (toAll) apply.mutate({ productId, values }, { onSuccess: onDone, onError });
        else save.mutate({ productId, variantId, values }, { onSuccess: onDone, onError });
      }}
      onCancel={onDone}
    >
      <DialogScrollArea>
        {drafts.map((draft, index) => {
          const attribute = byId.get(draft.attributeId);
          const result = results[index];
          return (
            <div
              key={draft.attributeId}
              className="border-border-default space-y-2 rounded-[var(--r-sm)] border p-3"
            >
              <span className="text-ink-primary text-[0.8125rem] font-medium">
                {attribute?.name ?? declared[index]?.name}
                {attribute?.unit && <span className="text-ink-tertiary"> ({attribute.unit})</span>}
              </span>
              <DescriptiveValueEditor
                draft={draft}
                attribute={attribute}
                onChange={(next) => patch(index, next)}
              />
              {result && "error" in result && <p className="text-danger text-xs">{result.error}</p>}
            </div>
          );
        })}
        <label className="text-ink-primary flex items-center gap-2 text-[0.8125rem]">
          <Checkbox checked={toAll} onCheckedChange={(checked) => setToAll(checked === true)} />
          Áp dụng cho mọi quy cách của sản phẩm (trừ quy cách đã ngừng dùng) — ghi đè toàn bộ thông
          số của các quy cách khác, ô để trống sẽ xoá giá trị ở đó
        </label>
      </DialogScrollArea>
    </FormDialogBody>
  );
}
