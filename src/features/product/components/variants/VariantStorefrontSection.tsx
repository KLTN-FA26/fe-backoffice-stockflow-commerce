"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";

import { VARIANT_STATUS } from "@/constants";
import { CATALOG_LISTING_PERMISSIONS } from "@/constants/permissions";
import { usePermissionChecker } from "@/lib/auth";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { Button } from "@/components/ui/button";

import { listingErrorMessage } from "../../listing-errors";
import { listingFormSchema, normalizeSlug } from "../../listing-schemas";
import { useSaveVariantListing, useVariantListing } from "../../variant-listing-queries";
import { ProductInput, ProductTextarea } from "../form-controls";
import { Field } from "./Field";

import type { ListingFormValues } from "../../listing-schemas";
import type { VariantListing } from "../../variant-listing-schemas";

/**
 * Trang của quy cách trên cửa hàng (kltn-docs 13 BR-18, BR-09): đường dẫn và SEO. Lên sàn là trạng thái của chính
 * quy cách — nút "Xuất bản" / "Ngừng xuất bản" ở phần đầu panel (docs 01 §5.1, chốt lại 2026-12-04, vòng đời mới);
 * không còn "đánh dấu lên sàn". Khách thấy quy cách khi nó và sản phẩm cùng PUBLISHED (`onStorefront`).
 * UI-only — backend phải re-check.
 */
export function VariantStorefrontSection({
  productId,
  variantId,
}: {
  productId: string;
  variantId: string;
}) {
  const can = usePermissionChecker();
  const query = useVariantListing(productId, variantId);
  const [editing, setEditing] = useState(false);
  if (query.isLoading) return <p className="text-ink-tertiary text-[0.8125rem]">Đang tải…</p>;
  if (query.isError || !query.data) {
    return (
      <p role="alert" className="text-danger text-[0.8125rem]">
        {listingErrorMessage(query.error)}
      </p>
    );
  }
  const listing = query.data;
  // Slug / SEO: quyền nội dung cửa hàng (13 BR-18).
  const canEdit =
    can(CATALOG_LISTING_PERMISSIONS.update) && listing.status !== VARIANT_STATUS.OBSOLETE;
  return (
    <DetailPanel
      title="Trên cửa hàng"
      description="Mỗi quy cách là một trang riêng trên cửa hàng: đường dẫn và SEO."
      actions={
        canEdit ? (
          <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
            <Pencil className="size-3.5" aria-hidden /> Sửa
          </Button>
        ) : undefined
      }
    >
      <FactGrid columns={4}>
        <Fact label="Trạng thái trên sàn">
          {listing.onStorefront ? "Đang trên sàn" : "Chưa lên sàn"}
        </Fact>
        <Fact label="Đường dẫn (slug)" mono>
          {listing.slug}
        </Fact>
        <Fact label="Tiêu đề SEO">
          <span className="line-clamp-3">{listing.seoTitle || "Chưa đặt"}</span>
        </Fact>
        <Fact label="Mô tả SEO">
          <span className="line-clamp-3">{listing.seoDescription || "Chưa đặt"}</span>
        </Fact>
      </FactGrid>
      <FormDialog open={editing} onOpenChange={setEditing}>
        {editing && <VariantListingForm listing={listing} onDone={() => setEditing(false)} />}
      </FormDialog>
    </DetailPanel>
  );
}

function VariantListingForm({ listing, onDone }: { listing: VariantListing; onDone: () => void }) {
  const [values, setValues] = useState<ListingFormValues>({
    slug: listing.slug,
    seoTitle: listing.seoTitle ?? "",
    seoDescription: listing.seoDescription ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const save = useSaveVariantListing();
  const parsed = listingFormSchema.safeParse(values);
  const issueOf = (field: keyof ListingFormValues) =>
    parsed.success ? undefined : parsed.error.issues.find((i) => i.path[0] === field)?.message;
  const normalized = normalizeSlug(values.slug);
  // The server's refusal is about what was sent: once a field changes it no longer applies.
  const edit = (patch: Partial<ListingFormValues>) => {
    setError(null);
    setValues((v) => ({ ...v, ...patch }));
  };
  return (
    <FormDialogBody
      title="Trang quy cách trên cửa hàng"
      // BR-09 (kltn-docs 13): the slug is frozen once the variant has been on the storefront.
      description="Quy cách đã từng lên sàn thì không đổi được đường dẫn."
      submitLabel="Lưu"
      canSubmit={parsed.success}
      isPending={save.isPending}
      error={error}
      onSubmit={() => {
        if (!parsed.success) return;
        setError(null);
        save.mutate(
          {
            productId: listing.productId,
            variantId: listing.variantId,
            version: listing.version,
            values: parsed.data,
          },
          { onSuccess: onDone, onError: (e) => setError(listingErrorMessage(e)) },
        );
      }}
      onCancel={onDone}
    >
      <Field
        label="Đường dẫn (slug)"
        required
        id="variant-slug"
        hint={
          listing.slugLocked
            ? "Đã từng lên sàn: không đổi được"
            : normalized
              ? `Sẽ lưu là: ${normalized}`
              : undefined
        }
        error={values.slug ? issueOf("slug") : undefined}
      >
        <ProductInput
          id="variant-slug"
          value={values.slug}
          disabled={listing.slugLocked}
          autoFocus
          onChange={(e) => edit({ slug: e.target.value })}
          className="font-[family-name:var(--font-mono)]"
        />
      </Field>
      <Field label="Tiêu đề SEO" id="variant-seo-title" error={issueOf("seoTitle")}>
        <ProductInput
          id="variant-seo-title"
          value={values.seoTitle}
          onChange={(e) => edit({ seoTitle: e.target.value })}
        />
      </Field>
      <Field label="Mô tả SEO" id="variant-seo-description" error={issueOf("seoDescription")}>
        <ProductTextarea
          id="variant-seo-description"
          rows={3}
          value={values.seoDescription}
          onChange={(e) => edit({ seoDescription: e.target.value })}
        />
      </Field>
    </FormDialogBody>
  );
}
