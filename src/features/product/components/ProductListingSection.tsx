"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";

import { PRODUCT_STATUS } from "@/constants";
import { CATALOG_LISTING_PERMISSIONS } from "@/constants/permissions";
import { usePermissionChecker } from "@/lib/auth";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { Button } from "@/components/ui/button";

import { listingErrorMessage } from "../listing-errors";
import { useListing, useRefreshOnConflict, useSaveListing } from "../listing-queries";
import { listingFormSchema, normalizeSlug } from "../listing-schemas";
import { ProductInput, ProductTextarea } from "./form-controls";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";
import { Field } from "./variants/Field";

import type { Listing, ListingFormValues } from "../listing-schemas";
import type { ProductStatus } from "../types";

/**
 * Thông tin bán trên cửa hàng của sản phẩm (BE `GET/PUT /products/{id}/ecommerce`): đường dẫn (slug) và
 * SEO. Cửa hàng không hiện giá (kltn-docs 13 BR-04); cần lưu mục này trước khi xuất bản.
 * Sản phẩm đã ngừng kinh doanh không sửa được (BE 409 CONFLICT); backend phải re-check.
 */
export function ProductListingSection({
  productId,
  status,
}: {
  productId: string;
  status: ProductStatus;
}) {
  const can = usePermissionChecker();
  const query = useListing(productId);
  const [editing, setEditing] = useState(false);
  // UI-only — BE `PUT /products/{id}/ecommerce` kiểm `catalog-listings:UPDATE` (HOP-DONG-API-1 §B1 P-2): slug / SEO trên
  // storefront là quyền riêng, không đi theo quyền sửa sản phẩm
  const canEdit = can(CATALOG_LISTING_PERMISSIONS.update) && status !== PRODUCT_STATUS.DISCONTINUED;

  if (query.isLoading) return <p className="text-ink-tertiary text-[0.8125rem]">Đang tải…</p>;
  if (query.isError || !query.data) {
    return (
      <p role="alert" className="text-danger text-[0.8125rem]">
        {listingErrorMessage(query.error)}
      </p>
    );
  }
  const listing = query.data;
  return (
    <DetailPanel
      title="Thông tin cửa hàng"
      description="Đường dẫn và SEO của sản phẩm trên cửa hàng — cần có trước khi xuất bản."
      actions={
        canEdit && (
          <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
            <Pencil className="size-3.5" aria-hidden /> Sửa
          </Button>
        )
      }
    >
      <FactGrid columns={4}>
        <Fact label="Đường dẫn (slug)" mono>
          {listing.slug || "Chưa đặt"}
        </Fact>
        <Fact label="Hiển thị trên cửa hàng">
          {listing.published ? "Đang hiển thị" : "Chưa hiển thị"}
        </Fact>
        <Fact label="Tiêu đề SEO">
          <span className="line-clamp-3">{listing.seoTitle || "Chưa đặt"}</span>
        </Fact>
        <Fact label="Mô tả SEO">
          <span className="line-clamp-3">{listing.seoDescription || "Chưa đặt"}</span>
        </Fact>
      </FactGrid>
      {listing.projectionPending && (
        <p className="text-warning mt-4 text-xs">
          Thay đổi vừa lưu đang được cập nhật lên cửa hàng, sẽ hiển thị sau ít phút.
        </p>
      )}
      <FormDialog open={editing} onOpenChange={setEditing}>
        {editing && (
          <ListingForm productId={productId} listing={listing} onDone={() => setEditing(false)} />
        )}
      </FormDialog>
    </DetailPanel>
  );
}

function ListingForm({
  productId,
  listing,
  onDone,
}: {
  productId: string;
  listing: Listing;
  onDone: () => void;
}) {
  const [values, setValues] = useState<ListingFormValues>({
    slug: listing.slug ?? "",
    seoTitle: listing.seoTitle ?? "",
    seoDescription: listing.seoDescription ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const save = useSaveListing();
  const refreshOnConflict = useRefreshOnConflict();
  const parsed = listingFormSchema.safeParse(values);
  const issueOf = (field: keyof ListingFormValues) =>
    parsed.success ? undefined : parsed.error.issues.find((i) => i.path[0] === field)?.message;
  const normalized = normalizeSlug(values.slug);

  return (
    <FormDialogBody
      title="Thông tin cửa hàng"
      description="Đường dẫn và nội dung SEO của sản phẩm trên cửa hàng. Sản phẩm từng xuất bản thì không đổi được đường dẫn."
      submitLabel="Lưu"
      canSubmit={parsed.success}
      isPending={save.isPending}
      error={error}
      onSubmit={() => {
        if (!parsed.success) return;
        setError(null);
        save.mutate(
          { productId, revision: listing.revision, values: parsed.data },
          {
            onSuccess: onDone,
            onError: (e) => {
              setError(listingErrorMessage(e));
              refreshOnConflict(e);
            },
          },
        );
      }}
      onCancel={onDone}
    >
      <Field
        label="Đường dẫn (slug) *"
        id="listing-slug"
        hint={normalized ? `Sẽ lưu là: ${normalized}` : undefined}
        error={values.slug ? issueOf("slug") : undefined}
      >
        <ProductInput
          id="listing-slug"
          value={values.slug}
          onChange={(e) => setValues((v) => ({ ...v, slug: e.target.value }))}
          className="font-[family-name:var(--font-mono)]"
          autoFocus
        />
      </Field>
      <Field label="Tiêu đề SEO" id="listing-seo-title" error={issueOf("seoTitle")}>
        <ProductInput
          id="listing-seo-title"
          value={values.seoTitle}
          onChange={(e) => setValues((v) => ({ ...v, seoTitle: e.target.value }))}
        />
      </Field>
      <Field label="Mô tả SEO" id="listing-seo-description" error={issueOf("seoDescription")}>
        <ProductTextarea
          id="listing-seo-description"
          rows={3}
          value={values.seoDescription}
          onChange={(e) => setValues((v) => ({ ...v, seoDescription: e.target.value }))}
        />
      </Field>
    </FormDialogBody>
  );
}
